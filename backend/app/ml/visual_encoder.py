import base64
import io
import logging
import os
import urllib.request
from pathlib import Path
from typing import Any, List, Optional, Tuple

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("MKL_NUM_THREADS", "1")
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import numpy as np
from PIL import Image
import torch
import torch.nn as nn

try:
    torch.set_num_threads(1)
except Exception:
    pass

logger = logging.getLogger(__name__)

VISUAL_FEATURE_DIM = 512
WHITE_BG_THRESHOLD = 235  # Ngưỡng phát hiện pixel nền trắng / xám rất nhạt (R>235, G>235, B>235)

LOCAL_RESNET18_CACHE = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "saved_models",
    "resnet18_imagenet_backbone.pth",
)
TORCH_HUB_RESNET18_CACHE = str(
    Path.home() / ".cache" / "torch" / "hub" / "checkpoints" / "resnet18-f37072fd.pth"
)

_IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32).reshape(3, 1, 1)
_IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32).reshape(3, 1, 1)


class _BasicBlock(nn.Module):
    expansion = 1

    def __init__(self, inplanes: int, planes: int, stride: int = 1, downsample: Optional[nn.Module] = None):
        super().__init__()
        self.conv1 = nn.Conv2d(inplanes, planes, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(planes)
        self.relu = nn.ReLU(inplace=True)
        self.conv2 = nn.Conv2d(planes, planes, kernel_size=3, stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(planes)
        self.downsample = downsample
        self.stride = stride

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        identity = x
        out = self.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        if self.downsample is not None:
            identity = self.downsample(x)
        out += identity
        return self.relu(out)


class _ResNet18Backbone(nn.Module):
    """Kiến trúc ResNet-18 chuẩn (He et al., 2016) bỏ lớp fc cuối để xuất vector 512D."""

    def __init__(self):
        super().__init__()
        self.inplanes = 64
        self.conv1 = nn.Conv2d(3, 64, kernel_size=7, stride=2, padding=3, bias=False)
        self.bn1 = nn.BatchNorm2d(64)
        self.relu = nn.ReLU(inplace=True)
        self.maxpool = nn.MaxPool2d(kernel_size=3, stride=2, padding=1)
        self.layer1 = self._make_layer(64, 2, stride=1)
        self.layer2 = self._make_layer(128, 2, stride=2)
        self.layer3 = self._make_layer(256, 2, stride=2)
        self.layer4 = self._make_layer(512, 2, stride=2)
        self.avgpool = nn.AdaptiveAvgPool2d((1, 1))

    def _make_layer(self, planes: int, blocks: int, stride: int = 1) -> nn.Sequential:
        downsample = None
        if stride != 1 or self.inplanes != planes:
            downsample = nn.Sequential(
                nn.Conv2d(self.inplanes, planes, kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(planes),
            )
        layers = [_BasicBlock(self.inplanes, planes, stride, downsample)]
        self.inplanes = planes
        for _ in range(1, blocks):
            layers.append(_BasicBlock(self.inplanes, planes))
        return nn.Sequential(*layers)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = self.maxpool(self.relu(self.bn1(self.conv1(x))))
        x = self.layer1(x)
        x = self.layer2(x)
        x = self.layer3(x)
        x = self.layer4(x)
        x = self.avgpool(x)
        return torch.flatten(x, 1)


_ENCODER_MODEL: Optional[nn.Module] = None
_HAS_PRETRAINED_RESNET: bool = False
_ENCODER_INITIALIZED: bool = False
_ENCODER_BACKEND_NAME: str = "uninitialized"
_PROJ_MATRIX_256_TO_512: Optional[np.ndarray] = None


def _get_projection_matrix_512() -> np.ndarray:
    """
    Ma trận chiếu bảo toàn khoảng cách Cosine (256 -> 512, Seed=42) thuần NumPy,
    chỉ dùng cho tương thích ngược khi chiếu vector 48D backup.
    """
    global _PROJ_MATRIX_256_TO_512
    if _PROJ_MATRIX_256_TO_512 is None:
        rng = np.random.RandomState(42)
        mat = rng.normal(0.0, 1.0, size=(256, VISUAL_FEATURE_DIM)).astype(np.float32)
        norms = np.linalg.norm(mat, axis=0, keepdims=True) + 1e-8
        _PROJ_MATRIX_256_TO_512 = (mat / norms).astype(np.float32)
    return _PROJ_MATRIX_256_TO_512


def warm_load_visual_encoder() -> int:
    """
    Nạp nóng bộ trích xuất đặc trưng 512D vào RAM (< 10ms, không gọi mạng ngoài để tránh treo):
    - Nếu có sẵn checkpoint ResNet-18 trên đĩa: nạp _ResNet18Backbone pretrained.
    - Nếu không có checkpoint ngoài trên đĩa: dùng bộ trích xuất 512D Foreground-Focused
      HSV/RGB Histogram + Moments + Sobel HOG + Silhouette (khử nền trắng R,G,B > 235).
    """
    global _ENCODER_MODEL, _HAS_PRETRAINED_RESNET, _ENCODER_INITIALIZED, _ENCODER_BACKEND_NAME
    if _ENCODER_INITIALIZED:
        return VISUAL_FEATURE_DIM

    _get_projection_matrix_512()

    for cache_path in (LOCAL_RESNET18_CACHE, TORCH_HUB_RESNET18_CACHE):
        if os.path.exists(cache_path) and os.path.getsize(cache_path) > 1_000_000:
            try:
                state_dict = torch.load(cache_path, map_location="cpu", weights_only=True)
                backbone = _ResNet18Backbone()
                filtered = {k: v for k, v in state_dict.items() if not k.startswith("fc.")}
                backbone.load_state_dict(filtered, strict=True)
                backbone.eval()
                _ENCODER_MODEL = backbone
                _HAS_PRETRAINED_RESNET = True
                _ENCODER_BACKEND_NAME = "ResNet18-512D (Pretrained Local Cache)"
                break
            except Exception as e:
                logger.warning(f"[VisualEncoder] Không thể đọc cache {cache_path}: {e}")

    if not _HAS_PRETRAINED_RESNET:
        _ENCODER_BACKEND_NAME = "Foreground-Focused 512D (BG-Removed HSV/RGB + Sobel-HOG + Silhouette)"

    _ENCODER_INITIALIZED = True
    logger.info(f"[VisualEncoder] Đã nạp nóng bộ trích xuất 512D: {_ENCODER_BACKEND_NAME}")
    return VISUAL_FEATURE_DIM


def get_encoder_backend_name() -> str:
    warm_load_visual_encoder()
    return _ENCODER_BACKEND_NAME


def _rgb_to_hsv_np(arr: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Chuyển đổi mảng RGB chuẩn hóa [0, 1] kích thước (H, W, 3) sang H, S, V trong [0, 1]."""
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    delta = cmax - cmin

    h = np.zeros_like(cmax, dtype=np.float32)
    mask = delta > 1e-6

    r_mask = mask & (cmax == r)
    g_mask = mask & (cmax == g) & (~r_mask)
    b_mask = mask & (~r_mask) & (~g_mask)

    h[r_mask] = (((g[r_mask] - b[r_mask]) / delta[r_mask]) % 6.0) / 6.0
    h[g_mask] = (((b[g_mask] - r[g_mask]) / delta[g_mask]) + 2.0) / 6.0
    h[b_mask] = (((r[b_mask] - g[b_mask]) / delta[b_mask]) + 4.0) / 6.0
    h = np.clip(h, 0.0, 0.999999)

    s = np.where(cmax > 1e-6, delta / (cmax + 1e-8), 0.0).astype(np.float32)
    v = cmax.astype(np.float32)
    return h, s, v


def detect_white_background_mask(arr_u8: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
    """
    Phát hiện pixel nền trắng và xám rất nhạt:
    - `is_white_bg`: R > 235, G > 235, B > 235 (loại bỏ/giảm trọng số tối đa)
    - `is_light_gray_bg`: R > 224, G > 224, B > 224 và độ chênh màu (chroma) < 12 (bóng studio nhạt)
    """
    r = arr_u8[:, :, 0]
    g = arr_u8[:, :, 1]
    b = arr_u8[:, :, 2]
    is_white_bg = (r > WHITE_BG_THRESHOLD) & (g > WHITE_BG_THRESHOLD) & (b > WHITE_BG_THRESHOLD)
    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    chroma = cmax - cmin
    is_light_gray_bg = (~is_white_bg) & (r > 224) & (g > 224) & (b > 224) & (chroma < 12)
    return is_white_bg, is_light_gray_bg


def crop_to_foreground(img: Image.Image) -> Tuple[Image.Image, float, float]:
    """
    Tự động phát hiện vùng vật thể chính ở trung tâm bằng cách cắt bỏ viền nền trắng/xám nhạt
    (R > 235, G > 235, B > 235). Trả về:
    - Ảnh đã cắt gọn quanh vật thể chính (giúp bất biến tỷ lệ & loại bỏ nhiễu nền trắng lớn khi dán từ Clipboard)
    - `orig_fg_ratio`: Tỷ lệ pixel vật thể thực trên toàn khung ảnh gốc
    - `bbox_aspect`: Tỷ lệ khung hình min(w, h) / max(w, h) của vật thể (bóng tròn ~ 0.95-1.0, vớ/vợt ~ 0.4-0.6)
    """
    rgb = img.convert("RGB")
    w, h = rgb.size
    if w <= 4 or h <= 4:
        return rgb, 0.0, 1.0

    # Phân tích mặt nạ vật thể ở độ phân giải nhanh (tối đa 160px)
    scale = min(1.0, 160.0 / float(max(w, h)))
    sw = max(16, int(round(w * scale)))
    sh = max(16, int(round(h * scale)))
    small_arr = np.asarray(rgb.resize((sw, sh), Image.Resampling.BILINEAR), dtype=np.uint8)

    is_white_bg, is_light_gray_bg = detect_white_background_mask(small_arr)
    fg_mask = ~(is_white_bg | is_light_gray_bg)
    orig_fg_ratio = float(np.mean(fg_mask))

    # Nếu ảnh hầu như toàn trắng (< 1.5% pixel vật thể), giữ nguyên ảnh và báo fg_ratio thấp
    if orig_fg_ratio < 0.015:
        return rgb, orig_fg_ratio, 1.0

    # Nếu vật thể chiếm < 96% khung hình (có viền trắng xung quanh), cắt chặt theo bounding box
    if orig_fg_ratio < 0.96:
        row_density = np.mean(fg_mask, axis=1)
        col_density = np.mean(fg_mask, axis=0)
        # Bỏ qua các điểm nhiễu lấm tấm ở rìa (< 1.5% chiều rộng/cao)
        active_rows = np.where(row_density >= 0.015)[0]
        active_cols = np.where(col_density >= 0.015)[0]
        if len(active_rows) >= 3 and len(active_cols) >= 3:
            y0, y1 = int(active_rows[0]), int(active_rows[-1]) + 1
            x0, x1 = int(active_cols[0]), int(active_cols[-1]) + 1
            bw = max(1, x1 - x0)
            bh = max(1, y1 - y0)
            bbox_aspect = float(min(bw, bh)) / float(max(bw, bh))

            # Quy đổi tọa độ về ảnh gốc kèm biên đệm nhỏ 4%
            ox0 = max(0, int(np.floor((x0 / sw) * w - 0.04 * (bw / sw) * w)))
            ox1 = min(w, int(np.ceil((x1 / sw) * w + 0.04 * (bw / sw) * w)))
            oy0 = max(0, int(np.floor((y0 / sh) * h - 0.04 * (bh / sh) * h)))
            oy1 = min(h, int(np.ceil((y1 / sh) * h + 0.04 * (bh / sh) * h)))

            if (ox1 - ox0) >= 8 and (oy1 - oy0) >= 8:
                return rgb.crop((ox0, oy0, ox1, oy1)), orig_fg_ratio, bbox_aspect

    bbox_aspect = float(min(w, h)) / float(max(w, h))
    return rgb, orig_fg_ratio, bbox_aspect


def _compute_sobel_3x3(gray: np.ndarray) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Tính đạo hàm biên cạnh Sobel 3x3 chuẩn (Gx, Gy, Magnitude) bằng NumPy thuần."""
    p = np.pad(gray, ((1, 1), (1, 1)), mode="edge")
    gx = (
        -1.0 * p[:-2, :-2] + 1.0 * p[:-2, 2:]
        - 2.0 * p[1:-1, :-2] + 2.0 * p[1:-1, 2:]
        - 1.0 * p[2:, :-2] + 1.0 * p[2:, 2:]
    ) * 0.25
    gy = (
        -1.0 * p[:-2, :-2] - 2.0 * p[:-2, 1:-1] - 1.0 * p[:-2, 2:]
        + 1.0 * p[2:, :-2] + 2.0 * p[2:, 1:-1] + 1.0 * p[2:, 2:]
    ) * 0.25
    mag = np.sqrt(gx * gx + gy * gy + 1e-12)
    return gx, gy, mag


def _safe_l2_norm(vec: np.ndarray) -> np.ndarray:
    arr = np.asarray(vec, dtype=np.float32).flatten()
    n = float(np.linalg.norm(arr))
    if n < 1e-8:
        return np.zeros_like(arr, dtype=np.float32)
    return (arr / n).astype(np.float32)


def _resize_preserve_aspect(img: Image.Image, target_size: int = 64) -> Image.Image:
    """
    Chuẩn hóa ảnh vật thể về khung vuông target_size x target_size nhưng GIỮ ĐÚNG tỷ lệ khung hình gốc
    bằng padding trắng cân đối ở giữa (letterbox), tránh kéo giãn bóp méo vật thể ngang (như giày thể thao)
    thành hình vuông.
    """
    rgb = img.convert("RGB")
    w, h = rgb.size
    if w <= 0 or h <= 0:
        return Image.new("RGB", (target_size, target_size), (255, 255, 255))

    scale = float(target_size) / float(max(w, h))
    new_w = max(1, min(target_size, int(round(w * scale))))
    new_h = max(1, min(target_size, int(round(h * scale))))
    resized = rgb.resize((new_w, new_h), Image.Resampling.BILINEAR)

    canvas = Image.new("RGB", (target_size, target_size), (255, 255, 255))
    offset_x = (target_size - new_w) // 2
    offset_y = (target_size - new_h) // 2
    canvas.paste(resized, (offset_x, offset_y))
    return canvas


def _extract_foreground_visual_512d(img: Image.Image) -> np.ndarray:
    """
    Bộ trích xuất đặc trưng thị giác 512D cân bằng 50% Hình thái/Biên cạnh - 50% Màu sắc:
    - Tự động cắt bỏ viền trắng, giữ đúng tỷ lệ khung hình gốc bằng padding cân đối (letterbox 64x64)
      và giảm tối đa trọng số pixel nền trắng/xám nhạt (R>235, G>235, B>235).
    - Block A (144D, 24% năng lượng): Biểu đồ HSV (Hue-Saturation 2D, Hue 36-bin làm mịn vòng, Value 12-bin, Chromatic Stats).
    - Block B ( 96D, 14% năng lượng): Biểu đồ RGB 3D (4x4x4) & Moments màu RGB theo vòng tâm vật thể.
    - Block C (128D, 50% năng lượng): Biên cạnh Sobel 3x3 (HOG 2x2 + HOG toàn cục) & Hình học Silhouette (độ tròn, tỷ lệ ngang/dọc).
    - Block D (144D, 12% năng lượng): Lưới không gian 4x4 chỉ tính trên pixel vật thể (ô nền trắng = 0.0).
    Tổng chính xác: 144 + 96 + 128 + 144 = 512 chiều chuẩn hóa L2 (50% Hình thái/Biên cạnh + 50% Màu sắc).
    """
    cropped, orig_fg_ratio, bbox_aspect = crop_to_foreground(img)
    cw, ch = cropped.size
    horiz_ratio = float(cw) / float(max(1, cw + ch))  # ~0.67 vật thể ngang (giày), 0.50 vuông/tròn (bóng), ~0.33 dọc (vớ/vợt)
    roi = _resize_preserve_aspect(cropped, target_size=64)
    arr_u8 = np.asarray(roi, dtype=np.uint8)
    arr = arr_u8.astype(np.float32) / 255.0  # (64, 64, 3)

    is_white_bg, is_light_gray_bg = detect_white_background_mask(arr_u8)
    fg_bool = ~(is_white_bg | is_light_gray_bg)

    # Trọng số tâm vật thể (Gaussian ưu tiên vùng trung tâm)
    yy, xx = np.mgrid[0:64, 0:64].astype(np.float32)
    ny = (yy - 31.5) / 32.0
    nx = (xx - 31.5) / 32.0
    dist2 = nx * nx + ny * ny
    center_prior = np.exp(-0.85 * dist2).astype(np.float32)

    # Giảm trọng số tối đa nền trắng (0.002) và xám rất nhạt (0.03)
    fg_w = center_prior.copy()
    fg_w[is_light_gray_bg] *= 0.03
    fg_w[is_white_bg] *= 0.002

    # Nếu toàn ảnh thực sự là nền trắng (< 1% pixel vật thể), trả về vector gần bằng 0 (chỉ đánh dấu nền trắng)
    fg_sum = float(np.sum(fg_w[fg_bool]))
    if orig_fg_ratio < 0.015 or fg_sum < 1e-4:
        blank_vec = np.zeros(VISUAL_FEATURE_DIM, dtype=np.float32)
        blank_vec[-1] = 1.0  # Chữ ký nhận diện ảnh nền trắng toàn phần
        return blank_vec

    w_norm = fg_w / (float(np.sum(fg_w)) + 1e-8)
    h_ch, s_ch, v_ch = _rgb_to_hsv_np(arr)

    # =========================================================================
    # BLOCK A (144D): Đặc trưng màu sắc HSV của vật thể (chống trộn màu RGB trung bình)
    # =========================================================================
    # Chỉ tính Hue trên pixel vật thể có màu thực (S > 0.16, V > 0.10)
    chroma_mask = fg_bool & (s_ch > 0.16) & (v_ch > 0.10)
    chroma_w = np.where(chroma_mask, fg_w * (0.35 + 0.65 * s_ch), 0.0).astype(np.float32)
    chroma_w_sum = float(np.sum(chroma_w))

    # A1. 2D Hue (18 bins) x Saturation (4 bins) = 72 dims
    h_idx_18 = np.clip((h_ch * 18.0).astype(np.int32), 0, 17)
    s_idx_4 = np.clip((s_ch * 4.0).astype(np.int32), 0, 3)
    hs_hist = np.zeros((18, 4), dtype=np.float32)
    if chroma_w_sum > 1e-6:
        np.add.at(hs_hist, (h_idx_18, s_idx_4), chroma_w)
        # Làm mịn nhẹ dọc trục Hue (vòng tròn 0..17) để dung sai sắc độ vàng/xanh
        hs_hist = 0.20 * np.roll(hs_hist, -1, axis=0) + 0.60 * hs_hist + 0.20 * np.roll(hs_hist, 1, axis=0)
        hs_hist = hs_hist / (float(np.sum(hs_hist)) + 1e-8)
    a1_hs = np.sqrt(np.maximum(hs_hist.flatten(), 0.0))  # Hellinger transform tăng độ nhạy màu phụ

    # A2. Fine 36-bin Hue Histogram (mỗi bin 10 độ, làm mịn vòng tròn) = 36 dims
    h_idx_36 = np.clip((h_ch * 36.0).astype(np.int32), 0, 35)
    h36 = np.zeros(36, dtype=np.float32)
    if chroma_w_sum > 1e-6:
        np.add.at(h36, h_idx_36, chroma_w)
        h36 = 0.25 * np.roll(h36, -1) + 0.50 * h36 + 0.25 * np.roll(h36, 1)
        h36 = h36 / (float(np.sum(h36)) + 1e-8)
    a2_h36 = np.sqrt(np.maximum(h36, 0.0))

    # A3. 12-bin Value (độ sáng) trên pixel vật thể = 12 dims
    v_idx_12 = np.clip((v_ch * 12.0).astype(np.int32), 0, 11)
    v12 = np.zeros(12, dtype=np.float32)
    np.add.at(v12, v_idx_12, np.where(fg_bool, fg_w, 0.0))
    v12 = np.sqrt(np.maximum(v12 / (float(np.sum(v12)) + 1e-8), 0.0))

    # A4. Thống kê độ bão hòa & 12 dải màu ngữ nghĩa (đỏ, cam, vàng, xanh lá, cyan, xanh dương, tím, đen, xám, trắng vật thể) = 24 dims
    fg_total_w = float(np.sum(np.where(fg_bool, fg_w, 0.0))) + 1e-8
    chromatic_ratio = float(np.sum(np.where(chroma_mask, fg_w, 0.0))) / fg_total_w
    dark_ratio = float(np.sum(np.where(fg_bool & (v_ch < 0.22), fg_w, 0.0))) / fg_total_w
    gray_ratio = float(np.sum(np.where(fg_bool & (s_ch <= 0.16) & (v_ch >= 0.22) & (v_ch < 0.80), fg_w, 0.0))) / fg_total_w
    bright_neutral_ratio = float(np.sum(np.where(fg_bool & (s_ch <= 0.16) & (v_ch >= 0.80), fg_w, 0.0))) / fg_total_w

    h_deg = h_ch * 360.0
    red_r = float(np.sum(np.where(chroma_mask & ((h_deg < 22) | (h_deg >= 335)), fg_w, 0.0))) / fg_total_w
    orange_r = float(np.sum(np.where(chroma_mask & (h_deg >= 22) & (h_deg < 44), fg_w, 0.0))) / fg_total_w
    yellow_r = float(np.sum(np.where(chroma_mask & (h_deg >= 44) & (h_deg < 76), fg_w, 0.0))) / fg_total_w
    green_r = float(np.sum(np.where(chroma_mask & (h_deg >= 76) & (h_deg < 165), fg_w, 0.0))) / fg_total_w
    cyan_r = float(np.sum(np.where(chroma_mask & (h_deg >= 165) & (h_deg < 200), fg_w, 0.0))) / fg_total_w
    blue_r = float(np.sum(np.where(chroma_mask & (h_deg >= 200) & (h_deg < 260), fg_w, 0.0))) / fg_total_w
    purple_r = float(np.sum(np.where(chroma_mask & (h_deg >= 260) & (h_deg < 335), fg_w, 0.0))) / fg_total_w

    # Đặc trưng cặp màu nổi bật (ví dụ Vàng + Xanh dương rất đặc trưng cho bóng chuyền thi đấu!)
    yellow_blue_pair = float(np.sqrt(max(0.0, yellow_r * blue_r))) * 2.5
    red_blue_pair = float(np.sqrt(max(0.0, red_r * blue_r))) * 2.0
    yellow_green_pair = float(np.sqrt(max(0.0, yellow_r * green_r))) * 2.0

    # Moments của S, V và Hue vòng tròn trên pixel vật thể
    mean_s = float(np.sum(s_ch * w_norm))
    std_s = float(np.sqrt(max(0.0, float(np.sum(((s_ch - mean_s) ** 2) * w_norm)))))
    mean_v = float(np.sum(v_ch * w_norm))
    std_v = float(np.sqrt(max(0.0, float(np.sum(((v_ch - mean_v) ** 2) * w_norm)))))
    if chroma_w_sum > 1e-6:
        cw_n = chroma_w / chroma_w_sum
        hue_rad = h_ch * (2.0 * np.pi)
        mean_h_cos = float(np.sum(np.cos(hue_rad) * cw_n))
        mean_h_sin = float(np.sum(np.sin(hue_rad) * cw_n))
        mean_h2_cos = float(np.sum(np.cos(2.0 * hue_rad) * cw_n))
        mean_h2_sin = float(np.sum(np.sin(2.0 * hue_rad) * cw_n))
        # Entropy độ đa màu của vật thể
        nz_h = h36[h36 > 1e-6]
        hue_entropy = float(-np.sum(nz_h * np.log(nz_h)) / np.log(36.0))
        top2_hue_mass = float(np.sum(np.sort(h36)[-4:]))
    else:
        mean_h_cos = mean_h_sin = mean_h2_cos = mean_h2_sin = hue_entropy = top2_hue_mass = 0.0

    a4_stats = np.array([
        chromatic_ratio, dark_ratio, gray_ratio, bright_neutral_ratio,
        red_r, orange_r, yellow_r, green_r, cyan_r, blue_r, purple_r,
        yellow_blue_pair, red_blue_pair, yellow_green_pair,
        mean_s, std_s, mean_v, std_v,
        mean_h_cos, mean_h_sin, mean_h2_cos, mean_h2_sin,
        hue_entropy, top2_hue_mass,
    ], dtype=np.float32)

    block_a = _safe_l2_norm(np.concatenate([a1_hs, a2_h36, v12, a4_stats]))  # 144D

    # =========================================================================
    # BLOCK B (96D): Biểu đồ RGB 3D (4x4x4) & Moments màu RGB trên vật thể
    # =========================================================================
    r_b = np.clip((arr[:, :, 0] * 4.0).astype(np.int32), 0, 3)
    g_b = np.clip((arr[:, :, 1] * 4.0).astype(np.int32), 0, 3)
    b_b = np.clip((arr[:, :, 2] * 4.0).astype(np.int32), 0, 3)
    rgb_hist = np.zeros((4, 4, 4), dtype=np.float32)
    np.add.at(rgb_hist, (r_b, g_b, b_b), np.where(fg_bool, fg_w, 0.0))
    rgb_hist[3, 3, 3] *= 0.05  # Giảm tối đa ô trắng tinh (3,3,3) trong không gian RGB
    rgb_hist = np.sqrt(np.maximum(rgb_hist / (float(np.sum(rgb_hist)) + 1e-8), 0.0)).flatten()  # 64D

    # Moments RGB ở 2 vùng: lõi trung tâm (dist2 <= 0.45) & vành ngoài vật thể (dist2 > 0.45)
    core_w = np.where(fg_bool & (dist2 <= 0.45), fg_w, 0.0)
    ring_w = np.where(fg_bool & (dist2 > 0.45), fg_w, 0.0)
    b_moments: List[float] = []
    for sub_w in (w_norm, core_w, ring_w):
        sw_sum = float(np.sum(sub_w))
        if sw_sum > 1e-6:
            sn = sub_w / sw_sum
            m_rgb = np.sum(arr * sn[:, :, None], axis=(0, 1))
            diff = arr - m_rgb[None, None, :]
            s_rgb = np.sqrt(np.maximum(np.sum((diff ** 2) * sn[:, :, None], axis=(0, 1)), 0.0))
            skew_raw = np.sum((diff ** 3) * sn[:, :, None], axis=(0, 1))
            skew_rgb = np.sign(skew_raw) * (np.abs(skew_raw) ** (1.0 / 3.0))
            b_moments.extend([
                float(m_rgb[0]), float(m_rgb[1]), float(m_rgb[2]),
                float(s_rgb[0]), float(s_rgb[1]), float(s_rgb[2]),
                float(skew_rgb[0]), float(skew_rgb[1]), float(skew_rgb[2]),
            ])
        else:
            b_moments.extend([0.0] * 9)

    # Thêm 5 thống kê độ tương phản kênh màu trên pixel vật thể (R-B, G-B, R-G, p25/p75 saturation)
    fg_pixels = arr[fg_bool]
    if fg_pixels.shape[0] >= 4:
        rb_diff = float(np.mean(fg_pixels[:, 0] - fg_pixels[:, 2]))
        gb_diff = float(np.mean(fg_pixels[:, 1] - fg_pixels[:, 2]))
        rg_diff = float(np.mean(fg_pixels[:, 0] - fg_pixels[:, 1]))
        p25_s = float(np.percentile(s_ch[fg_bool], 25))
        p75_s = float(np.percentile(s_ch[fg_bool], 75))
    else:
        rb_diff = gb_diff = rg_diff = p25_s = p75_s = 0.0
    b_moments.extend([rb_diff, gb_diff, rg_diff, p25_s, p75_s])  # 27 + 5 = 32D

    block_b = _safe_l2_norm(np.concatenate([rgb_hist, np.array(b_moments, dtype=np.float32)]))  # 96D

    # =========================================================================
    # BLOCK C (128D, 50% năng lượng): Hình thái Silhouette có dấu + Sobel HOG + Biên dạng ngoài
    # =========================================================================
    gray = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    gx_l, gy_l, mag_l = _compute_sobel_3x3(gray)
    # Kết hợp biên cạnh màu sắc (R, G, B) để bắt rõ cấu trúc thân giày và múi bóng
    gx_r, gy_r, mag_r = _compute_sobel_3x3(arr[:, :, 0])
    gx_g, gy_g, mag_g = _compute_sobel_3x3(arr[:, :, 1])
    gx_b, gy_b, mag_b = _compute_sobel_3x3(arr[:, :, 2])
    color_mag = np.maximum(np.maximum(mag_r, mag_g), mag_b)
    mag = np.maximum(mag_l, 0.85 * color_mag)
    use_color = color_mag > mag_l
    gx = np.where(use_color, np.where(mag_r >= np.maximum(mag_g, mag_b), gx_r, np.where(mag_g >= mag_b, gx_g, gx_b)), gx_l)
    gy = np.where(use_color, np.where(mag_r >= np.maximum(mag_g, mag_b), gy_r, np.where(mag_g >= mag_b, gy_g, gy_b)), gy_l)

    fg_pad = np.pad(fg_bool, ((1, 1), (1, 1)), mode="constant", constant_values=False)
    fg_dilated = (
        fg_pad[1:-1, 1:-1] | fg_pad[:-2, 1:-1] | fg_pad[2:, 1:-1]
        | fg_pad[1:-1, :-2] | fg_pad[1:-1, 2:]
    )
    edge_w = np.where(fg_dilated, mag * (0.4 + 0.6 * center_prior), 0.0).astype(np.float32)
    angles = (np.arctan2(gy, gx) % np.pi) / np.pi  # [0, 1) không dấu (0..180 độ)

    # C1 (64D): Bản đồ hình bóng vật thể có dấu (Signed Silhouette in [-1, +1], bất biến lật ngang)
    # Sử dụng giá trị có dấu [-1, +1] giúp tách biệt mạnh vật thể ngang (giày), vật thể tròn (bóng),
    # vật thể dọc (vớ/vợt), vật thể tách cụm (nhiều bóng nhỏ) và ảnh toàn khung không có nền trắng.
    fg_f = fg_bool.astype(np.float32)
    fg_8x8 = fg_f.reshape(8, 8, 8, 8).mean(axis=(1, 3))  # (8, 8) mật độ vật thể trong [0, 1]
    signed_8x8 = (2.0 * fg_8x8 - 1.0).astype(np.float32)  # [-1, +1]
    # Đối xứng ngang (trung bình ảnh và ảnh lật trái-phải) để giày quay trái hay quay phải đều khớp nhau
    signed_sym_half = (0.5 * (signed_8x8 + signed_8x8[:, ::-1]))[:, :4].flatten()  # 8 x 4 = 32D
    # Lưới 4x4 thô có dấu đối xứng ngang (8D) + sai khác trên-dưới đối xứng (8D)
    fg_4x4 = fg_f.reshape(4, 16, 4, 16).mean(axis=(1, 3))
    signed_4x4_sym = (0.5 * ((2.0 * fg_4x4 - 1.0) + (2.0 * fg_4x4[:, ::-1] - 1.0)))[:, :2].flatten()  # 4 x 2 = 8D
    top_bot_diff_8 = (fg_8x8[:4, :] - fg_8x8[7:3:-1, :]).mean(axis=1)  # 4D (đế phẳng dưới vs cổ trên)
    row_prof_8 = (2.0 * fg_8x8.mean(axis=1) - 1.0).astype(np.float32)  # 8D (phân bố dọc vật thể)
    col_prof_4 = (2.0 * (0.5 * (fg_8x8.mean(axis=0) + fg_8x8.mean(axis=0)[::-1]))[:4] - 1.0).astype(np.float32)  # 4D

    # 8 đặc trưng hình học chuẩn hóa có dấu [-1, +1] (tỷ lệ ngang/dọc, độ tròn, độ đặc tâm, độ lấp góc)
    in_circle = dist2 <= 0.92
    out_circle = dist2 > 0.92
    inner_core = dist2 <= 0.25
    circle_fill = float(np.mean(fg_f[in_circle])) if np.any(in_circle) else 0.0
    corner_fill = float(np.mean(fg_f[out_circle])) if np.any(out_circle) else 0.0
    core_fill = float(np.mean(fg_f[inner_core])) if np.any(inner_core) else 0.0
    roi_fg_fill = float(np.mean(fg_f))
    circularity_signed = (circle_fill - corner_fill) * bbox_aspect * 2.0 - 0.5
    tb_sym = 1.0 - float(np.mean(np.abs(fg_f - fg_f[::-1, :])))
    geom_signed_8 = np.array([
        (horiz_ratio - 0.5) * 4.0,          # >0: vật thể ngang (giày), ~0: tròn/vuông (bóng), <0: dọc
        (bbox_aspect - 0.65) * 2.5,         # >0: gần vuông/tròn, <0: thon dài
        (roi_fg_fill - 0.55) * 2.5,         # phân biệt ảnh toàn khung (~+1) vs vật thể tách nền
        (core_fill - 0.5) * 2.5,            # >0: tâm đặc (1 quả bóng/giày), <0: tâm rỗng (cụm nhiều vật)
        (corner_fill - 0.25) * 2.5,         # phân biệt hình chữ nhật (góc đầy) vs hình tròn/giày (góc trống)
        circularity_signed,                 # cao nhất ở hình tròn đặc
        (tb_sym - 0.75) * 3.0,              # bóng đối xứng trên-dưới cao, giày có đế phẳng bất đối xứng
        (orig_fg_ratio - 0.5) * 2.0,        # tỷ lệ vật thể thực trên nền gốc
    ], dtype=np.float32)  # 8D

    c1_silhouette = _safe_l2_norm(np.concatenate([
        signed_sym_half,       # 32D
        signed_4x4_sym,        # 8D
        row_prof_8,            # 8D
        col_prof_4,            # 4D
        top_bot_diff_8,        # 4D
        geom_signed_8,         # 8D
    ]))  # Tổng đúng 64D

    # C2 (48D): Spatial 2x2 Sobel HOG đối xứng ngang & trừ trung bình (bất biến hướng quay trái/phải của giày)
    # Gộp đối xứng từng cặp góc phần tư trái-phải (với góc bù pi - theta) giúp giày quay trái hay quay phải
    # cho cùng chữ ký hướng biên cạnh Sobel, đồng thời tách rõ biên ngang/cong của giày vs biên thẳng/rối.
    hog_2x2: List[np.ndarray] = []
    angles_mir = (1.0 - angles) % 1.0
    for qy in range(2):
        row_hists: List[np.ndarray] = []
        for qx in range(2):
            sub_ang = angles[qy * 32:(qy + 1) * 32, qx * 32:(qx + 1) * 32]
            sub_ew = edge_w[qy * 32:(qy + 1) * 32, qx * 32:(qx + 1) * 32]
            b_idx = np.clip((sub_ang * 12.0).astype(np.int32), 0, 11)
            qh = np.zeros(12, dtype=np.float32)
            np.add.at(qh, b_idx, sub_ew)

            # Ghép thêm góc phần tư đối xứng ngang với góc phản chiếu (pi - theta)
            mir_qx = 1 - qx
            sub_ang_m = angles_mir[qy * 32:(qy + 1) * 32, mir_qx * 32:(mir_qx + 1) * 32]
            sub_ew_m = edge_w[qy * 32:(qy + 1) * 32, mir_qx * 32:(mir_qx + 1) * 32]
            b_idx_m = np.clip((sub_ang_m * 12.0).astype(np.int32), 0, 11)
            qh_m = np.zeros(12, dtype=np.float32)
            np.add.at(qh_m, b_idx_m, sub_ew_m)

            qh_sym = _safe_l2_norm(0.65 * _safe_l2_norm(qh) + 0.35 * _safe_l2_norm(qh_m))
            qh_centered = qh_sym - 0.85 * float(np.mean(qh_sym))
            row_hists.append(_safe_l2_norm(qh_centered))
        hog_2x2.extend(row_hists)
    c2_hog_2x2 = _safe_l2_norm(np.concatenate(hog_2x2))  # 48D

    # C3 (16D): Biểu đồ hướng biên dạng ngoài (Outer Contour Sobel trên mặt nạ fg_f) chuẩn hóa zero-mean
    # Chỉ phụ thuộc hình dáng đường viền ngoài (không bị nhiễu bởi sọc/logo bên trong vật thể)
    cgx, cgy, cmag = _compute_sobel_3x3(fg_f)
    c_ang = (np.arctan2(cgy, cgx) % np.pi) / np.pi
    c_ang_mir = (1.0 - c_ang) % 1.0
    c_idx1 = np.clip((c_ang * 16.0).astype(np.int32), 0, 15)
    c_idx2 = np.clip((c_ang_mir * 16.0).astype(np.int32), 0, 15)
    c3_contour = np.zeros(16, dtype=np.float32)
    np.add.at(c3_contour, c_idx1, cmag * 0.5)
    np.add.at(c3_contour, c_idx2, cmag * 0.5)
    c3_contour_n = _safe_l2_norm(c3_contour)
    c3_contour_centered = _safe_l2_norm(c3_contour_n - float(np.mean(c3_contour_n)))  # 16D

    # Hợp nhất Block C (128D): 45% Hình bóng có dấu & Hình học + 40% Sobel HOG 2x2 + 15% Biên dạng ngoài
    block_c = _safe_l2_norm(np.concatenate([
        c1_silhouette * np.sqrt(0.45),
        c2_hog_2x2 * np.sqrt(0.40),
        c3_contour_centered * np.sqrt(0.15),
    ]))  # 64 + 48 + 16 = 128D

    # =========================================================================
    # BLOCK D (144D): Lưới không gian 4x4 CHỈ TRÊN PIXEL VẬT THỂ (ô nền trắng = 0)
    # =========================================================================
    d_feats: List[float] = []
    hue_cos_map = np.cos(h_ch * 2.0 * np.pi)
    hue_sin_map = np.sin(h_ch * 2.0 * np.pi)
    for gy_i in range(4):
        for gx_i in range(4):
            sl_y = slice(gy_i * 16, (gy_i + 1) * 16)
            sl_x = slice(gx_i * 16, (gx_i + 1) * 16)
            p_fg = fg_bool[sl_y, sl_x]
            occ = float(np.mean(p_fg))
            if occ < 0.03:
                # Ô hoàn toàn là nền trắng -> điền 0.0 để không tạo tương đồng giả giữa 2 ảnh nền trắng!
                d_feats.extend([0.0] * 9)
            else:
                p_arr = arr[sl_y, sl_x, :][p_fg]
                p_s = s_ch[sl_y, sl_x][p_fg]
                p_v = v_ch[sl_y, sl_x][p_fg]
                p_hc = hue_cos_map[sl_y, sl_x][p_fg]
                p_hs = hue_sin_map[sl_y, sl_x][p_fg]
                p_em = mag[sl_y, sl_x][p_fg]
                d_feats.extend([
                    occ,
                    float(np.mean(p_arr[:, 0])) * occ,
                    float(np.mean(p_arr[:, 1])) * occ,
                    float(np.mean(p_arr[:, 2])) * occ,
                    float(np.mean(p_s)) * occ,
                    float(np.mean(p_v)) * occ,
                    float(np.mean(p_hc * p_s)) * occ,
                    float(np.mean(p_hs * p_s)) * occ,
                    float(np.mean(p_em)) * occ,
                ])
    block_d = _safe_l2_norm(np.array(d_feats, dtype=np.float32))  # 144D

    # Hợp nhất 4 khối theo tỷ lệ năng lượng cân bằng 50% Hình thái/Biên cạnh - 50% Màu sắc:
    # - Block C (128D: Hình thái, Biên cạnh Sobel HOG & Hình học): 50% năng lượng
    # - Block A (HSV 144D: 22%) + Block B (RGB 96D: 12%) + Block D (Lưới 4x4 144D: 16%): 50% năng lượng
    # Sim_visual = 0.22*Sim_HSV + 0.12*Sim_RGB + 0.50*Sim_Shape_Sobel + 0.16*Sim_Spatial_Grid
    full_512 = np.concatenate([
        block_a * np.sqrt(0.22),
        block_b * np.sqrt(0.12),
        block_c * np.sqrt(0.50),
        block_d * np.sqrt(0.16),
    ]).astype(np.float32)

    return _safe_l2_norm(full_512)


def _extract_multiscale_spatial_256d(img: Image.Image) -> np.ndarray:
    """Giữ lại hàm tương thích nếu được gọi trực tiếp: nén đều từ vector 512D về 256D."""
    vec512 = _extract_foreground_visual_512d(img)
    vec256 = (vec512[0::2] + vec512[1::2]) * 0.5
    return _safe_l2_norm(vec256)


def _preprocess_pil_imagenet(img: Image.Image) -> torch.Tensor:
    cropped, _, _ = crop_to_foreground(img)
    rgb = cropped.convert("RGB")
    w, h = rgb.size
    if w <= 0 or h <= 0:
        rgb = Image.new("RGB", (224, 224), color=(128, 128, 128))
        w, h = 224, 224

    if w < h:
        new_w = 256
        new_h = max(256, int(round(h * 256.0 / w)))
    else:
        new_h = 256
        new_w = max(256, int(round(w * 256.0 / h)))

    resized = rgb.resize((new_w, new_h), Image.Resampling.BILINEAR)
    left = (new_w - 224) // 2
    top = (new_h - 224) // 2
    cropped_224 = resized.crop((left, top, left + 224, top + 224))

    arr = np.asarray(cropped_224, dtype=np.float32) / 255.0
    chw = np.transpose(arr, (2, 0, 1))
    normed = (chw - _IMAGENET_MEAN) / _IMAGENET_STD
    return torch.from_numpy(normed).unsqueeze(0)


def encode_image_pil(img: Image.Image) -> np.ndarray:
    """
    Trích xuất vector đặc trưng 512 chiều từ PIL.Image và chuẩn hóa L2-norm (||v||_2 = 1).
    Tự động khử nền trắng/xám nhạt (R>235, G>235, B>235) để tập trung vào vật thể trung tâm.
    """
    if not _ENCODER_INITIALIZED:
        warm_load_visual_encoder()

    if _HAS_PRETRAINED_RESNET and _ENCODER_MODEL is not None:
        tensor_in = _preprocess_pil_imagenet(img)
        with torch.no_grad():
            conv_feat = _ENCODER_MODEL(tensor_in).squeeze(0).cpu().numpy().astype(np.float32)
        return _safe_l2_norm(conv_feat)

    return _extract_foreground_visual_512d(img)


def expand_48d_to_512d(vec_48d: np.ndarray) -> np.ndarray:
    """
    Ánh xạ bảo toàn tương đồng Cosine từ vector 48D sang không gian 512D chuẩn hóa L2.
    """
    if not _ENCODER_INITIALIZED:
        warm_load_visual_encoder()
    v = np.asarray(vec_48d, dtype=np.float32).flatten()
    v = v / (float(np.linalg.norm(v)) + 1e-8)
    tiled = np.tile(v, 6)[:256].astype(np.float32)
    tiled = tiled / (float(np.linalg.norm(tiled)) + 1e-8)
    proj_512 = np.dot(tiled, _get_projection_matrix_512())
    return _safe_l2_norm(proj_512)


def coerce_to_pil_image(img_input: Any) -> Image.Image:
    if isinstance(img_input, Image.Image):
        return img_input.convert("RGB")
    if isinstance(img_input, bytes):
        return Image.open(io.BytesIO(img_input)).convert("RGB")
    if isinstance(img_input, str):
        raw_str = img_input.strip()
        if raw_str.startswith("http://") or raw_str.startswith("https://"):
            req = urllib.request.Request(raw_str, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=8.0) as resp:
                return Image.open(io.BytesIO(resp.read())).convert("RGB")
        if "," in raw_str:
            raw_str = raw_str.split(",", 1)[1]
        img_bytes = base64.b64decode(raw_str)
        return Image.open(io.BytesIO(img_bytes)).convert("RGB")
    raise ValueError("Định dạng ảnh không được hỗ trợ (cần PIL.Image, bytes, URL hoặc chuỗi base64)")


def encode_image_input(img_input: Any) -> np.ndarray:
    pil_img = coerce_to_pil_image(img_input)
    return encode_image_pil(pil_img)
