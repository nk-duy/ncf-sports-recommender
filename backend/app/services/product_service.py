import random
import uuid
from typing import Any, Dict, List, Optional, Tuple
from beanie.odm.queries.update import UpdateResponse
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError

from app.models.product import Product, now_vn
from app.models.user import User
from app.repositories.product_repository import product_repository
from app.schemas.product import ProductCreate, ProductResponse, ProductUpdate
from app.services.product_audit_helpers import (
    FORBIDDEN_CLIENT_AUDIT_KEYS,
    STATUS_ONLY_FIELDS,
    build_edit_log,
    collect_product_changes,
    enforce_discount_expiry,
    format_admin_actor,
    sort_edit_history_desc,
    sum_variant_stocks,
)


class ProductService:
    """Service xử lý nghiệp vụ quản lý sản phẩm, khuyến mãi, tồn kho biến thể và lưu vết chỉnh sửa."""

    @staticmethod
    def _enforce_discount(product: Product) -> Product:
        """Kiểm tra và tự động đặt về 0% nếu khuyến mãi đã hết hạn."""
        return enforce_discount_expiry(product)

    @staticmethod
    def _build_query(**kwargs: Any) -> Dict[str, Any]:
        """Wrapper tương thích ngược ủy quyền dựng bộ lọc MongoDB cho ProductRepository."""
        return product_repository.build_filter_query(**kwargs)

    @staticmethod
    async def get_order_counts_map(product_ids: Optional[List[str]] = None) -> Dict[str, int]:
        """Thống kê số lượng đơn hàng phát sinh theo từng product_id."""
        return await product_repository.get_order_counts_map(product_ids)

    @staticmethod
    def _to_product_response(
        product: Product,
        order_count: Optional[int] = None,
    ) -> ProductResponse:
        """Chuyển đổi Beanie Document sang ProductResponse kèm metadata đơn hàng nếu có."""
        data = product.model_dump()
        if order_count is not None:
            data["order_count"] = order_count
            data["has_orders"] = order_count > 0
        return ProductResponse.model_validate(data)

    @staticmethod
    async def get_products_with_count(
        skip: int = 0,
        limit: int = 20,
        category: Optional[str] = None,
        product_type: Optional[str] = None,
        sport_type: Optional[str] = None,
        search: Optional[str] = None,
        brand: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        sizes: Optional[str] = None,
        colors: Optional[str] = None,
        gender: Optional[str] = None,
        is_promotion: Optional[bool] = None,
        sort_by: Optional[str] = None,
        include_hidden: bool = False,
        include_deleted: bool = False,
        include_inactive: bool = False,
        include_order_stats: bool = False,
    ) -> Tuple[List[Any], int]:
        """Lấy danh sách sản phẩm có phân trang, bộ lọc đa tiêu chí và tổng số bản ghi."""
        query = product_repository.build_filter_query(
            category=category,
            product_type=product_type,
            sport_type=sport_type,
            search=search,
            brand=brand,
            min_price=min_price,
            max_price=max_price,
            sizes=sizes,
            colors=colors,
            gender=gender,
            is_promotion=is_promotion,
            include_hidden=include_hidden,
            include_deleted=include_deleted,
            include_inactive=include_inactive,
        )
        products, total = await product_repository.find_paginated(
            query=query,
            skip=skip,
            limit=limit,
            sort_by=sort_by,
        )

        if not include_hidden:
            for p in products:
                enforce_discount_expiry(p)

        if include_order_stats and products:
            pids = [p.product_id for p in products if p.product_id]
            order_counts_map = await product_repository.get_order_counts_map(pids)
            enriched = [
                ProductService._to_product_response(
                    p,
                    order_count=order_counts_map.get(p.product_id, 0),
                )
                for p in products
            ]
            return enriched, total

        return products, total

    @staticmethod
    async def get_products(
        skip: int = 0,
        limit: int = 20,
        category: Optional[str] = None,
        product_type: Optional[str] = None,
        sport_type: Optional[str] = None,
        search: Optional[str] = None,
        brand: Optional[str] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
        sizes: Optional[str] = None,
        colors: Optional[str] = None,
        gender: Optional[str] = None,
        is_promotion: Optional[bool] = None,
        sort_by: Optional[str] = None,
        include_hidden: bool = False,
        include_deleted: bool = False,
        include_inactive: bool = False,
    ) -> List[Product]:
        """Lấy danh sách sản phẩm (không kèm tổng số)."""
        products, _ = await ProductService.get_products_with_count(
            skip=skip,
            limit=limit,
            category=category,
            product_type=product_type,
            sport_type=sport_type,
            search=search,
            brand=brand,
            min_price=min_price,
            max_price=max_price,
            sizes=sizes,
            colors=colors,
            gender=gender,
            is_promotion=is_promotion,
            sort_by=sort_by,
            include_hidden=include_hidden,
            include_deleted=include_deleted,
            include_inactive=include_inactive,
        )
        return products

    @staticmethod
    async def get_featured_products(limit: int = 5) -> List[Product]:
        """Lấy ngẫu nhiên danh sách sản phẩm nổi bật cho Banner."""
        products = await product_repository.find_featured(limit=limit)
        if products:
            random.shuffle(products)
        for p in products:
            enforce_discount_expiry(p)
        return products[:limit]

    @staticmethod
    async def get_product_by_id(product_id: str) -> Optional[Product]:
        """Lấy chi tiết sản phẩm theo product_id hoặc ObjectId kèm kiểm tra hạn giảm giá."""
        product = await product_repository.find_by_id_or_object_id(product_id)
        if product:
            enforce_discount_expiry(product)
        return product

    @staticmethod
    async def create_product(
        product_data: ProductCreate,
        admin_user: Optional[User] = None,
    ) -> Optional[Product]:
        """Tạo sản phẩm mới, đồng bộ biến thể/ảnh/danh mục và khởi tạo lịch sử tạo từ JWT."""
        product_data.product_id = (product_data.product_id or "").strip()
        if not product_data.product_id:
            product_data.product_id = f"KADY-{str(uuid.uuid4())[:6].upper()}"

        if await product_repository.find_by_product_id(product_data.product_id):
            return None

        product_data.name = (product_data.name or "").strip()
        if product_data.brand is not None:
            product_data.brand = product_data.brand.strip() or None
        product_data.import_price = max(0.0, float(product_data.import_price or 0.0))
        if product_data.is_active is None:
            product_data.is_active = True

        clean_categories = [
            c.strip() for c in (product_data.category or []) if c and isinstance(c, str) and c.strip()
        ]
        product_data.category = clean_categories
        if not product_data.sub_category and clean_categories:
            product_data.sub_category = clean_categories[0]
        elif product_data.sub_category and not clean_categories:
            product_data.category = [product_data.sub_category.strip()]

        clean_images = [
            img.strip() for img in (product_data.images or []) if img and isinstance(img, str) and img.strip()
        ]
        primary_img = (product_data.image_url or "").strip()
        if clean_images and not primary_img:
            primary_img = clean_images[0]
        elif primary_img and not clean_images:
            clean_images = [primary_img]
        product_data.image_url = primary_img
        product_data.images = clean_images

        if product_data.reviews_count is None or product_data.reviews_count < 0:
            product_data.reviews_count = 0
        if product_data.reviews_count == 0 or product_data.rating is None or product_data.rating < 0:
            product_data.rating = 0.0

        if product_data.variants:
            product_data.stock = sum_variant_stocks(product_data.variants)
            if not product_data.colors:
                product_data.colors = list(
                    dict.fromkeys(
                        v.color.strip()
                        for v in product_data.variants
                        if v and v.color and v.color.strip()
                    )
                )
            if not product_data.sizes:
                product_data.sizes = list(
                    dict.fromkeys(
                        v.size.strip()
                        for v in product_data.variants
                        if v and v.size and v.size.strip()
                    )
                )
        else:
            product_data.stock = max(0, product_data.stock or 0)

        now = now_vn()
        actor_label, actor_id, actor_email = format_admin_actor(admin_user)
        payload = product_data.model_dump()
        payload["created_at"] = now
        payload["updated_at"] = now
        payload["updated_by"] = actor_label
        payload["edit_history"] = [
            build_edit_log(
                actor_label=actor_label,
                actor_id=actor_id,
                actor_email=actor_email,
                edited_at=now,
                action="create",
                changes={
                    "name": {"old": None, "new": payload["name"]},
                    "price": {"old": None, "new": payload["price"]},
                    "import_price": {"old": None, "new": payload["import_price"]},
                    "stock": {"old": None, "new": payload["stock"]},
                },
            )
        ]

        new_product = Product(**payload)
        try:
            await new_product.insert()
        except DuplicateKeyError:
            return None
        return new_product

    @staticmethod
    async def update_product(
        product_id: str,
        product_data: ProductUpdate,
        admin_user: Optional[User] = None,
    ) -> Optional[Product]:
        """Cập nhật thông tin sản phẩm, tính tổng tồn kho biến thể và ghi nhật ký thay đổi."""
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None

        update_data = product_data.model_dump(exclude_unset=True)
        expected_inventory_version = update_data.pop("expected_inventory_version", None)
        if update_data.get("stock") is None:
            update_data.pop("stock", None)
        for forbidden_key in FORBIDDEN_CLIENT_AUDIT_KEYS:
            update_data.pop(forbidden_key, None)

        if "name" in update_data and isinstance(update_data["name"], str):
            update_data["name"] = update_data["name"].strip()
        if "import_price" in update_data and update_data["import_price"] is not None:
            update_data["import_price"] = max(0.0, float(update_data["import_price"]))

        if "category" in update_data and isinstance(update_data["category"], list):
            clean_cats = [
                c.strip() for c in update_data["category"] if c and isinstance(c, str) and c.strip()
            ]
            update_data["category"] = clean_cats
            if clean_cats and not update_data.get("sub_category"):
                update_data["sub_category"] = clean_cats[0]

        if "images" in update_data and isinstance(update_data["images"], list):
            clean_imgs = [
                img.strip() for img in update_data["images"] if img and isinstance(img, str) and img.strip()
            ]
            update_data["images"] = clean_imgs
            if clean_imgs and not update_data.get("image_url"):
                update_data["image_url"] = clean_imgs[0]

        if "variants" in update_data and update_data["variants"]:
            update_data["stock"] = sum_variant_stocks(update_data["variants"])
        elif "stock" in update_data and update_data["stock"] is not None:
            current_variants = update_data.get("variants", product.variants)
            update_data["stock"] = (
                sum_variant_stocks(current_variants)
                if current_variants else max(0, int(update_data["stock"]))
            )

        inventory_version = None
        if {"stock", "variants"} & update_data.keys():
            inventory_version = (
                product.inventory_version if expected_inventory_version is None else expected_inventory_version
            )
        return await ProductService._write_product_edit(product, update_data, admin_user, inventory_version)

    @staticmethod
    async def _write_product_edit(
        product: Product,
        update_data: Dict[str, Any],
        admin_user: Optional[User],
        inventory_version: int | None = None,
    ) -> Optional[Product]:
        changes = collect_product_changes(product, update_data)
        now = now_vn()
        actor_label, actor_id, actor_email = format_admin_actor(admin_user)
        query = {"_id": product.id}
        fields = {key: {"$literal": value} for key, value in update_data.items()}
        fields.update({"updated_at": now, "updated_by": {"$literal": actor_label}})

        if inventory_version is not None:
            query["inventory_version"] = inventory_version if inventory_version else {"$in": [0, None]}
            fields["inventory_version"] = inventory_version + 1

        if changes:
            action_type = "status_change" if set(changes.keys()) <= STATUS_ONLY_FIELDS else "update"
            entry = build_edit_log(
                actor_label=actor_label,
                actor_id=actor_id,
                actor_email=actor_email,
                edited_at=now,
                action=action_type,
                changes=changes,
            )
            fields["edit_history"] = {
                "$concatArrays": [{"$ifNull": ["$edit_history", []]}, {"$literal": [entry.model_dump()]}]
            }

        product = await Product.find_one(query).update(
            [{"$set": fields}], response_type=UpdateResponse.NEW_DOCUMENT
        )
        if product is None and inventory_version is not None:
            raise HTTPException(status_code=409, detail="Tồn kho vừa thay đổi. Mở lại sản phẩm để xem số lượng hiện tại.")
        return product

    @staticmethod
    async def update_product_status(
        product_id: str,
        is_active: bool,
        admin_user: Optional[User] = None,
    ) -> Optional[Product]:
        """Chuyển trạng thái Ngừng kinh doanh / Mở bán lại và lưu vết chỉnh sửa."""
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None

        return await ProductService._write_product_edit(product, {"is_active": is_active}, admin_user)

    @staticmethod
    async def get_product_history(product_id: str) -> Optional[Dict[str, Any]]:
        """Lấy lịch sử chỉnh sửa sản phẩm theo thứ tự mới nhất lên đầu."""
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None
        return {
            "product_id": product.product_id,
            "name": product.name,
            "updated_by": product.updated_by,
            "updated_at": product.updated_at,
            "edit_history": sort_edit_history_desc(product.edit_history or []),
        }

    @staticmethod
    async def check_product_dependencies(product_id: str) -> Dict[str, Any]:
        """Kiểm tra ràng buộc đơn hàng, đánh giá và tương tác NCF trước khi xóa cứng."""
        order_count, review_count, interaction_count = await product_repository.count_dependencies(
            product_id
        )
        can_delete = order_count == 0 and review_count == 0 and interaction_count == 0

        reasons: List[str] = []
        if order_count > 0:
            reasons.append(f"{order_count} đơn hàng đã mua")
        if review_count > 0:
            reasons.append(f"{review_count} đánh giá thực tế")
        if interaction_count > 0:
            reasons.append(f"{interaction_count} lượt tương tác trong mô hình gợi ý AI")

        ai_warning: Optional[str] = None
        if interaction_count > 0:
            ai_warning = (
                f"Sản phẩm này đang có {interaction_count} lượt tương tác trong mô hình gợi ý AI. "
                "Bạn nên sử dụng tính năng Ngừng kinh doanh thay vì Xóa vĩnh viễn để bảo toàn độ chính xác của AI."
            )

        if order_count > 0:
            reason_msg: Optional[str] = (
                f"Không thể xóa sản phẩm đã phát sinh đơn hàng ({order_count} đơn). "
                "Vui lòng chuyển sang trạng thái Ngừng kinh doanh."
            )
        elif not can_delete:
            reason_msg = (
                f"Sản phẩm này đã có dữ liệu liên quan ({', '.join(reasons)}). "
                "Vui lòng chuyển sang trạng thái Ngừng kinh doanh thay vì xóa vĩnh viễn để bảo toàn hệ thống."
            )
        else:
            reason_msg = None

        return {
            "can_delete": can_delete,
            "has_orders": order_count > 0,
            "order_count": order_count,
            "review_count": review_count,
            "interaction_count": interaction_count,
            "ai_warning": ai_warning,
            "reason": reason_msg,
        }

    @staticmethod
    async def delete_product(
        product_id: str,
        force: bool = False,
    ) -> Tuple[bool, Optional[str], int]:
        """Xóa vĩnh viễn sản phẩm sau khi kiểm tra nghiêm ngặt ràng buộc đơn hàng và AI."""
        product = await product_repository.find_by_product_id(product_id)
        if not product:
            return False, "Không tìm thấy sản phẩm", 404

        dep_check = await ProductService.check_product_dependencies(product_id)
        if not dep_check["can_delete"]:
            return False, dep_check["reason"], 409

        await product.delete()
        return True, None, 200

    @staticmethod
    async def get_distinct_brands() -> List[str]:
        """Lấy danh sách thương hiệu không trùng lặp trong cơ sở dữ liệu."""
        return await product_repository.get_distinct_brands()


product_service = ProductService()
