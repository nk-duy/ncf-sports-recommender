"""
Script migration độc lập & an toàn cho collection `products` (KADY Sports):
1. Cập nhật `import_price` cho các sản phẩm cũ chưa có trường này (hoặc đang là None/0 khi price > 0):
   - Mặc định bằng 70% giá bán `price`, làm tròn đẹp tới bội số 1.000 VNĐ (nếu price >= 10.000 VNĐ).
2. Bổ sung trường `is_active: True` cho các sản phẩm cũ chưa có trường này.
3. Bổ sung trường `edit_history: []` cho các sản phẩm cũ chưa có trường này.

CAM KẾT AN TOÀN:
- Tuyệt đối KHÔNG xóa, KHÔNG reset dữ liệu sản phẩm.
- KHÔNG đụng tới collection `interactions`, `orders`, `reviews`, hay các file model AI.
- An toàn khi chạy lặp lại nhiều lần (idempotent): bỏ qua các sản phẩm đã có đủ dữ liệu.

Cách chạy:
  cd backend
  .\\venv\\Scripts\\python.exe scripts/migrate_product_admin_fields.py --dry-run
  .\\venv\\Scripts\\python.exe scripts/migrate_product_admin_fields.py
"""

import argparse
import os
import sys
from pathlib import Path
from typing import Any, Dict

import pymongo

if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if sys.stderr and hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")


def load_mongo_config() -> tuple[str, str]:
    """Đọc cấu hình MongoDB từ biến môi trường hoặc file backend/.env (không phụ thuộc FastAPI)."""
    mongo_uri = os.getenv("MONGODB_URI")
    db_name = os.getenv("MONGODB_DB_NAME")

    env_path = Path(__file__).resolve().parent.parent / ".env"
    if (not mongo_uri or not db_name) and env_path.exists():
        try:
            for raw_line in env_path.read_text(encoding="utf-8").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, val = line.split("=", 1)
                key = key.strip()
                val = val.strip().strip('"').strip("'")
                if key == "MONGODB_URI" and not mongo_uri:
                    mongo_uri = val
                elif key == "MONGODB_DB_NAME" and not db_name:
                    db_name = val
        except Exception as exc:
            print(f"[Cảnh báo] Không đọc được {env_path}: {exc}")

    return (
        mongo_uri or "mongodb://localhost:27017",
        db_name or "ncf_recommender_db",
    )


def calc_default_import_price(price: float, ratio: float = 0.7) -> float:
    """Tính giá nhập mặc định bằng `ratio` (70%) giá bán và làm tròn đẹp tới bội số 1.000 VNĐ."""
    if price <= 0:
        return 0.0
    raw = price * ratio
    if price >= 10000:
        rounded = round(raw / 1000.0) * 1000.0
        # Đảm bảo giá nhập sau làm tròn không vượt quá giá bán
        if rounded >= price:
            rounded = max(0.0, (int(raw // 1000) * 1000.0))
        return float(rounded)
    return float(round(raw))


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Migration an toàn bổ sung import_price, is_active và edit_history cho products."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Chạy thử và in thống kê, KHÔNG ghi thay đổi vào MongoDB.",
    )
    parser.add_argument(
        "--ratio",
        type=float,
        default=0.7,
        help="Tỷ lệ giá nhập mặc định so với giá bán (mặc định: 0.7 = 70%%).",
    )
    args = parser.parse_args()

    if not (0.0 < args.ratio < 1.0):
        print("[Lỗi] Tham số --ratio phải nằm trong khoảng (0, 1), ví dụ 0.7.")
        sys.exit(1)

    mongo_uri, db_name = load_mongo_config()

    print("=" * 80)
    print("  MIGRATION SẢN PHẨM ADMIN: import_price / is_active / edit_history")
    print("=" * 80)
    print(f"MongoDB URI : {mongo_uri}")
    print(f"Database    : {db_name}")
    print(f"Tỷ lệ giá   : {int(round(args.ratio * 100))}% giá bán (làm tròn 1.000 VNĐ)")
    print(f"Chế độ      : {'DRY-RUN (chỉ mô phỏng)' if args.dry_run else 'THỰC THI (ghi vào MongoDB)'}")
    print("-" * 80)

    client = pymongo.MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
    try:
        client.admin.command("ping")
    except Exception as exc:
        print(f"[LỖI] Không thể kết nối MongoDB tại {mongo_uri}: {exc}")
        sys.exit(1)

    db = client[db_name]
    col = db.products

    cursor = col.find(
        {},
        {
            "_id": 1,
            "product_id": 1,
            "name": 1,
            "price": 1,
            "import_price": 1,
            "is_active": 1,
            "edit_history": 1,
        },
    )

    total_docs = 0
    will_update_docs = 0
    added_import_price = 0
    added_is_active = 0
    added_edit_history = 0
    bulk_ops = []
    preview_samples = []

    for doc in cursor:
        total_docs += 1
        set_fields: Dict[str, Any] = {}

        price_val = float(doc.get("price") or 0.0)
        curr_import = doc.get("import_price")
        if curr_import is None or (isinstance(curr_import, (int, float)) and curr_import <= 0 and price_val > 0):
            new_import_price = calc_default_import_price(price_val, ratio=args.ratio)
            set_fields["import_price"] = new_import_price
            added_import_price += 1
            if len(preview_samples) < 5:
                preview_samples.append(
                    (
                        str(doc.get("product_id") or doc["_id"]),
                        str(doc.get("name") or "")[:40],
                        price_val,
                        new_import_price,
                    )
                )

        if "is_active" not in doc or doc.get("is_active") is None:
            set_fields["is_active"] = True
            added_is_active += 1

        if "edit_history" not in doc or doc.get("edit_history") is None:
            set_fields["edit_history"] = []
            added_edit_history += 1

        if set_fields:
            will_update_docs += 1
            bulk_ops.append(pymongo.UpdateOne({"_id": doc["_id"]}, {"$set": set_fields}))

    if preview_samples:
        print("Một vài mẫu sản phẩm sẽ được tính giá nhập mặc định:")
        for pid, name, price_val, imp_val in preview_samples:
            profit = price_val - imp_val
            print(
                f"  • [{pid}] {name:<40} | Bán: {price_val:>10,.0f}đ -> Nhập: {imp_val:>10,.0f}đ (Lãi: {profit:>9,.0f}đ)"
            )
        print("-" * 80)

    if args.dry_run:
        print(f"[DRY-RUN] Tổng sản phẩm kiểm tra     : {total_docs}")
        print(f"[DRY-RUN] Số sản phẩm sẽ cập nhật    : {will_update_docs}")
        print(f"          - Bổ sung import_price     : {added_import_price}")
        print(f"          - Bổ sung is_active        : {added_is_active}")
        print(f"          - Bổ sung edit_history     : {added_edit_history}")
        print("Không có bản ghi nào bị thay đổi trong chế độ --dry-run.")
    else:
        if bulk_ops:
            res = col.bulk_write(bulk_ops, ordered=False)
            print(f"[THÀNH CÔNG] Đã cập nhật bulk_write: matched={res.matched_count}, modified={res.modified_count}")
        else:
            print("[OK] Toàn bộ sản phẩm đã có đủ trường import_price, is_active và edit_history.")

        print(f"Tổng sản phẩm đã duyệt               : {total_docs}")
        print(f"Số sản phẩm được cập nhật            : {will_update_docs}")
        print(f"  - Đã điền import_price             : {added_import_price}")
        print(f"  - Đã điền is_active = True         : {added_is_active}")
        print(f"  - Đã khởi tạo edit_history = []    : {added_edit_history}")

    print("=" * 80)
    client.close()


if __name__ == "__main__":
    main()

