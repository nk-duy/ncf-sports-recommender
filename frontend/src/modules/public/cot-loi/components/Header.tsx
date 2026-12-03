'use client';

import { useState, useEffect, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Menu as MenuIcon } from 'lucide-react';
import { useAuthStore } from '@/shared/store/authStore';
import { defaultMenu } from '@/modules/admin/danh-muc/data/defaultMenu';
import { useLanguage } from '@/shared/context/LanguageContext';
import { MegaMenuSport } from '../types';
import SearchAutocomplete from './SearchAutocomplete';
import AnnouncementBar from './AnnouncementBar';
import HeaderTopActions from './HeaderTopActions';
import MegaMenu from './MegaMenu';
import MobileMenuDrawer from './MobileMenuDrawer';

const emptySubscribe = () => () => {};
const LOGO_FALLBACK =
  'https://images.unsplash.com/photo-1517649763962-0c623066013b?auto=format&fit=crop&w=400&q=80';

export default function Header() {
  const pathname = usePathname();
  const { checkAuth } = useAuthStore();
  const { t } = useLanguage();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [menu, setMenu] = useState<MegaMenuSport[]>(defaultMenu);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    checkAuth();

    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'}/menu`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setMenu(data);
      })
      .catch(() => {});
  }, [checkAuth]);

  return (
    <>
      {/* Thanh thông báo trên cùng (cuộn theo trang để sticky header luôn gọn gàng) */}
      <AnnouncementBar />

      <header className="bg-white/95 backdrop-blur-md sticky top-0 z-50 text-gray-900 shadow-2xs border-b border-gray-200/80">
        {/* Main Header Bar */}
        <div className="w-full mx-auto px-3 sm:px-6 lg:px-12 xl:px-16">
          {/* DESKTOP (md:flex): Gọn 56px trên một hàng ngang */}
          <div className="hidden md:flex items-center justify-between gap-5 h-14">
            <Link className="flex flex-shrink-0 items-center" href="/">
              <img
                src="/logo.png"
                alt="KADY Logo"
                className="h-10 w-auto object-contain hover:opacity-85 transition-transform hover:scale-105 bg-transparent rounded-lg"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = LOGO_FALLBACK;
                }}
              />
            </Link>

            <SearchAutocomplete />

            <HeaderTopActions mounted={mounted} />
          </div>

          {/* MOBILE (< md / 360px - 767px): 2 Tầng tối giản */}
          <div className="flex md:hidden flex-col gap-1.5 py-1.5">
            {/* Tầng 1: Hamburger (☰) + Logo KADY + Actions (AI X-Ray, Chuông, Giỏ hàng, Tài khoản) */}
            <div className="flex items-center justify-between gap-1 w-full h-9">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-slate-700 flex items-center justify-center transition cursor-pointer"
                  aria-label={t('header.open_menu_aria')}
                >
                  <MenuIcon size={18} />
                </button>

                <Link className="flex items-center" href="/">
                  <img
                    src="/logo.png"
                    alt="KADY Logo"
                    className="h-8 w-auto object-contain"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = LOGO_FALLBACK;
                    }}
                  />
                </Link>
              </div>

              <HeaderTopActions mounted={mounted} />
            </div>

            {/* Tầng 2: Thanh tìm kiếm Full-Width kèm nút Camera */}
            <div className="w-full">
              <SearchAutocomplete />
            </div>
          </div>
        </div>

        {/* Navigation Bar (Desktop md: trở lên - gọn 38px) */}
        <div className="hidden md:block bg-white border-t border-gray-100">
          <div className="w-full mx-auto px-4 sm:px-8 lg:px-12 xl:px-16">
            <nav className="flex justify-center items-center gap-7 lg:gap-10 h-[38px] text-[13px] font-bold uppercase tracking-wide text-slate-700">
              <Link
                href="/"
                className={`h-full inline-flex items-center border-b-2 transition-colors ${
                  (pathname || '') === '/'
                    ? 'text-blue-600 border-blue-600'
                    : 'border-transparent hover:text-blue-600'
                }`}
              >
                {t('nav.home')}
              </Link>

              <MegaMenu menu={menu} isActive={(pathname || '').startsWith('/san-pham')} />

              <Link
                href="/khuyen-mai"
                className={`h-full inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                  (pathname || '') === '/khuyen-mai'
                    ? 'text-red-600 border-red-600'
                    : 'text-red-600 border-transparent hover:text-red-500'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
                {t('nav.sale')}
              </Link>
              <Link
                href="/tra-cuu-don-hang"
                className={`h-full inline-flex items-center border-b-2 transition-colors ${
                  (pathname || '') === '/tra-cuu-don-hang'
                    ? 'text-blue-600 border-blue-600'
                    : 'border-transparent hover:text-blue-600'
                }`}
              >
                {t('nav.track_order')}
              </Link>
              <Link
                href="/gioi-thieu"
                className={`h-full inline-flex items-center border-b-2 transition-colors ${
                  (pathname || '') === '/gioi-thieu'
                    ? 'text-blue-600 border-blue-600'
                    : 'border-transparent hover:text-blue-600'
                }`}
              >
                {t('nav.about')}
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Ngăn kéo điều hướng Mobile Drawer (đặt ngoài header để không bị kẹt backdrop-filter) */}
      <MobileMenuDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        menu={menu}
      />
    </>
  );
}
