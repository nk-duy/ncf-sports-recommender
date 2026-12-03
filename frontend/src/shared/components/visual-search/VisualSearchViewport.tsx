'use client';

import type React from 'react';
import { Camera, ClipboardPaste, UploadCloud } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import { SPORTS_FALLBACK_IMAGE } from './visualSearchHelpers';
import type { ActiveImageLabel } from './visualSearchTypes';

interface VisualSearchViewportProps {
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  previewImage: string | null;
  activeImageLabel: ActiveImageLabel | null;
  isDragOver: boolean;
  isCameraActive: boolean;
  onDragOverChange: (over: boolean) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onFileInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTriggerUpload: () => void;
  onToggleCamera: () => void;
  onCaptureCamera: () => void;
  onStopCamera: () => void;
  onPasteClick: () => void;
}

export default function VisualSearchViewport({
  fileInputRef,
  videoRef,
  previewImage,
  activeImageLabel,
  isDragOver,
  isCameraActive,
  onDragOverChange,
  onDrop,
  onFileInputChange,
  onTriggerUpload,
  onToggleCamera,
  onCaptureCamera,
  onStopCamera,
  onPasteClick,
}: VisualSearchViewportProps) {
  const { t } = useLanguage();

  const resolvedActiveTitle = activeImageLabel
    ? activeImageLabel.kind === 'i18n'
      ? t(activeImageLabel.key)
      : activeImageLabel.value
    : '';

  return (
    <div className="flex flex-col">
      {/* Input file ẩn */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={onFileInputChange}
      />

      {/* Khung hiển thị ảnh truy vấn / Camera trực tiếp với hiệu ứng Google Lens */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isCameraActive) onDragOverChange(true);
        }}
        onDragLeave={() => onDragOverChange(false)}
        onDrop={(e) => {
          if (!isCameraActive) onDrop(e);
        }}
        className={`relative w-full h-44 sm:h-48 rounded-2xl overflow-hidden border-2 transition-all flex items-center justify-center bg-slate-900 shadow-inner group ${
          isDragOver
            ? 'border-blue-500 ring-2 ring-blue-300'
            : isCameraActive
            ? 'border-blue-500 ring-2 ring-blue-400/50'
            : 'border-slate-200 hover:border-blue-400'
        }`}
      >
        {/* 4 góc khung ngắm vuông AI Google Lens */}
        <span className="absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-blue-500 rounded-tl-sm pointer-events-none z-20 transition-all group-hover:scale-110" />
        <span className="absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-blue-500 rounded-tr-sm pointer-events-none z-20 transition-all group-hover:scale-110" />
        <span className="absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-blue-500 rounded-bl-sm pointer-events-none z-20 transition-all group-hover:scale-110" />
        <span className="absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-blue-500 rounded-br-sm pointer-events-none z-20 transition-all group-hover:scale-110" />

        {/* Thanh quét sáng ngang nhẹ (Scan beam effect) */}
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 h-0.5 bg-gradient-to-r from-transparent via-blue-400 to-transparent shadow-[0_0_10px_rgba(96,165,250,0.9)] animate-pulse pointer-events-none z-20" />

        {/* Hiển thị Video Camera trực tiếp (WebRTC) */}
        {isCameraActive ? (
          <div className="relative w-full h-full flex items-center justify-center bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {/* 2 nút Chụp ngay và Hủy nổi ngay trên luồng video camera */}
            <div className="absolute bottom-2.5 inset-x-3 z-30 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCaptureCamera();
                }}
                className="flex-1 py-1.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/40 transition cursor-pointer"
              >
                <Camera size={14} />
                <span>{t('visual_search.capture_now')}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onStopCamera();
                }}
                className="py-1.5 px-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white text-xs font-semibold backdrop-blur-sm transition cursor-pointer border border-white/20"
              >
                {t('visual_search.cancel')}
              </button>
            </div>
          </div>
        ) : previewImage ? (
          <>
            <img
              src={previewImage}
              alt={t('visual_search.preview_alt')}
              className="max-h-full max-w-full object-contain p-2 rounded-xl transition-transform duration-300 group-hover:scale-105"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = SPORTS_FALLBACK_IMAGE;
              }}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-bold gap-1.5 z-20 cursor-pointer"
            >
              <Camera size={14} />
              <span>{t('visual_search.click_to_change')}</span>
            </div>
          </>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center text-center p-3 text-slate-300 z-10 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-2xl bg-slate-800 text-blue-400 flex items-center justify-center mb-2">
              <Camera size={20} />
            </div>
            <span className="text-xs font-bold text-white">
              {t('visual_search.drop_prefix')}{' '}
              <span className="text-blue-400 underline">{t('visual_search.drop_choose')}</span>
            </span>
            <span className="text-[10px] text-slate-400 mt-1">
              {t('visual_search.supported_formats')}
            </span>
          </div>
        )}
      </div>

      {/* Tên ảnh / Nhãn nhận diện */}
      <p
        className="text-xs font-semibold text-slate-800 text-center truncate mt-2.5 px-1"
        title={
          isCameraActive
            ? t('visual_search.camera_live_title')
            : resolvedActiveTitle || t('visual_search.selected_image_title')
        }
      >
        {isCameraActive
          ? t('visual_search.camera_live_label')
          : resolvedActiveTitle || t('visual_search.default_image_label')}
      </p>

      {/* Nhóm 3 nút thao tác gọn gàng: "Chọn tệp ảnh", "Mở Camera" và "Dán ảnh" */}
      <div className="grid grid-cols-3 gap-1.5 mt-2">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="py-1.5 px-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 hover:border-blue-300 text-slate-700 text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
          title={t('visual_search.btn_upload_title')}
        >
          <UploadCloud size={13} className="text-blue-600 shrink-0" />
          <span className="truncate">{t('visual_search.btn_upload')}</span>
        </button>
        <button
          type="button"
          onClick={onToggleCamera}
          className={`py-1.5 px-1 rounded-xl border text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition cursor-pointer shadow-2xs ${
            isCameraActive
              ? 'border-red-300 bg-red-50 text-red-600 hover:bg-red-100'
              : 'border-slate-200 bg-white hover:bg-slate-100 hover:border-blue-300 text-slate-700'
          }`}
          title={
            isCameraActive
              ? t('visual_search.btn_camera_close_title')
              : t('visual_search.btn_camera_open_title')
          }
        >
          <Camera
            size={13}
            className={isCameraActive ? 'text-red-600 shrink-0' : 'text-blue-600 shrink-0'}
          />
          <span className="truncate">
            {isCameraActive
              ? t('visual_search.btn_camera_close')
              : t('visual_search.btn_camera_open')}
          </span>
        </button>
        <button
          type="button"
          onClick={onPasteClick}
          className="py-1.5 px-1 rounded-xl border border-blue-200 bg-blue-50/80 hover:bg-blue-100 text-blue-700 text-[11px] font-bold flex flex-col sm:flex-row items-center justify-center gap-1 transition cursor-pointer shadow-2xs"
          title={t('visual_search.btn_paste_title')}
        >
          <ClipboardPaste size={13} className="text-blue-600 shrink-0" />
          <span className="truncate">{t('visual_search.btn_paste')}</span>
        </button>
      </div>
    </div>
  );
}

