'use client';

import type React from 'react';
import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useHydrated } from '@/shared/hooks/useHydrated';
import {
  DEMO_SPORT_SAMPLES,
  extractImageSrcFromHtml,
  isSupportedImageUrl,
} from './visualSearchHelpers';
import type {
  ActiveImageLabel,
  DemoSportSample,
  VisualSearchApiResponse,
  VisualSearchPayload,
  VisualSearchProduct,
} from './visualSearchTypes';

interface UseVisualSearchParams {
  isOpen: boolean;
  onClose: () => void;
  initialFile?: File | null;
}

export function useVisualSearch({ isOpen, onClose, initialFile }: UseVisualSearchParams) {
  const router = useRouter();
  const mounted = useHydrated();

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [activeImageLabel, setActiveImageLabel] = useState<ActiveImageLabel | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [products, setProducts] = useState<VisualSearchProduct[]>([]);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [pasteNoticeKey, setPasteNoticeKey] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastPasteTimeRef = useRef<number>(0);
  const pasteNoticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apiBaseUrl = resolveApiBaseUrl();

  const showTimedPasteNotice = useCallback((key: string) => {
    setPasteNoticeKey(key);
    if (pasteNoticeTimerRef.current) {
      clearTimeout(pasteNoticeTimerRef.current);
    }
    pasteNoticeTimerRef.current = setTimeout(() => {
      setPasteNoticeKey(null);
      pasteNoticeTimerRef.current = null;
    }, 3000);
  }, []);

  // Dọn dẹp bộ hẹn giờ thông báo dán ảnh khi unmount
  useEffect(() => {
    return () => {
      if (pasteNoticeTimerRef.current) {
        clearTimeout(pasteNoticeTimerRef.current);
      }
    };
  }, []);

  // Dừng luồng Camera và giải phóng thiết bị
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  }, []);

  // Đóng modal an toàn (tự động tắt camera)
  const handleClose = useCallback(() => {
    stopCamera();
    onClose();
  }, [stopCamera, onClose]);

  // Điều hướng người dùng vào chi tiết sản phẩm và đóng modal
  const handleNavigateProduct = useCallback(
    (productId: string) => {
      handleClose();
      router.push(`/san-pham/${productId}`);
    },
    [handleClose, router]
  );

  // Thực thi gọi API Visual Search (giữ nguyên endpoint & cấu trúc payload FastAPI)
  const executeVisualSearch = useCallback(
    async (payload: VisualSearchPayload) => {
      setLoading(true);
      setErrorKey(null);
      try {
        const res = await fetch(`${apiBaseUrl}/products/visual-search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            top_k: payload.top_k || 8,
          }),
        });

        if (!res.ok) {
          throw new Error(`Visual search API error: ${res.status}`);
        }

        const data: VisualSearchApiResponse = await res.json();
        setProducts(data.products || []);
      } catch (err: unknown) {
        console.error('Visual search request error:', err);
        setErrorKey('visual_search.err_server');
      } finally {
        setLoading(false);
      }
    },
    [apiBaseUrl]
  );

  // Xử lý tìm kiếm từ đường dẫn ảnh/data URL lấy từ Clipboard
  const triggerImageUrlSearch = useCallback(
    (imageSrc: string) => {
      const now = Date.now();
      if (now - lastPasteTimeRef.current < 600) return;
      lastPasteTimeRef.current = now;

      setErrorKey(null);
      setPreviewImage(imageSrc);
      setActiveImageLabel({ kind: 'i18n', key: 'visual_search.clipboard_link_name' });
      showTimedPasteNotice('visual_search.notice_pasted_short');
      void executeVisualSearch({
        image_base64: imageSrc,
        filename: 'clipboard-image',
        top_k: 8,
      });
    },
    [executeVisualSearch, showTimedPasteNotice]
  );

  // Xử lý khi người dùng chọn file ảnh từ máy tính hoặc dán từ clipboard
  const handleFileProcess = useCallback(
    (file: File, isFromPaste = false) => {
      stopCamera();
      if (!file.type.startsWith('image/')) {
        setErrorKey('visual_search.err_invalid_format');
        return;
      }

      setErrorKey(null);
      const hasCustomFilename =
        Boolean(file.name) &&
        file.name !== 'image.png' &&
        file.name !== 'clipboard-pasted.png';

      setActiveImageLabel(
        hasCustomFilename
          ? { kind: 'custom', value: file.name }
          : { kind: 'i18n', key: 'visual_search.clipboard_pasted_name' }
      );

      if (isFromPaste) {
        showTimedPasteNotice('visual_search.notice_pasted_searching');
      }

      const payloadFilename = hasCustomFilename ? file.name : 'Ảnh đã dán từ Clipboard';
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64Str = typeof e.target?.result === 'string' ? e.target.result : '';
        if (!base64Str) {
          setErrorKey('visual_search.err_file_read');
          return;
        }
        setPreviewImage(base64Str);
        void executeVisualSearch({
          image_base64: base64Str,
          filename: payloadFilename,
          top_k: 8,
        });
      };
      reader.onerror = () => {
        setErrorKey('visual_search.err_file_read');
      };
      reader.readAsDataURL(file);
    },
    [stopCamera, executeVisualSearch, showTimedPasteNotice]
  );

  // Khởi động luồng Camera trực tiếp (WebRTC)
  const startCamera = useCallback(async () => {
    setErrorKey(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorKey('visual_search.err_camera_unsupported');
      return;
    }

    try {
      setIsCameraActive(true);
      let mediaStream: MediaStream;
      try {
        // Ưu tiên camera sau trên thiết bị di động
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch {
        // Fallback webcam máy tính/laptop
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }

      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play().catch((err: unknown) => console.warn('Video play error:', err));
      }
    } catch (err: unknown) {
      console.error('Camera access error:', err);
      setIsCameraActive(false);
      const errName = err instanceof Error ? err.name : '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorKey('visual_search.err_camera_denied');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        setErrorKey('visual_search.err_camera_not_found');
      } else {
        setErrorKey('visual_search.err_camera_open');
      }
    }
  }, []);

  // Chụp khung hình từ Video Camera qua Canvas và gửi tìm kiếm
  const captureFromCamera = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setErrorKey('visual_search.err_camera_starting');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setErrorKey('visual_search.err_canvas_init');
      return;
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setErrorKey('visual_search.err_camera_save');
          return;
        }
        const file = new File([blob], 'camera-search.jpg', { type: 'image/jpeg' });
        stopCamera();
        handleFileProcess(file);
      },
      'image/jpeg',
      0.92
    );
  }, [stopCamera, handleFileProcess]);

  // Đồng bộ luồng video khi bật Camera
  useEffect(() => {
    if (isCameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch((err: unknown) => console.warn('Video play error:', err));
    }
  }, [isCameraActive]);

  // Tự động giải phóng camera khi đóng modal hoặc unmount
  useEffect(() => {
    if (!isOpen) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      const timer = setTimeout(() => setIsCameraActive(false), 0);
      return () => clearTimeout(timer);
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen]);

  // Khử trùng lặp khi cả keydown và paste event cùng kích hoạt
  const processPastedFile = useCallback(
    (file: File) => {
      const now = Date.now();
      if (now - lastPasteTimeRef.current < 600) return;
      lastPasteTimeRef.current = now;
      handleFileProcess(file, true);
    },
    [handleFileProcess]
  );

  // Chủ động đọc ảnh từ Clipboard qua Clipboard API
  const handleClipboardRead = useCallback(async (): Promise<boolean> => {
    // 1. Thử đọc blob ảnh từ navigator.clipboard.read
    if (typeof navigator !== 'undefined' && navigator.clipboard?.read) {
      try {
        const clipboardItems = await navigator.clipboard.read();
        for (const item of clipboardItems) {
          for (const type of item.types) {
            if (type.startsWith('image/')) {
              const blob = await item.getType(type);
              const file = new File([blob], 'clipboard-pasted.png', { type });
              processPastedFile(file);
              return true;
            }
          }
        }
      } catch (err: unknown) {
        console.warn('navigator.clipboard.read error:', err);
      }
    }

    // 2. Thử đọc URL ảnh từ text trong clipboard
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
      try {
        const text = (await navigator.clipboard.readText()).trim();
        if (isSupportedImageUrl(text)) {
          triggerImageUrlSearch(text);
          return true;
        }
      } catch (err: unknown) {
        console.warn('navigator.clipboard.readText error:', err);
      }
    }

    return false;
  }, [processPastedFile, triggerImageUrlSearch]);

  // Xử lý sự kiện dán ảnh (paste event)
  const handlePasteEvent = useCallback(
    (e: ClipboardEvent | React.ClipboardEvent) => {
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      // 1. Kiểm tra items trong clipboard (Snipping Tool, Win + Shift + S, sao chép ảnh từ web)
      const items = clipboardData.items;
      if (items && items.length > 0) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              processPastedFile(file);
              return;
            }
          }
        }
      }

      // 2. Kiểm tra files trong clipboard (Ctrl + C file ảnh từ Windows Explorer)
      if (clipboardData.files && clipboardData.files.length > 0) {
        for (let i = 0; i < clipboardData.files.length; i++) {
          const file = clipboardData.files[i];
          if (file.type.startsWith('image/')) {
            e.preventDefault();
            processPastedFile(file);
            return;
          }
        }
      }

      // 3. Kiểm tra text/html (sao chép hình ảnh từ trang web khác)
      const htmlSrc = extractImageSrcFromHtml(clipboardData.getData('text/html'));
      if (htmlSrc) {
        e.preventDefault();
        triggerImageUrlSearch(htmlSrc);
        return;
      }

      // 4. Kiểm tra text nếu dán URL ảnh trực tiếp
      const text = clipboardData.getData('text')?.trim() || '';
      if (isSupportedImageUrl(text)) {
        e.preventDefault();
        triggerImageUrlSearch(text);
      }
    },
    [processPastedFile, triggerImageUrlSearch]
  );

  // Lắng nghe sự kiện paste trên toàn trang khi modal mở (không kích hoạt prompt xin quyền)
  useEffect(() => {
    if (!isOpen) return;

    modalRef.current?.focus();
    document.body.style.overflow = 'hidden';

    const onDocPaste = (e: ClipboardEvent) => {
      handlePasteEvent(e);
    };

    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };

    document.addEventListener('paste', onDocPaste, true);
    document.addEventListener('keydown', onDocKeyDown, true);
    window.addEventListener('paste', onDocPaste, true);

    return () => {
      document.removeEventListener('paste', onDocPaste, true);
      document.removeEventListener('keydown', onDocKeyDown, true);
      window.removeEventListener('paste', onDocPaste, true);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleClose, handlePasteEvent]);

  // Xử lý ảnh được truyền sẵn từ bên ngoài (ví dụ dán tại ô tìm kiếm)
  useEffect(() => {
    if (isOpen && initialFile) {
      const timer = setTimeout(() => {
        handleFileProcess(initialFile, true);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialFile, handleFileProcess]);

  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
        handleFileProcess(e.target.files[0]);
      }
    },
    [handleFileProcess]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileProcess(e.dataTransfer.files[0]);
      }
    },
    [handleFileProcess]
  );

  const handleTriggerFileUpload = useCallback(() => {
    stopCamera();
    fileInputRef.current?.click();
  }, [stopCamera]);

  const handleToggleCamera = useCallback(() => {
    if (isCameraActive) {
      stopCamera();
    } else {
      void startCamera();
    }
  }, [isCameraActive, stopCamera, startCamera]);

  const handlePasteButtonClick = useCallback(() => {
    stopCamera();
    void handleClipboardRead();
  }, [stopCamera, handleClipboardRead]);

  // Xử lý khi bấm chọn 1 trong 6 mẫu thể thao Demo (giữ nguyên tên bộ môn gốc gửi lên FastAPI)
  const handleSelectDemoSample = useCallback(
    (sample: DemoSportSample) => {
      stopCamera();
      setPreviewImage(sample.imageUrl);
      setActiveImageLabel({ kind: 'custom', value: sample.title });
      void executeVisualSearch({
        reference_product_id: sample.productId,
        sport_type: sample.sport,
        filename: sample.title,
        top_k: 8,
      });
    },
    [stopCamera, executeVisualSearch]
  );

  const handleRetryDefaultSample = useCallback(() => {
    handleSelectDemoSample(DEMO_SPORT_SAMPLES[0]);
  }, [handleSelectDemoSample]);

  // Tự động kích hoạt mẫu đầu tiên khi mới mở modal lần đầu (chỉ khi không có initialFile)
  useEffect(() => {
    if (isOpen && !initialFile && products.length === 0 && !previewImage && !loading) {
      const timer = setTimeout(() => {
        handleSelectDemoSample(DEMO_SPORT_SAMPLES[0]);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialFile, products.length, previewImage, loading, handleSelectDemoSample]);

  return {
    mounted,
    previewImage,
    activeImageLabel,
    loading,
    products,
    errorKey,
    pasteNoticeKey,
    isDragOver,
    setIsDragOver,
    isCameraActive,
    fileInputRef,
    modalRef,
    videoRef,
    handleClose,
    handleNavigateProduct,
    handlePasteEvent,
    handleFileInputChange,
    handleDrop,
    handleTriggerFileUpload,
    handleToggleCamera,
    handlePasteButtonClick,
    captureFromCamera,
    stopCamera,
    handleSelectDemoSample,
    handleRetryDefaultSample,
  };
}

