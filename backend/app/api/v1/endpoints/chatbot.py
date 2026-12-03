from typing import Optional
from fastapi import APIRouter, Depends

from app.api.deps import get_current_user_optional
from app.models.user import User
from app.schemas.chatbot import ChatbotMessageRequest, ChatbotResponse
from app.services.chatbot_service import chatbot_service

router = APIRouter()


@router.post("/ask", response_model=ChatbotResponse)
async def ask_product_advisor_chatbot(
    request: ChatbotMessageRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """
    Chatbot AI Tư vấn Sản phẩm KADY Sports:
    - Phân tích ngôn ngữ tự nhiên (bộ môn, loại hàng, khoảng giá, số đo cơ thể).
    - Cá nhân hóa thứ hạng bằng mô hình học sâu NeuMF 32D + gợi ý bán kèm Cosine 32D.
    - Khử trùng lặp sản phẩm qua _filter_duplicate_recs.
    """
    return await chatbot_service.process_message(request, current_user=current_user)

