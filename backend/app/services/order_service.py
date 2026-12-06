import logging
import re
import hashlib
import json
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional, Any
from bson import ObjectId
from beanie import PydanticObjectId
from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError, OperationFailure

from app.models.interaction import Interaction
from app.models.order import Order, OrderItem, ReservedVariant
from app.models.product import Product, ProductVariant
from app.models.user import User
from app.models.voucher import Voucher
from app.schemas.order import OrderCreate, OrderItemCreate, OrderPricingRequest, OrderQuote
from app.core.commerce import (
    SHIPPING_OPTIONS,
    active_discount_percent,
    discounted_vnd,
    round_vnd,
    shipping_fee,
    voucher_availability,
)
from app.core.database import get_client
from app.services.admin_service import admin_service

logger = logging.getLogger(__name__)

CANCELLED_STATUSES = {"cancelled", "canceled", "rejected", "đã hủy", "từ chối"}
DELIVERED_STATUSES = {"delivered", "completed", "đã giao", "hoàn thành"}
PENDING_STATUSES = {"pending", "chờ duyệt", "chờ xác nhận"}


@dataclass
class _PricedOrder:
    items: list[tuple[OrderItem, Product]]
    shipping_name: str
    voucher: Voucher | None
    quote: OrderQuote


class OrderService:
    @staticmethod
    async def _with_transaction(operation):
        client = get_client()
        if client is None:
            raise HTTPException(status_code=503, detail="Cơ sở dữ liệu đơn hàng chưa sẵn sàng.")
        try:
            async with await client.start_session() as session:
                return await session.with_transaction(operation)
        except OperationFailure as exc:
            if exc.code == 20 and "Transaction numbers are only allowed" in str(exc):
                raise HTTPException(
                    status_code=503,
                    detail="Dịch vụ đặt hàng yêu cầu MongoDB replica set để bảo đảm tồn kho.",
                ) from exc
            raise

    @staticmethod
    def _shipping(order_data: OrderPricingRequest, subtotal: int) -> tuple[str, int]:
        shipping_id = order_data.shipping_id
        if shipping_id is None and order_data.shipping_method:
            selected = order_data.shipping_method.strip().casefold()
            shipping_id = next(
                (key for key, (name, _) in SHIPPING_OPTIONS.items() if selected in (key, name.casefold())),
                None,
            )
            if shipping_id is None:
                raise HTTPException(status_code=400, detail="Phương thức giao hàng không hợp lệ.")
        option_id = shipping_id or "fast"
        return SHIPPING_OPTIONS[option_id][0], shipping_fee(option_id, subtotal)

    @staticmethod
    def _selection(size: str | None, color: str | None) -> tuple[str, str]:
        cleaned_size = (size or "").strip().casefold()
        return ("" if cleaned_size == "tiêu chuẩn" else cleaned_size, (color or "").strip().casefold())

    @staticmethod
    def _matching_variants(product: Product, item: OrderItemCreate | OrderItem) -> list[ProductVariant]:
        selection = OrderService._selection(item.size, item.color)
        return [
            variant for variant in product.variants or []
            if OrderService._selection(variant.size, variant.color) == selection
        ]

    @staticmethod
    def _variant_filter(variant: ReservedVariant) -> dict:
        if variant.sku:
            return {"sku": variant.sku}
        return {"size": variant.size or {"$in": [None, ""]}, "color": variant.color or {"$in": [None, ""]}}

    @staticmethod
    async def _price_item(item: OrderItemCreate, session) -> tuple[OrderItem, Product]:
        product = await Product.find_one(Product.product_id == item.product_id, session=session)
        if not product or product.is_active is False or product.is_deleted or product.is_hidden:
            raise HTTPException(status_code=400, detail="Sản phẩm không còn được mở bán.")
        variant = None
        if product.variants:
            variants = OrderService._matching_variants(product, item)
            if len(variants) != 1:
                raise HTTPException(status_code=400, detail=f"Phân loại của '{product.name}' không hợp lệ.")
            variant = variants[0]
            if variant.sku and sum(v.sku == variant.sku for v in product.variants) != 1:
                raise HTTPException(status_code=409, detail=f"SKU của '{product.name}' bị trùng.")

        price = Decimal(str(variant.price if variant and variant.price is not None else product.price))
        if not price.is_finite() or price < 0:
            raise HTTPException(status_code=409, detail=f"Giá bán của '{product.name}' không hợp lệ.")
        now = datetime.now(timezone.utc)
        return OrderItem(
            product_id=product.product_id,
            product_name=product.name,
            quantity=item.quantity,
            price=discounted_vnd(price, active_discount_percent(product, now)),
            image_url=product.image_url,
            size=(variant.size or "") if variant else item.size,
            color=(variant.color or "") if variant else item.color,
            inventory_product_id=product.id,
            reserved_variant=(
                ReservedVariant(sku=variant.sku, size=variant.size, color=variant.color) if variant else None
            ),
        ), product

    @staticmethod
    async def _validate_voucher(
        code: str, priced_items: list[tuple[OrderItem, Product]], subtotal: int, shipping_fee: int, session
    ) -> tuple[Voucher, int]:
        voucher = await Voucher.find_one(Voucher.code == code, session=session)
        availability = voucher_availability(voucher, datetime.now(timezone.utc))
        errors = {
            "inactive": "không còn hiệu lực",
            "upcoming": "chưa đến ngày sử dụng",
            "expired": "đã hết hạn",
            "exhausted": "đã hết lượt sử dụng",
            "invalid": "có cấu hình giảm giá không hợp lệ",
        }
        if availability:
            raise HTTPException(status_code=400, detail=f"Mã voucher '{code}' {errors[availability]}.")
        if subtotal < (voucher.min_order_value or 0):
            raise HTTPException(status_code=400, detail=f"Đơn chưa đạt giá trị tối thiểu cho voucher '{code}'.")

        eligible_subtotal = subtotal
        if voucher.applicable_categories:
            eligible_subtotal = 0
            categories = {category.strip().casefold() for category in voucher.applicable_categories}
            for item, product in priced_items:
                labels = [*(product.category or []), product.sub_category or "", product.product_type or ""]
                if categories.intersection(label.strip().casefold() for label in labels):
                    eligible_subtotal += int(item.price) * item.quantity
            if not eligible_subtotal:
                raise HTTPException(status_code=400, detail=f"Đơn không có sản phẩm áp dụng voucher '{code}'.")

        rate = Decimal(str(voucher.discount_value))
        cap = Decimal(str(voucher.max_discount)) if voucher.max_discount is not None else None
        if voucher.discount_type == "freeship":
            discount = shipping_fee if cap is None else min(shipping_fee, cap)
        elif voucher.discount_type == "fixed":
            discount = min(rate, eligible_subtotal)
        else:
            discount = min(rate * eligible_subtotal / 100, eligible_subtotal)
            if cap is not None:
                discount = min(discount, cap)
        amount = round_vnd(Decimal(discount))
        if amount <= 0:
            raise HTTPException(status_code=400, detail=f"Mã voucher '{code}' không giảm tiền cho đơn này.")
        return voucher, amount

    @staticmethod
    async def _price_order(
        order_data: OrderPricingRequest, session=None, *, preview: bool = False
    ) -> _PricedOrder:
        priced_items = [await OrderService._price_item(item, session) for item in order_data.items]
        subtotal = sum(int(item.price) * item.quantity for item, _ in priced_items)
        shipping_name, fee = OrderService._shipping(order_data, subtotal)
        voucher_code = (order_data.voucher_code or "").strip().upper()
        voucher = None
        discount = 0
        voucher_warning = None
        if voucher_code:
            try:
                voucher, discount = await OrderService._validate_voucher(
                    voucher_code, priced_items, subtotal, fee, session
                )
            except HTTPException as exc:
                if not preview or exc.status_code != 400:
                    raise
                voucher_warning = exc.detail

        quote = OrderQuote(
            subtotal=subtotal,
            shipping_fee=fee,
            discount_amount=discount,
            total_amount=subtotal + fee - discount,
            item_prices=[int(item.price) for item, _ in priced_items],
            voucher_code=voucher.code if voucher else None,
            voucher_warning=voucher_warning,
        )
        return _PricedOrder(priced_items, shipping_name, voucher, quote)

    @staticmethod
    async def get_order_quote(order_data: OrderPricingRequest) -> OrderQuote:
        """Tính tổng thanh toán theo dữ liệu hiện tại trước khi khách xác nhận đơn."""
        return (await OrderService._price_order(order_data, preview=True)).quote

    @staticmethod
    async def _adjust_inventory(
        item: OrderItem, product_id: PydanticObjectId, variant: ReservedVariant | None, *, restore: bool, session
    ) -> None:
        """Cập nhật nguyên tử tồn kho tổng và đúng một biến thể."""
        query = {"_id": product_id}
        quantity = item.quantity if restore else -item.quantity
        changes = {"stock": quantity, "inventory_version": 1}
        if not restore:
            query.update({
                "stock": {"$gte": item.quantity},
                "is_active": {"$ne": False},
                "is_deleted": {"$ne": True},
                "is_hidden": {"$ne": True},
            })
        if variant is not None:
            element = OrderService._variant_filter(variant)
            if not restore:
                element["stock"] = {"$gte": item.quantity}
            query["variants"] = {"$elemMatch": element}
            changes["variants.$.stock"] = quantity

        result = await Product.get_pymongo_collection().update_one(query, {"$inc": changes}, session=session)
        if result.matched_count != 1:
            message = (
                f"Không tìm được tồn kho cần hoàn cho '{item.product_name}'."
                if restore else f"Sản phẩm hoặc phân loại của '{item.product_name}' không còn đủ tồn kho."
            )
            raise HTTPException(status_code=409, detail=message)

    @staticmethod
    async def _post_order_creation_actions(order: Order) -> None:
        """Hủy bộ đệm thống kê, phát thông báo sau khi đơn được lưu"""
        try:
            await admin_service.invalidate_dashboard_cache()
        except Exception:
            pass

        try:
            from app.services.notification_service import notification_service
            await notification_service.notify_order_placed(order)
        except Exception as e:
            logger.warning(f"[OrderService] Notification trigger error: {e}")

    @staticmethod
    async def create_order(
        order_data: OrderCreate, user_id: Optional[str] = None, guest_access_hash: str | None = None,
        checkout_key: str | None = None,
    ) -> Order:
        """Tính tiền từ catalog và lưu đơn, tồn kho, voucher trong cùng transaction."""
        order_id = PydanticObjectId()
        checkout_payload_hash = None
        if checkout_key:
            request = order_data.model_dump(mode="json", exclude={"expected_total"})
            serialized = json.dumps(request, sort_keys=True, separators=(",", ":"))
            checkout_payload_hash = hashlib.sha256(serialized.encode()).hexdigest()

        async def find_replayed_order(session=None) -> Order | None:
            if not checkout_key:
                return None
            previous = await Order.find_one(Order.checkout_key == checkout_key, session=session)
            if previous and previous.checkout_payload_hash != checkout_payload_hash:
                raise HTTPException(status_code=409, detail="Mã xác nhận đặt hàng đã được dùng cho nội dung khác.")
            return previous

        async def create(session) -> tuple[Order, bool]:
            previous = await find_replayed_order(session)
            if previous:
                return previous, False
            priced_order = await OrderService._price_order(order_data, session)
            quote = priced_order.quote
            voucher = priced_order.voucher
            if order_data.expected_total is not None and order_data.expected_total != quote.total_amount:
                raise HTTPException(status_code=409, detail={
                    "message": "Giá đơn đã thay đổi. Vui lòng kiểm tra tổng tiền và xác nhận lại.",
                    **quote.model_dump(),
                })

            for item, product in priced_order.items:
                await OrderService._adjust_inventory(
                    item, product.id, item.reserved_variant, restore=False, session=session
                )
            if voucher is not None:
                await Voucher.get_pymongo_collection().update_one(
                    {"_id": voucher.id}, {"$inc": {"used_count": 1}}, session=session
                )

            order = Order(
                id=order_id,
                customer_name=order_data.customer_name,
                customer_phone=order_data.customer_phone,
                customer_address=order_data.customer_address,
                payment_method=order_data.payment_method,
                payment_reference=f"KADY {str(order_id).upper()}" if order_data.payment_method != "COD" else None,
                items=[item for item, _ in priced_order.items],
                subtotal=quote.subtotal,
                shipping_fee=quote.shipping_fee,
                shipping_method=priced_order.shipping_name,
                discount_amount=quote.discount_amount,
                total_amount=quote.total_amount,
                voucher_code=quote.voucher_code,
                voucher_id=voucher.id if voucher is not None else None,
                user_id=user_id,
                guest_access_hash=guest_access_hash,
                checkout_key=checkout_key,
                checkout_payload_hash=checkout_payload_hash,
            )
            await order.insert(session=session)
            return order, True

        try:
            order, created = await OrderService._with_transaction(create)
        except DuplicateKeyError:
            previous = await find_replayed_order()
            if previous is None:
                raise
            return previous
        if created:
            await OrderService._post_order_creation_actions(order)
        return order

    @staticmethod
    async def get_orders(skip: int = 0, limit: int = 20, search: Optional[str] = None) -> List[Order]:
        """Truy vấn danh sách đơn hàng có tìm kiếm linh hoạt theo mã, tên, SĐT, mã vận đơn"""
        if search and search.strip():
            raw = search.strip()
            clean = raw.lstrip('#').upper()
            if clean.startswith(('ORD-', 'ORD_', 'DH-', 'DH_')):
                clean = clean.split('-', 1)[-1].split('_', 1)[-1]
            elif clean.startswith('ORD'):
                clean = clean[3:]

            query_conds = [
                {"customer_name": {"$regex": re.escape(raw), "$options": "i"}},
                {"customer_phone": {"$regex": re.escape(raw), "$options": "i"}},
                {"tracking_code": {"$regex": re.escape(raw), "$options": "i"}},
                {"payment_reference": {"$regex": re.escape(raw), "$options": "i"}},
                {"transaction_id": {"$regex": re.escape(raw), "$options": "i"}}
            ]
            if clean:
                query_conds.append({
                    "$expr": {
                        "$regexMatch": {
                            "input": {"$toString": "$_id"},
                            "regex": re.escape(clean.lower())
                        }
                    }
                })
            return await Order.find({"$or": query_conds}).sort("-created_at").skip(skip).limit(limit).to_list()

        orders = await Order.find_all().sort("-created_at").skip(skip).limit(limit).to_list()
        return await OrderService._enrich_orders(orders)

    @staticmethod
    async def _enrich_orders(orders: List[Order]) -> List[Order]:
        """Bổ sung ảnh sản phẩm hiển thị vào Order items nếu thiếu"""
        if not orders:
            return orders

        missing_ids = set()
        for o in orders:
            for item in o.items:
                if not getattr(item, 'image_url', None) or not item.image_url.strip():
                    missing_ids.add(item.product_id)

        if not missing_ids:
            return orders

        try:
            products = await Product.find({"product_id": {"$in": list(missing_ids)}}).to_list()
            prod_map = {p.product_id: p.image_url for p in products if p.image_url}
            for o in orders:
                for item in o.items:
                    if not getattr(item, 'image_url', None) or not item.image_url.strip():
                        img = prod_map.get(item.product_id)
                        if img:
                            item.image_url = img
        except Exception as e:
            logger.warning(f"[OrderService] Failed to enrich product images: {e}")
        return orders

    @staticmethod
    async def get_my_orders(user_id: str, skip: int = 0, limit: int = 20) -> List[Order]:
        """Lấy lịch sử đơn hàng của người dùng"""
        orders = await Order.find(Order.user_id == user_id).sort("-created_at").skip(skip).limit(limit).to_list()
        return await OrderService._enrich_orders(orders)

    @staticmethod
    async def get_order_by_id(order_id: str) -> Optional[Order]:
        """
        Tìm kiếm đơn hàng an toàn (Crash-proof) hỗ trợ:
        - Chuỗi ObjectId 24 ký tự hợp lệ
        - Mã đơn hàng ORD-XXXX, #ORD-XXXX, hoặc hậu tố ID
        """
        raw = str(order_id).strip()
        if not raw:
            return None

        # 1. Kiểm tra tính hợp lệ trước khi ép kiểu PydanticObjectId
        if ObjectId.is_valid(raw):
            try:
                order = await Order.get(PydanticObjectId(raw))
                if order:
                    enriched = await OrderService._enrich_orders([order])
                    return enriched[0]
            except Exception:
                pass

        # 2. Xử lý mã hiển thị ORD-... / #ORD-...
        clean = raw.lstrip('#').upper()
        if clean.startswith(('ORD-', 'ORD_', 'DH-', 'DH_')):
            clean = clean.split('-', 1)[-1].split('_', 1)[-1]
        elif clean.startswith('ORD'):
            clean = clean[3:]

        if clean:
            # Khớp hậu tố mã đơn hàng
            order = await Order.find_one({
                "$expr": {
                    "$regexMatch": {
                        "input": {"$toString": "$_id"},
                        "regex": re.escape(clean.lower()) + "$"
                    }
                }
            })
            if order:
                enriched = await OrderService._enrich_orders([order])
                return enriched[0]

            # Khớp chuỗi con
            order = await Order.find_one({
                "$expr": {
                    "$regexMatch": {
                        "input": {"$toString": "$_id"},
                        "regex": re.escape(clean.lower())
                    }
                }
            })
            if order:
                enriched = await OrderService._enrich_orders([order])
                return enriched[0]

        return None

    @staticmethod
    async def _restore_order_inventory_and_voucher(order: Order, session) -> None:
        """Hoàn trả tồn kho và lượt voucher trong transaction hủy đơn."""
        for item in order.items:
            if item.quantity <= 0:
                raise HTTPException(status_code=409, detail="Đơn cũ có số lượng không hợp lệ, cần đối soát tồn kho.")
            product_id = item.inventory_product_id
            variant = item.reserved_variant
            if product_id is None:
                # Đơn cũ chỉ có mã sản phẩm, size và màu. Chỉ hoàn biến thể khi khớp duy nhất.
                product = await Product.find_one(Product.product_id == item.product_id, session=session)
                if not product:
                    raise HTTPException(status_code=409, detail=f"Không tìm thấy sản phẩm '{item.product_name}' để hoàn kho.")
                product_id = product.id
                if product.variants:
                    matches = OrderService._matching_variants(product, item)
                    if len(matches) != 1:
                        raise HTTPException(
                            status_code=409,
                            detail=f"Không xác định được biến thể của '{item.product_name}' trong đơn cũ.",
                        )
                    match = matches[0]
                    variant = ReservedVariant(sku=match.sku, size=match.size, color=match.color)
            await OrderService._adjust_inventory(item, product_id, variant, restore=True, session=session)

        if order.voucher_code:
            identity = {"_id": order.voucher_id} if order.voucher_id else {"code": order.voucher_code.strip().upper()}
            await Voucher.get_pymongo_collection().update_one(
                {**identity, "used_count": {"$gt": 0}}, {"$inc": {"used_count": -1}}, session=session
            )

    @staticmethod
    async def _record_delivered_purchases(order: Order, session) -> None:
        if not ObjectId.is_valid(order.user_id):
            return
        if await User.get(PydanticObjectId(order.user_id), session=session) is None:
            return

        product_ids = list(dict.fromkeys(item.product_id for item in order.items))
        products = await Product.get_pymongo_collection().find(
            {"product_id": {"$in": product_ids}},
            {"_id": 0, "product_id": 1},
            session=session,
        ).to_list(length=None)
        existing_ids = {product["product_id"] for product in products}
        purchases = [
            Interaction(
                user_id=order.user_id,
                product_id=product_id,
                interaction_type="purchase",
                rating=5.0,
                order_id=str(order.id),
            )
            for product_id in product_ids
            if product_id in existing_ids
        ]
        if purchases:
            await Interaction.insert_many(purchases, session=session)

    @staticmethod
    async def _change_status(
        order_id: PydanticObjectId,
        status: str,
        *,
        rejection_reason: Optional[str] = None,
        tracking_code: Optional[str] = None,
        carrier: Optional[str] = None,
        customer_id: str | None = None,
        is_admin: bool = False,
    ) -> tuple[Order, bool]:
        async def change(session) -> tuple[Order, bool]:
            order = await Order.get(order_id, session=session)
            if order is None:
                raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại hoặc mã đơn không hợp lệ.")
            if customer_id is not None and not is_admin and order.user_id != customer_id:
                raise HTTPException(status_code=403, detail="Bạn không có quyền thao tác trên đơn hàng này.")

            old = order.status.lower()
            new = status.lower()
            cancelled = old in CANCELLED_STATUSES
            delivered = old in DELIVERED_STATUSES
            if customer_id is not None and not cancelled and old not in PENDING_STATUSES:
                raise HTTPException(status_code=400, detail="Chỉ có thể hủy đơn đang chờ duyệt.")
            if cancelled:
                if new in CANCELLED_STATUSES:
                    return order, False
                raise HTTPException(status_code=409, detail="Đơn đã hủy hoặc từ chối không thể mở lại.")
            if delivered and new not in DELIVERED_STATUSES:
                raise HTTPException(status_code=409, detail="Đơn đã giao cần được xử lý qua quy trình trả hàng.")

            updates = {"status": status}
            if rejection_reason is not None:
                updates["rejection_reason"] = rejection_reason
            if tracking_code is not None:
                updates["tracking_code"] = tracking_code
            if carrier is not None:
                updates["carrier"] = carrier

            if new in CANCELLED_STATUSES:
                await OrderService._restore_order_inventory_and_voucher(order, session)
            if new in DELIVERED_STATUSES and not delivered:
                if OrderService._is_cod(order.payment_method) and order.payment_status == "unpaid":
                    updates["payment_status"] = "paid"
                    updates["paid_at"] = datetime.now(timezone.utc)
                # Tín hiệu purchase phải gắn với đơn đã giao và chỉ ghi một lần.
                await OrderService._record_delivered_purchases(order, session)

            await order.set(updates, session=session)
            return order, old != new

        return await OrderService._with_transaction(change)

    @staticmethod
    def _is_cod(payment_method: str) -> bool:
        return any(term in payment_method.lower() for term in ("cod", "tiền mặt", "thu hộ"))

    @staticmethod
    async def _notify_status_change(order: Order, changed: bool) -> None:
        try:
            await admin_service.invalidate_dashboard_cache()
        except Exception as exc:
            logger.warning("[OrderService] Dashboard cache invalidation failed: %s", exc)
        if changed:
            try:
                from app.services.notification_service import notification_service
                await notification_service.notify_order_status_change(order, order.status, tracking_code=order.tracking_code)
            except Exception as exc:
                logger.warning("[OrderService] Notification status change failed: %s", exc)

    @staticmethod
    async def update_order_status(
        order_id: Any,
        status: str,
        rejection_reason: Optional[str] = None,
        tracking_code: Optional[str] = None,
        carrier: Optional[str] = None
    ) -> Optional[Order]:
        """Cập nhật trạng thái đơn và hoàn kho sau khi hủy trong cùng transaction."""
        order = await OrderService.get_order_by_id(str(order_id))
        if not order:
            return None
        order, changed = await OrderService._change_status(
            order.id, status, rejection_reason=rejection_reason, tracking_code=tracking_code, carrier=carrier
        )
        await OrderService._notify_status_change(order, changed)
        return order

    @staticmethod
    async def update_payment_status(
        order_id: Any,
        payment_status: str,
        transaction_id: Optional[str] = None,
        payment_note: Optional[str] = None,
    ) -> Optional[Order]:
        """Cập nhật đối soát thanh toán mà không ghi đè thay đổi trạng thái đồng thời."""
        existing = await OrderService.get_order_by_id(str(order_id))
        if not existing:
            return None

        async def reconcile(session) -> Order:
            order = await Order.get(existing.id, session=session)
            if order is None:
                raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại.")
            status = order.status.lower()
            if payment_status == "paid":
                if status in CANCELLED_STATUSES:
                    raise HTTPException(status_code=400, detail="Không thể thu tiền đơn đã hủy.")
                if OrderService._is_cod(order.payment_method) and status not in (
                    DELIVERED_STATUSES | {"shipping", "đang giao"}
                ):
                    raise HTTPException(status_code=400, detail="Chỉ đối soát COD khi đang giao hoặc đã giao.")
            if payment_status == "refunded" and order.payment_status not in {"paid", "refunded"}:
                raise HTTPException(status_code=409, detail="Chỉ hoàn tiền cho đơn đã thu tiền.")

            updates = {"payment_status": payment_status}
            if payment_status == "paid":
                updates["paid_at"] = order.paid_at or datetime.now(timezone.utc)
                if transaction_id is not None:
                    updates["transaction_id"] = transaction_id.strip() or None
            elif payment_status == "unpaid":
                updates.update({"paid_at": None, "transaction_id": None, "payment_note": None})
            if payment_note is not None:
                updates["payment_note"] = payment_note.strip() or None
            await order.set(updates, session=session)
            return order

        order = await OrderService._with_transaction(reconcile)
        await OrderService._notify_status_change(order, False)
        return order

    @staticmethod
    async def cancel_order(order_id: Any, user_id: str, is_admin: bool = False) -> Order:
        """Hủy đơn đang chờ duyệt và hoàn kho đúng một lần."""
        order = await OrderService.get_order_by_id(str(order_id))
        if not order:
            raise HTTPException(status_code=404, detail="Đơn hàng không tồn tại hoặc mã đơn không hợp lệ.")
        order, changed = await OrderService._change_status(
            order.id, "cancelled", rejection_reason="Khách hàng yêu cầu hủy đơn",
            customer_id=user_id, is_admin=is_admin,
        )
        await OrderService._notify_status_change(order, changed)
        return order


order_service = OrderService()
