'use client';

import { ArrowLeft, Mail } from 'lucide-react';
import GoogleLogoIcon from './GoogleLogoIcon';

interface GooglePresetAccountListProps {
  loading: boolean;
  isGoogleConfigured: boolean;
  onTriggerGoogleOAuth: () => void;
  onSwitchToCustom: () => void;
  onBackToLogin: () => void;
}

export default function GooglePresetAccountList({
  loading,
  isGoogleConfigured,
  onTriggerGoogleOAuth,
  onSwitchToCustom,
  onBackToLogin,
}: GooglePresetAccountListProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center text-center pt-1">
        <GoogleLogoIcon className="w-7 h-7 mb-2.5" />
        <h2 className="text-lg font-semibold text-slate-900 leading-snug">Đăng nhập với Google</h2>
        <p className="text-xs text-slate-500 mt-0.5">để tiếp tục tới KADY Sports</p>
      </div>

      <button
        type="button"
        disabled={loading}
        onClick={onTriggerGoogleOAuth}
        className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-xs transition-all cursor-pointer disabled:opacity-60"
      >
        <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
          <GoogleLogoIcon className="w-3.5 h-3.5" />
        </span>
        <span>
          {loading
            ? 'Đang mở cửa sổ Google...'
            : isGoogleConfigured
              ? 'Đăng nhập bằng tài khoản Google'
              : 'Thử mở đăng nhập Google OAuth'}
        </span>
      </button>

      <div className="border border-[#e5e7eb] rounded-xl overflow-hidden bg-white">
        <button
          type="button"
          disabled={loading}
          onClick={onSwitchToCustom}
          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left cursor-pointer disabled:opacity-60"
        >
          <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Mail size={17} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900">Xác thực bằng Gmail &amp; Mã OTP</p>
            <p className="text-xs text-slate-500 truncate">
              Nhập địa chỉ Gmail của bạn để nhận mã xác nhận 6 số
            </p>
          </div>
        </button>
      </div>

      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onBackToLogin}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition cursor-pointer disabled:opacity-50"
        >
          <ArrowLeft size={13} />
          <span>Quay lại đăng nhập</span>
        </button>
      </div>
    </div>
  );
}
