'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { notifications } from '@mantine/notifications';
import { resolveApiBaseUrl } from '@/shared/lib/apiUrl';
import { useLanguage } from '@/shared/context/LanguageContext';
import { useAuthStore } from '@/shared/store/authStore';
import { useCartStore } from '@/shared/store/cartStore';
import type { QuickAddProduct } from '@/shared/components/QuickAddToCartModal';
import {
  buildQuickAddProductFromChat,
  extractGivenName,
  getChatbotProfileSnapshot,
  getServerProfileSnapshot,
  persistChatbotProfile,
  subscribeChatbotProfile,
} from './chatbotHelpers';
import type {
  ChatbotApiResponse,
  ChatbotProductCardData,
  ChatbotSearchContext,
  ChatbotSizeAdviceData,
  ChatbotSizeContext,
  ChatbotTabType,
  ChatTurn,
  SalutationType,
} from './chatbotTypes';

export function useProductAdvisorChatbot(isOpen: boolean) {
  const pathname = usePathname();
  const { language, t } = useLanguage();
  const user = useAuthStore((s) => s.user);
  const cartItems = useCartStore((s) => s.items);

  const savedProfile = useSyncExternalStore(
    subscribeChatbotProfile,
    getChatbotProfileSnapshot,
    getServerProfileSnapshot
  );

  const [activeTab, setActiveTab] = useState<ChatbotTabType>('consult');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [quickAddProduct, setQuickAddProduct] = useState<QuickAddProduct | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const turnSeqRef = useRef<number>(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const askControllerRef = useRef<AbortController | null>(null);
  const searchContextRef = useRef<ChatbotSearchContext | null>(null);
  const sizeContextRef = useRef<ChatbotSizeContext | null>(null);

  // Tự điền tên gọi từ hồ sơ người dùng đang đăng nhập nếu khách chưa gõ tay
  const defaultGivenName = extractGivenName(user?.full_name, user?.username);
  const effectiveNameInput = draftName !== null ? draftName : savedProfile?.name || defaultGivenName;

  // Dọn yêu cầu tư vấn và timer copy voucher khi unmount.
  useEffect(() => {
    return () => {
      askControllerRef.current?.abort();
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Tự động cuộn xuống tin nhắn mới nhất khi ở tab Hỏi tư vấn
  useEffect(() => {
    if (!isOpen || activeTab !== 'consult') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, isTyping, isOpen, activeTab]);

  // Tự động focus vào ô nhập liệu khi mở tab Hỏi tư vấn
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

  const nextTurnId = useCallback((prefix: string): string => {
    turnSeqRef.current += 1;
    return `${prefix}-${turnSeqRef.current}`;
  }, []);

  const handleResetTurns = useCallback(() => {
    askControllerRef.current?.abort();
    askControllerRef.current = null;
    searchContextRef.current = null;
    sizeContextRef.current = null;
    setTurns([]);
    setIsTyping(false);
  }, []);

  const handleSaveProfile = useCallback(
    (salutation: SalutationType) => {
      const cleanName = salutation === 'skip' ? '' : effectiveNameInput.trim();
      persistChatbotProfile({ name: cleanName, salutation });
      setDraftName(null);
      setIsEditingProfile(false);
    },
    [effectiveNameInput]
  );

  const handleCopyVoucher = useCallback(
    async (code: string) => {
      try {
        await navigator.clipboard.writeText(code);
        setCopiedCode(code);
        if (copyTimerRef.current) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedCode(null);
          copyTimerRef.current = null;
        }, 2200);
        notifications.show({
          title: t('chatbot.voucher.copied_title'),
          message: t('chatbot.voucher.copied_msg').replace('{code}', code),
          color: 'teal',
        });
      } catch {
        // ignore clipboard errors
      }
    },
    [t]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || askControllerRef.current) return;
      const controller = new AbortController();
      askControllerRef.current = controller;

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
          signal: controller.signal,
          body: JSON.stringify({
            message: trimmed,
            cart_item_ids: cartIds,
            current_product_id: currentProductId,
            language,
            preferred_gender: preferredGender ?? null,
            search_context: searchContextRef.current,
            size_context: sizeContextRef.current,
          }),
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as ChatbotApiResponse;
        if (controller.signal.aborted) return;
        if (data.search_context) searchContextRef.current = data.search_context;
        sizeContextRef.current = data.size_context ?? null;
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
        if (controller.signal.aborted) return;
        setTurns((prev) => [
          ...prev,
          {
            id: nextTurnId('err'),
            role: 'bot',
            text: t('chatbot.error.network'),
          },
        ]);
      } finally {
        if (askControllerRef.current === controller) {
          askControllerRef.current = null;
          setIsTyping(false);
        }
      }
    },
    [activeTab, nextTurnId, cartItems, currentProductId, language, preferredGender, t]
  );

  const handleOpenQuickAdd = useCallback(
    (prod: ChatbotProductCardData, sizeAdvice?: ChatbotSizeAdviceData | null) => {
      setQuickAddProduct(buildQuickAddProductFromChat(prod, sizeAdvice));
    },
    []
  );

  const showProfileCard = !savedProfile || isEditingProfile;

  // Xây dựng lời chào cá nhân hóa theo tên gọi & xưng hô Anh/Chị
  const personalizedGreeting = useMemo(() => {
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
  }, [savedProfile, t]);

  // Chip gợi ý nhanh ngắn gọn, không bị cắt cụt
  const quickChips = useMemo(
    () => [
      t('chatbot.chip.vouchers'),
      t('chatbot.chip.ncf'),
      t('chatbot.chip.size'),
      ...(cartItems.length > 0 ? [t('chatbot.chip.cart')] : []),
    ],
    [t, cartItems.length]
  );

  return {
    activeTab,
    setActiveTab,
    turns,
    inputVal,
    setInputVal,
    isTyping,
    copiedCode,
    quickAddProduct,
    setQuickAddProduct,
    showProfileCard,
    setIsEditingProfile,
    effectiveNameInput,
    setDraftName,
    messagesEndRef,
    textareaRef,
    personalizedGreeting,
    quickChips,
    handleResetTurns,
    handleSaveProfile,
    handleCopyVoucher,
    sendMessage,
    handleOpenQuickAdd,
  };
}

