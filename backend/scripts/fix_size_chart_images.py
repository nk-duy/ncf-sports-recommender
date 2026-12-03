"""
Script kiểm tra và sửa lỗi dữ liệu ảnh đại diện (image_url / main_image) và ảnh phụ (images / sub_images)
bị lấy nhầm ảnh Bảng quy đổi Size (Size Chart), hướng dẫn sử dụng (User Manual), ảnh placeholder
"Image Coming Soon", hoặc URL bị lỗi HTTP 404 trong MongoDB (ncf_recommender_db.products).

Quy tắc ưu tiên:
1. Ưu tiên chọn ảnh sản phẩm thật (đã kiểm chứng HTTP 200) từ danh sách `images` hiện có hoặc `amazon_extracted_cache.json`.
2. Loại bỏ toàn bộ URL ảnh Size Chart / hỏng khỏi mảng `images` (và đồng bộ `main_image`/`sub_images` nếu có).
3. Nếu sản phẩm chỉ có duy nhất ảnh Size Chart / hỏng, thay bằng URL ảnh sản phẩm thể thao sạch (Unsplash đã kiểm chứng HTTP 200)
   tương ứng đúng loại sản phẩm.
"""

import io
import json
import os
import sys
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

import httpx
import numpy as np
import pymongo
from PIL import Image

if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if sys.stderr and hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

MONGO_URI = "mongodb://localhost:27017"
DB_NAME = "ncf_recommender_db"
AMAZON_CACHE_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "data_cache",
    "amazon_extracted_cache.json",
)

# Danh sách các sản phẩm đã kiểm chứng trực quan bị lấy nhầm ảnh Size Chart / User Manual / Placeholder / Diagram
# Giá trị là danh sách ảnh sản phẩm thật ưu tiên từ sub_images (nếu None thì dùng ảnh sạch theo danh mục)
CONFIRMED_SIZE_CHART_FIXES: Dict[str, Dict[str, object]] = {
    # --- Nhóm Vớ chạy bộ & Vớ thể thao bị nhầm bảng Size Chart (được báo cáo trực tiếp) ---
    "B000G7VB64": {
        "reason": "Ảnh Fox River Sock-to-Shoe Size Chart -> chuyển sang ảnh vớ thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/31HJLHq-2ZL.jpg",
        ],
        "fallback_pool": "socks",
    },
    "B0009MZVF8": {
        "reason": "Ảnh Thorlos Sock Size Chart (chỉ có 1 ảnh) -> thay bằng ảnh vớ chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "socks",
    },
    "B0009MZVN0": {
        "reason": "Ảnh Thorlos Sock Size Chart -> chuyển sang ảnh vớ thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/41sWM2SDlaL.jpg",
        ],
        "fallback_pool": "socks",
    },
    "B000G7Y4G8": {
        "reason": "Ảnh Thorlos Size Chart -> chuyển sang ảnh vớ thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/41QhOkXherL.jpg",
        ],
        "fallback_pool": "socks",
    },
    "B0002ZIE5Q": {
        "reason": "Ảnh Thorlos Size Chart -> chuyển sang ảnh vớ đen thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/41Tazxl3xeL.jpg",
        ],
        "fallback_pool": "socks",
    },
    "B0009NERH0": {
        "reason": "Ảnh Thorlos Sock Size Chart (chỉ có 1 ảnh) -> thay bằng ảnh vớ chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "socks",
    },
    "B000AFBTB4": {
        "reason": "Ảnh Thorlo Sizing Chart (chỉ có 1 ảnh) -> thay bằng ảnh vớ chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "socks",
    },
    "B000F78Y4W": {
        "reason": "Ảnh Balega Sizing Chart -> chuyển sang ảnh vớ Balega 2500x2500 trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/91ZbO%2B2r0jL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/915FVG-sFfL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/91nC5786flL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/91gyefSbrgL.jpg",
        ],
        "fallback_pool": "socks",
    },
    # --- Nhóm Bóng chuyền bị nhầm Size Chart / Image Coming Soon ---
    "B0000CA8UW": {
        "reason": "Ảnh Mizuno Kneepad Sizing Chart -> thay bằng ảnh bảo vệ gối bóng chuyền sạch",
        "preferred": [],
        "fallback_url": "https://images-na.ssl-images-amazon.com/images/I/41hJw9-tkDL.jpg",
        "fallback_pool": "volleyball",
    },
    "B000LH3YZU": {
        "reason": "Ảnh bảng Size Chart xanh lá -> thay bằng ảnh bảo vệ gối ASICS sạch",
        "preferred": [],
        "fallback_url": "https://images-na.ssl-images-amazon.com/images/I/41AqrXnNRRL.jpg",
        "fallback_pool": "volleyball",
    },
    "B00099YJLS": {
        "reason": "Ảnh placeholder 'Image Coming Soon' -> thay bằng ảnh bóng chuyền sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "volleyball",
    },
    "616300079X": {
        "reason": "Ảnh sai chủ đề (không phải quả bóng chuyền) -> thay bằng ảnh quả bóng chuyền thi đấu sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1592656094267-764a45160876?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "volleyball",
    },
    # --- Nhóm Phụ kiện / Trang phục / Gym bị nhầm Size Chart / Manual / Spec Table ---
    "B000BTK1UO": {
        "reason": "Ảnh Performance Headgear Sizing Chart -> chuyển sang ảnh mũ bảo vệ thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/51WBVksYQ0L.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/51Yjs1QS%2BBL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/51Ok-cKxMTL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/51UVN-HWPQL.jpg",
        ],
        "fallback_pool": "fitness_acc",
    },
    "6042354264": {
        "reason": "Ảnh Sanguine MMA Size/Größe Chart -> chuyển sang ảnh quần short MMA thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/51xfZTn3ftL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/41EhrtjV5ZL.jpg",
        ],
        "fallback_pool": "apparel",
    },
    "B0000534W2": {
        "reason": "Ảnh Body Height / Suggested Ball Size Chart -> chuyển sang ảnh bóng tập TheraBand trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/41oZBkhseeL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/410HJvI0mYL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/41D15kgqRNL.jpg",
        ],
        "fallback_pool": "fitness_acc",
    },
    "B00025ZASU": {
        "reason": "Ảnh bảng thông số kích thước bình nước -> chuyển sang ảnh bình thật trong sub_images",
        "preferred": [
            "https://images-na.ssl-images-amazon.com/images/I/31%2BHNfSWJuL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/31vfc1Rl8XL.jpg",
            "https://images-na.ssl-images-amazon.com/images/I/31qcm5xeYEL.jpg",
        ],
        "fallback_pool": "fitness_acc",
    },
    "B000068V0T": {
        "reason": "Ảnh icon 'User Manual' -> thay bằng ảnh thiết bị theo dõi chạy bộ/thể thao sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1576243345690-4e4b79b63288?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "fitness_acc",
    },
    "B000YF5YKC": {
        "reason": "Ảnh Gloves Sizing Charts -> thay bằng ảnh phụ kiện chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1556906781-9a412961c28c?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "fitness_acc",
    },
    "B0000ATWDL": {
        "reason": "Ảnh sơ đồ minh họa 'VARY INTENSITY' -> thay bằng ảnh tạ tập gym sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "fitness_acc",
    },
    "B000VAFL1C": {
        "reason": "Ảnh bảng Size Chart nền đen (XS-XL) -> thay bằng ảnh trang phục chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "apparel",
    },
    "B000VKHSM2": {
        "reason": "Ảnh bảng Size Chart nền đen (XS-XXL) -> thay bằng ảnh trang phục chạy bộ sạch",
        "preferred": [],
        "fallback_url": "https://images.unsplash.com/photo-1581655353564-df123a1eb820?auto=format&fit=crop&w=800&q=80",
        "fallback_pool": "apparel",
    },
}

# Các sản phẩm có URL gốc bị HTTP 404 (được phát hiện khi quét toàn bộ catalog)
BROKEN_404_PIDS = [
    "B000G5DI0I",
    "B0000DZGAO",
    "B0001MAQGK",
    "B000783NW2",
    "B000AI2R1W",
    "B000G41518",
    "B000RP193A",
    "B000UO5VBO",
    "B000X36IOG",
]

CLEAN_FALLBACK_POOLS: Dict[str, List[str]] = {
    "socks": [
        "https://images.unsplash.com/photo-1586350977771-b3b0abd50c82?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1607522370275-f14206abe5d3?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1608256246200-53e635b5b65f?auto=format&fit=crop&w=800&q=80",
    ],
    "apparel": [
        "https://images.unsplash.com/photo-1562157873-818bc0726f68?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1576566588028-4147f3842f27?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1523381294911-8d3cead13475?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1538805060514-97d9cc17730c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1476480862126-209bfaa8edc8?auto=format&fit=crop&w=800&q=80",
    ],
    "fitness_acc": [
        "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1583454110551-21f2fa2afe61?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1599058945522-28d584b6f0ff?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=800&q=80",
    ],
    "volleyball": [
        "https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1592656094267-764a45160876?auto=format&fit=crop&w=800&q=80",
    ],
}


def verify_url_alive(http: httpx.Client, url: str) -> Tuple[bool, Optional[Image.Image]]:
    """Kiểm tra URL ảnh còn sống (HTTP 200) và mở được bằng PIL (có retry chống nghẽn mạng tạm thời)."""
    for _ in range(3):
        try:
            resp = http.get(url, timeout=10.0, follow_redirects=True)
            if resp.status_code == 200 and resp.content:
                img = Image.open(io.BytesIO(resp.content)).convert("RGB")
                if img.size[0] >= 80 and img.size[1] >= 80:
                    return True, img
        except Exception:
            continue
    return False, None


def looks_like_size_chart(img: Image.Image) -> bool:
    """Bộ kiểm tra heuristic nhanh để không chọn nhầm sub_image cũng là Size Chart."""
    arr = np.asarray(img.resize((128, 128), Image.Resampling.BILINEAR), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_white = (r > 235) & (g > 235) & (b > 235)
    white_ratio = float(np.mean(is_white))
    gray = 0.299 * r + 0.587 * g + 0.114 * b
    row_line = float(np.mean((np.std(gray, axis=1) < 25) & (np.mean(gray, axis=1) < 220)))
    gx = np.abs(np.diff(gray, axis=1))
    gy = np.abs(np.diff(gray, axis=0))
    sharp = float(np.mean(gx > 40) + np.mean(gy > 40))
    return (row_line >= 0.10 and sharp >= 0.10) or (white_ratio > 0.78 and sharp > 0.12 and row_line > 0.04)


def main() -> None:
    print("=" * 80)
    print("  KIỂM TRA & SỬA LỖI ẢNH SIZE CHART / ẢNH HỎNG TRONG MONGODB")
    print("=" * 80)

    client = pymongo.MongoClient(MONGO_URI)
    db = client[DB_NAME]

    amz_cache: Dict[str, dict] = {}
    if os.path.exists(AMAZON_CACHE_PATH):
        with open(AMAZON_CACHE_PATH, "r", encoding="utf-8") as f:
            amz_cache = json.load(f)

    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
    updated_count = 0
    pool_cursors: Dict[str, int] = {k: 0 for k in CLEAN_FALLBACK_POOLS}

    def next_pool_url(pool_name: str) -> str:
        pool = CLEAN_FALLBACK_POOLS.get(pool_name, CLEAN_FALLBACK_POOLS["fitness_acc"])
        idx = pool_cursors.get(pool_name, 0)
        pool_cursors[pool_name] = idx + 1
        return pool[idx % len(pool)]

    with httpx.Client(headers=headers, verify=False) as http:
        # 1. Xử lý toàn bộ các sản phẩm bị nhầm Size Chart / Placeholder đã xác nhận
        for pid, cfg in CONFIRMED_SIZE_CHART_FIXES.items():
            doc = db.products.find_one({"product_id": pid})
            if not doc:
                print(f"[SKIP] Không tìm thấy {pid} trong DB.")
                continue

            old_url = (doc.get("image_url") or "").strip()
            preferred: List[str] = list(cfg.get("preferred") or [])  # type: ignore[arg-type]
            alive_clean: List[str] = []

            for cand_url in preferred:
                ok, _ = verify_url_alive(http, cand_url)
                if ok:
                    alive_clean.append(cand_url)

            if alive_clean:
                new_main = alive_clean[0]
                new_images = alive_clean
            else:
                fb_url = str(cfg.get("fallback_url") or "") or next_pool_url(str(cfg.get("fallback_pool") or "fitness_acc"))
                ok, _ = verify_url_alive(http, fb_url)
                if not ok:
                    fb_url = next_pool_url(str(cfg.get("fallback_pool") or "fitness_acc"))
                new_main = fb_url
                new_images = [fb_url]

            update_fields: Dict[str, object] = {
                "image_url": new_main,
                "images": new_images,
                "updated_at": datetime.now(timezone.utc),
            }
            if "main_image" in doc:
                update_fields["main_image"] = new_main
            if "sub_images" in doc:
                update_fields["sub_images"] = new_images

            db.products.update_one({"_id": doc["_id"]}, {"$set": update_fields})
            updated_count += 1
            print(f"[FIXED CHART] {pid} | {doc.get('name')}")
            print(f"    Lý do : {cfg['reason']}")
            print(f"    Cũ    : {old_url}")
            print(f"    Mới   : {new_main} (tổng {len(new_images)} ảnh phụ sạch)")

        # 2. Xử lý các sản phẩm có URL gốc bị HTTP 404
        for pid in BROKEN_404_PIDS:
            doc = db.products.find_one({"product_id": pid})
            if not doc:
                continue
            old_url = (doc.get("image_url") or "").strip()
            ok_main, _ = verify_url_alive(http, old_url)
            if ok_main:
                continue

            # Thử tìm ảnh còn sống và không phải size chart trong sub_images hoặc amazon_extracted_cache
            candidates: List[str] = []
            for u in list(doc.get("images") or []) + list((amz_cache.get(pid) or {}).get("highRes") or []):
                u = (u or "").strip()
                if u and u != old_url and u not in candidates:
                    candidates.append(u)

            alive_subs: List[str] = []
            for u in candidates[:6]:
                ok, im = verify_url_alive(http, u)
                if ok and im is not None and not looks_like_size_chart(im):
                    alive_subs.append(u)

            if alive_subs:
                new_main = alive_subs[0]
                new_images = alive_subs[:4]
                src_note = "khôi phục từ sub_images còn sống"
            else:
                pool_name = "apparel" if (doc.get("product_type") == "Quần áo" or "quần áo" in (doc.get("name") or "").lower()) else "fitness_acc"
                new_main = next_pool_url(pool_name)
                new_images = [new_main]
                src_note = f"thay bằng ảnh sạch từ pool '{pool_name}'"

            update_fields = {
                "image_url": new_main,
                "images": new_images,
                "updated_at": datetime.now(timezone.utc),
            }
            if "main_image" in doc:
                update_fields["main_image"] = new_main
            if "sub_images" in doc:
                update_fields["sub_images"] = new_images

            db.products.update_one({"_id": doc["_id"]}, {"$set": update_fields})
            updated_count += 1
            print(f"[FIXED 404] {pid} | {doc.get('name')} ({src_note})")
            print(f"    Cũ    : {old_url}")
            print(f"    Mới   : {new_main}")

    print("=" * 80)
    print(f"HOÀN TẤT: Đã cập nhật ảnh sạch cho {updated_count} sản phẩm trong MongoDB.")
    print("Bước tiếp theo: Chạy `extract_product_visual_features.py` để đồng bộ `visual_features.json`.")


if __name__ == "__main__":
    main()
