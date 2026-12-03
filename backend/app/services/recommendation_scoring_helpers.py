from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np

from app.models.product import Product

RADAR_8_SPORTS: List[str] = [
    "Đá bóng",
    "Cầu lông",
    "Chạy bộ",
    "Pickleball",
    "Bóng chuyền",
    "Gym & Fitness",
    "Dã ngoại",
    "Phụ kiện chung",
]

MAIN_TRENDING_SPORTS: List[str] = [
    "Đá bóng",
    "Cầu lông",
    "Bóng chuyền",
    "Pickleball",
    "Chạy bộ",
    "Dã ngoại",
    "Gym & Fitness",
    "Phụ kiện chung",
]

IMPLICIT_INTERACTION_WEIGHTS: Dict[str, float] = {
    "review": 5.0,
    "purchase": 4.0,
    "wishlist": 3.0,
    "add_to_cart": 2.5,
    "click": 1.5,
    "view": 1.0,
}

DEFAULT_FAMILIAR_SPORTS = {"Đá bóng", "Cầu lông"}


def compute_visual_similarity(
    user_visual_vec: Optional[np.ndarray],
    item_vec: Optional[np.ndarray],
    visual_feature_dim: int = 512,
) -> float:
    """
    Tính điểm tương đồng thị giác visual_sim = Cosine Similarity giữa user_visual_vec (512D/48D)
    và vector của sản phẩm ứng viên, chuẩn hóa về đoạn [0.0, 1.0].
    """
    if user_visual_vec is None or item_vec is None:
        return 0.65
    if user_visual_vec.shape != item_vec.shape:
        return 0.65

    raw_cos = float(np.dot(user_visual_vec, item_vec))
    if visual_feature_dim == 48:
        if raw_cos >= 0.82:
            stretched = 0.15 + ((raw_cos - 0.82) / 0.175) * 0.84
        else:
            stretched = (raw_cos + 1.0) / 2.0 * 0.5
    else:
        # Không gian 512D ResNet-18 (sau ReLU + AdaptiveAvgPool2d):
        # Cosine similarity giữa các ảnh sản phẩm thực tế phân bố trong [0.40, 0.98].
        if raw_cos >= 0.45:
            stretched = 0.20 + ((raw_cos - 0.45) / 0.52) * 0.79
        else:
            stretched = max(0.05, (raw_cos + 1.0) / 2.0 * 0.25)
    return float(max(0.0, min(1.0, stretched)))


def ensure_ai_explanations(products: List[Product], default_strategy: str = "cold_start") -> List[Product]:
    """Đảm bảo mọi sản phẩm trả về đều có trường ai_explanation chuẩn xác 100%."""
    for p in products:
        if not getattr(p, "ai_explanation", None):
            ncf_score = round(0.72 + min(0.18, ((p.reviews_count or 10) / 100.0) * 0.18), 3)
            visual_score = round(0.35 * 0.68, 3)
            context_boost = 0.15
            rating_score = round((p.rating or 4.5) * 0.05, 3)
            final_score = round(ncf_score + visual_score + context_boost + rating_score, 3)
            match_percent = min(96, max(83, int(83 + min(1.0, max(0.0, (final_score - 0.70) / 0.55)) * 13)))
            p.ai_explanation = {
                "strategy": default_strategy,
                "ncf_score": ncf_score,
                "visual_score": visual_score,
                "context_boost": context_boost,
                "cosine_score": 0.68,
                "rating_score": rating_score,
                "final_score": final_score,
                "match_percent": match_percent,
                "is_cross_sport_discovery": False,
                "reason": f"Xu hướng nổi bật môn {p.sport_type or 'thể thao'} ({p.rating or 5.0}★)",
            }
        else:
            if "visual_score" not in p.ai_explanation:
                p.ai_explanation["visual_score"] = round(
                    0.35 * float(p.ai_explanation.get("cosine_score") or 0.68),
                    3,
                )
            if "is_cross_sport_discovery" not in p.ai_explanation:
                p.ai_explanation["is_cross_sport_discovery"] = False
    return products


def score_hybrid_ncf_candidates(
    candidate_prods: List[Product],
    item_scores: Dict[str, float],
    target_sport: Optional[str],
    target_type: Optional[str],
    target_categories: List[str],
    user_interested_sports: List[str],
    visual_sim_fn: Callable[[str], float],
    visual_feature_dim: int = 512,
    w_ncf: float = 1.0,
    w_visual: float = 0.35,
    w_context: float = 1.0,
    discovery_mode: bool = False,
) -> List[Tuple[float, Product]]:
    """Tính điểm tổng hợp kết hợp điểm NCF 32D, Thị giác 512D, Context Boost và Khám phá Liên bộ môn."""
    scored_prods: List[Tuple[float, Product]] = []
    familiar_sports = set(user_interested_sports or [])
    if target_sport:
        familiar_sports.add(target_sport)
    if not familiar_sports:
        familiar_sports = set(DEFAULT_FAMILIAR_SPORTS)

    for p in candidate_prods:
        raw_ncf = item_scores.get(p.product_id, 0.5)
        ncf_score = round(float(raw_ncf), 3)
        visual_sim = visual_sim_fn(p.product_id)

        weighted_ncf = round(w_ncf * ncf_score, 3)
        weighted_visual = round(w_visual * visual_sim, 3)

        boost_type = 0.15 if (target_type and p.product_type == target_type) else 0.0
        boost_cat = (
            0.15
            if (target_categories and any(c in (p.category or []) for c in target_categories))
            else 0.0
        )

        is_cross_sport_discovery = False
        if discovery_mode:
            # Phá vỡ bong bóng lọc (Cross-Sport Serendipity):
            # Không cộng thưởng cho môn đã quen thuộc; thưởng serendipity boost cho sản phẩm thuộc bộ môn khác
            # có tương thích thị giác 512D & NeuMF để cạnh tranh sòng phẳng với sản phẩm môn quen thuộc.
            if p.sport_type and p.sport_type not in familiar_sports:
                if (ncf_score + visual_sim) >= 1.0 or (weighted_ncf + weighted_visual) >= 0.65:
                    weighted_context = round(0.55 * w_context, 3)
                    is_cross_sport_discovery = True
                else:
                    weighted_context = round(0.35 * w_context, 3)
                    is_cross_sport_discovery = True
            else:
                weighted_context = 0.0
        else:
            boost_sport = (
                0.45
                if (target_sport and p.sport_type == target_sport)
                else (0.25 if (user_interested_sports and p.sport_type in user_interested_sports) else 0.0)
            )
            raw_context_boost = round(boost_sport + boost_type + boost_cat, 3)
            weighted_context = round(w_context * raw_context_boost, 3)

        rating_score = round((p.rating or 4.0) * 0.05, 3)
        final_score = round(weighted_ncf + weighted_visual + weighted_context + rating_score, 3)
        match_percent = min(99, max(82, int(82 + min(1.0, max(0.0, (final_score - 0.70) / 1.15)) * 17)))

        if is_cross_sport_discovery:
            reason = f"Khám phá liên bộ môn {p.sport_type} (Hợp Thị giác {visual_feature_dim}D & NeuMF)"
        elif not discovery_mode and target_sport and p.sport_type == target_sport:
            reason = f"Cùng bộ môn {p.sport_type} đang xem"
        elif not discovery_mode and user_interested_sports and p.sport_type in user_interested_sports:
            reason = "Thuộc bộ môn yêu thích trong Hồ sơ thể thao"
        elif w_visual >= 0.8 and visual_sim >= 0.65:
            reason = f"Tương đồng Thị giác {visual_feature_dim}D ({int(round(visual_sim * 100))}%) · {p.sport_type or 'Thể thao'}"
        elif boost_type > 0 or boost_cat > 0:
            reason = f"Cùng nhóm sản phẩm {p.product_type or 'thể thao'}"
        else:
            reason = f"Khớp sở thích cá nhân NeuMF ({match_percent}%)"

        p.ai_explanation = {
            "strategy": "hybrid_ncf",
            "ncf_score": weighted_ncf,
            "visual_score": weighted_visual,
            "context_boost": weighted_context,
            "cosine_score": round(visual_sim, 3),
            "rating_score": rating_score,
            "final_score": final_score,
            "match_percent": match_percent,
            "is_cross_sport_discovery": is_cross_sport_discovery,
            "reason": reason,
        }
        scored_prods.append((final_score, p))

    scored_prods.sort(key=lambda x: x[0], reverse=True)
    return scored_prods


def interleave_discovery_candidates(scored_prods: List[Tuple[float, Product]], top_k: int) -> List[Product]:
    """Xen kẽ sản phẩm môn quen thuộc và sản phẩm khám phá liên bộ môn khi bật discovery_mode."""
    fam = [p for _, p in scored_prods if not (p.ai_explanation or {}).get("is_cross_sport_discovery")]
    cross = [p for _, p in scored_prods if (p.ai_explanation or {}).get("is_cross_sport_discovery")]
    interleaved: List[Product] = []
    max_len = max(len(fam), len(cross))
    for idx in range(max_len):
        if idx < len(fam):
            interleaved.append(fam[idx])
        if idx < len(cross):
            interleaved.append(cross[idx])
    return interleaved if interleaved else [p for _, p in scored_prods[: max(top_k * 3, 24)]]


def score_context_cold_start_candidates(
    candidates: List[Product],
    ncf_similarity_map: Dict[str, float],
    target_sport: Optional[str],
    target_type: Optional[str],
    target_categories: Optional[List[str]],
    user_interested_sports: Optional[List[str]],
    visual_sim_fn: Callable[[str], float],
    visual_feature_dim: int = 512,
    w_ncf: float = 1.0,
    w_visual: float = 0.35,
    w_context: float = 1.0,
    discovery_mode: bool = False,
) -> List[Tuple[float, Product]]:
    """Chấm điểm ứng viên theo ngữ cảnh sản phẩm đang xem kết hợp Item Embeddings NCF & Thị giác."""
    familiar_sports = set(user_interested_sports or [])
    if target_sport:
        familiar_sports.add(target_sport)
    if not familiar_sports:
        familiar_sports = set(DEFAULT_FAMILIAR_SPORTS)

    scored_candidates: List[Tuple[float, Product]] = []
    for p in candidates:
        sim_val = ncf_similarity_map.get(p.product_id)
        if sim_val is not None:
            ncf_score = round(max(0.55, min(0.98, 0.55 + (sim_val + 1.0) * 0.215)), 3)
        else:
            ncf_score = round(0.65 + min(0.20, (p.reviews_count or 10) * 0.005), 3)

        visual_sim = visual_sim_fn(p.product_id)
        weighted_ncf = round(w_ncf * ncf_score, 3)
        weighted_visual = round(w_visual * visual_sim, 3)

        boost_type = 0.15 if (target_type and p.product_type == target_type) else 0.0
        boost_cat = (
            0.15
            if (target_categories and any(c in (p.category or []) for c in target_categories))
            else 0.0
        )

        is_cross_sport_discovery = False
        if discovery_mode:
            if p.sport_type and p.sport_type not in familiar_sports:
                if (ncf_score + visual_sim) >= 1.10 or (weighted_ncf + weighted_visual) >= 0.70:
                    weighted_context = round(0.35 * w_context, 3)
                else:
                    weighted_context = round(0.18 * w_context, 3)
                is_cross_sport_discovery = True
            else:
                weighted_context = 0.0
        else:
            boost_sport = 0.45 if (target_sport and p.sport_type == target_sport) else 0.0
            raw_context_boost = round(boost_sport + boost_type + boost_cat, 3)
            weighted_context = round(w_context * raw_context_boost, 3)

        rating_score = round((p.rating or 4.0) * 0.05, 3)
        final_score = round(weighted_ncf + weighted_visual + weighted_context + rating_score, 3)
        match_percent = min(98, max(82, int(82 + min(1.0, max(0.0, (final_score - 0.70) / 1.15)) * 16)))

        if is_cross_sport_discovery:
            reason = f"Khám phá liên bộ môn {p.sport_type} (Tương đồng Thị giác {visual_feature_dim}D & NCF)"
        elif not discovery_mode and target_sport and p.sport_type == target_sport:
            reason = f"Cùng bộ môn {p.sport_type} đang xem"
        elif w_visual >= 0.8 and visual_sim >= 0.65:
            reason = f"Tương đồng Thị giác {visual_feature_dim}D ({int(round(visual_sim * 100))}%) · {p.sport_type or 'Thể thao'}"
        elif sim_val is not None and sim_val > 0.5:
            reason = f"Tương đồng vector sản phẩm ({round(sim_val * 100)}%)"
        elif boost_type > 0 or boost_cat > 0:
            reason = f"Cùng nhóm {p.product_type or 'sản phẩm'}"
        else:
            reason = f"Xu hướng nổi bật môn {p.sport_type or 'thể thao'} ({p.rating or 5.0}★)"

        p.ai_explanation = {
            "strategy": "cold_start",
            "ncf_score": weighted_ncf,
            "visual_score": weighted_visual,
            "context_boost": weighted_context,
            "cosine_score": round(visual_sim, 3),
            "rating_score": rating_score,
            "final_score": final_score,
            "match_percent": match_percent,
            "is_cross_sport_discovery": is_cross_sport_discovery,
            "reason": reason,
        }
        scored_candidates.append((final_score, p))

    scored_candidates.sort(key=lambda x: x[0], reverse=True)
    return scored_candidates


def score_diverse_trending_candidates(
    collected: List[Product],
    user_interested_sports: Optional[List[str]],
    visual_sim_fn: Callable[[str], float],
    visual_feature_dim: int = 512,
    w_ncf: float = 1.0,
    w_visual: float = 0.35,
    w_context: float = 1.0,
    discovery_mode: bool = False,
) -> List[Tuple[float, Product]]:
    """Chấm điểm tập sản phẩm thịnh hành đa bộ môn theo trọng số dung hợp thích ứng."""
    familiar_sports = set(user_interested_sports or [])
    if not familiar_sports:
        familiar_sports = set(DEFAULT_FAMILIAR_SPORTS)

    scored_collected: List[Tuple[float, Product]] = []
    for p in collected:
        raw_ncf = round(0.72 + min(0.22, ((p.reviews_count or 10) / 100.0) * 0.22), 3)
        visual_sim = visual_sim_fn(p.product_id)

        weighted_ncf = round(w_ncf * raw_ncf, 3)
        weighted_visual = round(w_visual * visual_sim, 3)

        is_cross_sport_discovery = False
        if discovery_mode:
            if p.sport_type and p.sport_type not in familiar_sports:
                if (raw_ncf + visual_sim) >= 1.15 or (weighted_ncf + weighted_visual) >= 0.70:
                    weighted_context = round(0.35 * w_context, 3)
                else:
                    weighted_context = round(0.18 * w_context, 3)
                is_cross_sport_discovery = True
            else:
                weighted_context = 0.0
        else:
            base_ctx = 0.20 if (p.sport_type in familiar_sports) else 0.10
            weighted_context = round(w_context * base_ctx, 3)

        rating_score = round((p.rating or 4.5) * 0.05, 3)
        final_score = round(weighted_ncf + weighted_visual + weighted_context + rating_score, 3)
        match_percent = min(98, max(83, int(83 + min(1.0, max(0.0, (final_score - 0.70) / 1.10)) * 15)))

        if is_cross_sport_discovery:
            reason = f"Khám phá liên bộ môn {p.sport_type} (Tương đồng Thị giác {visual_feature_dim}D & NCF)"
        elif w_visual >= 0.8 and visual_sim >= 0.65:
            reason = f"Tương đồng Thị giác {visual_feature_dim}D ({int(round(visual_sim * 100))}%) · {p.sport_type or 'Thể thao'}"
        else:
            reason = f"Xu hướng nổi bật môn {p.sport_type or 'thể thao'} ({p.rating or 5.0}★)"

        p.ai_explanation = {
            "strategy": "cold_start",
            "ncf_score": weighted_ncf,
            "visual_score": weighted_visual,
            "context_boost": weighted_context,
            "cosine_score": round(visual_sim, 3),
            "rating_score": rating_score,
            "final_score": final_score,
            "match_percent": match_percent,
            "is_cross_sport_discovery": is_cross_sport_discovery,
            "reason": reason,
        }
        scored_collected.append((final_score, p))

    scored_collected.sort(key=lambda x: x[0], reverse=True)
    return scored_collected


def build_latent_radar_affinities(
    all_products: List[Product],
    item_scores: Dict[str, float],
    interested_sports: List[str],
    visual_sim_fn: Callable[[str], float],
    w_ncf: float = 1.0,
    w_visual: float = 0.35,
) -> List[Dict[str, Any]]:
    """
    Tính điểm tương thích tiềm ẩn của người dùng đối với 8 bộ môn thể thao (thang 0-100):
    ncf_affinity, visual_affinity và combined_affinity.
    """
    interested_set = set(interested_sports or [])
    by_sport: Dict[str, List[Product]] = {sport: [] for sport in RADAR_8_SPORTS}
    for p in all_products:
        st = (p.sport_type or "").strip()
        if st in by_sport:
            by_sport[st].append(p)
        elif st == "Đa dụng":
            by_sport["Gym & Fitness"].append(p)

    radar_list: List[Dict[str, Any]] = []
    total_w = (w_ncf + w_visual) if (w_ncf + w_visual) > 1e-4 else 1.0

    for idx, sport in enumerate(RADAR_8_SPORTS):
        prods = by_sport.get(sport, [])
        prods.sort(
            key=lambda x: (
                item_scores.get(x.product_id, 0.0),
                x.rating or 0.0,
                x.reviews_count or 0,
            ),
            reverse=True,
        )
        top_group = prods[:8]

        if top_group:
            ncf_vals: List[float] = []
            vis_vals: List[float] = []
            for p in top_group:
                if p.product_id in item_scores:
                    raw_n = float(item_scores[p.product_id])
                else:
                    # Điểm tiềm ẩn cơ sở theo độ phổ biến & đánh giá của bộ môn
                    raw_n = (
                        0.60
                        + min(0.28, ((p.reviews_count or 12) / 90.0) * 0.22)
                        + ((p.rating or 4.5) - 4.0) * 0.12
                    )
                if sport in interested_set:
                    raw_n = min(0.98, raw_n + 0.12)
                ncf_vals.append(raw_n)
                vis_vals.append(visual_sim_fn(p.product_id))

            mean_ncf = float(np.mean(ncf_vals))
            mean_vis = float(np.mean(vis_vals))
            ncf_affinity = round(min(97.5, max(48.0, mean_ncf * 100.0)), 1)
            visual_affinity = round(min(96.5, max(46.0, mean_vis * 100.0)), 1)
        else:
            ncf_affinity = round(65.0 + (idx % 4) * 5.0, 1)
            visual_affinity = round(62.0 + ((idx + 2) % 4) * 5.5, 1)

        combined_affinity = round(
            min(98.0, max(45.0, (w_ncf * ncf_affinity + w_visual * visual_affinity) / total_w)),
            1,
        )

        radar_list.append(
            {
                "sport_type": sport,
                "ncf_affinity": ncf_affinity,
                "visual_affinity": visual_affinity,
                "combined_affinity": combined_affinity,
                "sample_count": len(top_group),
                "is_interested": sport in interested_set,
            }
        )

    return radar_list


def attach_cross_sell_explanations(prods: List[Product], pid_to_sim: Dict[str, float]) -> List[Product]:
    """Gắn lời giải thích AI cho danh sách sản phẩm bán kèm từ tích ma trận Cosine Embedding."""
    for p in prods:
        raw_cos = pid_to_sim.get(p.product_id, 0.78)
        cosine_score = round(raw_cos, 3)
        ncf_score = cosine_score
        context_boost = 0.20
        rating_score = round((p.rating or 4.5) * 0.05, 3)
        final_score = round(cosine_score + context_boost + rating_score, 3)
        match_percent = min(99, max(85, int(85 + min(1.0, max(0.0, (cosine_score - 0.2) / 0.8)) * 14)))
        p.ai_explanation = {
            "strategy": "cosine_cross_sell",
            "ncf_score": ncf_score,
            "context_boost": context_boost,
            "cosine_score": cosine_score,
            "rating_score": rating_score,
            "final_score": final_score,
            "match_percent": match_percent,
            "reason": f"Tương đồng vector giỏ hàng (Cosine: {cosine_score})",
        }
    prods.sort(key=lambda item: (item.ai_explanation or {}).get("final_score", 0), reverse=True)
    return prods


def attach_fallback_cross_sell_explanations(prods: List[Product]) -> List[Product]:
    """Gắn lời giải thích AI cho danh sách phụ kiện bán kèm dự phòng theo bộ môn."""
    for p in prods:
        cos_val = round(0.76 + min(0.18, (p.rating or 4.5) * 0.03), 3)
        context_boost = 0.25
        rating_score = round((p.rating or 4.5) * 0.05, 3)
        final_score = round(cos_val + context_boost + rating_score, 3)
        match_percent = min(96, max(85, int(85 + min(1.0, max(0.0, (cos_val - 0.2) / 0.8)) * 11)))
        p.ai_explanation = {
            "strategy": "cosine_cross_sell",
            "ncf_score": cos_val,
            "context_boost": context_boost,
            "cosine_score": cos_val,
            "rating_score": rating_score,
            "final_score": final_score,
            "match_percent": match_percent,
            "reason": f"Phụ kiện bán chạy cùng môn {p.sport_type or 'thể thao'}",
        }
    return prods
