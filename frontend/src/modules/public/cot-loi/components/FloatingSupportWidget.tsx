'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import ProductAdvisorChatbot from './ProductAdvisorChatbot';
import KadyMascot from './KadyMascot';

const BUBBLE_DISMISS_SESSION_KEY = 'kady_mascot_bubble_dismissed';
const BUBBLE_ROTATE_INTERVAL_MS = 4500;

const BUBBLE_GREETING_KEYS = [
  'chatbot.launcher_bubble_1',
  'chatbot.launcher_bubble_2',
  'chatbot.launcher_bubble_3',
  'chatbot.launcher_bubble_4',
] as const;

export default function FloatingSupportWidget() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [bubbleReady, setBubbleReady] = useState(false);
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [isBubbleHovered, setIsBubbleHovered] = useState(false);
  const { t } = useLanguage();

  // Tự động hiển thị bong bóng lời chào sau 3 giây khi khách mới vào trang
  useEffect(() => {
    try {
      if (sessionStorage.getItem(BUBBLE_DISMISS_SESSION_KEY) === '1') {
        return;
      }
    } catch {
      // ignore storage errors
    }

    const timer = setTimeout(() => {
      setBubbleReady(true);
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  const showGreetingBubble = !isChatOpen && bubbleReady && !bubbleDismissed;

  // Luân phiên 4 câu gợi ý sau mỗi 4.5 giây; tạm dừng khi hover, đóng bong bóng hoặc mở khung chat
  useEffect(() => {
    if (!showGreetingBubble || isBubbleHovered) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setGreetingIndex((prev) => (prev + 1) % BUBBLE_GREETING_KEYS.length);
    }, BUBBLE_ROTATE_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [showGreetingBubble, isBubbleHovered]);

  const handleOpenChat = () => {
    setIsBubbleHovered(false);
    setIsChatOpen(true);
    setBubbleDismissed(true);
  };

  const handleDismissBubble = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsBubbleHovered(false);
    setBubbleDismissed(true);
    try {
      sessionStorage.setItem(BUBBLE_DISMISS_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <>
      <ProductAdvisorChatbot
        isOpen={isChatOpen}
        onMinimize={() => setIsChatOpen(false)}
        onClose={() => setIsChatOpen(false)}
      />

      {/* Nút mở Chatbot dạng Mascot nổi sống động ở góc dưới bên phải (ẩn khi khung chat đang mở) */}
      {!isChatOpen && (
        <div className="fixed bottom-4 sm:bottom-5 right-4 sm:right-5 z-40 flex flex-col items-end select-none">
          {/* Bong bóng lời chào tách khỏi luồng layout (absolute) để không làm rung lắc vị trí Mascot bên dưới */}
          {showGreetingBubble && (
            <div
              onMouseEnter={() => setIsBubbleHovered(true)}
              onMouseLeave={() => setIsBubbleHovered(false)}
              className="kady-bubble-enter absolute bottom-full right-1 sm:right-2 mb-2.5"
            >
              <div className="flex items-center justify-between gap-2 bg-white text-slate-800 border border-slate-200/90 rounded-2xl rounded-br-sm pl-3 pr-2 py-2 shadow-xl w-max max-w-[230px]">
                <button
                  type="button"
                  onClick={handleOpenChat}
                  aria-label={t(BUBBLE_GREETING_KEYS[greetingIndex])}
                  className="flex-1 min-w-0 text-left text-slate-700 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <span className="grid items-center">
                    {BUBBLE_GREETING_KEYS.map((key, idx) => {
                      const isActive = idx === greetingIndex;
                      return (
                        <span
                          key={key}
                          aria-hidden={!isActive}
                          className={`col-start-1 row-start-1 text-[11.5px] font-semibold leading-snug transition-[opacity,transform] ease-out ${
                            isActive
                              ? 'opacity-100 translate-y-0 duration-300 delay-75'
                              : 'opacity-0 translate-y-[4px] duration-150 pointer-events-none select-none'
                          }`}
                        >
                          {t(key)}
                        </span>
                      );
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleDismissBubble}
                  aria-label={t('chatbot.launcher_bubble_dismiss')}
                  title={t('chatbot.launcher_bubble_dismiss')}
                  className="w-5 h-5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
              {/* Mũi tên nhỏ chỉ xuống linh vật */}
              <span
                aria-hidden="true"
                className="absolute -bottom-1.5 right-6 w-3 h-3 bg-white border-r border-b border-slate-200/90 rotate-45"
              />
            </div>
          )}

          {/* Cụm nút Mascot: wrapper ngoài xử lý hover/active scale, thẻ trong chạy CSS keyframes độc lập */}
          <button
            type="button"
            onClick={handleOpenChat}
            aria-label={t('chatbot.launcher_open_aria')}
            title={t('chatbot.launcher_open_aria')}
            className="kady-mascot-btn group flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95 focus:outline-none"
          >
            {/* Khung ảnh linh vật bập bềnh (2.4s, 8px, ±2deg) và vẫy chào khi hover (0.55s, ±8deg) */}
            <div className="kady-mascot-img relative w-16 h-16 sm:w-20 sm:h-20 drop-shadow-md group-hover:drop-shadow-xl transition-[filter] duration-200">
              <KadyMascot
                className="w-full h-full"
                alt={t('chatbot.launcher_label')}
              />
              {/* Chấm xanh trạng thái online nhấp nháy nhẹ */}
              <span className="absolute top-1 right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-white shadow-xs" />
              </span>
            </div>

            {/* Bóng đổ oval mờ bên dưới co giãn đồng bộ ngược nhịp (2.4s) */}
            <span
              aria-hidden="true"
              className="kady-mascot-shadow w-11 sm:w-12 h-2 rounded-full bg-slate-900/35 blur-[2px] -mt-1 mb-1"
            />

            {/* Nhãn bo tròn màu tối phía dưới nhân vật */}
            <span className="inline-flex items-center gap-1.5 bg-slate-900 group-hover:bg-blue-700 text-white text-xs font-semibold px-3 py-1 rounded-full shadow-lg border border-slate-700/80 whitespace-nowrap transition-colors">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>{t('chatbot.launcher_label')}</span>
            </span>
          </button>
        </div>
      )}
    </>
  );
}
