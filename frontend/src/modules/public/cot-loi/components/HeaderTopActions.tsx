'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronDown, User, ShoppingBag, ShoppingCart, Heart, Settings, LogOut, Globe } from 'lucide-react';
import { useCartStore } from '@/shared/store/cartStore';
import { useAuthStore, getUserInitials } from '@/shared/store/authStore';
import { useLanguage } from '@/shared/context/LanguageContext';
import { translateTierDisplay } from '@/shared/lib/catalogI18n';
import NotificationBellDropdown from './NotificationBellDropdown';
import AiXRayToggle from '@/shared/components/AiXRayToggle';

interface HeaderTopActionsProps {
  mounted: boolean;
}

export default function HeaderTopActions({ mounted }: HeaderTopActionsProps) {
  const router = useRouter();
  const { getTotalItems } = useCartStore();
  const { user, isAuthenticated, isAdmin } = useAuthStore();
  const { language, setLanguage, t } = useLanguage();
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const totalCartItems = mounted ? getTotalItems() : 0;

  // Đóng dropdown tài khoản khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserDropdown(false);
      }
    };
    if (showUserDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showUserDropdown]);

  return (
    <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
      {/* Nút bật/tắt AI X-Ray gọn nhẹ */}
      <AiXRayToggle size="sm" className="shrink-0" />

      {/* Nút chuyển đổi ngôn ngữ VI / EN đặt chung hàng với Thông báo & Giỏ hàng (luôn cố định theo Sticky Header) */}
      <button
        type="button"
        onClick={() => setLanguage(language === 'vi' ? 'en' : 'vi')}
        title={t('header.switch_language')}
        aria-label={t('header.switch_language')}
        className="sm:hidden inline-flex items-center justify-center h-7 px-2 rounded-full bg-slate-100 hover:bg-slate-200/80 border border-slate-200/90 text-[10px] font-bold text-blue-700 transition-colors shrink-0 cursor-pointer"
      >
        {language.toUpperCase()}
      </button>

      <div
        role="group"
        aria-label={t('header.switch_language')}
        className="hidden sm:inline-flex items-center h-8 p-0.5 rounded-full bg-slate-100/90 border border-slate-200/90 shrink-0"
      >
        <Globe size={13} className="text-slate-400 ml-1.5 mr-1 hidden lg:inline shrink-0" />
        <button
          type="button"
          onClick={() => setLanguage('vi')}
          aria-pressed={language === 'vi'}
          title="Tiếng Việt"
          className={`h-full px-2 rounded-full inline-flex items-center justify-center text-[11px] leading-none transition-all cursor-pointer ${
            language === 'vi'
              ? 'bg-white text-blue-600 font-bold shadow-2xs'
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          VI
        </button>
        <button
          type="button"
          onClick={() => setLanguage('en')}
          aria-pressed={language === 'en'}
          title="English"
          className={`h-full px-2 rounded-full inline-flex items-center justify-center text-[11px] leading-none transition-all cursor-pointer ${
            language === 'en'
              ? 'bg-white text-blue-600 font-bold shadow-2xs'
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          EN
        </button>
      </div>

      {/* Chuông thông báo tối giản */}
      <NotificationBellDropdown />

      {/* Giỏ hàng tối giản (đồng bộ phong cách với icon Chuông thông báo) */}
      <Link
        href="/gio-hang"
        title={t('header.cart')}
        aria-label={t('header.cart')}
        className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-slate-700 hover:text-blue-600 hover:bg-slate-100 transition-colors shrink-0"
      >
        <ShoppingCart className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
        {totalCartItems > 0 && (
          <span className="absolute top-0 right-0 sm:top-0.5 sm:right-0.5 min-w-[16px] h-[16px] sm:min-w-[17px] sm:h-[17px] px-1 bg-red-600 ring-2 ring-white text-white text-[9.5px] sm:text-[10px] font-bold rounded-full flex items-center justify-center font-sans tabular-nums">
            {totalCartItems > 99 ? '99+' : totalCartItems}
          </span>
        )}
      </Link>

      {/* Cụm Tài khoản: Chỉ hiển thị Avatar tròn + mũi tên nhỏ */}
      {!mounted ? (
        <div
          aria-hidden="true"
          className="flex items-center gap-1 pl-0.5 pr-1 py-0.5 shrink-0"
        >
          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200" />
        </div>
      ) : isAuthenticated ? (
        <div ref={userMenuRef} className="relative group">
          <button
            type="button"
            onClick={() => setShowUserDropdown((prev) => !prev)}
            className="flex items-center gap-1 pl-0.5 pr-1 py-0.5 rounded-full hover:bg-slate-100 text-slate-700 hover:text-blue-600 transition cursor-pointer focus:outline-none"
            aria-expanded={showUserDropdown}
            aria-label={t('header.user_account_aria')}
            title={user?.full_name || user?.username}
          >
            <div className="w-8 h-8 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 shrink-0">
              <span className="font-bold text-xs tracking-tight">{getUserInitials(user)}</span>
            </div>
            <ChevronDown
              size={13}
              className={`text-slate-400 transition-transform duration-200 ${
                showUserDropdown ? 'rotate-180 text-blue-600' : 'group-hover:text-blue-600'
              }`}
            />
          </button>

          {/* Dropdown Menu - Hiển thị đầy đủ tên, email, vai trò & hạng thành viên */}
          <div
            className={`absolute right-0 top-full mt-2 w-60 bg-white rounded-2xl shadow-2xl py-2 z-50 border border-slate-100 transition-all duration-200 ${
              showUserDropdown
                ? 'opacity-100 visible pointer-events-auto'
                : 'opacity-0 invisible pointer-events-none group-hover:opacity-100 group-hover:visible group-hover:pointer-events-auto'
            }`}
          >
            {/* Tóm tắt thông tin người dùng */}
            <div className="px-4 py-2.5 border-b border-slate-100">
              <p className="text-xs font-bold text-slate-900 truncate">
                {user?.full_name || user?.username}
              </p>
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {user?.email}
              </p>
              <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                <span className="inline-flex items-center text-[10px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-100">
                  {isAdmin
                    ? t('header.role_admin', 'Quản trị viên')
                    : t('header.role_customer', 'Khách hàng')}
                </span>
                {!isAdmin && (
                  <span className="inline-flex items-center text-[10px] font-semibold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200">
                    {`${t('header.tier_label', 'Hạng')}: ${translateTierDisplay(user?.tier || 'Đồng', language)}`}
                  </span>
                )}
              </div>
            </div>

            {/* Danh sách liên kết điều hướng */}
            <div className="py-1">
              <Link
                href={isAdmin ? '/admin' : '/tai-khoan'}
                onClick={() => setShowUserDropdown(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors"
              >
                <User size={16} className="text-blue-600 shrink-0" />
                <span>{isAdmin ? t('header.admin') : t('header.profile_overview')}</span>
              </Link>

              {!isAdmin && (
                <>
                  <Link
                    href="/tai-khoan/orders"
                    onClick={() => setShowUserDropdown(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                  >
                    <ShoppingBag size={16} className="text-slate-400 shrink-0" />
                    <span>{t('header.order_history')}</span>
                  </Link>

                  <Link
                    href="/tai-khoan/wishlist"
                    onClick={() => setShowUserDropdown(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                  >
                    <Heart size={16} className="text-slate-400 shrink-0" />
                    <span>{t('header.wishlist')}</span>
                  </Link>

                  <Link
                    href="/tai-khoan/settings"
                    onClick={() => setShowUserDropdown(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                  >
                    <Settings size={16} className="text-slate-400 shrink-0" />
                    <span>{t('header.account_settings')}</span>
                  </Link>
                </>
              )}
            </div>

            <div className="h-px bg-slate-100 my-1"></div>

            <button
              type="button"
              onClick={() => {
                setShowUserDropdown(false);
                useAuthStore.getState().logout();
                router.push('/');
              }}
              className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-xs sm:text-sm text-red-600 hover:bg-red-50 font-semibold transition-colors cursor-pointer"
            >
              <LogOut size={16} className="shrink-0" />
              <span>{t('header.logout')}</span>
            </button>
          </div>
        </div>
      ) : (
        <Link
          href="/dang-nhap"
          className="flex items-center gap-1.5 pl-0.5 pr-1 lg:pr-2.5 py-0.5 rounded-full hover:bg-slate-100 text-slate-700 hover:text-blue-600 transition shrink-0"
          title={t('header.login')}
          aria-label={t('header.login')}
        >
          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500">
            <User size={16} />
          </div>
          <span className="hidden lg:inline text-xs font-semibold text-slate-700">
            {t('header.login')}
          </span>
        </Link>
      )}
    </div>
  );
}
