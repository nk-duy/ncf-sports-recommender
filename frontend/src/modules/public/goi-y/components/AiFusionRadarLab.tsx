"use client";

import React, { useState } from "react";
import { Slider, Switch } from "@mantine/core";
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from "lucide-react";
import { useLanguage } from "@/shared/context/LanguageContext";
import { useAiXRayStore } from "@/shared/store/aiXRayStore";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { SPORT_LABEL_KEY_MAP, type LatentRadarAxis } from "../types";

interface AiFusionRadarLabProps {
  wNcf: number;
  onChangeWNcf: (val: number) => void;
  wVisual: number;
  onChangeWVisual: (val: number) => void;
  wContext: number;
  onChangeWContext: (val: number) => void;
  discoveryMode: boolean;
  onChangeDiscoveryMode: (val: boolean) => void;
  onResetOptimal: () => void;
  latencyMs: number | null;
  isTuning: boolean;
  radarAxes: LatentRadarAxis[];
}

interface WeightPreset {
  id: string;
  labelKey: string;
  ncf: number;
  visual: number;
  context: number;
}

const WEIGHT_PRESETS: WeightPreset[] = [
  { id: "balanced", labelKey: "rec.lab.preset_balanced", ncf: 1.0, visual: 0.35, context: 1.0 },
  { id: "behavior", labelKey: "rec.lab.preset_behavior", ncf: 1.5, visual: 0.2, context: 1.0 },
  { id: "style", labelKey: "rec.lab.preset_style", ncf: 0.5, visual: 1.4, context: 1.0 },
];

const UNIFIED_SLIDER_MARKS = [
  { value: 0, label: "0.0" },
  { value: 1.0, label: "1.0" },
  { value: 2.0, label: "2.0" },
];

const DEFAULT_RADAR_AXES: LatentRadarAxis[] = [
  { sport_type: "Đá bóng", ncf_affinity: 88, visual_affinity: 82, combined_affinity: 86 },
  { sport_type: "Cầu lông", ncf_affinity: 85, visual_affinity: 79, combined_affinity: 83 },
  { sport_type: "Chạy bộ", ncf_affinity: 80, visual_affinity: 86, combined_affinity: 82 },
  { sport_type: "Pickleball", ncf_affinity: 76, visual_affinity: 84, combined_affinity: 79 },
  { sport_type: "Bóng chuyền", ncf_affinity: 74, visual_affinity: 77, combined_affinity: 75 },
  { sport_type: "Gym & Fitness", ncf_affinity: 82, visual_affinity: 75, combined_affinity: 80 },
  { sport_type: "Dã ngoại", ncf_affinity: 70, visual_affinity: 81, combined_affinity: 73 },
  { sport_type: "Phụ kiện chung", ncf_affinity: 78, visual_affinity: 80, combined_affinity: 79 },
];

export default function AiFusionRadarLab({
  wNcf,
  onChangeWNcf,
  wVisual,
  onChangeWVisual,
  wContext,
  onChangeWContext,
  discoveryMode,
  onChangeDiscoveryMode,
  onResetOptimal,
  latencyMs,
  isTuning,
  radarAxes,
}: AiFusionRadarLabProps) {
  const { t, translateSport } = useLanguage();
  const isXRayActive = useAiXRayStore((s) => s.isXRayActive);
  const mounted = useHydrated();
  const showTechnical = mounted && isXRayActive;

  // Mặc định thu gọn thành thanh bar tóm tắt để lưới sản phẩm hiển thị ngay màn hình đầu tiên
  const [isExpanded, setIsExpanded] = useState(false);

  const getSportDisplayLabel = (sportType: string) => {
    const key = SPORT_LABEL_KEY_MAP[sportType];
    return key ? t(key, sportType) : translateSport(sportType);
  };

  const handleApplyPreset = (preset: WeightPreset) => {
    onChangeWNcf(preset.ncf);
    onChangeWVisual(preset.visual);
    onChangeWContext(preset.context);
  };

  const isPresetActive = (preset: WeightPreset) =>
    Math.abs(wNcf - preset.ncf) < 0.01 &&
    Math.abs(wVisual - preset.visual) < 0.01 &&
    Math.abs(wContext - preset.context) < 0.01;

  const axes = radarAxes && radarAxes.length === 8 ? radarAxes : DEFAULT_RADAR_AXES;

  // SVG Radar Geometry (320x320 coordinate space)
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const maxRadius = 102;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const getPoint = (index: number, valuePercent: number, total: number = 8) => {
    const angle = (Math.PI * 2 * index) / total - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, valuePercent)) / 100) * maxRadius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  const buildPolygonPoints = (values: number[]) =>
    values
      .map((v, i) => {
        const pt = getPoint(i, v, values.length);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  const ncfPolygon = buildPolygonPoints(axes.map((a) => a.ncf_affinity));
  const visualPolygon = buildPolygonPoints(axes.map((a) => a.visual_affinity));

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs mb-5 overflow-hidden">
      {/* Thanh Bar tóm tắt gọn gàng luôn hiển thị trên đầu lưới sản phẩm */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </span>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 tabular-nums">
            <span>
              {t("rec.lab.summary_behavior")}:{" "}
              <strong className="font-bold text-blue-600">{wNcf.toFixed(2)}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              {t("rec.lab.summary_style")}:{" "}
              <strong className="font-bold text-slate-800">{wVisual.toFixed(2)}</strong>
            </span>
            <span className="text-slate-300">|</span>
            <span>
              {t("rec.lab.summary_sport")}:{" "}
              <strong className="font-bold text-slate-800">{wContext.toFixed(2)}</strong>
            </span>
          </div>

          {discoveryMode && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[11px] font-semibold border border-blue-100">
              {t("rec.lab.discovery_active")}
            </span>
          )}

          {showTechnical && latencyMs !== null && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium tabular-nums">
              {isTuning ? t("rec.lab.updating") : `NeuMF 32D · ${latencyMs} ms`}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 border ${
            isExpanded
              ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
              : "bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200/80 hover:border-blue-200"
          }`}
        >
          <span>{isExpanded ? t("rec.lab.toggle_close") : t("rec.lab.toggle_open")}</span>
          {isExpanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Khu vực mở rộng gọn chiều cao để vẫn thấy hàng sản phẩm bên dưới trên màn hình laptop */}
      {isExpanded && (
        <div className="border-t border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 space-y-3 bg-white">
          {/* Hàng Preset nhanh & Đặt lại mặc định */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {WEIGHT_PRESETS.map((preset) => {
                const active = isPresetActive(preset);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border whitespace-nowrap ${
                      active
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                        : "bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-blue-700 border-slate-200"
                    }`}
                  >
                    {t(preset.labelKey)}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onResetOptimal}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3 text-slate-500" />
              <span>{t("rec.lab.reset")}</span>
            </button>
          </div>

          {/* Lưới 2 cột gọn gàng */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Cột trái: 3 thanh trượt ưu tiên + Công tắc mở rộng bộ môn (7 columns) */}
            <div className="lg:col-span-7 bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 flex flex-col justify-between gap-2.5">
              <div className="space-y-2">
                {/* Slider 1: w_ncf */}
                <div className="bg-white border border-slate-200/90 rounded-xl px-3 pt-2 pb-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-800">
                      {showTechnical ? t("rec.lab.slider_ncf_tech") : t("rec.lab.slider_ncf")}
                    </label>
                    <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-600 border border-blue-100 text-[11px] font-bold tabular-nums">
                      {wNcf.toFixed(2)}
                    </span>
                  </div>
                  <Slider
                    value={wNcf}
                    onChange={onChangeWNcf}
                    min={0}
                    max={2}
                    step={0.05}
                    color="blue"
                    size="xs"
                    marks={UNIFIED_SLIDER_MARKS}
                    styles={{
                      markLabel: { color: "#64748b", fontSize: 10 },
                    }}
                  />
                </div>

                {/* Slider 2: w_visual (đồng bộ vạch chia 0.0 - 1.0 - 2.0, giữ mặc định 0.35) */}
                <div className="bg-white border border-slate-200/90 rounded-xl px-3 pt-2 pb-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-800">
                      {showTechnical ? t("rec.lab.slider_visual_tech") : t("rec.lab.slider_visual")}
                    </label>
                    <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-bold tabular-nums">
                      {wVisual.toFixed(2)}
                    </span>
                  </div>
                  <Slider
                    value={wVisual}
                    onChange={onChangeWVisual}
                    min={0}
                    max={2}
                    step={0.05}
                    color="blue"
                    size="xs"
                    marks={UNIFIED_SLIDER_MARKS}
                    styles={{
                      markLabel: { color: "#64748b", fontSize: 10 },
                    }}
                  />
                </div>

                {/* Slider 3: w_context */}
                <div className="bg-white border border-slate-200/90 rounded-xl px-3 pt-2 pb-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-800">
                      {t("rec.lab.slider_context")}
                    </label>
                    <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200 text-[11px] font-bold tabular-nums">
                      {wContext.toFixed(2)}
                    </span>
                  </div>
                  <Slider
                    value={wContext}
                    onChange={onChangeWContext}
                    min={0}
                    max={2}
                    step={0.05}
                    color="blue"
                    size="xs"
                    marks={UNIFIED_SLIDER_MARKS}
                    styles={{
                      markLabel: { color: "#64748b", fontSize: 10 },
                    }}
                  />
                </div>
              </div>

              {/* Công tắc khám phá liên bộ môn & Công thức (khi bật AI X-Ray trên Header) */}
              <div className="space-y-2">
                <div className="bg-white border border-slate-200/90 rounded-xl px-3 py-2 shadow-2xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 leading-snug">
                      {t("rec.lab.discovery_title")}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">
                      {t("rec.lab.discovery_desc")}
                    </p>
                  </div>
                  <Switch
                    checked={discoveryMode}
                    onChange={(e) => onChangeDiscoveryMode(e.currentTarget.checked)}
                    color="blue"
                    size="sm"
                    aria-label={t("rec.lab.discovery_title")}
                  />
                </div>

                {showTechnical && (
                  <div className="text-[11px] text-slate-500 bg-white px-3 py-1.5 rounded-lg border border-slate-200/80 flex items-center justify-between flex-wrap gap-1.5">
                    <span className="font-semibold text-slate-700">{t("rec.lab.formula_label")}</span>
                    <span className="text-slate-600 tabular-nums">
                      Score = <b className="text-blue-600 font-semibold">{wNcf.toFixed(2)}</b> × NCF(32D) +{" "}
                      <b className="text-slate-800 font-semibold">{wVisual.toFixed(2)}</b> × Visual(512D) +{" "}
                      <b className="text-slate-800 font-semibold">{wContext.toFixed(2)}</b> ×{" "}
                      {discoveryMode ? "Serendipity" : "Context"} + Rating
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Cột phải: Biểu đồ Tương thích theo 8 Bộ môn (5 columns) */}
            <div className="lg:col-span-5 bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 flex flex-col justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-800">
                  {t("rec.radar.title")}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {t("rec.radar.subtitle")}
                </p>
              </div>

              {/* SVG Spider Chart kích thước gọn vừa vặn */}
              <div className="flex items-center justify-center my-auto py-1">
                <svg
                  viewBox={`0 0 ${size} ${size}`}
                  className="w-full max-w-[235px] sm:max-w-[245px] h-auto select-none overflow-visible"
                  role="img"
                  aria-label={t("rec.radar.aria")}
                >
                  {/* Vòng lưới đa giác 8 cạnh */}
                  {levels.map((lvl, idx) => {
                    const ringPoints = axes
                      .map((_, i) => {
                        const pt = getPoint(i, lvl * 100, axes.length);
                        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                      })
                      .join(" ");
                    return (
                      <polygon
                        key={idx}
                        points={ringPoints}
                        fill={idx === levels.length - 1 ? "rgba(255, 255, 255, 0.75)" : "none"}
                        stroke="#cbd5e1"
                        strokeWidth={1}
                        strokeDasharray={idx < levels.length - 1 ? "2,2" : undefined}
                      />
                    );
                  })}

                  {/* 8 Trục nan hoa & Nhãn bộ môn */}
                  {axes.map((axis, i) => {
                    const outerPt = getPoint(i, 100, axes.length);
                    const labelPt = getPoint(i, 127, axes.length);
                    const displaySport = getSportDisplayLabel(axis.sport_type);
                    return (
                      <g key={axis.sport_type}>
                        <line
                          x1={cx}
                          y1={cy}
                          x2={outerPt.x}
                          y2={outerPt.y}
                          stroke="#e2e8f0"
                          strokeWidth={1}
                        />
                        <text
                          x={labelPt.x}
                          y={labelPt.y - 4}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-slate-800 text-[10.5px] font-semibold"
                        >
                          {displaySport}
                        </text>
                        <text
                          x={labelPt.x}
                          y={labelPt.y + 8}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="fill-slate-500 text-[9.5px] font-medium"
                        >
                          {Math.round(axis.combined_affinity)}%
                        </text>
                      </g>
                    );
                  })}

                  {/* Đa giác 1: Hành vi mua sắm / NCF 32D */}
                  <polygon
                    points={ncfPolygon}
                    fill="rgba(37, 99, 235, 0.15)"
                    stroke="#2563eb"
                    strokeWidth={2}
                  />

                  {/* Đa giác 2: Kiểu dáng sản phẩm / Thị giác 512D */}
                  <polygon
                    points={visualPolygon}
                    fill="rgba(71, 85, 105, 0.12)"
                    stroke="#475569"
                    strokeWidth={2}
                  />

                  {/* Điểm đỉnh 1 */}
                  {axes.map((axis, i) => {
                    const pt = getPoint(i, axis.ncf_affinity, axes.length);
                    const displaySport = getSportDisplayLabel(axis.sport_type);
                    return (
                      <circle
                        key={`ncf-${axis.sport_type}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={3}
                        fill="#2563eb"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      >
                        <title>{`${displaySport}: ${axis.ncf_affinity}%`}</title>
                      </circle>
                    );
                  })}

                  {/* Điểm đỉnh 2 */}
                  {axes.map((axis, i) => {
                    const pt = getPoint(i, axis.visual_affinity, axes.length);
                    const displaySport = getSportDisplayLabel(axis.sport_type);
                    return (
                      <circle
                        key={`vis-${axis.sport_type}`}
                        cx={pt.x}
                        cy={pt.y}
                        r={3}
                        fill="#475569"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      >
                        <title>{`${displaySport}: ${axis.visual_affinity}%`}</title>
                      </circle>
                    );
                  })}
                </svg>
              </div>

              {/* Chú thích biểu đồ (Legend) */}
              <div className="pt-2 border-t border-slate-200/80 flex items-center justify-center gap-4 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-100 border-2 border-blue-600 inline-block" />
                  <span className="text-slate-800 font-medium">
                    {showTechnical ? t("rec.radar.legend_ncf_tech") : t("rec.radar.legend_ncf")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 border-2 border-slate-600 inline-block" />
                  <span className="text-slate-800 font-medium">
                    {showTechnical ? t("rec.radar.legend_visual_tech") : t("rec.radar.legend_visual")}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
