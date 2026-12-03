"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Breadcrumb from "@/shared/components/Breadcrumb";
import AccountSidebar from "@/modules/user/core/components/Sidebar";

const PAGE_TITLES: Record<string, string> = {
  "/tai-khoan": "Tổng quan tài khoản",
  "/tai-khoan/orders": "Lịch sử mua hàng",
  "/tai-khoan/wishlist": "Sản phẩm yêu thích",
  "/tai-khoan/recommendations": "Gợi ý riêng cho bạn",
  "/tai-khoan/notifications": "Thông báo của tôi",
  "/tai-khoan/settings": "Cài đặt tài khoản",
};

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  let currentTitle = PAGE_TITLES[pathname];
  if (!currentTitle) {
    if (pathname.startsWith("/tai-khoan/orders")) currentTitle = "Lịch sử mua hàng";
    else if (pathname.startsWith("/tai-khoan/wishlist")) currentTitle = "Sản phẩm yêu thích";
    else if (pathname.startsWith("/tai-khoan/recommendations")) currentTitle = "Gợi ý riêng cho bạn";
    else if (pathname.startsWith("/tai-khoan/notifications")) currentTitle = "Thông báo của tôi";
    else if (pathname.startsWith("/tai-khoan/settings")) currentTitle = "Cài đặt tài khoản";
    else currentTitle = "Tổng quan tài khoản";
  }

  const breadcrumbItems = [
    { label: "Trang chủ", href: "/" },
    { label: "Tài khoản của tôi", href: "/tai-khoan" },
    { label: currentTitle },
  ];

  return (
    <div className="w-full mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-3 sm:py-5 lg:py-4 lg:h-[calc(100vh-122px)] lg:flex lg:flex-col lg:overflow-hidden">
      <div className="shrink-0">
        <Breadcrumb
          items={breadcrumbItems}
          className="text-xs sm:text-sm whitespace-nowrap overflow-x-auto pb-1"
        />
      </div>

      {/* Desktop (lg+): 2 vùng cuộn độc lập vừa khít viewport; Mobile/Tablet (< lg): cuộn trang tự nhiên */}
      <div className="flex flex-col md:flex-row gap-3 sm:gap-4 lg:gap-6 mt-2 sm:mt-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
        <aside className="w-full md:w-72 shrink-0 lg:h-full lg:overflow-y-auto lg:pr-1 account-scrollbar">
          <AccountSidebar />
        </aside>
        <section className="flex-1 min-w-0 lg:h-full lg:overflow-y-auto lg:pr-2 lg:pb-4 account-scrollbar">
          {children}
        </section>
      </div>
    </div>
  );
}
