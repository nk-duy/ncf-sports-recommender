import asyncio
import json
import logging
import os
import time
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
import torch

from app.models.product import Product
from app.services.recommendation_service import recommendation_service
from app.core.rec_utils import filter_duplicate_recommendations
from app.ml.visual_encoder import (
    VISUAL_FEATURE_DIM,
    _resize_preserve_aspect,
    coerce_to_pil_image,
    crop_to_foreground,
    detect_white_background_mask,
    encode_image_pil,
    warm_load_visual_encoder,
)

logger = logging.getLogger(__name__)

VISUAL_FEATURES_PATH = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "ml",
    "saved_models",
    "visual_features.json"
)


def extract_visual_features_48d(img_input: Any) -> np.ndarray:
    """
    Bộ trích xuất 48 chiều dự phòng (HSV/RGB + Sobel 3 vùng không gian trên vật thể trung tâm)
    kèm tự động cắt bỏ và giảm tối đa trọng số pixel nền trắng/xám nhạt (R>235, G>235, B>235).
    """
    pil_img = coerce_to_pil_image(img_input)
    cropped, orig_fg_ratio, _ = crop_to_foreground(pil_img)

    # Đưa ảnh vật thể đã cắt gọn về kích thước chuẩn 64x64 giữ nguyên tỷ lệ khung hình gốc
    img = _resize_preserve_aspect(cropped, target_size=64)
    arr_u8 = np.asarray(img, dtype=np.uint8)
    arr = arr_u8.astype(np.float32) / 255.0  # (64, 64, 3)

    is_white_bg, is_light_gray_bg = detect_white_background_mask(arr_u8)
    fg_bool = ~(is_white_bg | is_light_gray_bg)

    if orig_fg_ratio < 0.015 or not np.any(fg_bool):
        blank_vec = np.zeros(48, dtype=np.float32)
        blank_vec[-1] = 1.0
        return blank_vec

    # Ưu tiên mạnh vùng vật thể ở trung tâm và triệt tiêu nền trắng (0.002)
    weights = np.full((64, 64), fill_value=0.20 / (64 * 64 - 40 * 40), dtype=np.float32)
    weights[12:52, 12:52] = 0.80 / (40.0 * 40.0)
    weights[is_light_gray_bg] *= 0.03
    weights[is_white_bg] *= 0.002
    weights = weights / (np.sum(weights) + 1e-8)

    regions_and_weights = [
        (arr[12:52, 12:52, :], weights[12:52, 12:52], fg_bool[12:52, 12:52]),
        (arr[0:32, :, :], weights[0:32, :], fg_bool[0:32, :]),
        (arr[32:64, :, :], weights[32:64, :], fg_bool[32:64, :]),
    ]

    features: List[float] = []
    for r, w_sub, z_fg in regions_and_weights:
        w_norm = w_sub / (np.sum(w_sub) + 1e-8)

        mean_rgb = np.sum(r * w_norm[:, :, None], axis=(0, 1))
        var_rgb = np.sum(((r - mean_rgb) ** 2) * w_norm[:, :, None], axis=(0, 1))
        std_rgb = np.sqrt(np.maximum(var_rgb, 0.0))

        # Độ sáng & biên cạnh Sobel chỉ tập trung vào vật thể chính
        gray = 0.299 * r[:, :, 0] + 0.587 * r[:, :, 1] + 0.114 * r[:, :, 2]
        mean_lum = float(np.sum(gray * w_norm))
        std_lum = float(np.sqrt(np.maximum(np.sum(((gray - mean_lum) ** 2) * w_norm), 0.0)))

        gx = np.diff(gray, axis=1)
        gy = np.diff(gray, axis=0)
        fg_e = z_fg[:-1, :-1]
        mag = np.sqrt(gx[:-1, :] ** 2 + gy[:, :-1] ** 2)

        if np.any(fg_e):
            gx_fg = gx[:-1, :][fg_e]
            gy_fg = gy[:, :-1][fg_e]
            mag_fg = mag[fg_e]
            mean_abs_gx = float(np.mean(np.abs(gx_fg)))
            std_gx = float(np.std(gx_fg))
            mean_abs_gy = float(np.mean(np.abs(gy_fg)))
            std_gy = float(np.std(gy_fg))
            mean_mag = float(np.mean(mag_fg))
            std_mag = float(np.std(mag_fg))
            max_mag = float(np.max(mag_fg))
            p75_mag = float(np.percentile(mag_fg, 75))
        else:
            mean_abs_gx = std_gx = mean_abs_gy = std_gy = 0.0
            mean_mag = std_mag = max_mag = p75_mag = 0.0

        zone_feats = [
            float(mean_rgb[0]), float(mean_rgb[1]), float(mean_rgb[2]),
            float(std_rgb[0]), float(std_rgb[1]), float(std_rgb[2]),
            mean_lum, std_lum,
            mean_abs_gx, std_gx,
            mean_abs_gy, std_gy,
            mean_mag, std_mag, max_mag, p75_mag
        ]
        features.extend(zone_feats)

    feat_vec = np.array(features, dtype=np.float32)
    norm = np.linalg.norm(feat_vec) + 1e-8
    return (feat_vec / norm).astype(np.float32)


def extract_visual_features(img_input: Any, target_dim: int = VISUAL_FEATURE_DIM) -> np.ndarray:
    """
    Trích xuất vector đặc trưng thị giác chuẩn hóa L2:
    - Tự động phát hiện và loại bỏ/giảm tối đa trọng số nền trắng/xám nhạt (R>235, G>235, B>235)
      để tập trung vào đặc trưng màu sắc (HSV/RGB Histogram & Moments) và biên cạnh Sobel của vật thể trung tâm.
    - Mặc định (512D): Sử dụng bộ mã hóa 512D (encode_image_pil).
    - Tương thích ngược (48D): Tự động chuyển về Sobel-RGB 48D đã khử nền trắng nếu kho đặc trưng đang dùng bản backup 48D.
    """
    if target_dim == 48:
        return extract_visual_features_48d(img_input)
    pil_img = coerce_to_pil_image(img_input)
    vec = encode_image_pil(pil_img)
    if target_dim > 0 and vec.shape[0] != target_dim:
        if vec.shape[0] > target_dim:
            vec = vec[:target_dim]
        else:
            vec = np.pad(vec, (0, target_dim - vec.shape[0]))
        vec = (vec / (np.linalg.norm(vec) + 1e-8)).astype(np.float32)
    return vec


class VisualSearchService:
    def __init__(self):
        self._product_features_cache: Dict[str, np.ndarray] = {}
        self._feature_matrix: Optional[np.ndarray] = None
        self._feature_pids: List[str] = []
        self._feature_dim: int = VISUAL_FEATURE_DIM
        self._loaded_from_disk: bool = False
        self._features_mtime: float = 0.0
        self._blank_white_ref: Optional[np.ndarray] = None
        self._neutral_gray_ref: Optional[np.ndarray] = None

    @property
    def feature_dim(self) -> int:
        return self._feature_dim

    def _ensure_blank_refs(self) -> None:
        """Tạo chữ ký tham chiếu cho ảnh nền trắng toàn phần và ảnh xám mặc định để loại trừ khi suy luận bộ môn."""
        if self._blank_white_ref is None or self._blank_white_ref.shape[0] != self._feature_dim:
            white_img = Image.new("RGB", (64, 64), color=(255, 255, 255))
            self._blank_white_ref = extract_visual_features(white_img, target_dim=self._feature_dim)
            neutral_img = Image.new("RGB", (64, 64), color=(128, 128, 128))
            self._neutral_gray_ref = extract_visual_features(neutral_img, target_dim=self._feature_dim)

    def _is_blank_or_white_vector(self, vec: np.ndarray) -> bool:
        """Kiểm tra xem vector đặc trưng có thuộc ảnh nền trắng toàn phần / ảnh lỗi dự phòng không."""
        self._ensure_blank_refs()
        if vec.shape[0] != self._feature_dim:
            return True
        if self._blank_white_ref is not None and float(np.dot(vec, self._blank_white_ref)) > 0.90:
            return True
        if self._neutral_gray_ref is not None and float(np.dot(vec, self._neutral_gray_ref)) > 0.97:
            return True
        # Kiểm tra chữ ký ảnh nền trắng toàn phần (chỉ phần tử cuối = 1.0)
        if float(vec[-1]) > 0.95:
            return True
        return False

    def load_visual_features(self) -> int:
        """Nạp nóng mô hình trích xuất 512D và ma trận vector đặc trưng (N x D) từ đĩa lên RAM"""
        warm_load_visual_encoder()
        if not os.path.exists(VISUAL_FEATURES_PATH):
            logger.warning(f"[VisualSearch] Không tìm thấy file {VISUAL_FEATURES_PATH}.")
            return 0
        try:
            with open(VISUAL_FEATURES_PATH, "r", encoding="utf-8") as f:
                raw_map = json.load(f)

            detected_dim: Optional[int] = None
            for vec_list in raw_map.values():
                if isinstance(vec_list, list) and len(vec_list) > 0:
                    detected_dim = len(vec_list)
                    break

            if not detected_dim:
                return 0

            loaded_cache: Dict[str, np.ndarray] = {}
            pids: List[str] = []
            rows: List[np.ndarray] = []

            for pid, vec_list in raw_map.items():
                if isinstance(vec_list, list) and len(vec_list) == detected_dim:
                    arr = np.array(vec_list, dtype=np.float32)
                    norm = float(np.linalg.norm(arr)) + 1e-8
                    normed = (arr / norm).astype(np.float32)
                    loaded_cache[pid] = normed
                    pids.append(pid)
                    rows.append(normed)

            self._product_features_cache = loaded_cache
            self._feature_pids = pids
            self._feature_dim = detected_dim
            self._feature_matrix = np.vstack(rows).astype(np.float32) if rows else None
            self._loaded_from_disk = True
            self._features_mtime = os.path.getmtime(VISUAL_FEATURES_PATH)
            self._blank_white_ref = None
            self._ensure_blank_refs()
            logger.info(
                f"[VisualSearch] Đã nạp nóng ma trận {len(loaded_cache)}x{detected_dim}D vào RAM."
            )
            return len(loaded_cache)
        except Exception as e:
            logger.error(f"[VisualSearch] Lỗi khi đọc {VISUAL_FEATURES_PATH}: {e}")
            return 0

    def get_product_visual_features(self, product: Product) -> np.ndarray:
        """Lấy hoặc trích xuất thực tế vector đặc trưng thị giác (512D/48D động) từ ảnh sản phẩm"""
        if not self._loaded_from_disk and not self._product_features_cache:
            self.load_visual_features()

        pid = product.product_id
        if pid in self._product_features_cache:
            return self._product_features_cache[pid]

        img_url = (product.image_url or "").strip()
        if not img_url and product.images:
            img_url = (product.images[0] or "").strip()

        feat_vec: Optional[np.ndarray] = None
        if img_url:
            try:
                if img_url.startswith("data:image/"):
                    feat_vec = extract_visual_features(img_url, target_dim=self._feature_dim)
                elif img_url.startswith("/uploads/") or img_url.startswith("uploads/"):
                    local_path = img_url.lstrip("/")
                    if os.path.exists(local_path):
                        with open(local_path, "rb") as f:
                            feat_vec = extract_visual_features(f.read(), target_dim=self._feature_dim)
                elif img_url.startswith("http://") or img_url.startswith("https://"):
                    req = urllib.request.Request(img_url, headers={"User-Agent": "Mozilla/5.0"})
                    with urllib.request.urlopen(req, timeout=6.0) as resp:
                        feat_vec = extract_visual_features(resp.read(), target_dim=self._feature_dim)
            except Exception as e:
                logger.warning(f"[VisualSearch] Không thể tải ảnh sản phẩm {pid} ({img_url}): {e}")

        if feat_vec is None:
            neutral_img = Image.new("RGB", (64, 64), color=(128, 128, 128))
            feat_vec = extract_visual_features(neutral_img, target_dim=self._feature_dim)

        self._product_features_cache[pid] = feat_vec
        return feat_vec

    async def aget_product_visual_features(self, product: Product) -> np.ndarray:
        """Phiên bản non-blocking chạy trích xuất ảnh mới trên worker thread nếu chưa có trong RAM cache"""
        if not self._loaded_from_disk and not self._product_features_cache:
            self.load_visual_features()
        pid = product.product_id
        if pid in self._product_features_cache:
            return self._product_features_cache[pid]
        return await asyncio.to_thread(self.get_product_visual_features, product)

    @staticmethod
    def _classify_semantic_group(product: Product) -> str:
        """Phân loại nhóm ngữ nghĩa chính của sản phẩm: giay, quan_ao, vot, bong, vo_phukien, leu_trai, tui_balo, khac"""
        name = (product.name or "").lower()
        ptype = (product.product_type or "").lower()
        sub_cat = (getattr(product, "sub_category", "") or "").lower()
        cat = " ".join(product.category or []).lower()
        combined = f"{name} {ptype} {sub_cat} {cat}"

        # Ưu tiên phân tách rõ quả bóng thi đấu vs lưới/cột/phụ kiện cùng sub_category "Quả Bóng Chuyền"
        if any(k in name for k in ["giày", "dép", "shoe", "sneaker", "boot"]):
            return "giay"
        if any(k in name for k in ["vớ", "tất", "sock"]):
            return "vo_phukien"
        if any(k in name for k in ["băng bảo vệ", "kneepad", "knee", "găng tay", "bọc ống đồng", "mũ", "nón", "bình nước", "đồng hồ"]):
            return "vo_phukien"
        if any(k in name for k in ["lưới", "net", "antenna", "scorebook", "pump", "bơm", "boundary", "spectrum", "tournament flex", "spiker flex", "triball", "portable swimming", "colossal"]):
            return "thiet_bi_san"
        if any(k in name for k in ["áo", "quần", "jacket", "shirt", "short", "jersey", "bộ đồ"]):
            return "quan_ao"
        if any(k in name for k in ["vợt", "racket", "paddle", "ống cầu lông", "shuttlecock"]):
            return "vot"
        if any(k in name for k in ["quả bóng", "ball", "mikasa", "molten", "tachikara", "spalding", "wilson"]):
            if not any(k in name for k in ["net", "lưới", "bơm", "pump", "túi", "bag", "cart", "holder"]):
                return "bong"
        if any(k in combined for k in ["lều", "cắm trại", "camping", "thảm yoga"]):
            return "leu_trai"
        if any(k in combined for k in ["balo", "túi", "bag"]):
            return "tui_balo"
        if any(k in combined for k in ["giày", "dép"]):
            return "giay"
        if any(k in combined for k in ["vợt"]):
            return "vot"
        if any(k in combined for k in ["bóng"]):
            return "bong"
        return "khac"

    @staticmethod
    def _detect_sport_hint(filename: Optional[str], sport_hint: Optional[str]) -> Optional[str]:
        """Tự động suy luận môn thể thao từ tên tệp hoặc gợi ý truyền vào"""
        if sport_hint and sport_hint.strip():
            return sport_hint.strip()

        if not filename:
            return None

        import re
        fn = re.sub(r'[-_./\\]+', ' ', filename.lower()).strip()
        if any(k in fn for k in ["bong chuyen", "bóng chuyền", "chuyen", "volleyball", "mikasa", "molten"]):
            return "Bóng chuyền"
        if any(k in fn for k in ["cau long", "cầu lông", "badminton", "vot cau long"]):
            return "Cầu lông"
        if any(k in fn for k in ["da bong", "đá bóng", "bong da", "bóng đá", "football", "soccer", "giay da", "san co"]):
            return "Đá bóng"
        if any(k in fn for k in ["chay bo", "chạy bộ", "running", "chay", "marathon"]):
            return "Chạy bộ"
        if any(k in fn for k in ["pickle", "pickleball", "padel"]):
            return "Pickleball"
        if any(k in fn for k in ["da ngoai", "dã ngoại", "outdoor", "leu", "camping", "cam trai"]):
            return "Dã ngoại"
        if any(k in fn for k in ["gym", "fitness", "dumbbell", "yoga", "ta tay", "tap ta", "ta don"]):
            return "Gym & Fitness"
        if any(k in fn for k in ["phu kien", "tat vo", "gang tay", "balo", "binh nuoc"]):
            return "Phụ kiện chung"

        return None

    async def search_by_visual_features(
        self,
        image_base64: Optional[str] = None,
        reference_product_id: Optional[str] = None,
        sport_type: Optional[str] = None,
        filename: Optional[str] = None,
        top_k: int = 8
    ) -> Dict[str, Any]:
        """
        Tìm kiếm & gợi ý sản phẩm kết hợp tự nhiên:
        1. Vector đặc trưng thị giác 512 chiều cân bằng 50% Hình thái/Sobel HOG - 50% Màu sắc (giữ tỷ lệ khung hình gốc, khử nền trắng)
        2. Vector nhúng 32 chiều mô hình NCF (embedding_item_mf 16D + embedding_item_mlp 16D)
        3. Khi KHÔNG truyền bộ lọc `sport_type`, xếp hạng trực tiếp toàn bộ kho sản phẩm bằng công thức lai tự nhiên:
           `0.7 * Sim_visual + 0.3 * Sim_NCF` (bỏ qua ảnh rỗng/nền trắng toàn phần, không tự suy luận ép môn).
        4. Khử trùng lặp qua filter_duplicate_recommendations
        """
        start_time = time.perf_counter()
        explicit_sport = sport_type.strip() if (sport_type and sport_type.strip()) else None

        # 1. Trích xuất hoặc lấy vector thị giác truy vấn (động 512D/48D)
        disk_mtime = os.path.getmtime(VISUAL_FEATURES_PATH) if os.path.exists(VISUAL_FEATURES_PATH) else 0.0
        if (not self._loaded_from_disk and not self._product_features_cache) or (disk_mtime > self._features_mtime):
            self.load_visual_features()

        query_visual_feat: Optional[np.ndarray] = None
        ref_product: Optional[Product] = None

        if reference_product_id:
            ref_product = await Product.find_one({"product_id": reference_product_id})
            if ref_product:
                if not explicit_sport and ref_product.sport_type:
                    explicit_sport = ref_product.sport_type.strip()
                query_visual_feat = await self.aget_product_visual_features(ref_product)
            elif reference_product_id in self._product_features_cache:
                query_visual_feat = self._product_features_cache[reference_product_id]

        if image_base64 and image_base64.strip():
            try:
                # Chạy encode_image_pil trên worker thread qua asyncio.to_thread để không block FastAPI event loop
                query_visual_feat = await asyncio.to_thread(
                    extract_visual_features, image_base64, self._feature_dim
                )
            except Exception as e:
                logger.warning(f"[VisualSearch] Lỗi trích xuất ảnh base64: {e}. Sử dụng vector thay thế.")

        # Nếu không có ảnh hay mẫu tham chiếu, tạo vector chuẩn hóa theo đúng số chiều động
        if query_visual_feat is None:
            default_vec = np.ones(self._feature_dim, dtype=np.float32)
            query_visual_feat = default_vec / (np.linalg.norm(default_vec) + 1e-8)

        # 2. Chuẩn bị không gian vector nhúng NCF 32 chiều
        recommendation_service._load_model()
        item_to_index: Dict[str, int] = {}
        cached_embeds: Optional[torch.Tensor] = None
        if recommendation_service.mappings and recommendation_service.cached_item_embeddings is not None:
            item_to_index = recommendation_service.mappings.get("item_to_index", {})
            cached_embeds = recommendation_service.cached_item_embeddings

        # 3. Quét TOÀN BỘ kho sản phẩm đang hoạt động trong MongoDB
        exclude_ids = [reference_product_id] if reference_product_id else []
        base_query: Dict[str, Any] = {
            "is_active": {"$ne": False},
            "is_hidden": {"$ne": True},
            "is_deleted": {"$ne": True}
        }
        if exclude_ids:
            base_query["product_id"] = {"$nin": exclude_ids}

        candidate_products: List[Product] = await Product.find(base_query).to_list()
        if not candidate_products:
            return {
                "products": [],
                "metadata": {
                    "feature_dim": self._feature_dim,
                    "ncf_dim": 32,
                    "latency_ms": round((time.perf_counter() - start_time) * 1000, 2),
                    "total_matched": 0,
                    "sport_type": explicit_sport,
                },
            }

        # 4. Tính điểm Sim_visual thuần túy cho toàn bộ ứng viên & loại bỏ ảnh rỗng/nền trắng toàn phần
        valid_candidates: List[Tuple[float, Product]] = []
        vis_sim_by_pid: Dict[str, float] = {}

        for p in candidate_products:
            p_feat = await self.aget_product_visual_features(p)
            if self._is_blank_or_white_vector(p_feat):
                continue
            raw_vis_sim = float(np.dot(query_visual_feat, p_feat))
            vis_sim_by_pid[p.product_id] = raw_vis_sim
            valid_candidates.append((raw_vis_sim, p))

        valid_candidates.sort(key=lambda x: x[0], reverse=True)
        top3_visual = valid_candidates[:3]

        # 5. Xác định vector NCF 32D tham chiếu (Pivot) từ sản phẩm tham chiếu hoặc khớp thị giác #1 tự nhiên
        ref_ncf_tensor: Optional[torch.Tensor] = None
        if reference_product_id and reference_product_id in item_to_index and cached_embeds is not None:
            ref_idx = item_to_index[reference_product_id]
            if 0 <= ref_idx < cached_embeds.shape[0]:
                ref_ncf_tensor = cached_embeds[ref_idx]

        if ref_ncf_tensor is None and valid_candidates and cached_embeds is not None:
            pivot_product = valid_candidates[0][1]
            if explicit_sport:
                exp_lower = explicit_sport.lower()
                for _, cand_p in valid_candidates:
                    if (cand_p.sport_type or "").strip().lower() == exp_lower:
                        pivot_product = cand_p
                        break
            if pivot_product.product_id in item_to_index:
                pivot_idx = item_to_index[pivot_product.product_id]
                if 0 <= pivot_idx < cached_embeds.shape[0]:
                    ref_ncf_tensor = cached_embeds[pivot_idx]

        # 6. Xếp hạng trực tiếp toàn bộ kho sản phẩm theo công thức lai tự nhiên: 0.7 * Sim_visual + 0.3 * Sim_NCF
        target_sport_lower = explicit_sport.lower() if explicit_sport else ""
        scored_candidates: List[Tuple[float, Product]] = []

        for raw_vis_sim, p in valid_candidates:
            norm_vis_sim = max(0.0, min(1.0, raw_vis_sim if raw_vis_sim >= 0.0 else (raw_vis_sim + 1.0) * 0.25))

            # Tương đồng không gian vector NCF 32D
            ncf_sim = 0.0
            if ref_ncf_tensor is not None and cached_embeds is not None and p.product_id in item_to_index:
                cand_idx = item_to_index[p.product_id]
                if 0 <= cand_idx < cached_embeds.shape[0]:
                    cand_ncf_tensor = cached_embeds[cand_idx]
                    ncf_sim = float(torch.nn.functional.cosine_similarity(
                        ref_ncf_tensor.unsqueeze(0), cand_ncf_tensor.unsqueeze(0)
                    ).item())
            norm_ncf_sim = max(0.0, min(1.0, (ncf_sim + 1.0) / 2.0))

            # Công thức lai tự nhiên 70% Thị giác + 30% NCF 32D
            fused_sim = 0.70 * norm_vis_sim + 0.30 * norm_ncf_sim

            # Chỉ cộng thưởng bộ môn khi người dùng CHỦ ĐỘNG truyền tham số lọc `sport_type` (hoặc chọn mẫu theo môn)
            p_sport = (p.sport_type or "").strip().lower()
            is_same_sport = bool(target_sport_lower and p_sport == target_sport_lower)
            sport_boost = 0.20 if is_same_sport else 0.0

            final_score = round(fused_sim + sport_boost, 4)

            if is_same_sport:
                reason = f"Tương đồng hình thái & màu sắc cùng bộ môn {p.sport_type} (Visual 512D + NCF 32D)"
            else:
                reason = "Tương đồng hình thái, biên cạnh Sobel & màu sắc kết hợp NCF 32D"

            p.ai_explanation = {
                "strategy": "visual_ncf_fusion",
                "cosine_score": round(fused_sim, 3),
                "ncf_score": round(norm_ncf_sim, 3),
                "visual_score": round(norm_vis_sim, 3),
                "context_boost": round(sport_boost, 3),
                "rating_score": 0.0,
                "final_score": final_score,
                "match_percent": 96,
                "is_cross_sport_discovery": bool(target_sport_lower and not is_same_sport),
                "reason": reason
            }
            scored_candidates.append((final_score, p))

        # Sắp xếp theo tổng điểm giảm dần
        scored_candidates.sort(key=lambda x: x[0], reverse=True)
        sorted_products = [item[1] for item in scored_candidates]

        # 7. Lọc khử trùng lặp qua filter_duplicate_recommendations (Invariant bắt buộc)
        final_products = filter_duplicate_recommendations(sorted_products, max_count=top_k)

        # 8. Chuẩn hóa điểm phần trăm tương đồng phân hóa giảm dần tự nhiên theo thứ hạng và khoảng cách thực tế
        base_top = 96
        prev_pct = base_top + 1
        top_final_score = final_products[0].ai_explanation["final_score"] if final_products else 1.0

        for idx, p in enumerate(final_products):
            if idx == 0:
                pct = base_top
            else:
                curr_score = p.ai_explanation.get("final_score", 0.0)
                score_gap = max(0.0, top_final_score - curr_score)
                step = 3 + int(round(score_gap * 4.0))
                pct = min(prev_pct - 1, max(72, prev_pct - step))
            prev_pct = pct
            p.ai_explanation["match_percent"] = pct
            p.ai_explanation["cosine_score"] = round(pct / 100.0, 3)

        latency_ms = round((time.perf_counter() - start_time) * 1000, 2)
        logger.info(
            f"[VisualSearch] Hoàn tất: {len(final_products)} sản phẩm | "
            f"Sport Filter: {explicit_sport or 'Không lọc (Tự nhiên 0.7V + 0.3NCF)'} | Độ trễ: {latency_ms}ms"
        )

        return {
            "products": final_products,
            "metadata": {
                "feature_dim": self._feature_dim,
                "ncf_dim": 32,
                "latency_ms": latency_ms,
                "total_matched": len(final_products),
                "sport_type": explicit_sport,
                "top3_visual_matches": [
                    {
                        "product_id": prod.product_id,
                        "name": prod.name,
                        "sport_type": prod.sport_type,
                        "sim_visual": round(sim_val, 4),
                    }
                    for sim_val, prod in top3_visual
                ],
            }
        }

    async def search_by_image(
        self,
        image_base64: Optional[str] = None,
        reference_product_id: Optional[str] = None,
        sport_type: Optional[str] = None,
        filename: Optional[str] = None,
        top_k: int = 8
    ) -> Dict[str, Any]:
        """Alias cho search_by_visual_features phục vụ các caller gọi theo tên search_by_image."""
        return await self.search_by_visual_features(
            image_base64=image_base64,
            reference_product_id=reference_product_id,
            sport_type=sport_type,
            filename=filename,
            top_k=top_k,
        )


visual_search_service = VisualSearchService()
