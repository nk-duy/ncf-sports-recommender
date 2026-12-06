import type { QuickAddProduct } from '@/shared/components/QuickAddToCartModal';
import type {
  ChatbotProductCardData,
  ChatbotSizeAdviceData,
  ChatbotUserProfile,
} from './chatbotTypes';

export const PRODUCT_FALLBACK_IMG =
  'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=400&q=80';

const CHATBOT_PROFILE_STORAGE_KEY = 'kady_chatbot_profile';

// External store nhẹ đọc/ghi hồ sơ xưng hô từ localStorage an toàn SSR & React 19
const profileListeners = new Set<() => void>();
let cachedProfileRaw: string | null | undefined = undefined;
let cachedProfileObj: ChatbotUserProfile | null = null;

export function subscribeChatbotProfile(cb: () => void): () => void {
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

export function getChatbotProfileSnapshot(): ChatbotUserProfile | null {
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

export function getServerProfileSnapshot(): ChatbotUserProfile | null {
  return null;
}

export function persistChatbotProfile(profile: ChatbotUserProfile | null): void {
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

export function extractGivenName(fullName?: string | null, username?: string | null): string {
  const cleaned = (fullName || '').trim();
  if (cleaned) {
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    return tokens[tokens.length - 1] || cleaned;
  }
  return (username || '').trim();
}

export function formatChatbotPrice(price: number): string {
  return `${price.toLocaleString('vi-VN')}đ`;
}

export function buildQuickAddProductFromChat(
  prod: ChatbotProductCardData,
  sizeAdvice?: ChatbotSizeAdviceData | null
): QuickAddProduct {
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

  return {
    product_id: prod.product_id,
    name: prod.name,
    price: prod.catalog_price ?? prod.price,
    original_price: prod.discount_percent > 0 ? (prod.catalog_price ?? prod.price) : undefined,
    discount_percent: prod.discount_percent,
    image_url: prod.image_url,
    sizes: prod.sizes,
    colors: prod.colors,
    stock: prod.stock,
    sport_type: prod.sport_type || undefined,
    product_type: prod.product_type || undefined,
    variants: prod.variants,
    preferred_size: prod.preferred_size || preferredSize,
    preferred_color: prod.preferred_color ?? undefined,
  };
}

export interface BoldTextSegment {
  text: string;
  bold: boolean;
}

export function parseFormattedLines(raw: string): BoldTextSegment[][] {
  return raw.split('\n').map((line) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return { text: part.slice(2, -2), bold: true };
      }
      return { text: part, bold: false };
    })
  );
}

