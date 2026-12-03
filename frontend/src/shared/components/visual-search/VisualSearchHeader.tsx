'use client';

import { Camera, X } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';

interface VisualSearchHeaderProps {
  onClose: () => void;
}

export default function VisualSearchHeader({ onClose }: VisualSearchHeaderProps) {
  const { t } = useLanguage();

  return (
    <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 bg-white shrink-0">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
          <Camera size={18} />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 leading-tight">
            {t('visual_search.title')}
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {t('visual_search.subtitle')}
          </p>
        </div>
      </div>
      <button
        onClick={onClose}
        type="button"
        className="w-8 h-8 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
        title={t('visual_search.close_dialog')}
        aria-label={t('visual_search.close_dialog')}
      >
        <X size={18} />
      </button>
    </div>
  );
}

