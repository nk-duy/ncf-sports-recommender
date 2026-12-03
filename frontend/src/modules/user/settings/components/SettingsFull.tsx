"use client";

import { useState } from "react";
import {
  SlidersHorizontal,
  User as UserIcon,
  MapPin,
  Lock,
  Brain,
  Clock,
  Check,
  RefreshCw,
  CheckCheck,
} from "lucide-react";
import { useAuthStore, getUserInitials, type User } from "@/shared/store/authStore";
import { SETTINGS_NAV_TABS, type SettingsTab } from "../types";
import { useUserSettings, vnLocations } from "../hooks/useUserSettings";
import ProfileInfoSection from "./ProfileInfoSection";
import AddressBookSection from "./AddressBookSection";
import SportsProfileSection from "./SportsProfileSection";
import SecurityPasswordSection from "./SecurityPasswordSection";

function renderTabIcon(id: SettingsTab, isActive: boolean) {
  if (id === "profile") return <UserIcon size={16} className="shrink-0" />;
  if (id === "address") return <MapPin size={16} className="shrink-0" />;
  if (id === "security") return <Lock size={16} className="shrink-0" />;
  return <Brain size={16} className={`shrink-0 ${isActive ? "text-blue-600" : "text-emerald-600"}`} />;
}

function SettingsFormContent({ currentUser }: { currentUser: User | null }) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const s = useUserSettings(currentUser);
  const initials = getUserInitials({
    full_name: s.fullName,
    username: currentUser?.username,
  });

  return (
    <div className="flex flex-col gap-5">
      {/* Thẻ Header + Thanh Tab gộp chung đồng nhất với /tai-khoan/orders */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-5 border-b border-gray-100">
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2.5">
            <SlidersHorizontal className="text-blue-600 shrink-0" size={20} />
            <span className="truncate">Cài đặt tài khoản</span>
          </h1>
          <p className="text-sm text-gray-500 mt-0.5 truncate">
            Quản lý thông tin cá nhân, sổ địa chỉ giao hàng và cấu hình bảo mật tài khoản.
          </p>
        </div>

        <div className="flex px-5 overflow-x-auto hide-scrollbar gap-5">
          {SETTINGS_NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  document.getElementById(tab.targetId)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={`py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? "border-blue-600 text-blue-600 font-semibold"
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                {renderTabIcon(tab.id, isActive)}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div id="profile-section" className="bg-white rounded-xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col gap-6">
        <ProfileInfoSection
          initials={initials}
          fullName={s.fullName}
          setFullName={s.setFullName}
          phone={s.phone}
          setPhone={s.setPhone}
          email={currentUser?.email || ""}
        />
        <div className="flex flex-col gap-4">
          <AddressBookSection
            vnLocations={vnLocations}
            selectedProvince={s.selectedProvince}
            setSelectedProvince={s.setSelectedProvince}
            selectedWard={s.selectedWard}
            setSelectedWard={s.setSelectedWard}
            streetAddress={s.streetAddress}
            setStreetAddress={s.setStreetAddress}
            isManualLocation={s.isManualLocation}
            setIsManualLocation={s.setIsManualLocation}
          />
          <SportsProfileSection
            interestedSports={s.interestedSports}
            onToggleSport={s.toggleSport}
            shoeSize={s.shoeSize}
            setShoeSize={s.setShoeSize}
            apparelSize={s.apparelSize}
            setApparelSize={s.setApparelSize}
          />
        </div>
      </div>

      <SecurityPasswordSection
        oldPassword={s.oldPassword}
        setOldPassword={s.setOldPassword}
        newPassword={s.newPassword}
        setNewPassword={s.setNewPassword}
        confirmNewPassword={s.confirmNewPassword}
        setConfirmNewPassword={s.setConfirmNewPassword}
        showOldPassword={s.showOldPassword}
        setShowOldPassword={s.setShowOldPassword}
        showNewPassword={s.showNewPassword}
        setShowNewPassword={s.setShowNewPassword}
        showConfirmNewPassword={s.showConfirmNewPassword}
        setShowConfirmNewPassword={s.setShowConfirmNewPassword}
        isChangingPassword={s.isChangingPassword}
        passwordError={s.passwordError}
        passwordSuccess={s.passwordSuccess}
        onSubmitPassword={s.handleChangePassword}
        is2FAEnabled={s.is2FAEnabled}
        onToggle2FA={s.handleToggle2FA}
        isNotifEnabled={s.isNotifEnabled}
        onToggleNotif={s.handleToggleNotif}
      />

      <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-gray-500 text-sm w-full sm:w-auto justify-center sm:justify-start">
          <Clock size={18} />
          <span>Dữ liệu đồng bộ trực tiếp với cơ sở dữ liệu KADY Sports</span>
        </div>
        <div className="flex items-center gap-4 w-full sm:w-auto justify-center sm:justify-end">
          <button
            type="button"
            onClick={s.handleSave}
            disabled={s.saveStatus !== "idle"}
            className={`px-8 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors shadow-sm flex items-center justify-center gap-2 min-w-[160px] ${
              s.saveStatus === "idle"
                ? "bg-blue-600 hover:bg-blue-700"
                : s.saveStatus === "saving"
                  ? "bg-blue-500 opacity-90 cursor-wait"
                  : "bg-green-600"
            }`}
          >
            {s.saveStatus === "idle" && <><Check size={18} />Lưu thay đổi</>}
            {s.saveStatus === "saving" && <><RefreshCw size={18} className="animate-spin" />Đang lưu...</>}
            {s.saveStatus === "saved" && <><CheckCheck size={18} />Đã lưu thành công</>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AccountSettingsFull() {
  const user = useAuthStore((s) => s.user);
  return <SettingsFormContent key={user?.id || user?.username || "guest"} currentUser={user} />;
}
