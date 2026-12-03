"use client";

import {
  UserCircle2,
  Upload,
  CheckCircle2,
  Link as LinkIcon,
} from "lucide-react";

interface ProfileInfoSectionProps {
  initials: string;
  fullName: string;
  setFullName: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  email: string;
}

export default function ProfileInfoSection({
  initials,
  fullName,
  setFullName,
  phone,
  setPhone,
  email,
}: ProfileInfoSectionProps) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
        <div className="flex items-center gap-2.5">
          <UserCircle2 className="text-blue-600 shrink-0" size={22} />
          <span className="text-lg font-bold text-gray-900">Thông tin cơ bản</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
            <CheckCircle2 size={13} /> Hoạt động
          </span>
          <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
            Hồ sơ KADY Sports Club
          </span>
        </div>
      </div>

      {/* Avatar preview - đồng bộ chữ viết tắt & màu nền với Header và Sidebar */}
      <div className="flex items-center gap-5 bg-gray-50 border border-gray-100 p-4 rounded-xl">
        <div className="w-16 h-16 rounded-full bg-blue-100 border border-blue-200 flex items-center justify-center text-blue-700 text-xl font-bold tracking-tight shadow-2xs shrink-0">
          {initials}
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              className="px-4 py-1.5 rounded-lg bg-white border border-gray-200 text-gray-900 text-sm font-semibold hover:bg-gray-50 transition-colors shadow-2xs flex items-center gap-2 cursor-pointer"
            >
              <Upload size={15} className="text-blue-600" />
              Thay đổi ảnh đại diện
            </button>
          </div>
          <span className="text-xs sm:text-sm text-gray-500">
            Định dạng JPG, PNG tối đa 5MB. Kích thước đề nghị 400x400 px.
          </span>
        </div>
      </div>

      {/* Name & Phone */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-gray-900 flex items-center justify-between">
            <span>
              Họ và tên <span className="text-red-500">*</span>
            </span>
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Nhập họ và tên..."
            className="h-10 px-4 rounded-lg bg-white border border-gray-300 text-gray-900 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent shadow-2xs"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-gray-900 flex items-center justify-between">
            <span>
              Số điện thoại <span className="text-red-500">*</span>
            </span>
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Nhập số điện thoại (VD: 0912345678)..."
            className="h-10 px-4 rounded-lg bg-white border border-gray-300 text-gray-900 font-mono text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent shadow-2xs"
          />
        </div>
      </div>

      {/* Email */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-semibold text-gray-900 flex items-center justify-between">
            <span>Email tài khoản</span>
            <span className="text-blue-600 text-xs font-semibold flex items-center gap-1">
              <LinkIcon size={14} /> Đã liên kết
            </span>
          </label>
          <input
            type="email"
            value={email}
            disabled
            className="h-10 px-4 rounded-lg bg-gray-100 border border-gray-200 text-gray-500 font-mono text-sm sm:text-base cursor-not-allowed shadow-2xs"
          />
        </div>
      </div>
    </>
  );
}
