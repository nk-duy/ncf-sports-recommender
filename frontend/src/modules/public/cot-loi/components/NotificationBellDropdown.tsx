"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronRight } from "lucide-react";
import { useNotificationStore, NotificationItem } from "@/shared/store/notificationStore";
import { useAuthStore } from "@/shared/store/authStore";
import { useLanguage } from "@/shared/context/LanguageContext";
import NotificationItemRow from "./NotificationItemRow";

const emptySubscribe = () => () => {};

export default function NotificationBellDropdown() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { t } = useLanguage();
  const {
    notifications,
    unreadCount,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    clearNotifications,
  } = useNotificationStore();
  const [isOpen, setIsOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Nếu chưa đăng nhập: Tuyệt đối không gọi API lấy thông báo cá nhân, xóa badge số đếm
    if (!user) {
      clearNotifications();
      return;
    }

    const userIdOrEmail = user.id || user.email;
    if (userIdOrEmail) {
      fetchNotifications(userIdOrEmail);
      const interval = setInterval(() => {
        fetchNotifications(userIdOrEmail);
      }, 30000);
      return () => clearInterval(interval);
    }
  }, [user, fetchNotifications, clearNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCopyVoucher = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode(null);
    }, 2000);
  };

  const handleNotificationClick = async (notif: NotificationItem) => {
    if (!notif.is_read) {
      await markAsRead(notif.notification_id || notif.id);
    }
    setIsOpen(false);
    router.push(notif.link || "/tai-khoan");
  };

  const activeUnreadCount = mounted && user ? unreadCount : 0;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-colors duration-200 cursor-pointer flex items-center justify-center shrink-0 ${
          isOpen
            ? "bg-blue-50 text-blue-600"
            : "text-slate-700 hover:text-blue-600 hover:bg-slate-100"
        }`}
        title={t("notif.title")}
        aria-label={t("notif.title")}
      >
        <Bell className={`w-[18px] h-[18px] sm:w-5 sm:h-5 ${activeUnreadCount > 0 ? "text-blue-600" : "text-current"}`} />

        {activeUnreadCount > 0 && (
          <span className="absolute top-0 right-0 sm:top-0.5 sm:right-0.5 min-w-[16px] h-[16px] sm:min-w-[17px] sm:h-[17px] px-1 bg-red-600 ring-2 ring-white text-white text-[9.5px] sm:text-[10px] font-bold rounded-full flex items-center justify-center font-sans tabular-nums animate-in zoom-in-75 duration-200">
            {activeUnreadCount > 99 ? "99+" : activeUnreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-[-76px] sm:right-0 top-full mt-2 w-[calc(100vw-24px)] max-w-[360px] sm:w-96 bg-white rounded-2xl shadow-2xl border border-gray-100 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-blue-50/50 via-white to-white">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-gray-900">{t("notif.title")}</span>
              {user && activeUnreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700 font-sans tabular-nums">
                  {activeUnreadCount} {t("notif.new_suffix")}
                </span>
              )}
            </div>

            {user && activeUnreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead(user?.id || user?.email)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition cursor-pointer"
              >
                <CheckCheck size={14} />
                <span>{t("notif.mark_all_read")}</span>
              </button>
            )}
          </div>

          {!user ? (
            <div className="py-8 px-6 text-center flex flex-col items-center">
              <div className="w-13 h-13 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3.5 shadow-xs border border-blue-100/80">
                <Bell size={24} className="text-blue-600" />
              </div>
              <h4 className="text-sm font-bold text-gray-900 mb-1.5">{t("notif.guest_title")}</h4>
              <p className="text-xs text-gray-500 leading-relaxed mb-5 max-w-[270px]">
                {t("notif.guest_desc")}
              </p>
              <Link
                href="/dang-nhap"
                onClick={() => setIsOpen(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-xs flex items-center justify-center gap-2"
              >
                <span>{t("notif.login_now")}</span>
                <ChevronRight size={14} />
              </Link>
            </div>
          ) : (
            <>
              <div className="max-h-[380px] overflow-y-auto divide-y divide-gray-50">
                {notifications.length === 0 ? (
                  <div className="py-10 px-4 text-center">
                    <div className="w-12 h-12 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-2">
                      <Bell size={22} />
                    </div>
                    <p className="text-xs font-semibold text-gray-700">{t("notif.empty_title")}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {t("notif.empty_desc")}
                    </p>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <NotificationItemRow
                      key={item.notification_id || item.id}
                      item={item}
                      copiedCode={copiedCode}
                      onSelect={handleNotificationClick}
                      onCopyVoucher={handleCopyVoucher}
                    />
                  ))
                )}
              </div>

              <div className="p-2.5 bg-gray-50 border-t border-gray-100 text-center">
                <Link
                  href="/tai-khoan/notifications"
                  onClick={() => setIsOpen(false)}
                  className="text-xs font-bold text-blue-600 hover:text-blue-700 transition inline-flex items-center gap-1 py-1"
                >
                  <span>{t("notif.view_all")}</span>
                  <ChevronRight size={13} />
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
