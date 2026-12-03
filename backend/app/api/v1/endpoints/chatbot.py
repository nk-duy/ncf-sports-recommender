import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status

from app.api.deps import get_current_user_optional
from app.models.user import User
from app.schemas.chatbot import ChatbotMessageRequest, ChatbotResponse
from app.services.chatbot_service import chatbot_service

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/ask", response_model=ChatbotResponse)
async def ask_product_advisor_chatbot(
    request: ChatbotMessageRequest,
    current_user: Optional[User] = Depends(get_current_user_optional),
) -> ChatbotResponse:
    """
    Chatbot AI Tư vấn Sản phẩm KADY Sports:
    - Phân tích ngôn ngữ tự nhiên (bộ môn, loại hàng, khoảng giá, số đo cơ thể).
    - Cá nhân hóa thứ hạng bằng mô hình học sâu NeuMF 32D + gợi ý bán kèm Cosine 32D.
    - Khử trùng lặp sản phẩm qua _filter_duplicate_recs.
    """
    try:
        return await chatbot_service.process_message(request, current_user=current_user)
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Chatbot ask error: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Không thể xử lý yêu cầu tư vấn sản phẩm lúc này.",
        ) from exc
