"""
Script đồng bộ trường `rating` và `reviews_count` cho toàn bộ sản phẩm trong MongoDB
dựa trên dữ liệu đánh giá thực tế từ collection `reviews` (chỉ tính các đánh giá không bị ẩn).

Quy tắc đồng bộ:
- Nếu sản phẩm có ít nhất 1 đánh giá hợp lệ trong `reviews`:
  + `reviews_count` = tổng số đánh giá thực tế
  + `rating` = điểm trung bình làm tròn 1 chữ số thập phân (VD: 4.7)
- Nếu sản phẩm chưa có đánh giá nào (`count == 0`):
  + `reviews_count` = 0
  + `rating` = 0.0
"""

import sys
from collections import defaultdict
from datetime import datetime, timezone
from typing import Dict, List

import pymongo

if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if sys.stderr and hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

MONGO_URI = "mongodb://localhost:27017"
DB_NAME = "ncf_recommender_db"


def main() -> None:
    print("=" * 78)
    print("  ĐỒNG BỘ RATING & REVIEWS_COUNT TỪ COLLECTION `reviews` -> `products`")
    print("=" * 78)

    client = pymongo.MongoClient(MONGO_URI)
    db = client[DB_NAME]

    # 1. Gom nhóm đánh giá thực tế (bỏ qua đánh giá đã bị admin ẩn `is_hidden: True`)
    ratings_by_pid: Dict[str, List[float]] = defaultdict(list)
    total_active_reviews = 0
    for rev in db.reviews.find({"is_hidden": {"$ne": True}}, {"product_id": 1, "rating": 1}):
        pid = rev.get("product_id")
        val = rev.get("rating")
        if pid and val is not None:
            try:
                num_rating = float(val)
                if 1.0 <= num_rating <= 5.0:
                    ratings_by_pid[str(pid)].append(num_rating)
                    total_active_reviews += 1
            except (TypeError, ValueError):
                continue

    print(f"Tổng đánh giá hợp lệ trong `reviews`: {total_active_reviews} (trên {len(ratings_by_pid)} sản phẩm)")

    # 2. Duyệt qua toàn bộ sản phẩm trong collection `products` và đối chiếu
    products = list(db.products.find({}, {"_id": 1, "product_id": 1, "name": 1, "rating": 1, "reviews_count": 1}))
    total_products = len(products)
    with_reviews_count = 0
    without_reviews_count = 0
    fixed_contradictions = 0
    modified_docs = 0

    now = datetime.now(timezone.utc)
    bulk_ops = []

    for prod in products:
        pid = str(prod.get("product_id") or "")
        old_rating = prod.get("rating")
        old_count = prod.get("reviews_count")
        rev_list = ratings_by_pid.get(pid, [])

        if rev_list:
            new_count = len(rev_list)
            new_rating = round(sum(rev_list) / new_count, 1)
            with_reviews_count += 1
        else:
            new_count = 0
            new_rating = 0.0
            without_reviews_count += 1
            if (old_rating or 0.0) > 0.0:
                fixed_contradictions += 1

        if old_rating != new_rating or old_count != new_count:
            bulk_ops.append(
                pymongo.UpdateOne(
                    {"_id": prod["_id"]},
                    {
                        "$set": {
                            "rating": new_rating,
                            "reviews_count": new_count,
                            "updated_at": now,
                        }
                    },
                )
            )
            modified_docs += 1

    if bulk_ops:
        res = db.products.bulk_write(bulk_ops, ordered=False)
        print(f"Đã thực thi bulk_write: matched={res.matched_count}, modified={res.modified_count}")
    else:
        print("Tất cả sản phẩm đã đồng bộ sẵn, không có bản ghi nào cần cập nhật.")

    # 3. Kiểm chứng tính nhất quán tuyệt đối sau đồng bộ
    inconsistent_zero = db.products.count_documents({
        "$or": [
            {"reviews_count": {"$lte": 0}, "rating": {"$ne": 0.0}},
            {"reviews_count": None, "rating": {"$ne": 0.0}},
        ]
    })

    print("-" * 78)
    print(f"Tổng sản phẩm đã duyệt                : {total_products}")
    print(f"Sản phẩm có đánh giá thực tế (> 0)    : {with_reviews_count}")
    print(f"Sản phẩm chưa có đánh giá (0.0 / 0)   : {without_reviews_count}")
    print(f"Sản phẩm mâu thuẫn đã được xử lý      : {fixed_contradictions}")
    print(f"Tổng bản ghi thay đổi trong DB        : {modified_docs}")
    print(f"Kiểm chứng mâu thuẫn còn lại          : {inconsistent_zero}")
    print("=" * 78)

    if inconsistent_zero != 0:
        sys.exit(1)


if __name__ == "__main__":
    main()

