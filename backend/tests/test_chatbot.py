from datetime import datetime, timedelta, timezone
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, patch

from beanie.odm.fields import ExpressionField
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.v1.endpoints.chatbot import router
from app.models.product import Product, ProductVariant
from app.models.voucher import Voucher
from app.services.chatbot_nlu import extract_price_range
from app.services.chatbot_service import chatbot_repository
from app.services.order_service import OrderService
from app.schemas.order import OrderCreate, OrderItemCreate


def running_shoes(*variants: ProductVariant, **fields) -> Product:
    return Product.model_construct(
        product_id="running-test",
        name="Giày chạy bộ thử nghiệm",
        sport_type="Chạy bộ",
        product_type="Giày dép",
        price=1_400_000,
        image_url="/test-product.png",
        stock=sum(variant.stock for variant in variants),
        variants=list(variants),
        **fields,
    )


class ChatbotTests(IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        app = FastAPI()
        app.include_router(router, prefix="/api/v1/chatbot")
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)

    async def ask(self, message: str, **fields) -> dict:
        response = await self.client.post("/api/v1/chatbot/ask", json={"message": message, **fields})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_vietnamese_prices_and_price_ranges(self) -> None:
        for message, expected in [
            ("dưới 1m2", (None, 1_200_000)),
            ("dưới 1.200.000", (None, 1_200_000)),
            ("không quá 500000", (None, 500_000)),
            ("dưới 600.000đ", (None, 600_000)),
            ("từ 500k đến 2 triệu", (500_000, 2_000_000)),
            ("từ 500000 đến 2 triệu", (500_000, 2_000_000)),
            ("cao 1m72, nặng 68kg", (None, None)),
            ("size 42-43", (None, None)),
            ("Running shoes under 1.5M", (None, 1_500_000)),
        ]:
            with self.subTest(message=message):
                self.assertEqual(extract_price_range(message), expected)

    async def test_budget_is_not_a_height(self) -> None:
        product = running_shoes(ProductVariant(size="42", color="Đen", stock=1, price=1_100_000))
        with patch.object(chatbot_repository, "find_search_candidates", return_value=[product]):
            answer = await self.ask("Giày chạy bộ dưới 1m2")

        self.assertEqual(answer["intent"], "product_search")
        self.assertEqual(answer["search_context"]["max_price"], 1_200_000)
        self.assertIsNone(answer["size_advice"])
        card = answer["products"][0]
        self.assertEqual(card["final_price"], 1_100_000)
        self.assertIsNone(card["rating"])
        self.assertNotIn("match_percent", card)

    async def test_a_half_size_is_not_an_integer_size(self) -> None:
        product = running_shoes(
            ProductVariant(size="42", color="Đen", stock=1),
            ProductVariant(size="42.5", color="Đen", stock=0),
        )
        with patch.object(chatbot_repository, "find_search_candidates", return_value=[product]):
            answer = await self.ask("Giày chạy bộ size 42,5")

        self.assertEqual(answer["search_context"]["size"], "42.5")
        self.assertEqual(answer["products"], [])
        self.assertIn("chưa tìm thấy", answer["reply"])

    async def test_follow_up_checks_stock_and_price_on_the_same_variant(self) -> None:
        product = running_shoes(
            ProductVariant(size="42.5", color="Đen", stock=1, price=1_500_000),
            ProductVariant(size="42.5", color="Trắng", stock=1, price=900_000),
            ProductVariant(size="42", color="Đen", stock=1, price=800_000),
        )
        with patch.object(chatbot_repository, "find_search_candidates", return_value=[product]) as search:
            first = await self.ask("Giày chạy bộ size 42.5 dưới 1.200.000")
            second = await self.ask("Còn màu đen không?", search_context=first["search_context"])
            third = await self.ask("Dưới 2 triệu", search_context=second["search_context"])

        self.assertEqual(first["products"][0]["preferred_color"], "Trắng")
        self.assertEqual(second["search_context"]["sport_type"], "Chạy bộ")
        self.assertEqual(second["search_context"]["max_price"], 1_200_000)
        self.assertEqual(second["products"], [])
        self.assertEqual(third["products"][0]["preferred_color"], "Đen")
        self.assertEqual(third["products"][0]["preferred_size"], "42.5")
        self.assertEqual(third["products"][0]["variants"][0]["stock"], 1)
        self.assertTrue(all(call.kwargs["sport_type"] == "Chạy bộ" for call in search.call_args_list))

    async def test_voucher_listing_excludes_unavailable_codes(self) -> None:
        now = datetime.now(timezone.utc)
        vouchers = [
            Voucher.model_construct(code="KADY10", discount_type="percent", discount_value=10,
                                    valid_until=now - timedelta(days=1)),
            Voucher.model_construct(code="FUTURE", discount_type="fixed", discount_value=20_000,
                                    valid_from=now + timedelta(days=1)),
            Voucher.model_construct(code="USED", discount_type="fixed", discount_value=20_000,
                                    used_count=1, usage_limit=1),
            Voucher.model_construct(code="ACTIVE", discount_type="percent", discount_value=12.5,
                                    max_discount=60_000),
        ]
        with (
            patch.object(chatbot_repository, "find_active_vouchers", return_value=vouchers) as active,
            patch.object(chatbot_repository, "find_discounted_products", return_value=[]),
        ):
            promo = await self.ask("Mã giảm giá hôm nay")
            active.return_value = []
            empty = await self.ask("Promo codes", language="en")

        self.assertEqual([card["code"] for card in promo["vouchers"]], ["ACTIVE"])
        self.assertIn("12,5%", promo["vouchers"][0]["description"])
        self.assertIn("60.000đ", promo["vouchers"][0]["description"])
        self.assertEqual(empty["intent"], "voucher")
        self.assertEqual(empty["vouchers"], [])

    async def test_shipping_answer_matches_checkout(self) -> None:
        shipping = await self.ask("Phí ship giày chạy bộ bao nhiêu?")
        tracking = await self.ask("Tra cứu đơn hàng bằng số điện thoại")
        order = OrderCreate(customer_name="QA", customer_phone="0900000000", customer_address="QA",
                            payment_method="COD", items=[{"product_id": "qa", "quantity": 1}], shipping_id="fast")

        self.assertEqual(shipping["intent"], "policy_info")
        self.assertEqual(OrderService._shipping(order, 500_000)[1], 5_000)
        self.assertIn("35.000đ → **5.000đ**", shipping["reply"])
        self.assertIn("mã đơn", tracking["reply"])
        self.assertIn("mã truy cập", tracking["reply"])

    async def test_size_advice_keeps_measurements_between_turns(self) -> None:
        with patch.object(chatbot_repository, "find_products_for_size_advice", return_value=[]):
            first = await self.ask("Tôi cao 1m80")
            second = await self.ask("nặng 68kg", size_context=first["size_context"])
            third = await self.ask("Nam", size_context=second["size_context"])

        self.assertIsNone(first["size_advice"])
        self.assertEqual(second["size_context"]["height_cm"], 180)
        self.assertEqual(second["size_context"]["weight_kg"], 68)
        self.assertIsNone(second["size_advice"])
        self.assertEqual(third["size_advice"]["clothing_size"], "XL")
        self.assertIsNone(third["size_context"])

    async def test_future_product_discount_matches_checkout(self) -> None:
        variant = ProductVariant(size="42", color="Đen", stock=1, price=1_100_000)
        product = running_shoes(
            variant,
            discount_percent=20,
            discount_start_date=datetime.now(timezone.utc) + timedelta(days=1),
        )
        with (
            patch.object(chatbot_repository, "find_search_candidates", return_value=[product]),
            patch.object(Product, "product_id", ExpressionField("product_id"), create=True),
            patch.object(Product, "find_one", new=AsyncMock(return_value=product)),
        ):
            response = await self.ask("Giày chạy bộ dưới 1m2")
            order_item, _ = await OrderService._price_item(
                OrderItemCreate(product_id=product.product_id, size="42", color="Đen", quantity=1), None
            )

        card = response["products"][0]
        self.assertEqual(card["discount_percent"], 0)
        self.assertEqual(card["final_price"], order_item.price)
