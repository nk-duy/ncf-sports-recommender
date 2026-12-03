'use client';

import React from 'react';
import Link from 'next/link';
import { Check, Copy, Ruler, ShoppingCart, Star, TicketPercent } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import KadyMascot from '../KadyMascot';
import {
  PRODUCT_FALLBACK_IMG,
  formatChatbotPrice,
  parseFormattedLines,
} from './chatbotHelpers';
import type {
  ChatbotProductCardData,
  ChatbotSizeAdviceData,
  ChatTurn,
} from './chatbotTypes';

interface ChatbotMessageItemProps {
  turn: ChatTurn;
  copiedCode: string | null;
  onCopyVoucher: (code: string) => void;
  onCloseChat: () => void;
  onQuickAdd: (prod: ChatbotProductCardData, sizeAdvice?: ChatbotSizeAdviceData | null) => void;
}

export default function ChatbotMessageItem({
  turn,
  copiedCode,
  onCopyVoucher,
  onCloseChat,
  onQuickAdd,
}: ChatbotMessageItemProps) {
  const { language, t } = useLanguage();

  if (turn.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="bg-blue-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed shadow-2xs max-w-[82%] break-words">
          {turn.text}
        </div>
      </div>
    );
  }

  const formattedLines = parseFormattedLines(turn.text);

  return (
    <div className="flex items-start gap-2">
      <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 mt-0.5 p-0.5 shadow-2xs">
        <KadyMascot className="w-full h-full" alt="KADY AI" />
      </div>
      <div className="flex-1 min-w-0 space-y-2.5 max-w-[90%]">
        <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed shadow-2xs">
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

        {/* Hộp kết quả tư vấn Size nếu có */}
        {turn.sizeAdvice && (
          <div className="bg-blue-50/90 border border-blue-200 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
              <Ruler size={14} className="text-blue-600 shrink-0" />
              <span>{t('chatbot.size.box_title')}</span>
            </div>
            <div className="flex flex-wrap gap-2 pt-0.5">
              {turn.sizeAdvice.clothing_size && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-800 shadow-2xs">
                  {t('chatbot.size.apparel')}{' '}
                  <strong className="text-blue-700">Size {turn.sizeAdvice.clothing_size}</strong>
                  {turn.sizeAdvice.gender_label ? ` (${turn.sizeAdvice.gender_label})` : ''}
                </span>
              )}
              {turn.sizeAdvice.shoe_eu && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-800 shadow-2xs">
                  {t('chatbot.size.shoe')}{' '}
                  <strong className="text-blue-700">EU {turn.sizeAdvice.shoe_eu}</strong>
                  {turn.sizeAdvice.shoe_us ? ` (US ${turn.sizeAdvice.shoe_us})` : ''}
                </span>
              )}
            </div>
            {turn.sizeAdvice.note && (
              <p className="text-[11px] text-blue-700/90 italic">* {turn.sizeAdvice.note}</p>
            )}
          </div>
        )}

        {/* Danh sách Thẻ Mã giảm giá (Vouchers) */}
        {turn.vouchers && turn.vouchers.length > 0 && (
          <div className="space-y-1.5">
            {turn.vouchers.map((v) => {
              const isCopied = copiedCode === v.code;
              return (
                <div
                  key={v.code}
                  className="bg-amber-50/80 border border-amber-200/90 rounded-xl px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <TicketPercent size={13} className="text-amber-600 shrink-0" />
                      <span className="font-mono text-xs font-extrabold text-amber-900">
                        {v.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800/90 truncate mt-0.5">{v.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCopyVoucher(v.code)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition cursor-pointer ${
                      isCopied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white hover:bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    {isCopied ? <Check size={11} /> : <Copy size={11} />}
                    <span>{isCopied ? t('chatbot.voucher.copied') : t('chatbot.voucher.copy')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Danh sách Thẻ Sản phẩm gợi ý trực tiếp trong khung chat */}
        {turn.products && turn.products.length > 0 && (
          <div className="space-y-2">
            {turn.products.map((prod) => (
              <div
                key={prod.product_id}
                className="bg-white border border-slate-200/90 hover:border-blue-300 rounded-xl p-2 flex items-center gap-2.5 shadow-2xs transition-all group"
              >
                <Link
                  href={`/san-pham/${prod.product_id}`}
                  onClick={onCloseChat}
                  className="relative w-14 h-14 rounded-lg overflow-hidden bg-white border border-slate-100 p-1 shrink-0"
                >
                  <img
                    src={prod.image_url || PRODUCT_FALLBACK_IMG}
                    alt={prod.name}
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = PRODUCT_FALLBACK_IMG;
                    }}
                  />
                  {prod.discount_percent > 0 && (
                    <span className="absolute top-0.5 left-0.5 bg-red-600 text-white text-[9px] font-bold px-1 rounded">
                      -{prod.discount_percent}%
                    </span>
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      {language === 'vi'
                        ? `${t('chatbot.card.match')} ${prod.match_percent}%`
                        : `${prod.match_percent}% ${t('chatbot.card.match')}`}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600">
                      <Star size={10} className="fill-amber-400 text-amber-400" />
                      {prod.rating}
                    </span>
                  </div>

                  <Link
                    href={`/san-pham/${prod.product_id}`}
                    onClick={onCloseChat}
                    className="text-xs font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 leading-snug transition-colors"
                    title={prod.name}
                  >
                    {prod.name}
                  </Link>

                  <div className="flex items-center justify-between gap-1 mt-1">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="text-xs font-extrabold text-red-600 tabular-nums">
                        {formatChatbotPrice(prod.final_price)}
                      </span>
                      {prod.discount_percent > 0 && (
                        <span className="text-[10px] text-slate-400 line-through tabular-nums">
                          {formatChatbotPrice(prod.price)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Link
                        href={`/san-pham/${prod.product_id}`}
                        onClick={onCloseChat}
                        title={t('chatbot.card.view_title')}
                        className="h-6 px-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold inline-flex items-center transition-colors"
                      >
                        {t('chatbot.card.view')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => onQuickAdd(prod, turn.sizeAdvice)}
                        title={t('chatbot.card.add_title')}
                        className="h-6 px-2 rounded-md bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[10.5px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <ShoppingCart size={11} />
                        <span>{t('chatbot.card.add')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

