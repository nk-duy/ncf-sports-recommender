'use client';

import { createPortal } from 'react-dom';
import { useLanguage } from '@/shared/context/LanguageContext';
import { useVisualSearch } from './visual-search/useVisualSearch';
import VisualSearchHeader from './visual-search/VisualSearchHeader';
import VisualSearchViewport from './visual-search/VisualSearchViewport';
import VisualSearchDemoSamples from './visual-search/VisualSearchDemoSamples';
import VisualSearchResultsPanel from './visual-search/VisualSearchResultsPanel';
import type { VisualSearchModalProps } from './visual-search/visualSearchTypes';

export type { VisualSearchProduct } from './visual-search/visualSearchTypes';

export default function VisualSearchModal({
  isOpen,
  onClose,
  initialFile,
}: VisualSearchModalProps) {
  const { t } = useLanguage();
  const {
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
  } = useVisualSearch({ isOpen, onClose, initialFile });

  if (!isOpen || !mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        onPaste={handlePasteEvent}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-100 outline-none"
      >
        <VisualSearchHeader onClose={handleClose} />

        {/* Nội dung Modal: Split-View 2 Cột (Trái - Phải) */}
        <div className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden grid grid-cols-1 md:grid-cols-12">
          {/* CỘT TRÁI (md:col-span-4): Khung ảnh Google Lens / Camera, 3 Nút Thao Tác & 6 Mẫu thể thao */}
          <div className="md:col-span-4 bg-slate-50/80 border-r border-slate-100 p-4 sm:p-5 flex flex-col overflow-y-auto">
            <VisualSearchViewport
              fileInputRef={fileInputRef}
              videoRef={videoRef}
              previewImage={previewImage}
              activeImageLabel={activeImageLabel}
              isDragOver={isDragOver}
              isCameraActive={isCameraActive}
              onDragOverChange={setIsDragOver}
              onDrop={handleDrop}
              onFileInputChange={handleFileInputChange}
              onTriggerUpload={handleTriggerFileUpload}
              onToggleCamera={handleToggleCamera}
              onCaptureCamera={captureFromCamera}
              onStopCamera={stopCamera}
              onPasteClick={handlePasteButtonClick}
            />

            <VisualSearchDemoSamples
              previewImage={previewImage}
              isCameraActive={isCameraActive}
              onSelectSample={handleSelectDemoSample}
            />
          </div>

          {/* CỘT PHẢI (md:col-span-8): Tiêu đề cố định & Lưới kết quả sản phẩm */}
          <VisualSearchResultsPanel
            products={products}
            loading={loading}
            pasteNoticeKey={pasteNoticeKey}
            errorKey={errorKey}
            onRetry={handleRetryDefaultSample}
            onNavigateProduct={handleNavigateProduct}
          />
        </div>

        {/* Footer Modal gọn gàng */}
        <div className="px-5 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-end text-xs text-slate-500 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            {t('visual_search.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
