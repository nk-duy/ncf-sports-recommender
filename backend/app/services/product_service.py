from typing import List, Optional, Dict, Any, Tuple
from app.models.product import Product, ProductEditLog, VN_TZ, now_vn
from app.models.user import User
from app.schemas.product import ProductCreate, ProductUpdate, ProductResponse
from datetime import datetime, timezone

TRACKED_AUDIT_FIELDS = (
    "name",
    "price",
    "import_price",
    "stock",
    "brand",
    "sport_type",
    "product_type",
    "gender",
    "discount_percent",
    "discount_end_date",
    "is_active",
    "is_hidden",
    "is_deleted",
    "sizes",
    "colors",
    "category",
    "description",
    "image_url",
)


def _format_admin_actor(admin_user: Optional[User]) -> Tuple[str, Optional[str], Optional[str]]:
    """Trích xuất danh tính quản trị viên từ đối tượng User đã xác thực qua JWT."""
    if not admin_user:
        return "Hệ thống", None, None
    full_name = (admin_user.full_name or "").strip()
    username = (admin_user.username or "").strip()
    email = (admin_user.email or "").strip()
    actor_label = full_name or username or email or "Quản trị viên"
    actor_id = str(admin_user.id) if getattr(admin_user, "id", None) else None
    return actor_label, actor_id, email or None


def _normalize_for_compare(value: Any) -> Any:
    """Chuẩn hóa giá trị để so sánh chính xác, tránh ghi log giả khi dữ liệu không thay đổi."""
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return round(float(value), 2)
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).replace(microsecond=0).isoformat()
    if isinstance(value, str):
        cleaned = value.strip()
        return cleaned if cleaned else None
    if isinstance(value, list):
        return [_normalize_for_compare(v) for v in value]
    if hasattr(value, "model_dump"):
        return value.model_dump()
    if hasattr(value, "dict"):
        return value.dict()
    return value


def _serialize_change_value(value: Any) -> Any:
    """Chuẩn hóa giá trị lưu trong trường changes của edit_history (JSON-safe)."""
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.astimezone(VN_TZ).isoformat()
    if isinstance(value, list):
        return [_serialize_change_value(v) for v in value]
    if isinstance(value, dict):
        return {str(k): _serialize_change_value(v) for k, v in value.items()}
    if hasattr(value, "model_dump"):
        return _serialize_change_value(value.model_dump())
    return str(value)


class ProductService:
    @staticmethod
    def _enforce_discount(product: Product) -> Product:
        if product.discount_percent and product.discount_percent > 0:
            if product.discount_end_date:
                end_dt = product.discount_end_date
                if end_dt.tzinfo is None:
                    end_dt = end_dt.replace(tzinfo=timezone.utc)
                if end_dt < datetime.now(timezone.utc):
                    product.discount_percent = 0
        return product

    @staticmethod
    def _build_query(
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
        include_hidden: bool = False,
        include_deleted: bool = False,
        include_inactive: bool = False
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        
        if not include_inactive:
            query["is_active"] = {"$ne": False}

        if not include_hidden:
            query["is_hidden"] = {"$ne": True}
            
        if not include_deleted:
            query["is_deleted"] = {"$ne": True}
        
        if category:
            cat_list = [c.strip() for c in category.split(',') if c.strip()]
            if cat_list:
                cat_condition = {
                    "$or": [
                        {"sub_category": {"$in": cat_list}},
                        {"category": {"$in": cat_list}}
                    ]
                }
                if "$or" in query:
                    query["$and"] = query.get("$and", []) + [{"$or": query.pop("$or")}, cat_condition]
                else:
                    query.update(cat_condition)
            
        if product_type:
            types = [t.strip() for t in product_type.split(',') if t.strip()]
            if len(types) == 1:
                query["product_type"] = types[0]
            elif len(types) > 1:
                query["product_type"] = {"$in": types}
            
        if sport_type:
            sports = [s.strip() for s in sport_type.split(',') if s.strip()]
            expanded_sports = []
            for s in sports:
                s_low = s.lower()
                if s_low in ["đa dụng", "gym", "gym & fitness", "gym & đa dụng", "fitness"]:
                    expanded_sports.extend(["Đa dụng", "Gym & Fitness", "Gym & Đa Dụng", "Gym"])
                elif s_low in ["bóng đá", "đá bóng", "bong da", "da bong", "football", "soccer"]:
                    expanded_sports.extend(["Đá bóng", "Bóng đá"])
                else:
                    expanded_sports.append(s)
            expanded_sports = list(set(expanded_sports))
            if len(expanded_sports) == 1:
                query["sport_type"] = expanded_sports[0]
            elif len(expanded_sports) > 1:
                query["sport_type"] = {"$in": expanded_sports}
            
        if search and search.strip():
            from app.core.search_utils import build_search_or_query
            search_fields = ["name", "brand", "sport_type", "category", "description"]
            search_condition = build_search_or_query(search_fields, search.strip())
            if "$or" in query:
                existing_or = query.pop("$or")
                query["$and"] = query.get("$and", []) + [{"$or": existing_or}, search_condition]
            else:
                query.update(search_condition)
            
        if brand:
            brand_list = [b.strip() for b in brand.split(',') if b.strip()]
            if len(brand_list) == 1:
                query["brand"] = brand_list[0]
            elif len(brand_list) > 1:
                query["brand"] = {"$in": brand_list}
            
        if min_price is not None or max_price is not None:
            query["price"] = {}
            if min_price is not None:
                query["price"]["$gte"] = min_price
            if max_price is not None:
                query["price"]["$lte"] = max_price
                
        if sizes:
            size_list = [s.strip() for s in sizes.split(',') if s.strip()]
            query["sizes"] = {"$in": size_list}
            
        if colors:
            color_map = {
                "white": "Trắng", "black": "Đen", "blue": "Xanh Dương",
                "red": "Đỏ", "grey": "Xám", "gray": "Xám", "navy": "Xanh Navy",
                "yellow": "Vàng", "green": "Xanh Lá", "orange": "Cam", "pink": "Hồng"
            }
            raw_colors = [c.strip() for c in colors.split(',') if c.strip()]
            expanded = []
            for c in raw_colors:
                expanded.append(c)
                c_low = c.lower()
                if c_low in color_map:
                    expanded.append(color_map[c_low])
                for en, vn in color_map.items():
                    if vn.lower() == c_low:
                        expanded.append(en)
            query["colors"] = {"$in": list(set(expanded))}
            
        if gender:
            gender_list = [g.strip() for g in gender.split(',') if g.strip()]
            if len(gender_list) == 1:
                query["gender"] = gender_list[0]
            elif len(gender_list) > 1:
                query["gender"] = {"$in": gender_list}
            
        if is_promotion:
            query["discount_percent"] = {"$gt": 0}
            if not include_hidden:
                now = datetime.now(timezone.utc)
                promo_condition = {
                    "$or": [
                        {"discount_end_date": None},
                        {"discount_end_date": {"$gt": now}}
                    ]
                }
                if "$or" in query:
                    existing_or = query.pop("$or")
                    query["$and"] = query.get("$and", []) + [{"$or": existing_or}, promo_condition]
                else:
                    query["$and"] = query.get("$and", []) + [promo_condition]
        return query

    @staticmethod
    async def get_order_counts_map(product_ids: Optional[List[str]] = None) -> Dict[str, int]:
        """Thống kê số lượng đơn hàng phát sinh theo từng product_id bằng 1 truy vấn aggregation duy nhất."""
        from app.models.order import Order

        col = Order.get_pymongo_collection()
        pipeline: List[Dict[str, Any]] = []
        if product_ids:
            pipeline.append({"$match": {"items.product_id": {"$in": product_ids}}})
        pipeline.append({"$unwind": "$items"})
        if product_ids:
            pipeline.append({"$match": {"items.product_id": {"$in": product_ids}}})
        pipeline.extend([
            {"$group": {"_id": "$items.product_id", "order_ids": {"$addToSet": "$_id"}}},
            {"$project": {"order_count": {"$size": "$order_ids"}}},
        ])

        results = await col.aggregate(pipeline).to_list(length=None)
        return {
            str(row["_id"]): int(row.get("order_count", 0))
            for row in results
            if row.get("_id")
        }

    @staticmethod
    def _to_product_response(
        product: Product,
        order_count: Optional[int] = None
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
        include_order_stats: bool = False
    ) -> tuple[List[Any], int]:
        query = ProductService._build_query(
            category=category, product_type=product_type, sport_type=sport_type, search=search,
            brand=brand, min_price=min_price, max_price=max_price,
            sizes=sizes, colors=colors, gender=gender, is_promotion=is_promotion,
            include_hidden=include_hidden, include_deleted=include_deleted,
            include_inactive=include_inactive
        )
        find_query = Product.find(query)
        total = await find_query.count()

        if sort_by == "discount_desc":
            find_query = find_query.sort("-discount_percent")
        elif sort_by == "price_asc":
            find_query = find_query.sort("+price")
        elif sort_by == "price_desc":
            find_query = find_query.sort("-price")
        elif sort_by == "rating_desc":
            find_query = find_query.sort("-rating")
        elif sort_by == "sold_desc":
            find_query = find_query.sort("-sold")
        elif sort_by == "oldest":
            find_query = find_query.sort("+_id")
        else:
            # Mặc định sản phẩm mới nhất lên đầu
            find_query = find_query.sort("-_id")

        products = await find_query.skip(skip).limit(limit).to_list()
        if not include_hidden:
            for p in products:
                ProductService._enforce_discount(p)

        if include_order_stats and products:
            pids = [p.product_id for p in products if p.product_id]
            order_counts_map = await ProductService.get_order_counts_map(pids)
            enriched = [
                ProductService._to_product_response(
                    p,
                    order_count=order_counts_map.get(p.product_id, 0)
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
        include_inactive: bool = False
    ) -> List[Product]:
        products, _ = await ProductService.get_products_with_count(
            skip=skip, limit=limit, category=category, product_type=product_type, sport_type=sport_type,
            search=search, brand=brand, min_price=min_price, max_price=max_price,
            sizes=sizes, colors=colors, gender=gender, is_promotion=is_promotion,
            sort_by=sort_by,
            include_hidden=include_hidden, include_deleted=include_deleted,
            include_inactive=include_inactive
        )
        return products

    @staticmethod
    async def get_featured_products(limit: int = 5) -> List[Product]:
        products = await Product.find({
            "rating": {"$gte": 4.0},
            "image_url": {"$ne": ""},
            "is_active": {"$ne": False},
            "is_hidden": {"$ne": True},
            "is_deleted": {"$ne": True},
        }).limit(limit).to_list()
        import random
        if products:
            random.shuffle(products)
        
        # Enforce discount
        for p in products:
            ProductService._enforce_discount(p)
            
        return products[:limit]

    @staticmethod
    async def get_product_by_id(product_id: str) -> Optional[Product]:
        raw = str(product_id).strip()
        if not raw:
            return None
        product = await Product.find_one(Product.product_id == raw)
        if not product:
            from bson import ObjectId
            from beanie import PydanticObjectId
            if ObjectId.is_valid(raw):
                try:
                    product = await Product.get(PydanticObjectId(raw))
                except Exception:
                    pass
        if product:
            ProductService._enforce_discount(product)
        return product

    @staticmethod
    async def create_product(
        product_data: ProductCreate,
        admin_user: Optional[User] = None
    ) -> Optional[Product]:
        import uuid
        product_data.product_id = (product_data.product_id or "").strip()
        if not product_data.product_id:
            product_data.product_id = f"KADY-{str(uuid.uuid4())[:6].upper()}"
            
        existing_product = await Product.find_one(Product.product_id == product_data.product_id)
        if existing_product:
            return None

        product_data.name = (product_data.name or "").strip()
        if product_data.brand is not None:
            product_data.brand = product_data.brand.strip() or None

        # Chuẩn hóa giá nhập và trạng thái kinh doanh
        product_data.import_price = max(0.0, float(product_data.import_price or 0.0))
        if product_data.is_active is None:
            product_data.is_active = True

        # Đồng bộ category và sub_category
        clean_categories = [c.strip() for c in (product_data.category or []) if c and isinstance(c, str) and c.strip()]
        product_data.category = clean_categories
        if not product_data.sub_category and clean_categories:
            product_data.sub_category = clean_categories[0]
        elif product_data.sub_category and not clean_categories:
            product_data.category = [product_data.sub_category.strip()]

        # Đồng bộ image_url và danh sách images
        clean_images = [img.strip() for img in (product_data.images or []) if img and isinstance(img, str) and img.strip()]
        primary_img = (product_data.image_url or "").strip()
        if clean_images and not primary_img:
            primary_img = clean_images[0]
        elif primary_img and not clean_images:
            clean_images = [primary_img]
        product_data.image_url = primary_img
        product_data.images = clean_images

        now = now_vn()
        actor_label, actor_id, actor_email = _format_admin_actor(admin_user)

        if product_data.reviews_count is None or product_data.reviews_count < 0:
            product_data.reviews_count = 0
        if product_data.reviews_count == 0 or product_data.rating is None or product_data.rating < 0:
            product_data.rating = 0.0

        if product_data.variants and len(product_data.variants) > 0:
            product_data.stock = sum(
                max(0, v.stock if (v and v.stock is not None) else 0)
                for v in product_data.variants
            )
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

        payload = product_data.model_dump()
        # Luôn ghi đè thông tin audit từ JWT token, không tin dữ liệu client gửi lên
        payload["created_at"] = now
        payload["updated_at"] = now
        payload["updated_by"] = actor_label
        payload["edit_history"] = [
            ProductEditLog(
                edited_by=actor_label,
                edited_by_id=actor_id,
                edited_by_email=actor_email,
                edited_at=now,
                action="create",
                changes={
                    "name": {"old": None, "new": payload["name"]},
                    "price": {"old": None, "new": payload["price"]},
                    "import_price": {"old": None, "new": payload["import_price"]},
                    "stock": {"old": None, "new": payload["stock"]},
                }
            )
        ]

        new_product = Product(**payload)
        await new_product.insert()
        return new_product

    @staticmethod
    async def update_product(
        product_id: str,
        product_data: ProductUpdate,
        admin_user: Optional[User] = None
    ) -> Optional[Product]:
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None
        
        update_data = product_data.model_dump(exclude_unset=True)
        # Tuyệt đối không nhận các trường lưu vết từ request body
        for forbidden_key in ("updated_by", "updated_at", "edit_history", "created_at"):
            update_data.pop(forbidden_key, None)

        if "name" in update_data and isinstance(update_data["name"], str):
            update_data["name"] = update_data["name"].strip()

        if "import_price" in update_data and update_data["import_price"] is not None:
            update_data["import_price"] = max(0.0, float(update_data["import_price"]))

        if "category" in update_data and isinstance(update_data["category"], list):
            clean_cats = [c.strip() for c in update_data["category"] if c and isinstance(c, str) and c.strip()]
            update_data["category"] = clean_cats
            if clean_cats and not update_data.get("sub_category"):
                update_data["sub_category"] = clean_cats[0]

        if "images" in update_data and isinstance(update_data["images"], list):
            clean_imgs = [img.strip() for img in update_data["images"] if img and isinstance(img, str) and img.strip()]
            update_data["images"] = clean_imgs
            if clean_imgs and not update_data.get("image_url"):
                update_data["image_url"] = clean_imgs[0]

        if "variants" in update_data and update_data["variants"]:
            update_data["stock"] = sum(
                max(0, v.get("stock", 0) if isinstance(v, dict) else (v.stock or 0))
                for v in update_data["variants"]
                if v
            )
        elif "stock" in update_data and update_data["stock"] is not None:
            update_data["stock"] = max(0, int(update_data["stock"]))

        # So sánh và ghi nhận chi tiết các trường thay đổi thực sự
        changes: Dict[str, Dict[str, Any]] = {}
        for field in TRACKED_AUDIT_FIELDS:
            if field not in update_data:
                continue
            old_val = getattr(product, field, None)
            new_val = update_data[field]
            if _normalize_for_compare(old_val) != _normalize_for_compare(new_val):
                changes[field] = {
                    "old": _serialize_change_value(old_val),
                    "new": _serialize_change_value(new_val),
                }

        # Kiểm tra thay đổi biến thể nếu có
        if "variants" in update_data:
            old_vars = getattr(product, "variants", None) or []
            new_vars = update_data["variants"] or []
            if _normalize_for_compare(old_vars) != _normalize_for_compare(new_vars):
                changes["variants"] = {
                    "old": f"{len(old_vars)} phân loại",
                    "new": f"{len(new_vars)} phân loại",
                }

        now = now_vn()
        actor_label, actor_id, actor_email = _format_admin_actor(admin_user)

        for key, value in update_data.items():
            setattr(product, key, value)

        product.updated_at = now
        product.updated_by = actor_label

        if changes:
            history = list(product.edit_history or [])
            action_type = "status_change" if set(changes.keys()) <= {"is_active", "is_hidden", "is_deleted"} else "update"
            history.append(
                ProductEditLog(
                    edited_by=actor_label,
                    edited_by_id=actor_id,
                    edited_by_email=actor_email,
                    edited_at=now,
                    action=action_type,
                    changes=changes,
                )
            )
            product.edit_history = history
            
        await product.save()
        return product

    @staticmethod
    async def update_product_status(
        product_id: str,
        is_active: bool,
        admin_user: Optional[User] = None
    ) -> Optional[Product]:
        """Chuyển trạng thái Ngừng kinh doanh / Mở bán lại và tự động lưu vết chỉnh sửa."""
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None

        old_active = True if product.is_active is None else bool(product.is_active)
        new_active = bool(is_active)

        now = now_vn()
        actor_label, actor_id, actor_email = _format_admin_actor(admin_user)

        product.is_active = new_active
        product.updated_at = now
        product.updated_by = actor_label

        if old_active != new_active:
            history = list(product.edit_history or [])
            history.append(
                ProductEditLog(
                    edited_by=actor_label,
                    edited_by_id=actor_id,
                    edited_by_email=actor_email,
                    edited_at=now,
                    action="status_change",
                    changes={
                        "is_active": {
                            "old": old_active,
                            "new": new_active,
                        }
                    },
                )
            )
            product.edit_history = history

        await product.save()
        return product

    @staticmethod
    async def get_product_history(product_id: str) -> Optional[Dict[str, Any]]:
        """Lấy lịch sử chỉnh sửa của sản phẩm (sắp xếp mới nhất lên đầu)."""
        product = await ProductService.get_product_by_id(product_id)
        if not product:
            return None

        history = list(product.edit_history or [])
        history.sort(
            key=lambda item: (
                item.edited_at.replace(tzinfo=timezone.utc)
                if item.edited_at and item.edited_at.tzinfo is None
                else (item.edited_at or datetime.min.replace(tzinfo=timezone.utc))
            ),
            reverse=True,
        )
        return {
            "product_id": product.product_id,
            "name": product.name,
            "updated_by": product.updated_by,
            "updated_at": product.updated_at,
            "edit_history": history,
        }

    @staticmethod
    async def check_product_dependencies(product_id: str) -> Dict[str, Any]:
        """Kiểm tra xem sản phẩm có ràng buộc với đơn hàng, đánh giá hay dữ liệu tương tác AI không"""
        from app.models.order import Order
        from app.models.review import Review
        from app.models.interaction import Interaction

        order_count = await Order.find({"items.product_id": product_id}).count()
        review_count = await Review.find(Review.product_id == product_id).count()
        interaction_count = await Interaction.find(Interaction.product_id == product_id).count()

        can_delete = (order_count == 0 and review_count == 0 and interaction_count == 0)
        reasons = []
        if order_count > 0:
            reasons.append(f"{order_count} đơn hàng đã mua")
        if review_count > 0:
            reasons.append(f"{review_count} đánh giá thực tế")
        if interaction_count > 0:
            reasons.append(f"{interaction_count} lượt tương tác trong mô hình gợi ý AI")

        ai_warning = None
        if interaction_count > 0:
            ai_warning = f"Sản phẩm này đang có {interaction_count} lượt tương tác trong mô hình gợi ý AI. Bạn nên sử dụng tính năng Ngừng kinh doanh thay vì Xóa vĩnh viễn để bảo toàn độ chính xác của AI."

        if order_count > 0:
            reason_msg = (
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
    async def delete_product(product_id: str, force: bool = False) -> tuple[bool, Optional[str], int]:
        product = await Product.find_one(Product.product_id == product_id)
        if not product:
            return False, "Không tìm thấy sản phẩm", 404

        # Kiểm tra ràng buộc dữ liệu (đặc biệt kiểm tra đơn hàng trong collection `orders`)
        dep_check = await ProductService.check_product_dependencies(product_id)

        # Tuyệt đối chặn xóa sản phẩm đã có người mua (kể cả khi truyền force=True)
        if dep_check["order_count"] > 0:
            return False, dep_check["reason"], 409

        # Bảo vệ dữ liệu đánh giá & tương tác NCF
        if not dep_check["can_delete"] and not force:
            return False, dep_check["reason"], 409
        
        await product.delete()
        return True, None, 200

    @staticmethod
    async def get_distinct_brands() -> List[str]:
        """Lấy danh sách các thương hiệu có sẵn trong cơ sở dữ liệu"""
        col = Product.get_pymongo_collection()
        brands = await col.distinct("brand")
        valid_brands = [b.strip() for b in brands if b and isinstance(b, str) and b.strip()]
        return sorted(list(set(valid_brands)))

product_service = ProductService()
