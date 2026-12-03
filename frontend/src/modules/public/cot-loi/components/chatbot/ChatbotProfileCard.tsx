'use client';

import React from 'react';
import { UserCheck } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import KadyMascot from '../KadyMascot';
import { parseFormattedLines } from './chatbotHelpers';
import type { SalutationType } from './chatbotTypes';

interface ChatbotProfileCardProps {
  showProfileCard: boolean;
  nameInput: string;
  onNameChange: (value: string) => void;
  onSaveProfile: (salutation: SalutationType) => void;
  personalizedGreeting: string;
  onEditProfile: () => void;
}

export default function ChatbotProfileCard({
  showProfileCard,
  nameInput,
  onNameChange,
  onSaveProfile,
  personalizedGreeting,
  onEditProfile,
}: ChatbotProfileCardProps) {
  const { t } = useLanguage();

  if (showProfileCard) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 shadow-2xs">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
          <UserCheck size={14} className="text-blue-600 shrink-0" />
          <span>{t('chatbot.profile.title')}</span>
        </div>

        <input
          type="text"
          value={nameInput}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder={t('chatbot.profile.name_placeholder')}
          className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 focus:border-blue-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSaveProfile('anh')}
            className="flex-1 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
          >
            {t('chatbot.profile.mr')}
          </button>
          <button
            type="button"
            onClick={() => onSaveProfile('chi')}
            className="flex-1 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors cursor-pointer"
          >
            {t('chatbot.profile.ms')}
          </button>
          <button
            type="button"
            onClick={() => onSaveProfile('skip')}
            className="h-8 px-3 rounded-full bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 text-xs font-medium transition-colors cursor-pointer"
          >
            {t('chatbot.profile.skip')}
          </button>
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          {t('chatbot.profile.note')}
        </p>
      </div>
    );
  }

  const formattedLines = parseFormattedLines(personalizedGreeting);

  return (
    <div className="flex items-start gap-2">
      <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 mt-0.5 p-0.5 shadow-2xs">
        <KadyMascot className="w-full h-full" alt="KADY AI" />
      </div>
      <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed shadow-2xs max-w-[88%] space-y-1.5">
        <div>
          {formattedLines.map((segments, lineIdx) => (
            <React.Fragment key={lineIdx}>
              {segments.map((seg, segIdx) =>
                seg.bold ? (
                  <strong key={segIdx} className="font-bold text-slate-900">
                    {seg.text}
                  </strong>
                ) : (
                  <React.Fragment key={segIdx}>{seg.text}</React.Fragment>
                )
              )}
              {lineIdx < formattedLines.length - 1 && <br />}
            </React.Fragment>
          ))}
        </div>
        <button
          type="button"
          onClick={onEditProfile}
          className="text-[10.5px] font-semibold text-blue-600 hover:underline cursor-pointer"
        >
          {t('chatbot.profile.change')}
        </button>
      </div>
    </div>
  );
}

