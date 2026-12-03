"use client";

import { RotateCw } from "lucide-react";
import { useLanguage } from "@/shared/context/LanguageContext";
import { SPORT_TABS, TYPE_TABS } from "../types";

interface RecommendedFilterToolbarProps {
  productsCount: number;
  isAuthenticated: boolean;
  displayUserName?: string;
  isRefreshing: boolean;
  loading: boolean;
  onRefresh: () => void;
  activeSportTab: string;
  onChangeSportTab: (id: string) => void;
  activeTypeTab: string;
  onChangeTypeTab: (id: string) => void;
  sortBy: string;
  onChangeSortBy: (val: string) => void;
}

export default function RecommendedFilterToolbar({
  productsCount,
  isAuthenticated,
  displayUserName,
  isRefreshing,
  loading,
  onRefresh,
  activeSportTab,
  onChangeSportTab,
  activeTypeTab,
  onChangeTypeTab,
  sortBy,
  onChangeSortBy,
}: RecommendedFilterToolbarProps) {
  const { t } = useLanguage();

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs mb-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="text-[11px] font-semibold text-blue-600">
              {t("rec.hero.eyebrow")}
            </span>
            <span className="text-[11px] text-slate-400">·</span>
            <span className="text-[11px] font-medium text-slate-500">
              {productsCount} {t("rec.hero.items_unit")}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-800 leading-tight">
            {isAuthenticated && displayUserName ? (
              <>
                {t("rec.hero.title_for_user")}{" "}
                <span className="text-blue-600">{displayUserName}</span>
              </>
            ) : (
              <>{t("rec.hero.title_guest")}</>
            )}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-2xl">
            {t("rec.hero.desc")}
          </p>
        </div>

        {/* Refresh Button */}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing || loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all shadow-xs cursor-pointer disabled:opacity-50 self-start sm:self-center shrink-0"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-white" : ""}`} />
          <span>{isRefreshing ? t("rec.hero.refreshing") : t("rec.hero.refresh")}</span>
        </button>
      </div>

      {/* Filter Bar: 2 tầng gọn gàng, toàn bộ chip luôn hiển thị đầy đủ không cắt mép ở VI & EN */}
      <div className="pt-3.5 flex flex-col gap-2.5">
        {/* Sports Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 select-none">
          {SPORT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSportTab(tab.id)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                activeSportTab === tab.id
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {t(tab.labelKey, tab.label)}
            </button>
          ))}
        </div>

        {/* Type Filter & Sort Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {TYPE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTypeTab(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTypeTab === tab.id
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t(tab.labelKey, tab.label)}
              </button>
            ))}
          </div>

          {/* Sort Dropdown */}
          <select
            value={sortBy}
            onChange={(e) => onChangeSortBy(e.target.value)}
            aria-label={t("rec.sort.aria")}
            className="h-8 px-3 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 outline-none cursor-pointer"
          >
            <option value="default">{t("rec.sort.default")}</option>
            <option value="price_asc">{t("rec.sort.price_asc")}</option>
            <option value="price_desc">{t("rec.sort.price_desc")}</option>
            <option value="discount">{t("rec.sort.discount")}</option>
            <option value="rating">{t("rec.sort.rating")}</option>
          </select>
        </div>
      </div>
    </div>
  );
}
