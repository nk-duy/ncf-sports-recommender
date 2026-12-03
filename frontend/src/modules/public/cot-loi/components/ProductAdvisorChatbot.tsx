'use client';

import React, { useState, useRef, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import {
  X,
  Minus,
  RotateCcw,
  ShoppingCart,
  Copy,
  Check,
  Ruler,
  TicketPercent,
  Star,
  MessageCircle,
  Search,
  UserCheck,
} from 'lucide-react';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useLanguage } from '@/shared/context/LanguageContext';
import { useAuthStore } from '@/shared/store/authStore';
import { useCartStore } from '@/shared/store/cartStore';
import QuickAddToCartModal, {
  type QuickAddProduct,
} from '@/shared/components/QuickAddToCartModal';
import KadyMascot from './KadyMascot';
import ChatbotProductSearchTab from './ChatbotProductSearchTab';

const PRODUCT_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&q=80';

const CHATBOT_PROFILE_STORAGE_KEY = 'kady_chatbot_profile';

type SalutationType = 'anh' | 'chi' | 'skip';

interface ChatbotUserProfile {
  name: string;
  salutation: SalutationType;
}

// External store nhẹ đọc/ghi hồ sơ xưng hô từ localStorage an toàn SSR & React 19
const profileListeners = new Set<() => void>();
let cachedProfileRaw: string | null | undefined = undefined;
let cachedProfileObj: ChatbotUserProfile | null = null;

function subscribeChatbotProfile(cb: () => void) {
  profileListeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === CHATBOT_PROFILE_STORAGE_KEY) {
      cachedProfileRaw = undefined;
      cb();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    profileListeners.delete(cb);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}

function getChatbotProfileSnapshot(): ChatbotUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CHATBOT_PROFILE_STORAGE_KEY);
    if (raw === cachedProfileRaw) return cachedProfileObj;
    cachedProfileRaw = raw;
    if (!raw) {
      cachedProfileObj = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ChatbotUserProfile>;
    if (
      parsed &&
      (parsed.salutation === 'anh' || parsed.salutation === 'chi' || parsed.salutation === 'skip')
    ) {
      cachedProfileObj = {
        name: typeof parsed.name === 'string' ? parsed.name.trim() : '',
        salutation: parsed.salutation,
      };
      return cachedProfileObj;
    }
    cachedProfileObj = null;
    return null;
  } catch {
    cachedProfileObj = null;
    return null;
  }
}

function getServerProfileSnapshot(): ChatbotUserProfile | null {
  return null;
}

function persistChatbotProfile(profile: ChatbotUserProfile | null) {
  try {
    if (profile) {
      const serialized = JSON.stringify(profile);
      localStorage.setItem(CHATBOT_PROFILE_STORAGE_KEY, serialized);
      cachedProfileRaw = serialized;
      cachedProfileObj = profile;
    } else {
      localStorage.removeItem(CHATBOT_PROFILE_STORAGE_KEY);
      cachedProfileRaw = null;
      cachedProfileObj = null;
    }
  } catch {
    cachedProfileObj = profile;
  }
  profileListeners.forEach((listener) => listener());
}

function extractGivenName(fullName?: string | null, username?: string | null): string {
  const cleaned = (fullName || '').trim();
  if (cleaned) {
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    return tokens[tokens.length - 1] || cleaned;
  }
  return (username || '').trim();
}

interface ChatbotProductCardData {
  product_id: string;
  name: string;
  price: number;
  discount_percent: number;
  final_price: number;
  image_url: string;
  sport_type?: string | null;
  product_type?: string | null;
  rating: number;
  stock: number;
  sizes: string[];
  colors: string[];
  match_percent: number;
  ai_reason?: string | null;
}

interface ChatbotVoucherCardData {
  code: string;
  discount_type: string;
  discount_value: number;
  min_order_value: number;
  max_discount?: number | null;
  description: string;
}

interface ChatbotSizeAdviceData {
  gender_label?: string | null;
  clothing_size?: string | null;
  shoe_eu?: string | null;
  shoe_us?: string | null;
  note: string;
}

interface ChatbotApiResponse {
  intent: string;
  reply: string;
  products: ChatbotProductCardData[];
  vouchers: ChatbotVoucherCardData[];
  size_advice?: ChatbotSizeAdviceData | null;
  suggested_replies: string[];
  latency_ms: number;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'bot';
  text: string;
  products?: ChatbotProductCardData[];
  vouchers?: ChatbotVoucherCardData[];
  sizeAdvice?: ChatbotSizeAdviceData | null;
  suggestedReplies?: string[];
  latencyMs?: number;
}

function renderFormattedText(raw: string): React.ReactNode {
  const lines = raw.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-bold text-slate-900">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

interface ProductAdvisorChatbotProps {
  isOpen: boolean;
  onMinimize: () => void;
  onClose: () => void;
}

export default function ProductAdvisorChatbot({
  isOpen,
  onMinimize,
  onClose,
}: ProductAdvisorChatbotProps) {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);

  const savedProfile = useSyncExternalStore(
    subscribeChatbotProfile,
    getChatbotProfileSnapshot,
    getServerProfileSnapshot
  );

  const [activeTab, setActiveTab] = useState<'consult' | 'search'>('consult');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [quickAddProduct, setQuickAddProduct] = useState<QuickAddProduct | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Tự điền tên gọi từ hồ sơ người dùng đang đăng nhập nếu khách chưa gõ tay
  const defaultGivenName = extractGivenName(user?.full_name, user?.username);
  const [draftName, setDraftName] = useState<string | null>(null);
  const effectiveNameInput = draftName !== null ? draftName : savedProfile?.name || defaultGivenName;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const turnSeqRef = useRef(0);

  // Tự động cuộn xuống tin nhắn mới nhất khi ở tab Hỏi tư vấn
  useEffect(() => {
    if (!isOpen || activeTab !== 'consult') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, isTyping, isOpen, activeTab]);

  useEffect(() => {
    if (isOpen && activeTab === 'consult') {
      const timer = setTimeout(() => textareaRef.current?.focus(), 120);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeTab]);

  // Nhận diện product_id nếu khách đang xem trang chi tiết /san-pham/[id]
  const currentProductId =
    pathname && pathname.startsWith('/san-pham/') && pathname.split('/').length === 3
      ? decodeURIComponent(pathname.split('/')[2] || '')
      : null;

  const preferredGender: 'nam' | 'nu' | undefined =
    savedProfile?.salutation === 'anh'
      ? 'nam'
      : savedProfile?.salutation === 'chi'
        ? 'nu'
        : undefined;

  const nextTurnId = (prefix: string) => {
    turnSeqRef.current += 1;
    return `${prefix}-${turnSeqRef.current}`;
  };

  const handleSaveProfile = (salutation: SalutationType) => {
    const cleanName = salutation === 'skip' ? '' : effectiveNameInput.trim();
    persistChatbotProfile({ name: cleanName, salutation });
    setDraftName(null);
    setIsEditingProfile(false);
  };

  const handleCopyVoucher = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2200);
      notifications.show({
        title: t('chatbot.voucher.copied_title'),
        message: t('chatbot.voucher.copied_msg').replace('{code}', code),
        color: 'teal',
      });
    } catch {
      // ignore clipboard errors
    }
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isTyping) return;

    if (activeTab !== 'consult') {
      setActiveTab('consult');
    }

    const userTurn: ChatTurn = {
      id: nextTurnId('u'),
      role: 'user',
      text: trimmed,
    };

    setTurns((prev) => [...prev, userTurn]);
    setInputVal('');
    setIsTyping(true);

    try {
      const apiUrl = resolveApiBaseUrl();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      const customerToken =
        typeof window !== 'undefined' ? localStorage.getItem('kady_customer_token') : null;
      if (customerToken) {
        headers.Authorization = `Bearer ${customerToken}`;
      }

      const cartIds = Array.from(new Set(cartItems.map((i) => i.product_id)));

      const res = await fetch(`${apiUrl}/chatbot/ask`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: trimmed,
          cart_item_ids: cartIds,
          current_product_id: currentProductId,
          language,
          preferred_gender: preferredGender ?? null,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = (await res.json()) as ChatbotApiResponse;
      const botTurn: ChatTurn = {
        id: nextTurnId('b'),
        role: 'bot',
        text: data.reply,
        products: data.products,
        vouchers: data.vouchers,
        sizeAdvice: data.size_advice,
        suggestedReplies: data.suggested_replies,
        latencyMs: data.latency_ms,
      };
      setTurns((prev) => [...prev, botTurn]);
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: nextTurnId('err'),
          role: 'bot',
          text: t('chatbot.error.network'),
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleOpenQuickAdd = (
    prod: ChatbotProductCardData,
    sizeAdvice?: ChatbotSizeAdviceData | null
  ) => {
    let preferredSize: string | undefined;
    if (sizeAdvice) {
      if (prod.product_type === 'Giày dép' && sizeAdvice.shoe_eu) {
        preferredSize = sizeAdvice.shoe_eu;
      } else if (sizeAdvice.clothing_size) {
        preferredSize = sizeAdvice.clothing_size;
      } else if (sizeAdvice.shoe_eu) {
        preferredSize = sizeAdvice.shoe_eu;
      }
    }

    setQuickAddProduct({
      product_id: prod.product_id,
      name: prod.name,
      price: prod.price,
      original_price: prod.discount_percent > 0 ? prod.price : undefined,
      discount_percent: prod.discount_percent,
      image_url: prod.image_url,
      sizes: prod.sizes,
      colors: prod.colors,
      stock: prod.stock,
      sport_type: prod.sport_type || undefined,
      product_type: prod.product_type || undefined,
      preferred_size: preferredSize,
    });
  };

  if (!isOpen) return null;

  const showProfileCard = !savedProfile || isEditingProfile;

  // Xây dựng lời chào cá nhân hóa theo tên gọi & xưng hô Anh/Chị
  const getPersonalizedGreeting = (): string => {
    if (!savedProfile || savedProfile.salutation === 'skip') {
      return t('chatbot.welcome.default');
    }
    const cleanName = savedProfile.name.trim();
    if (savedProfile.salutation === 'anh') {
      return cleanName
        ? t('chatbot.welcome.anh_named').replace('{name}', cleanName)
        : t('chatbot.welcome.anh_only');
    }
    return cleanName
      ? t('chatbot.welcome.chi_named').replace('{name}', cleanName)
      : t('chatbot.welcome.chi_only');
  };

  // Chip gợi ý nhanh ngắn gọn, không bị cắt cụt
  const quickChips = [
    t('chatbot.chip.vouchers'),
    t('chatbot.chip.ncf'),
    t('chatbot.chip.size'),
    ...(cartItems.length > 0 ? [t('chatbot.chip.cart')] : []),
  ];

  return (
    <>
      <div className="fixed bottom-4 sm:bottom-5 right-3 sm:right-5 z-50 w-[380px] sm:w-[400px] max-w-[calc(100vw-24px)] h-[min(620px,calc(100vh-36px))] rounded-2xl shadow-2xl border border-slate-200 bg-white flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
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
              onClick={() => setTurns([])}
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
              onClick={() => setActiveTab('consult')}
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
              onClick={() => setActiveTab('search')}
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

        {/* TAB 2: TÌM SẢN PHẨM TRỰC TIẾP */}
        {activeTab === 'search' ? (
          <ChatbotProductSearchTab
            onCloseChat={onClose}
            onQuickAdd={(prod) => setQuickAddProduct(prod)}
          />
        ) : (
          /* TAB 1: HỎI TƯ VẤN AI */
          <>
            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 bg-slate-50/70 account-scrollbar">
              {/* Thẻ hỏi tên gọi & xưng hô cá nhân hóa hoặc Lời chào cá nhân hóa */}
              {showProfileCard ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <UserCheck size={14} className="text-blue-600 shrink-0" />
                    <span>{t('chatbot.profile.title')}</span>
                  </div>

                  <input
                    type="text"
                    value={effectiveNameInput}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder={t('chatbot.profile.name_placeholder')}
                    className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 focus:border-blue-500 text-xs text-slate-900 placeholder-slate-400 focus:outline-none transition"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveProfile('anh')}
                      className="flex-1 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
                    >
                      {t('chatbot.profile.mr')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProfile('chi')}
                      className="flex-1 h-8 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {t('chatbot.profile.ms')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveProfile('skip')}
                      className="h-8 px-3 rounded-full bg-white hover:bg-slate-100 text-slate-500 border border-slate-200 text-xs font-medium transition-colors cursor-pointer"
                    >
                      {t('chatbot.profile.skip')}
                    </button>
                  </div>

                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {t('chatbot.profile.note')}
                  </p>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 mt-0.5 p-0.5 shadow-2xs">
                    <KadyMascot className="w-full h-full" alt="KADY AI" />
                  </div>
                  <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed shadow-2xs max-w-[88%] space-y-1.5">
                    <div>{renderFormattedText(getPersonalizedGreeting())}</div>
                    <button
                      type="button"
                      onClick={() => setIsEditingProfile(true)}
                      className="text-[10.5px] font-semibold text-blue-600 hover:underline cursor-pointer"
                    >
                      {t('chatbot.profile.change')}
                    </button>
                  </div>
                </div>
              )}

              {/* Lịch sử các lượt hỏi - đáp */}
              {turns.map((turn) =>
                turn.role === 'user' ? (
                  <div key={turn.id} className="flex justify-end">
                    <div className="bg-blue-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed shadow-2xs max-w-[82%] break-words">
                      {turn.text}
                    </div>
                  </div>
                ) : (
                  <div key={turn.id} className="flex items-start gap-2">
                    <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 mt-0.5 p-0.5 shadow-2xs">
                      <KadyMascot className="w-full h-full" alt="KADY AI" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2.5 max-w-[90%]">
                      <div className="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed shadow-2xs">
                        {renderFormattedText(turn.text)}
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
                                <strong className="text-blue-700">
                                  Size {turn.sizeAdvice.clothing_size}
                                </strong>
                                {turn.sizeAdvice.gender_label
                                  ? ` (${turn.sizeAdvice.gender_label})`
                                  : ''}
                              </span>
                            )}
                            {turn.sizeAdvice.shoe_eu && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-800 shadow-2xs">
                                {t('chatbot.size.shoe')}{' '}
                                <strong className="text-blue-700">
                                  EU {turn.sizeAdvice.shoe_eu}
                                </strong>
                                {turn.sizeAdvice.shoe_us ? ` (US ${turn.sizeAdvice.shoe_us})` : ''}
                              </span>
                            )}
                          </div>
                          {turn.sizeAdvice.note && (
                            <p className="text-[11px] text-blue-700/90 italic">
                              * {turn.sizeAdvice.note}
                            </p>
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
                                  <p className="text-[11px] text-amber-800/90 truncate mt-0.5">
                                    {v.description}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopyVoucher(v.code)}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 transition cursor-pointer ${
                                    isCopied
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-white hover:bg-amber-100 text-amber-900 border border-amber-300'
                                  }`}
                                >
                                  {isCopied ? <Check size={11} /> : <Copy size={11} />}
                                  <span>
                                    {isCopied
                                      ? t('chatbot.voucher.copied')
                                      : t('chatbot.voucher.copy')}
                                  </span>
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
                                onClick={onClose}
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
                                  onClick={onClose}
                                  className="text-xs font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 leading-snug transition-colors"
                                  title={prod.name}
                                >
                                  {prod.name}
                                </Link>

                                <div className="flex items-center justify-between gap-1 mt-1">
                                  <div className="flex items-baseline gap-1.5 min-w-0">
                                    <span className="text-xs font-extrabold text-red-600 tabular-nums">
                                      {prod.final_price.toLocaleString('vi-VN')}đ
                                    </span>
                                    {prod.discount_percent > 0 && (
                                      <span className="text-[10px] text-slate-400 line-through tabular-nums">
                                        {prod.price.toLocaleString('vi-VN')}đ
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <Link
                                      href={`/san-pham/${prod.product_id}`}
                                      onClick={onClose}
                                      title={t('chatbot.card.view_title')}
                                      className="h-6 px-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10.5px] font-semibold inline-flex items-center transition-colors"
                                    >
                                      {t('chatbot.card.view')}
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenQuickAdd(prod, turn.sizeAdvice)}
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
                )
              )}

              {/* Hiệu ứng đang phân tích */}
              {isTyping && (
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 p-0.5 shadow-2xs">
                    <KadyMascot className="w-full h-full" alt="KADY AI" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 flex items-center gap-1 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:240ms]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Dãy chip câu hỏi nhanh gọn gàng không cắt cụt */}
            <div className="px-3 pt-2 pb-1.5 bg-white border-t border-slate-100 flex flex-wrap items-center gap-1.5 shrink-0">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isTyping}
                  onClick={() => void sendMessage(chip)}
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
                  void sendMessage(inputVal);
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  ref={textareaRef}
                  rows={2}
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(inputVal);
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
        )}
      </div>

      {/* Modal chọn biến thể thêm nhanh vào giỏ (tự động chọn sẵn size tư vấn nếu có) */}
      <QuickAddToCartModal
        isOpen={Boolean(quickAddProduct)}
        onClose={() => setQuickAddProduct(null)}
        product={quickAddProduct}
      />
    </>
  );
}
