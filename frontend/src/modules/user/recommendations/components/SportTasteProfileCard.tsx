"use client";

import Link from "next/link";
import { Activity, SlidersHorizontal, CheckCircle2 } from "lucide-react";

interface SportTasteProfileCardProps {
  displayName: string;
  preferredSport: string;
  tier?: string;
  shoeSize?: string;
  apparelSize?: string;
}

export default function SportTasteProfileCard({
  displayName,
  preferredSport,
  tier,
  shoeSize,
  apparelSize,
}: SportTasteProfileCardProps) {
  const matchScore = 95;

  return (
    <div className="relative bg-white rounded-xl shadow-sm border border-gray-100 p-4 sm:p-5 overflow-hidden flex flex-col gap-3.5">
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 via-blue-400 to-emerald-500" />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="text-blue-600 shrink-0" size={19} />
          <h3 className="text-base font-bold text-gray-900 truncate">
            Hồ sơ thị hiếu thể thao của {displayName}
          </h3>
        </div>
        <Link
          href="/tai-khoan/settings"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200/70 text-blue-600 text-xs font-semibold transition-colors shrink-0 self-start sm:self-auto whitespace-nowrap"
        >
          <SlidersHorizontal size={14} />
          <span>Tùy chỉnh sở thích</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-gray-50/90 border border-gray-100 rounded-lg p-3.5 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] text-gray-500 uppercase font-semibold tracking-wide">
            Môn thể thao quan tâm
          </span>
          <span className="text-sm font-bold text-gray-900 leading-snug" title={preferredSport}>
            {preferredSport}
          </span>
          <span className="text-xs text-gray-500">
            Hạng: <strong className="text-gray-700 font-semibold">{tier || "Thành viên Thể thao"}</strong>
          </span>
        </div>

        <div className="bg-gray-50/90 border border-gray-100 rounded-lg p-3.5 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] text-gray-500 uppercase font-semibold tracking-wide">
            Thông số Form dáng &amp; Kích cỡ
          </span>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-sm font-bold text-gray-900 leading-snug">
            <span className="whitespace-nowrap">
              <span className="text-gray-500 font-normal">Cỡ giày:</span> {shoeSize || "42 EU"}
            </span>
            <span className="text-gray-300" aria-hidden="true">•</span>
            <span className="whitespace-nowrap">
              <span className="text-gray-500 font-normal">Trang phục:</span> {apparelSize || "L"}
            </span>
          </div>
          <div className="text-xs text-emerald-600 flex items-center gap-1.5 leading-snug">
            <CheckCircle2 size={14} className="shrink-0" />
            <span>Tối ưu cho vóc dáng thể thao</span>
          </div>
        </div>

        <div className="bg-gray-50/90 border border-gray-100 rounded-lg p-3.5 flex flex-col justify-between gap-1.5">
          <span className="text-[11px] text-gray-500 uppercase font-semibold tracking-wide">
            Mức độ phù hợp sở thích
          </span>
          <div className="flex items-center gap-2.5 my-0.5">
            <div className="flex-1 bg-gray-200 h-2 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full"
                style={{ width: `${matchScore}%` }}
                title={`Độ phù hợp: ${matchScore}%`}
              />
            </div>
            <span className="text-xs font-bold text-blue-700 tabular-nums shrink-0">
              {matchScore}%
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-snug">
            Cập nhật theo nhóm sản phẩm thể thao bạn yêu thích.
          </p>
        </div>
      </div>
    </div>
  );
}
