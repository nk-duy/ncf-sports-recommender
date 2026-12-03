import json
import logging
import os
import random
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import torch
from torch.nn.functional import cosine_similarity

from app.core.rec_utils import filter_duplicate_recommendations
from app.ml.ncf_model import NCF
from app.ml.trainer import NCFTrainer
from app.models.product import Product
from app.repositories.recommendation_repository import recommendation_repository
from app.services.analytics_service import AnalyticsService
from app.services.recommendation_scoring_helpers import (
    IMPLICIT_INTERACTION_WEIGHTS,
    MAIN_TRENDING_SPORTS,
    RADAR_8_SPORTS,
    attach_cross_sell_explanations,
    attach_fallback_cross_sell_explanations,
    build_latent_radar_affinities,
    compute_visual_similarity,
    ensure_ai_explanations,
    interleave_discovery_candidates,
    score_context_cold_start_candidates,
    score_diverse_trending_candidates,
    score_hybrid_ncf_candidates,
)

logger = logging.getLogger(__name__)


class RecommendationService:
    """Dịch vụ gợi ý lai NeuMF (PyTorch NCF 32D) + Đặc trưng Thị giác (512D/48D) + Ngữ cảnh."""

    def __init__(self) -> None:
        self.models_dir = os.path.join(os.path.dirname(__file__), "..", "ml", "saved_models")
        self.model_path = os.path.join(self.models_dir, "ncf_weights.pth")
        self.mappings_path = os.path.join(self.models_dir, "mappings.json")
        self.visual_features_path = os.path.join(self.models_dir, "visual_features.json")

        self.model: Optional[NCF] = None
        self.mappings: Optional[Dict[str, Any]] = None
        self.cached_item_embeddings: Optional[torch.Tensor] = None
        self.visual_features_cache: Dict[str, np.ndarray] = {}
        self.visual_feature_dim: int = 512
        self._visual_loaded: bool = False

        # Tích hợp Sub-services
        self.trainer = NCFTrainer(
            models_dir=self.models_dir,
            model_path=self.model_path,
            mappings_path=self.mappings_path,
            on_model_updated=lambda: self._load_model(force_reload=True),
        )
        self.analytics = AnalyticsService(mappings_path=self.mappings_path)

    # --- Quản lý RAM Cache (Visual Features & PyTorch NCF Weights) ---

    def _load_visual_features(self, force_reload: bool = False) -> Dict[str, np.ndarray]:
        """Nạp một lần từ điển vector thị giác (512D ResNet-18 hoặc 48D dự phòng) từ đĩa lên bộ nhớ RAM."""
        if self._visual_loaded and self.visual_features_cache and not force_reload:
            return self.visual_features_cache

        if not os.path.exists(self.visual_features_path):
            logger.warning(f"[Visual Features] Không tìm thấy file {self.visual_features_path}")
            return self.visual_features_cache

        try:
            with open(self.visual_features_path, "r", encoding="utf-8") as f:
                raw_map = json.load(f)

            detected_dim: Optional[int] = None
            for vec_list in raw_map.values():
                if isinstance(vec_list, list) and len(vec_list) > 0:
                    detected_dim = len(vec_list)
                    break

            if not detected_dim:
                return self.visual_features_cache

            loaded_cache: Dict[str, np.ndarray] = {}
            for pid, vec_list in raw_map.items():
                if isinstance(vec_list, list) and len(vec_list) == detected_dim:
                    arr = np.array(vec_list, dtype=np.float32)
                    norm = np.linalg.norm(arr) + 1e-8
                    loaded_cache[pid] = (arr / norm).astype(np.float32)

            self.visual_features_cache = loaded_cache
            self.visual_feature_dim = detected_dim
            self._visual_loaded = True
            logger.info(
                f"[Visual Features] Đã nạp {len(loaded_cache)} vector {self.visual_feature_dim}D vào RAM."
            )
        except Exception as exc:
            logger.error(f"[Visual Features Load Error] {exc}")

        return self.visual_features_cache

    async def _compute_user_visual_profile(
        self,
        user_id: str = "",
        context_product_id: Optional[str] = None,
    ) -> np.ndarray:
        """
        Tính Hồ sơ Thị hiếu Thị giác của Người dùng (User Visual Taste Profile 512D / 48D động):
        - Lấy các sản phẩm mà user_id đã tương tác dương trong lịch sử (hoặc context_product_id).
        - Tính vector trung bình có trọng số (weighted average theo điểm rating tương tác)
          và chuẩn hóa L2-norm để thu được user_visual_vec in R^D.
        """
        v_cache = self._load_visual_features()
        dim = self.visual_feature_dim if self.visual_feature_dim > 0 else 512
        if not v_cache:
            default_v = np.ones(dim, dtype=np.float32)
            return default_v / (np.linalg.norm(default_v) + 1e-8)

        weighted_sum = np.zeros(dim, dtype=np.float32)
        total_weight = 0.0

        # 1. Nếu có sản phẩm ngữ cảnh đang xem, ưu tiên trọng số trực tiếp
        if context_product_id and context_product_id in v_cache:
            weighted_sum += 4.0 * v_cache[context_product_id]
            total_weight += 4.0

        # 2. Nếu có user_id, truy vấn lịch sử tương tác dương
        if user_id:
            try:
                interactions = await recommendation_repository.find_recent_user_interactions(user_id, limit=40)
                for inter in interactions:
                    pid = inter.product_id
                    if pid in v_cache:
                        weight = (
                            float(inter.rating)
                            if (inter.rating and inter.rating > 0)
                            else IMPLICIT_INTERACTION_WEIGHTS.get(inter.interaction_type, 1.5)
                        )
                        weighted_sum += weight * v_cache[pid]
                        total_weight += weight
            except Exception as exc:
                logger.warning(f"[Visual Profile] Interaction lookup warning: {exc}")

            # Fallback sang top sản phẩm dự đoán NCF nếu user chưa có bản ghi trong collection interactions
            if total_weight == 0.0 and self._load_model():
                user_to_index = (self.mappings or {}).get("user_to_index", {})
                if user_id in user_to_index:
                    ncf_preds = self._predict_in_memory_ncf(user_to_index[user_id], [])
                    top_ncf = sorted(ncf_preds.items(), key=lambda x: x[1], reverse=True)[:8]
                    for pid, score in top_ncf:
                        if pid in v_cache:
                            weight = max(0.5, float(score) * 3.0)
                            weighted_sum += weight * v_cache[pid]
                            total_weight += weight

        # 3. Fallback cho khách vãng lai chưa có context_product_id: lấy tổ hợp đại diện đặc trưng
        if total_weight == 0.0:
            sample_keys = list(v_cache.keys())[:10]
            for idx, pid in enumerate(sample_keys):
                weight = max(0.5, 3.0 - idx * 0.25)
                weighted_sum += weight * v_cache[pid]
                total_weight += weight

        norm = np.linalg.norm(weighted_sum) + 1e-8
        return (weighted_sum / norm).astype(np.float32)

    def _compute_visual_similarity(
        self,
        user_visual_vec: Optional[np.ndarray],
        product_id: str,
    ) -> float:
        """Tính độ tương đồng thị giác [0.0, 1.0] giữa hồ sơ người dùng và sản phẩm ứng viên."""
        v_cache = self._load_visual_features()
        return compute_visual_similarity(
            user_visual_vec=user_visual_vec,
            item_vec=v_cache.get(product_id),
            visual_feature_dim=self.visual_feature_dim,
        )

    def _load_model(self, force_reload: bool = False) -> bool:
        """Nạp nóng mô hình NCF và Pre-computed Item Embeddings vào bộ nhớ RAM."""
        if not os.path.exists(self.model_path) or not os.path.exists(self.mappings_path):
            return False

        if self.model is None or self.mappings is None or force_reload:
            try:
                with open(self.mappings_path, "r", encoding="utf-8") as f:
                    new_mappings = json.load(f)

                new_model = NCF(
                    num_users=new_mappings["num_users"],
                    num_items=new_mappings["num_items"],
                    embedding_dim=16,
                    hidden_layers=[32, 16, 8],
                )
                new_model.load_state_dict(
                    torch.load(self.model_path, map_location=torch.device("cpu"), weights_only=True)
                )
                new_model.eval()

                # Tiền tính toán & L2-normalize ma trận Embeddings sản phẩm trong RAM (cộng 1e-8 chống chia 0)
                with torch.no_grad():
                    all_embed_mf = new_model.embedding_item_mf.weight.data
                    all_embed_mlp = new_model.embedding_item_mlp.weight.data
                    raw_embeds = torch.cat([all_embed_mf, all_embed_mlp], dim=-1)
                    new_cached_embeds = torch.nn.functional.normalize(raw_embeds + 1e-8, p=2, dim=1)

                # Swap nguyên tử tránh request đồng thời đọc cặp (mappings mới, model cũ)
                self.mappings, self.model, self.cached_item_embeddings = (
                    new_mappings,
                    new_model,
                    new_cached_embeds,
                )
                return True
            except Exception as exc:
                logger.error(f"[NCF Model Load Error] {exc}")
                return False
        return True

    # --- Quản lý Model & Analytics Delegation ---

    def get_model_info(self) -> Dict[str, Any]:
        return self.trainer.get_model_info()

    def get_evaluation_metrics(self) -> Dict[str, Any]:
        return self.trainer.get_evaluation_metrics()

    def get_training_status(self) -> Dict[str, Any]:
        return self.trainer.get_training_status()

    async def start_background_training(self) -> Dict[str, Any]:
        return await self.trainer.start_background_training()

    async def log_impression(
        self,
        recommended_product_ids: List[str],
        source: str = "homepage",
        user_id: Optional[str] = None,
    ) -> str:
        return await self.analytics.log_impression(recommended_product_ids, source, user_id)

    async def track_click(
        self,
        impression_id: str,
        product_id: str,
        user_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        return await self.analytics.track_click(impression_id, product_id, user_id)

    async def get_online_metrics(self) -> Dict[str, Any]:
        return await self.analytics.get_online_metrics()

    # --- Tiện ích Khử trùng lặp & Giải thích AI (tương thích ngược) ---

    @staticmethod
    def _filter_duplicate_recs(products: List[Product], max_count: int) -> List[Product]:
        return filter_duplicate_recommendations(products, max_count)

    def _ensure_ai_explanation(
        self,
        products: List[Product],
        default_strategy: str = "cold_start",
    ) -> List[Product]:
        return ensure_ai_explanations(products, default_strategy=default_strategy)

    # --- Trích xuất Ngữ cảnh & Inference PyTorch NCF ---

    async def _resolve_user_sport_context(
        self,
        current_product_id: Optional[str],
        sport_type: Optional[str],
        user_id: str,
    ) -> Tuple[Optional[str], Optional[str], List[str], List[str]]:
        """Trích xuất ngữ cảnh xem hiện tại và sở thích thể thao trong hồ sơ người dùng."""
        target_sport = sport_type
        target_type: Optional[str] = None
        target_categories: List[str] = []

        if current_product_id:
            try:
                curr_prod = await recommendation_repository.find_product_by_id(current_product_id)
                if curr_prod:
                    if not target_sport:
                        target_sport = curr_prod.sport_type
                    target_type = curr_prod.product_type
                    target_categories = curr_prod.category or []
            except Exception as exc:
                logger.warning(f"[Recommendation] Context resolution error: {exc}")

        user_interested_sports: List[str] = []
        if user_id:
            try:
                u_obj = await recommendation_repository.find_user_by_id_or_username(user_id)
                if u_obj and u_obj.interested_sports:
                    user_interested_sports = u_obj.interested_sports
                    if not target_sport and user_interested_sports:
                        target_sport = random.choice(user_interested_sports)
            except Exception:
                pass

        return target_sport, target_type, target_categories, user_interested_sports

    def _predict_in_memory_ncf(self, u_idx: int, exclude_ids: List[str]) -> Dict[str, float]:
        """Dự đoán điểm NeuMF in-memory kèm kiểm tra an toàn biên index (Boundary Guard)."""
        if not self.model or not self.mappings:
            return {}

        max_user_id = getattr(self.model, "num_users", 0)
        max_item_id = getattr(self.model, "num_items", 0)

        # Chống lỗi IndexError khi user mới vượt ngoài số user đã train
        if u_idx < 0 or u_idx >= max_user_id:
            logger.info(f"[NCF Guard] User index {u_idx} out of range [0, {max_user_id}). Seamless fallback.")
            return {}

        item_to_index = self.mappings.get("item_to_index", {})
        index_to_item = self.mappings.get("index_to_item", {})

        # Lọc an toàn các item index hợp lệ trong phạm vi model
        valid_pairs = [
            (idx, pid)
            for pid, idx in item_to_index.items()
            if 0 <= idx < max_item_id and pid not in exclude_ids
        ]
        if not valid_pairs:
            return {}

        valid_indices = [idx for idx, _ in valid_pairs]
        u_tensor = torch.tensor([u_idx] * len(valid_indices), dtype=torch.long)
        i_tensor = torch.tensor(valid_indices, dtype=torch.long)

        with torch.no_grad():
            predictions = self.model(u_tensor, i_tensor).squeeze().tolist()
            if isinstance(predictions, float):
                predictions = [predictions]

        return {
            index_to_item[str(idx)]: float(score)
            for (idx, _), score in zip(valid_pairs, predictions)
            if str(idx) in index_to_item
        }

    def _compute_item_embedding_similarities(
        self,
        current_product_id: Optional[str],
        exclude_list: List[str],
    ) -> Dict[str, float]:
        """Tính ma trận độ tương đồng Cosine an toàn với Vector nhúng Item."""
        ncf_similarity_map: Dict[str, float] = {}
        if not self._load_model() or not current_product_id:
            return ncf_similarity_map

        item_to_index = (self.mappings or {}).get("item_to_index", {})
        index_to_item = (self.mappings or {}).get("index_to_item", {})

        if current_product_id not in item_to_index or not self.model:
            return ncf_similarity_map

        try:
            curr_idx = item_to_index[current_product_id]
            max_item_id = getattr(self.model, "num_items", 0)
            if curr_idx < 0 or curr_idx >= max_item_id:
                return ncf_similarity_map

            with torch.no_grad():
                all_embed_mf = self.model.embedding_item_mf.weight.data
                all_embed_mlp = self.model.embedding_item_mlp.weight.data
                all_item_embeds = torch.cat([all_embed_mf, all_embed_mlp], dim=-1)

                curr_tensor = torch.tensor([curr_idx], dtype=torch.long)
                curr_embed = all_item_embeds[curr_tensor]

                # Chuẩn hóa L2 có epsilon cộng 1e-8 chống chia cho 0
                sims = cosine_similarity(curr_embed + 1e-8, all_item_embeds + 1e-8).squeeze().tolist()
                if isinstance(sims, float):
                    sims = [sims]

                for idx, sim in enumerate(sims):
                    pid = index_to_item.get(str(idx))
                    if pid and pid not in exclude_list:
                        ncf_similarity_map[pid] = float(sim)
        except Exception as exc:
            logger.warning(f"[NCF Embedding Sim Error] {exc}")

        return ncf_similarity_map

    def _score_candidate_products(
        self,
        candidate_prods: List[Product],
        item_scores: Dict[str, float],
        target_sport: Optional[str],
        target_type: Optional[str],
        target_categories: List[str],
        user_interested_sports: List[str],
        user_visual_vec: Optional[np.ndarray] = None,
        w_ncf: float = 1.0,
        w_visual: float = 0.35,
        w_context: float = 1.0,
        discovery_mode: bool = False,
    ) -> List[Tuple[float, Product]]:
        """Tính điểm tổng hợp kết hợp điểm NCF 32D, Thị giác 512D, Context Boost và Khám phá Liên bộ môn."""
        return score_hybrid_ncf_candidates(
            candidate_prods=candidate_prods,
            item_scores=item_scores,
            target_sport=target_sport,
            target_type=target_type,
            target_categories=target_categories,
            user_interested_sports=user_interested_sports,
            visual_sim_fn=lambda pid: self._compute_visual_similarity(user_visual_vec, pid),
            visual_feature_dim=self.visual_feature_dim,
            w_ncf=w_ncf,
            w_visual=w_visual,
            w_context=w_context,
            discovery_mode=discovery_mode,
        )

    # --- Pipeline Gợi ý cá nhân hóa chính (Hybrid Context-Aware Recommender) ---

    async def get_recommendations_for_user(
        self,
        user_id: str = "",
        top_k: int = 8,
        current_product_id: Optional[str] = None,
        sport_type: Optional[str] = None,
        w_ncf: float = 1.0,
        w_visual: float = 0.35,
        w_context: float = 1.0,
        discovery_mode: bool = False,
    ) -> List[Product]:
        """
        Hybrid Context-Aware Recommendation Pipeline:
        1. NeuMF In-Memory Inference với Boundary Guard chống KeyError/IndexError
        2. Adaptive Visual 512D Profile & Context Boost (Sport, Category, Rating, Cross-Sport Discovery)
        3. Cold-Start Fallback đa tầng
        4. Khử trùng lặp 3-Tier Deduplication
        """
        model_loaded = self._load_model()
        self._load_visual_features()
        exclude_ids = [current_product_id] if current_product_id else []

        target_sport, target_type, target_categories, user_interested_sports = (
            await self._resolve_user_sport_context(
                current_product_id=current_product_id,
                sport_type=sport_type,
                user_id=user_id,
            )
        )

        user_visual_vec = await self._compute_user_visual_profile(
            user_id=user_id,
            context_product_id=current_product_id,
        )

        is_custom_tuning = (
            abs(w_ncf - 1.0) > 1e-3
            or abs(w_visual - 0.35) > 1e-3
            or abs(w_context - 1.0) > 1e-3
            or discovery_mode
        )

        # 1. Người dùng đã đăng nhập & đã có trong bảng ánh xạ NCF
        user_to_index = (self.mappings or {}).get("user_to_index", {})
        if model_loaded and user_id and user_id in user_to_index:
            try:
                u_idx = user_to_index[user_id]
                item_scores = self._predict_in_memory_ncf(u_idx, exclude_ids)

                if item_scores:
                    candidate_prods = await recommendation_repository.find_active_products_by_ids(
                        list(item_scores.keys())
                    )
                    scored_prods = self._score_candidate_products(
                        candidate_prods=candidate_prods,
                        item_scores=item_scores,
                        target_sport=target_sport,
                        target_type=target_type,
                        target_categories=target_categories,
                        user_interested_sports=user_interested_sports,
                        user_visual_vec=user_visual_vec,
                        w_ncf=w_ncf,
                        w_visual=w_visual,
                        w_context=w_context,
                        discovery_mode=discovery_mode,
                    )

                    if discovery_mode:
                        top_candidates = interleave_discovery_candidates(scored_prods, top_k)
                    else:
                        top_candidates = [p for _, p in scored_prods[: max(top_k * 3, 24)]]

                    if len(top_candidates) >= top_k:
                        if is_custom_tuning:
                            ordered_list = top_candidates
                        else:
                            guaranteed = top_candidates[:2]
                            pool = top_candidates[2:]
                            random.shuffle(pool)
                            ordered_list = guaranteed + pool
                        return self._ensure_ai_explanation(
                            self._filter_duplicate_recs(ordered_list, top_k),
                            default_strategy="hybrid_ncf",
                        )

                    needed = top_k - len(top_candidates)
                    more_recs = await self._get_context_or_cold_start_recommendations(
                        needed * 3,
                        current_product_id=current_product_id,
                        target_sport=target_sport,
                        target_type=target_type,
                        target_categories=target_categories,
                        exclude_ids=exclude_ids + [p.product_id for p in top_candidates],
                        user_visual_vec=user_visual_vec,
                        user_interested_sports=user_interested_sports,
                        w_ncf=w_ncf,
                        w_visual=w_visual,
                        w_context=w_context,
                        discovery_mode=discovery_mode,
                    )
                    top_candidates.extend(more_recs)
                    return self._ensure_ai_explanation(
                        self._filter_duplicate_recs(top_candidates, top_k),
                        default_strategy="hybrid_ncf",
                    )
            except Exception as exc:
                logger.error(f"[NCF Predict Guard] Error predicting for user {user_id}: {exc}. Fallback to cold-start.")

        # 2. Khách vãng lai có ngữ cảnh sản phẩm đang xem hoặc môn thể thao
        if current_product_id or target_sport:
            recs = await self._get_context_or_cold_start_recommendations(
                top_k * 3,
                current_product_id=current_product_id,
                target_sport=target_sport,
                target_type=target_type,
                target_categories=target_categories,
                exclude_ids=exclude_ids,
                user_visual_vec=user_visual_vec,
                user_interested_sports=user_interested_sports,
                w_ncf=w_ncf,
                w_visual=w_visual,
                w_context=w_context,
                discovery_mode=discovery_mode,
            )
            return self._ensure_ai_explanation(
                self._filter_duplicate_recs(recs, top_k),
                default_strategy="cold_start",
            )

        # 3. Khách vãng lai ở Trang Chủ / Trang Gợi Ý: Đề xuất đa dạng kết hợp trọng số dung hợp
        recs = await self._get_diverse_trending_recommendations(
            top_k * 3,
            exclude_ids=exclude_ids,
            user_visual_vec=user_visual_vec,
            user_interested_sports=user_interested_sports,
            w_ncf=w_ncf,
            w_visual=w_visual,
            w_context=w_context,
            discovery_mode=discovery_mode,
            is_custom_tuning=is_custom_tuning,
        )
        return self._ensure_ai_explanation(
            self._filter_duplicate_recs(recs, top_k),
            default_strategy="cold_start",
        )

    async def _get_context_or_cold_start_recommendations(
        self,
        top_k: int,
        current_product_id: Optional[str] = None,
        target_sport: Optional[str] = None,
        target_type: Optional[str] = None,
        target_categories: Optional[List[str]] = None,
        exclude_ids: Optional[List[str]] = None,
        user_visual_vec: Optional[np.ndarray] = None,
        user_interested_sports: Optional[List[str]] = None,
        w_ncf: float = 1.0,
        w_visual: float = 0.35,
        w_context: float = 1.0,
        discovery_mode: bool = False,
    ) -> List[Product]:
        """Gợi ý ngữ cảnh kết hợp độ tương đồng Item Embeddings từ mô hình NCF & Thị giác 512D."""
        exclude_list = list(exclude_ids or [])
        if current_product_id and current_product_id not in exclude_list:
            exclude_list.append(current_product_id)

        if user_visual_vec is None:
            user_visual_vec = await self._compute_user_visual_profile(context_product_id=current_product_id)

        ncf_similarity_map = self._compute_item_embedding_similarities(current_product_id, exclude_list)
        candidates = await recommendation_repository.find_context_candidates(
            target_sport=target_sport,
            exclude_ids=exclude_list,
            top_k=top_k,
            discovery_mode=discovery_mode,
        )

        scored_candidates = score_context_cold_start_candidates(
            candidates=candidates,
            ncf_similarity_map=ncf_similarity_map,
            target_sport=target_sport,
            target_type=target_type,
            target_categories=target_categories,
            user_interested_sports=user_interested_sports,
            visual_sim_fn=lambda pid: self._compute_visual_similarity(user_visual_vec, pid),
            visual_feature_dim=self.visual_feature_dim,
            w_ncf=w_ncf,
            w_visual=w_visual,
            w_context=w_context,
            discovery_mode=discovery_mode,
        )
        top_pool = [p for _, p in scored_candidates[: max(top_k * 3, 16)]]

        return self._ensure_ai_explanation(
            self._filter_duplicate_recs(top_pool, top_k),
            default_strategy="cold_start",
        )

    async def _get_diverse_trending_recommendations(
        self,
        top_k: int,
        exclude_ids: Optional[List[str]] = None,
        user_visual_vec: Optional[np.ndarray] = None,
        user_interested_sports: Optional[List[str]] = None,
        w_ncf: float = 1.0,
        w_visual: float = 0.35,
        w_context: float = 1.0,
        discovery_mode: bool = False,
        is_custom_tuning: bool = False,
    ) -> List[Product]:
        """Đề xuất thịnh hành đa dạng trải rộng qua các môn thể thao chủ đạo kết hợp trọng số dung hợp."""
        exclude_list = list(exclude_ids or [])
        if user_visual_vec is None:
            user_visual_vec = await self._compute_user_visual_profile()

        collected = await recommendation_repository.find_diverse_trending_candidates(
            main_sports=MAIN_TRENDING_SPORTS,
            exclude_ids=exclude_list,
            top_k=top_k,
        )
        scored_collected = score_diverse_trending_candidates(
            collected=collected,
            user_interested_sports=user_interested_sports,
            visual_sim_fn=lambda pid: self._compute_visual_similarity(user_visual_vec, pid),
            visual_feature_dim=self.visual_feature_dim,
            w_ncf=w_ncf,
            w_visual=w_visual,
            w_context=w_context,
            discovery_mode=discovery_mode,
        )

        ordered = [p for _, p in scored_collected]
        if not is_custom_tuning and len(ordered) > 4:
            head = ordered[:3]
            tail = ordered[3 : max(top_k * 2, 16)]
            random.shuffle(tail)
            ordered = head + tail

        return self._ensure_ai_explanation(
            self._filter_duplicate_recs(ordered, top_k),
            default_strategy="cold_start",
        )

    async def _get_popular_fallback(
        self,
        top_k: int = 8,
        exclude_ids: Optional[List[str]] = None,
    ) -> List[Product]:
        """Fallback an toàn khi xảy ra lỗi ngoại lệ bất ngờ."""
        return await self._get_diverse_trending_recommendations(top_k=top_k, exclude_ids=exclude_ids)

    async def get_latent_radar_affinities(
        self,
        user_id: str = "",
        w_ncf: float = 1.0,
        w_visual: float = 0.35,
    ) -> List[Dict[str, Any]]:
        """
        Tính điểm tương thích tiềm ẩn của người dùng đối với cả 8 bộ môn thể thao (sport_type)
        dựa trên trung bình nhóm sản phẩm đầu bảng của từng môn theo 2 chiều:
        ncf_affinity, visual_affinity và combined_affinity (thang 0-100).
        """
        model_loaded = self._load_model()
        self._load_visual_features()
        user_visual_vec = await self._compute_user_visual_profile(user_id=user_id)

        _, _, _, user_interested_sports = await self._resolve_user_sport_context(
            current_product_id=None,
            sport_type=None,
            user_id=user_id,
        )

        user_to_index = (self.mappings or {}).get("user_to_index", {})
        item_scores: Dict[str, float] = {}
        if model_loaded and user_id and user_id in user_to_index:
            item_scores = self._predict_in_memory_ncf(user_to_index[user_id], [])

        all_products = await recommendation_repository.find_all_active_products()
        return build_latent_radar_affinities(
            all_products=all_products,
            item_scores=item_scores,
            interested_sports=user_interested_sports,
            visual_sim_fn=lambda pid: self._compute_visual_similarity(user_visual_vec, pid),
            w_ncf=w_ncf,
            w_visual=w_visual,
        )

    # --- Gợi ý bán kèm tại Giỏ hàng (Basket Cross-sell) ---

    async def get_cross_sell_recommendations(
        self,
        cart_item_ids: List[str],
        top_k: int = 3,
    ) -> List[Product]:
        """Gợi ý cross-sell dựa trên tích ma trận BLAS với Vector nhúng giỏ hàng (bọc giáp chống chia 0)."""
        if not self._load_model() or not cart_item_ids:
            return await self._get_fallback_cross_sell(cart_item_ids, top_k)

        try:
            item_to_index = (self.mappings or {}).get("item_to_index", {})
            index_to_item = (self.mappings or {}).get("index_to_item", {})

            max_items = getattr(self.model, "num_items", 0)
            cart_indices = [
                item_to_index[i_id]
                for i_id in cart_item_ids
                if i_id in item_to_index and 0 <= item_to_index[i_id] < max_items
            ]
            if not cart_indices:
                return await self._get_fallback_cross_sell(cart_item_ids, top_k)

            with torch.no_grad():
                if self.cached_item_embeddings is None and self.model is not None:
                    all_embed_mf = self.model.embedding_item_mf.weight.data
                    all_embed_mlp = self.model.embedding_item_mlp.weight.data
                    self.cached_item_embeddings = torch.nn.functional.normalize(
                        torch.cat([all_embed_mf, all_embed_mlp], dim=-1) + 1e-8,
                        p=2,
                        dim=1,
                    )

                assert self.cached_item_embeddings is not None
                cart_tensor = torch.tensor(cart_indices, dtype=torch.long)
                basket_embed = self.cached_item_embeddings[cart_tensor].mean(dim=0, keepdim=True)
                basket_embed_norm = torch.nn.functional.normalize(basket_embed + 1e-8, p=2, dim=1)

                similarities = torch.mm(basket_embed_norm, self.cached_item_embeddings.t()).squeeze(0)
                similarities[cart_indices] = -1.0

                top_indices = torch.topk(similarities, k=min(top_k * 5, len(similarities))).indices.tolist()

            pid_to_sim = {
                index_to_item[str(idx)]: float(similarities[idx].item())
                for idx in top_indices
                if str(idx) in index_to_item
            }
            prods = await recommendation_repository.find_active_products_by_ids(list(pid_to_sim.keys()))
            attach_cross_sell_explanations(prods, pid_to_sim)

            deduped = self._filter_duplicate_recs(prods, top_k)
            if len(deduped) < top_k:
                needed = top_k - len(deduped)
                fallback = await self._get_fallback_cross_sell(
                    cart_item_ids + [p.product_id for p in deduped],
                    needed,
                )
                deduped.extend(fallback)

            return self._ensure_ai_explanation(
                self._filter_duplicate_recs(deduped, top_k),
                default_strategy="cosine_cross_sell",
            )
        except Exception as exc:
            logger.error(f"[NCF Cross-sell Error] {exc}")
            return await self._get_fallback_cross_sell(cart_item_ids, top_k)

    async def _get_fallback_cross_sell(self, cart_item_ids: List[str], top_k: int) -> List[Product]:
        """Gợi ý bán kèm dự phòng: Phụ kiện thể thao cùng bộ môn."""
        try:
            cart_products = await recommendation_repository.find_products_by_ids(cart_item_ids)
            cart_sports = list({p.sport_type for p in cart_products if p.sport_type})

            accessories = await recommendation_repository.find_cross_sell_accessories(
                exclude_ids=cart_item_ids,
                cart_sports=cart_sports,
                limit=top_k * 5,
            )
            unique_acc = self._filter_duplicate_recs(accessories, top_k)

            all_candidates = list(unique_acc)
            if len(unique_acc) < top_k:
                more_items = await recommendation_repository.find_top_rated_products(
                    exclude_ids=cart_item_ids + [p.product_id for p in unique_acc],
                    limit=top_k * 5,
                )
                all_candidates.extend(more_items)

            attach_fallback_cross_sell_explanations(all_candidates)
            return self._ensure_ai_explanation(
                self._filter_duplicate_recs(all_candidates, top_k),
                default_strategy="cosine_cross_sell",
            )
        except Exception as exc:
            logger.error(f"[Cross-sell Fallback Error] {exc}")
            return []


recommendation_service = RecommendationService()
__all__ = ["RADAR_8_SPORTS", "RecommendationService", "recommendation_service"]
