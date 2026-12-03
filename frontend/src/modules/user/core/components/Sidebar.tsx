"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Heart, 
  ThumbsUp, 
  Settings,
  LogOut, 
  Star,
  Phone,
  Bell
} from "lucide-react";
import { useAuthStore, getUserInitials } from "@/shared/store/authStore";
import { useWishlistStore } from "@/shared/store/wishlistStore";
import { useNotificationStore } from "@/shared/store/notificationStore";
import { useRouter } from "next/navigation";

export default function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { items: wishlistItems } = useWishlistStore();
  const { unreadCount } = useNotificationStore();
  
  const handleLogout = () => {
    logout();
    router.push('/dang-nhap');
  };

  const displayName = user?.full_name || user?.username || "Tài khoản";
  const displayEmail = user?.email || "chua_dang_nhap@kadysports.vn";
  const initials = getUserInitials(user);
  const favoriteSport = user?.interested_sports && user.interested_sports.length > 0 
    ? user.interested_sports.join(", ") 
    : "Chạy bộ, Thể hình";

  const menuItems = [
    { icon: LayoutDashboard, label: "Tổng quan tài khoản", href: "/tai-khoan" },
    { icon: ShoppingBag, label: "Lịch sử mua hàng", href: "/tai-khoan/orders" },
    { icon: Heart, label: "Sản phẩm yêu thích", href: "/tai-khoan/wishlist", badge: wishlistItems.length > 0 ? wishlistItems.length : undefined, badgeColor: "red" },
    { icon: ThumbsUp, label: "Gợi ý riêng cho bạn", href: "/tai-khoan/recommendations" },
    { icon: Bell, label: "Thông báo của tôi", href: "/tai-khoan/notifications", badge: unreadCount > 0 ? unreadCount : undefined, badgeColor: "blue" },
    { icon: Settings, label: "Cài đặt tài khoản", href: "/tai-khoan/settings" },
  ];

  return (
    <div className="bg-white rounded-xl shadow-xs border border-gray-100 flex flex-col overflow-hidden">
      {/* Profile Section - Gọn gàng để toàn bộ menu hiển thị trọn trên 1 màn hình laptop */}
      <div className="p-3 sm:p-4 border-b border-gray-100">
        <div className="flex flex-row md:flex-col items-center md:text-center gap-3 md:gap-0">
          <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center shadow-2xs relative shrink-0 md:mb-2.5">
            <span className="text-base md:text-lg font-bold text-blue-700 tracking-tight">
              {initials}
            </span>
            <div className="absolute bottom-0 right-0 w-3 h-3 md:w-3.5 md:h-3.5 bg-green-500 border-2 border-white rounded-full"></div>
          </div>

          <div className="min-w-0 flex-1 md:w-full">
            <div className="flex items-center gap-2 md:justify-center">
              <h2 className="text-sm sm:text-base font-bold text-gray-900 truncate">
                {displayName}
              </h2>
              <span className="md:hidden inline-flex items-center text-[10px] font-semibold bg-amber-50 text-amber-800 px-2 py-0.5 rounded-full border border-amber-200 shrink-0 whitespace-nowrap">
                {user?.tier || "Đồng"}
              </span>
            </div>
            <p className="text-xs text-gray-500 truncate md:mb-2">
              {displayEmail}
            </p>

            {/* Desktop tier badge - gọn trên 1 dòng duy nhất */}
            <div className="hidden md:inline-flex items-center justify-center gap-1.5 bg-amber-50 text-amber-800 px-3 py-1 rounded-full text-xs font-semibold border border-amber-200 whitespace-nowrap max-w-full">
              <Star size={13} className="fill-amber-500 text-amber-500 shrink-0" />
              <span className="truncate">Hạng {user?.tier || "Đồng"}</span>
            </div>
          </div>

          {/* Mobile quick logout */}
          <button
            type="button"
            onClick={handleLogout}
            title="Đăng xuất"
            className="md:hidden p-2 text-red-500 hover:bg-red-50 rounded-lg shrink-0 transition-colors cursor-pointer"
          >
            <LogOut size={18} />
          </button>
        </div>

        {/* Extra profile details - compact on desktop */}
        <div className="hidden md:block w-full mt-3 pt-2.5 border-t border-gray-100 space-y-1.5 text-xs">
          <div className="flex justify-between items-center text-gray-600 gap-2">
            <span className="shrink-0">SĐT:</span>
            <span className="font-medium text-gray-900 truncate">{user?.phone || "Chưa cập nhật"}</span>
          </div>
          <div className="flex justify-between items-center text-gray-600 gap-2">
            <span className="shrink-0">Môn yêu thích:</span>
            <span className="font-medium text-gray-900 truncate max-w-[145px]" title={favoriteSport}>
              {favoriteSport}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Menu - Horizontal scrollable tabs on mobile, Vertical compact list on desktop */}
      <div className="py-2">
        <nav className="flex flex-row md:flex-col overflow-x-auto md:overflow-x-visible gap-1.5 md:gap-0.5 px-2.5 pb-1 md:pb-0 no-scrollbar">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center shrink-0 whitespace-nowrap px-3 py-2 md:py-2.5 rounded-lg text-xs md:text-[13px] transition-colors ${
                  isActive 
                    ? "bg-blue-600 md:bg-blue-50 text-white md:text-blue-700 font-semibold shadow-xs md:shadow-none" 
                    : "text-gray-700 hover:bg-gray-50 hover:text-gray-900 bg-gray-50 md:bg-transparent font-medium"
                }`}
              >
                <div className="flex items-center min-w-0">
                  <Icon size={16} className={`mr-2 md:mr-2.5 shrink-0 ${isActive ? "text-white md:text-blue-600" : "text-gray-500"}`} />
                  <span className="shrink-0">{item.label}</span>
                </div>
                {item.badge && (
                  <span className={`text-[10px] md:text-[11px] font-bold px-1.5 py-0.5 rounded-full ml-1.5 md:ml-auto leading-none ${
                    isActive
                      ? "bg-white text-blue-700 md:bg-blue-100 md:text-blue-700"
                      : item.badgeColor === "red" 
                        ? "bg-red-50 text-red-600" 
                        : item.badgeColor === "blue"
                          ? "bg-blue-100 text-blue-700"
                          : "bg-gray-100 text-gray-600"
                  }`}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Logout - Desktop */}
      <div className="hidden md:block px-2.5 py-2 border-t border-gray-100">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors text-[13px] font-semibold cursor-pointer"
          suppressHydrationWarning={true}
        >
          <LogOut size={16} className="mr-2.5 shrink-0" />
          Đăng xuất
        </button>
      </div>

      {/* Support Box - Desktop (gọn nhẹ) */}
      <div className="hidden md:block mx-2.5 mb-2.5 mt-1 bg-blue-50/80 rounded-lg p-3 border border-blue-100">
        <div className="flex items-center mb-1">
          <div className="bg-blue-100 p-1 rounded-full mr-2 text-blue-600 shrink-0">
            <Phone size={13} />
          </div>
          <span className="font-semibold text-blue-900 text-xs">Hỗ trợ khách hàng 24/7</span>
        </div>
        <p className="text-[11px] text-blue-800 leading-snug">
          Hỗ trợ đổi trả &amp; bảo hành: hotline <span className="font-bold">1900 6868</span>.
        </p>
      </div>
    </div>
  );
}
