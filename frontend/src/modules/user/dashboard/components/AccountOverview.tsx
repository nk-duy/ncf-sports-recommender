"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Bell, ArrowRight } from "lucide-react";
import { useAuthStore } from "@/shared/store/authStore";
import { useNotificationStore } from "@/shared/store/notificationStore";
import SummaryCards from "./SummaryCards";
import RecentOrders from "./RecentOrders";
import AccountRecommendations from "./Recommendations";

export default function AccountOverview() {
  const { user } = useAuthStore();
  const { unreadCount, fetchNotifications } = useNotificationStore();

  useEffect(() => {
    void fetchNotifications(user?.id || user?.email);
  }, [user, fetchNotifications]);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-gray-900 tracking-tight truncate">
            Xin chào, {user?.full_name || user?.username || "Quý khách"}!
          </h1>
          <p className="text-gray-500 text-sm mt-0.5 truncate">
            Quản lý thông tin cá nhân, điểm thưởng và theo dõi lịch sử đơn hàng của bạn.
          </p>
        </div>

        {unreadCount > 0 && (
          <Link
            href="/tai-khoan/notifications"
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 text-xs font-bold transition shadow-2xs shrink-0 self-start md:self-auto"
          >
            <Bell size={15} className="text-blue-600 animate-bounce" />
            <span>Bạn có {unreadCount} thông báo mới</span>
            <ArrowRight size={14} />
          </Link>
        )}
      </div>

      <SummaryCards />
      <RecentOrders />
      <AccountRecommendations />
    </div>
  );
}
