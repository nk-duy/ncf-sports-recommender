'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { notifications } from '@mantine/notifications';
import { Truck, RotateCcw, Gift, PhoneCall, Copy, Check } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';

export default function AnnouncementBar() {
  const [current, setCurrent] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { t } = useLanguage();

  const messages = [
    {
      icon: Truck,
      text: t('announcement.freeship', 'Miễn phí giao hàng cho đơn từ 500.000đ'),
      link: '/san-pham',
    },
    {
      icon: RotateCcw,
      text: t('announcement.return', 'Đổi trả miễn phí trong 30 ngày'),
      link: '/chinh-sach',
    },
    {
      icon: Gift,
      text: t('announcement.voucher', 'Nhập KADY10 — Giảm 10% cho đơn hàng đầu tiên'),
      link: '/khuyen-mai',
      promoCode: 'KADY10',
    },
    {
      icon: PhoneCall,
      text: t('announcement.hotline', 'Hotline hỗ trợ 24/7: 1900 6868'),
      link: 'tel:19006868',
    },
  ];

  const messageCount = messages.length;

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % messageCount);
    }, 3500);
    return () => clearInterval(timer);
  }, [messageCount]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyPromo = async (code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = code;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopiedCode(code);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => {
        setCopiedCode(null);
      }, 2500);

      notifications.show({
        title: t('announcement.copied_title', 'Đã sao chép mã khuyến mãi'),
        message: t(
          'announcement.copied_desc',
          'Đã sao chép mã {code} vào bộ nhớ tạm. Áp dụng ngay khi thanh toán!'
        ).replace('{code}', code),
        color: 'teal',
      });
    } catch {
      // Fallback: bỏ qua nếu trình duyệt chặn clipboard
    }
  };

  const activeMsg = messages[current];
  const Icon = activeMsg.icon;
  const isCopied = Boolean(activeMsg.promoCode && copiedCode === activeMsg.promoCode);

  return (
    <div className="bg-slate-900 text-white text-[11px] sm:text-xs font-medium relative overflow-hidden border-b border-slate-800/80">
      <div className="w-full mx-auto px-3 sm:px-6 lg:px-12 xl:px-16 h-8 flex items-center justify-center">
        {/* Nội dung thông báo chạy xoay vòng căn giữa */}
        <div className="overflow-hidden h-full flex items-center min-w-0 justify-center">
          {activeMsg.promoCode ? (
            <button
              key={current}
              type="button"
              onClick={() => handleCopyPromo(activeMsg.promoCode!)}
              title={activeMsg.promoCode}
              className="flex items-center gap-1.5 text-slate-100 hover:text-cyan-300 transition-colors animate-in fade-in duration-300 select-none min-w-0 cursor-pointer"
            >
              <Icon size={13} className="shrink-0 text-cyan-400" />
              <span className="font-medium tracking-wide truncate">
                {activeMsg.text}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 transition-colors ${
                  isCopied
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-white/10 text-cyan-300 border border-white/15'
                }`}
              >
                {isCopied ? <Check size={10} /> : <Copy size={10} />}
                <span>
                  {isCopied
                    ? t('announcement.copied_badge', 'Đã chép!')
                    : activeMsg.promoCode}
                </span>
              </span>
            </button>
          ) : (
            <Link
              key={current}
              href={activeMsg.link}
              className="flex items-center gap-1.5 text-slate-100 hover:text-cyan-300 transition-colors animate-in fade-in duration-300 select-none min-w-0"
            >
              <Icon size={13} className="shrink-0 text-cyan-400" />
              <span className="font-medium tracking-wide truncate">
                {activeMsg.text}
              </span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
