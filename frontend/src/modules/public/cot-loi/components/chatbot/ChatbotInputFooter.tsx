'use client';

import type React from 'react';
import { useLanguage } from '@/shared/context/LanguageContext';

interface ChatbotInputFooterProps {
  quickChips: string[];
  inputVal: string;
  onInputChange: (value: string) => void;
  isTyping: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onSendMessage: (text: string) => void;
}

export default function ChatbotInputFooter({
  quickChips,
  inputVal,
  onInputChange,
  isTyping,
  textareaRef,
  onSendMessage,
}: ChatbotInputFooterProps) {
  const { t } = useLanguage();

  return (
    <>
      {/* Dãy chip câu hỏi nhanh gọn gàng không cắt cụt */}
      <div className="px-3 pt-2 pb-1.5 bg-white border-t border-slate-100 flex flex-wrap items-center gap-1.5 shrink-0">
        {quickChips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isTyping}
            onClick={() => onSendMessage(chip)}
            className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200/80 hover:border-blue-200 text-[11px] font-semibold text-slate-700 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Footer nhập câu hỏi + nút Gửi + dòng lưu ý AI */}
      <div className="px-3 pb-2.5 pt-1 bg-white shrink-0 space-y-1.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSendMessage(inputVal);
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={textareaRef}
            maxLength={500}
            rows={2}
            value={inputVal}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSendMessage(inputVal);
              }
            }}
            placeholder={t('chatbot.input.placeholder')}
            className="flex-1 min-h-[42px] max-h-24 px-3 py-2 rounded-xl bg-slate-100 focus:bg-white border border-slate-200/80 focus:border-blue-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none resize-none leading-snug transition"
          />
          <button
            type="submit"
            disabled={!inputVal.trim() || isTyping}
            className="h-[42px] px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-medium transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed shadow-xs"
          >
            {t('chatbot.input.send')}
          </button>
        </form>

        <p className="text-[10px] text-slate-400 text-center leading-tight">
          {t('chatbot.disclaimer')}
        </p>
      </div>
    </>
  );
}

