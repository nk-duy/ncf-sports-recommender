'use client';

import React, { useState } from 'react';

interface KadyMascotProps {
  className?: string;
  alt?: string;
}

/**
 * SVG Chibi linh vật vận động viên KADY Sports đội nón chữ KADY & tai nghe tư vấn.
 * Dùng làm fallback tự động nếu tệp /images/kady-mascot.png chưa sẵn sàng.
 */
export function KadyMascotSvg({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Nón lưỡi trai xanh KADY */}
      <path
        d="M28 52C28 28 45 14 64 14C83 14 100 28 100 52H28Z"
        fill="#1D4ED8"
        stroke="#0F172A"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <circle cx="64" cy="13" r="4" fill="#2563EB" stroke="#0F172A" strokeWidth="2.5" />
      {/* Lưỡi nón */}
      <path
        d="M23 53C38 42 78 40 101 51C96 56 80 57 62 56C44 55 29 58 23 53Z"
        fill="#2563EB"
        stroke="#0F172A"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Chữ KADY trên nón */}
      <text
        x="64"
        y="37"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="13.5"
        fontWeight="900"
        fontFamily="system-ui, sans-serif"
        letterSpacing="0.8"
      >
        KADY
      </text>

      {/* Tai trái & Tai phải */}
      <circle cx="33" cy="68" r="6" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />
      <circle cx="95" cy="68" r="6" fill="#FDBA8C" stroke="#0F172A" strokeWidth="3" />

      {/* Khuôn mặt chibi thân thiện */}
      <path
        d="M36 53C36 53 35 76 42 86C48 94 56 96 64 96C72 96 80 94 86 86C93 76 92 53 92 53H36Z"
        fill="#FFD2B3"
        stroke="#0F172A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Tóc mái nâu */}
      <path
        d="M36 55C44 50 56 49 64 54C73 49 84 51 92 55C88 47 78 45 64 45C50 45 40 48 36 55Z"
        fill="#451A03"
      />

      {/* Đôi mắt sáng long lanh */}
      <ellipse cx="51" cy="69" rx="5.5" ry="6.5" fill="#0F172A" />
      <circle cx="49" cy="66.5" r="2" fill="#FFFFFF" />
      <ellipse cx="77" cy="69" rx="5.5" ry="6.5" fill="#0F172A" />
      <circle cx="75" cy="66.5" r="2" fill="#FFFFFF" />

      {/* Má hồng nhẹ */}
      <ellipse cx="43" cy="76" rx="4" ry="2.2" fill="#FB7185" opacity="0.45" />
      <ellipse cx="85" cy="76" rx="4" ry="2.2" fill="#FB7185" opacity="0.45" />

      {/* Nụ cười thân thiện */}
      <path
        d="M55 81C58 87 70 87 73 81Z"
        fill="#E11D48"
        stroke="#0F172A"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M57 81.5H71" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />

      {/* Tai nghe micro tư vấn */}
      <rect x="92" y="60" width="9" height="17" rx="4.5" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
      <path d="M96 76C94 84 85 87 76 86" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="75" cy="86" rx="4" ry="2.6" fill="#0F172A" />

      {/* Áo thể thao xanh KADY */}
      <path
        d="M36 122C38 103 48 97 64 97C80 97 90 103 92 122H36Z"
        fill="#2563EB"
        stroke="#0F172A"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path d="M55 97L64 106L73 97" stroke="#0F172A" strokeWidth="2.8" strokeLinejoin="round" />

      {/* Bàn tay vẫy chào */}
      <circle cx="24" cy="96" r="8" fill="#FFD2B3" stroke="#0F172A" strokeWidth="2.8" />
      <path d="M29 102L38 112" stroke="#FFD2B3" strokeWidth="7" strokeLinecap="round" />
      <path d="M29 102L38 112" stroke="#0F172A" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export default function KadyMascot({
  className = 'w-16 h-16',
  alt = 'KADY Sports Advisor Mascot',
}: KadyMascotProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imgFailed) {
    return <KadyMascotSvg className={className} />;
  }

  return (
    <img
      src="/images/kady-mascot.png"
      alt={alt}
      className={`${className} object-contain select-none`}
      draggable={false}
      onError={() => setImgFailed(true)}
    />
  );
}

