"use client";

import { Search } from "lucide-react";
import { useAiXRayStore } from "@/shared/store/aiXRayStore";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { useLanguage } from "@/shared/context/LanguageContext";

interface AiXRayToggleProps {
  className?: string;
  size?: "sm" | "md";
}

export default function AiXRayToggle({ className = "", size = "md" }: AiXRayToggleProps) {
  const { isXRayActive, toggleXRay } = useAiXRayStore();
  const { t } = useLanguage();
  const mounted = useHydrated();

  const isSmall = size === "sm";

  if (!mounted) {
    return (
      <div
        className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 text-slate-500 font-semibold ${
          isSmall ? "h-7 sm:h-8 px-2 text-[10px] sm:text-[11px]" : "h-9 px-3 text-xs"
        } ${className}`}
      >
        <Search size={isSmall ? 11 : 13} className="text-slate-400 shrink-0" />
        <span className="hidden sm:inline">AI X-Ray</span>
        <span className="sm:hidden">X-Ray</span>
        <span className="px-1.5 py-0.5 rounded-full bg-slate-200/70 text-slate-500 text-[9px] font-bold uppercase tracking-wider">
          {t("xray.off", "TẮT")}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleXRay}
      title={isXRayActive ? t("xray.turn_off_tooltip") : t("xray.turn_on_tooltip")}
      className={`inline-flex items-center rounded-full font-semibold transition-all cursor-pointer select-none border ${
        isSmall
          ? "h-7 sm:h-8 gap-1 sm:gap-1.5 px-2 sm:px-2.5 text-[10px] sm:text-[11px]"
          : "h-9 gap-1.5 px-3 text-xs"
      } ${
        isXRayActive
          ? "bg-slate-900 text-cyan-300 border-cyan-500/60 shadow-xs shadow-cyan-500/20"
          : "bg-slate-50 text-slate-600 border-slate-200/90 hover:border-slate-300 hover:bg-slate-100/80"
      } ${className}`}
    >
      <div className="flex items-center gap-1 shrink-0">
        <Search size={isSmall ? 11 : 13} className={isXRayActive ? "text-cyan-400" : "text-slate-400"} />
        {isXRayActive && (
          <span className="relative flex h-1.5 w-1.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-cyan-500"></span>
          </span>
        )}
      </div>

      <span className="tracking-tight hidden sm:inline">AI X-Ray</span>
      <span className="tracking-tight sm:hidden">X-Ray</span>

      <span
        className={`px-1.5 py-0.5 rounded-full text-[9px] uppercase font-bold tracking-wider leading-none ${
          isXRayActive
            ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/35"
            : "bg-slate-200/75 text-slate-500"
        }`}
      >
        {isXRayActive ? t("xray.on", "BẬT") : t("xray.off", "TẮT")}
      </span>
    </button>
  );
}
