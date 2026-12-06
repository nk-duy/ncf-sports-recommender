from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class LatentRadarItem(BaseModel):
    """Điểm tương thích tiềm ẩn của người dùng cho từng bộ môn trên Biểu đồ Radar 8 chiều."""

    sport_type: str
    ncf_affinity: float
    visual_affinity: float
    combined_affinity: float
    sample_count: int
    is_interested: bool


class LogImpressionRequest(BaseModel):
    """Payload ghi nhận lượt hiển thị danh sách sản phẩm gợi ý."""

    model_config = ConfigDict(extra="allow")

    recommended_product_ids: List[str] = Field(default_factory=list)
    source: Optional[str] = None
    placement: Optional[str] = None
    user_id: Optional[str] = None


class LogImpressionResponse(BaseModel):
    """Kết quả sau khi ghi nhận impression."""

    impression_id: str
    status: str


class TrackClickRequest(BaseModel):
    """Payload ghi nhận lượt click vào sản phẩm gợi ý."""

    model_config = ConfigDict(extra="allow")

    impression_id: str = ""
    product_id: str = ""
    user_id: Optional[str] = None

