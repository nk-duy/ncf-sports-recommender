from typing import List, Literal, Optional
from pydantic import BaseModel

DashboardRange = Literal["7d", "30d", "12m", "all"]
DashboardGranularity = Literal["day", "month"]


class DashboardStatsResponse(BaseModel):
    """Chỉ số thống kê tổng quan nhanh cho Admin Dashboard."""

    total_users: int
    total_products: int
    total_orders: int
    total_revenue: float
    pending_orders: int


class DashboardKPIs(BaseModel):
    total_revenue: int
    revenue_growth_percent: Optional[float] = None
    gross_profit: int
    gross_margin_percent: float
    used_fallback_cost_items: int
    total_orders: int
    valid_orders: int
    cancelled_orders: int
    cancel_rate_percent: float
    pending_orders: int
    aov: int
    low_stock_count: int
    out_of_stock_count: int
    critical_stock_count: int
    slow_moving_count: int
    total_active_products: int
    total_users: int


class RevenueProfitPoint(BaseModel):
    key: str
    label: str
    revenue: int
    gross_profit: int
    margin_percent: float
    orders: int


class CategoryRevenueItem(BaseModel):
    name: str
    revenue: int
    gross_profit: int
    quantity_sold: int
    share_percent: float


class TopProductItem(BaseModel):
    rank: int
    product_id: str
    name: str
    short_name: str
    sport_type: str
    image_url: str
    stock: int
    is_active: bool
    quantity_sold: int
    revenue: int
    gross_profit: int
    margin_percent: float


class LowStockItem(BaseModel):
    product_id: str
    name: str
    sport_type: str
    image_url: str
    price: int
    import_price: int
    stock: int


class SlowMovingItem(BaseModel):
    product_id: str
    name: str
    sport_type: str
    image_url: str
    price: int
    import_price: int
    stock: int
    sold_30d: int
    discount_percent: int
    inventory_value: int


class InventoryAlerts(BaseModel):
    low_stock: List[LowStockItem]
    slow_moving: List[SlowMovingItem]


class FunnelRawBreakdown(BaseModel):
    view: int
    click: int
    add_to_cart: int
    wishlist: int
    purchase_interactions: int
    valid_orders: int


class FunnelStep(BaseModel):
    key: str
    label: str
    detail: str
    count: int
    conversion_from_prev: float
    conversion_from_top: float


class ConversionFunnel(BaseModel):
    total_interactions_in_range: int
    total_interactions_all_time: int
    overall_conversion_rate: float
    raw_breakdown: FunnelRawBreakdown
    steps: List[FunnelStep]


class DashboardAnalyticsResponse(BaseModel):
    """Phản hồi thống kê chiến lược toàn diện cho Admin Dashboard."""

    range: DashboardRange
    granularity: DashboardGranularity
    generated_at: str
    kpis: DashboardKPIs
    revenue_profit_series: List[RevenueProfitPoint]
    category_revenue: List[CategoryRevenueItem]
    top_products: List[TopProductItem]
    inventory_alerts: InventoryAlerts
    conversion_funnel: ConversionFunnel

