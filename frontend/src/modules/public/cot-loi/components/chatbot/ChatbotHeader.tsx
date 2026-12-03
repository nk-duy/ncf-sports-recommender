'use client';

import { MessageCircle, Minus, RotateCcw, Search, X } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import KadyMascot from '../KadyMascot';
import type { ChatbotTabType } from './chatbotTypes';

interface ChatbotHeaderProps {
  activeTab: ChatbotTabType;
  onTabChange: (tab: ChatbotTabType) => void;
  onReset: () => void;
  onMinimize: () => void;
  onClose: () => void;
}

export default function ChatbotHeader({
  activeTab,
  onTabChange,
  onReset,
  onMinimize,
  onClose,
}: ChatbotHeaderProps) {
  const { t } = useLanguage();

  return (
    <>
      {/* Header nền tối hiện đại với Avatar Mascot KADY + 3 nút gọn gàng */}
      <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-10 h-10 rounded-full bg-white ring-2 ring-amber-400/60 flex items-center justify-center shrink-0 overflow-hidden shadow-sm p-0.5">
            <KadyMascot className="w-full h-full" alt={t('chatbot.title')} />
            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-white truncate leading-tight">
                {t('chatbot.title')}
              </h3>
              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/40 shrink-0 leading-none">
                NCF 32D
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-tight mt-0.5 whitespace-nowrap">
              {t('chatbot.subtitle')}
            </p>
          </div>
        </div>

        {/* Đúng 3 nút icon gọn gàng: Làm mới, Thu nhỏ (-), Đóng (×) */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onReset}
            title={t('chatbot.reset_title')}
            aria-label={t('chatbot.reset_title')}
            className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            onClick={onMinimize}
            title={t('chatbot.minimize_title')}
            aria-label={t('chatbot.minimize_title')}
            className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title={t('chatbot.close_title')}
            aria-label={t('chatbot.close_title')}
            className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Thanh chuyển 2 Tab segmented ngay dưới Header */}
      <div className="bg-white border-b border-slate-100 shrink-0">
        <div className="bg-slate-100 p-1 m-3 rounded-xl grid grid-cols-2 gap-1">
          <button
            type="button"
            onClick={() => onTabChange('consult')}
            className={`h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'consult'
                ? 'bg-white text-blue-600 border border-blue-200 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <MessageCircle size={13} />
            <span>{t('chatbot.tab.consult')}</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('search')}
            className={`h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'search'
                ? 'bg-white text-blue-600 border border-blue-200 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900 border border-transparent'
            }`}
          >
            <Search size={13} />
            <span>{t('chatbot.tab.search')}</span>
          </button>
        </div>
      </div>
    </>
  );
}

