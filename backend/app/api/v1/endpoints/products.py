from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.api.deps import get_current_admin_user
from app.models.user import User
from app.schemas.product import (
    ProductCreate,
    ProductDeleteResponse,
    ProductDependenciesResponse,
    ProductHistoryResponse,
    ProductResponse,
    ProductStatusUpdate,
    ProductUpdate,
    VisualSearchRequest,
    VisualSearchResponse,
)
from app.services.product_service import product_service
from app.services.visual_search_service import visual_search_service

router = APIRouter()


@router.post("/visual-search", response_model=VisualSearchResponse)
async def visual_search_products(request: VisualSearchRequest) -> Dict[str, Any]:
    """Tìm kiếm & gợi ý sản phẩm bằng Đặc trưng Hình ảnh (Visual 512D) kết hợp Vector nhúng NCF 32D."""
    return await visual_search_service.search_by_visual_features(
        image_base64=request.image_base64,
        reference_product_id=request.reference_product_id,
        sport_type=request.sport_type,
        filename=request.filename,
        top_k=request.top_k,
    )


@router.get("/", response_model=List[ProductResponse])
@router.get("", response_model=List[ProductResponse], include_in_schema=False)
async def get_products(
    response: Response,
    skip: int = Query(0, ge=0, description="Số lượng bản ghi bỏ qua"),
    limit: int = Query(20, ge=1, le=2000, description="Số lượng bản ghi tối đa lấy về"),
    category: Optional[str] = Query(None, description="Lọc theo danh mục"),
    product_type: Optional[str] = Query(None, description="Lọc theo Loại sản phẩm"),
    sport_type: Optional[str] = Query(None, description="Lọc theo Môn thể thao"),
    search: Optional[str] = Query(None, description="Tìm kiếm theo tên sản phẩm"),
    brand: Optional[str] = Query(None, description="Thương hiệu"),
    min_price: Optional[float] = Query(None, description="Giá thấp nhất"),
    max_price: Optional[float] = Query(None, description="Giá cao nhất"),
    sizes: Optional[str] = Query(None, description="Kích thước, phân tách bằng dấu phẩy"),
    colors: Optional[str] = Query(None, description="Màu sắc, phân tách bằng dấu phẩy"),
    gender: Optional[str] = Query(None, description="Giới tính (Nam, Nữ, Unisex)"),
    is_promotion: Optional[bool] = Query(None, description="Lọc sản phẩm đang giảm giá"),
    sort_by: Optional[str] = Query(
        None,
        description="Sắp xếp: discount_desc, price_asc, price_desc, sold_desc, rating_desc",
    ),
    include_hidden: bool = Query(False, description="Bao gồm cả sản phẩm bị ẩn"),
    include_deleted: bool = Query(False, description="Bao gồm cả sản phẩm trong thùng rác"),
    include_inactive: bool = Query(False, description="Bao gồm cả sản phẩm đã ngừng kinh doanh"),
    include_order_stats: bool = Query(
        False,
        description="Kèm thông tin có đơn hàng phát sinh hay chưa (Admin)",
    ),
) -> List[Any]:
    """Lấy danh sách sản phẩm có lọc đa tiêu chí, phân trang và header X-Total-Count."""
    products, total = await product_service.get_products_with_count(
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
        include_order_stats=include_order_stats,
    )
    response.headers["X-Total-Count"] = str(total)
    response.headers["Access-Control-Expose-Headers"] = "X-Total-Count"
    return products


@router.get("/brands", response_model=List[str])
async def get_brands() -> List[str]:
    """Lấy danh sách các thương hiệu có trong hệ thống."""
    return await product_service.get_distinct_brands()


@router.get("/featured", response_model=List[ProductResponse])
async def get_featured_products(
    limit: int = Query(5, description="Số lượng sản phẩm nổi bật"),
) -> List[Any]:
    """Lấy danh sách sản phẩm nổi bật (cho Banner)."""
    return await product_service.get_featured_products(limit=limit)


@router.get("/{product_id}/history", response_model=ProductHistoryResponse)
async def get_product_history(
    product_id: str,
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Lấy lịch sử chỉnh sửa sản phẩm (Dành cho Quản trị viên)."""
    history_data = await product_service.get_product_history(product_id)
    if not history_data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy sản phẩm")
    return history_data


@router.get("/{product_id}/check-dependencies", response_model=ProductDependenciesResponse)
async def check_dependencies(
    product_id: str,
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, Any]:
    """Kiểm tra sản phẩm có đơn hàng, đánh giá hoặc tương tác AI không trước khi xóa vĩnh viễn."""
    product = await product_service.get_product_by_id(product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy sản phẩm")
    return await product_service.check_product_dependencies(product_id)


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(product_id: str) -> Any:
    """Lấy chi tiết một sản phẩm theo product_id."""
    product = await product_service.get_product_by_id(product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy sản phẩm")
    return product


@router.post("/", response_model=ProductResponse)
@router.post("", response_model=ProductResponse, include_in_schema=False)
async def create_product(
    product_data: ProductCreate,
    current_admin: User = Depends(get_current_admin_user),
) -> Any:
    """Thêm sản phẩm mới (Dành cho Quản trị viên)."""
    new_product = await product_service.create_product(product_data, admin_user=current_admin)
    if not new_product:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mã sản phẩm đã tồn tại")
    return new_product


@router.put("/{product_id}", response_model=ProductResponse)
@router.patch("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: str,
    product_data: ProductUpdate,
    current_admin: User = Depends(get_current_admin_user),
) -> Any:
    """Cập nhật sản phẩm & tự động lưu vết người sửa từ JWT Token (Dành cho Quản trị viên)."""
    updated_product = await product_service.update_product(
        product_id,
        product_data,
        admin_user=current_admin,
    )
    if not updated_product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy sản phẩm")
    return updated_product


@router.patch("/{product_id}/status", response_model=ProductResponse)
async def update_product_status(
    product_id: str,
    status_data: ProductStatusUpdate,
    current_admin: User = Depends(get_current_admin_user),
) -> Any:
    """Chuyển trạng thái Ngừng kinh doanh / Mở bán lại cho sản phẩm (Dành cho Quản trị viên)."""
    updated_product = await product_service.update_product_status(
        product_id,
        is_active=status_data.is_active,
        admin_user=current_admin,
    )
    if not updated_product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Không tìm thấy sản phẩm")
    return updated_product


@router.delete("/{product_id}", response_model=ProductDeleteResponse)
async def delete_product(
    product_id: str,
    force: bool = False,
    current_admin: User = Depends(get_current_admin_user),
) -> Dict[str, str]:
    """Xóa sản phẩm (chặn xóa cứng nếu đã phát sinh đơn hàng hoặc ràng buộc dữ liệu)."""
    success, reason, status_code = await product_service.delete_product(product_id, force=force)
    if not success:
        raise HTTPException(status_code=status_code, detail=reason)
    return {"status": "success", "message": "Đã xóa vĩnh viễn sản phẩm"}
