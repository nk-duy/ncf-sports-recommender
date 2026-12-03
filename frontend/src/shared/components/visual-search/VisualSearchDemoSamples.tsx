'use client';

import { CheckCircle2 } from 'lucide-react';
import { useLanguage } from '@/shared/context/LanguageContext';
import { DEMO_SPORT_SAMPLES, SPORTS_FALLBACK_IMAGE } from './visualSearchHelpers';
import type { DemoSportSample } from './visualSearchTypes';

interface VisualSearchDemoSamplesProps {
  previewImage: string | null;
  isCameraActive: boolean;
  onSelectSample: (sample: DemoSportSample) => void;
}

export default function VisualSearchDemoSamples({
  previewImage,
  isCameraActive,
  onSelectSample,
}: VisualSearchDemoSamplesProps) {
  const { t, translateSport } = useLanguage();

  return (
    <div className="mt-4 pt-3.5 border-t border-slate-200/70 flex flex-col flex-1">
      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600 mb-2">
        {t('visual_search.samples_heading')}
      </span>

      <div className="grid grid-cols-2 gap-2">
        {DEMO_SPORT_SAMPLES.map((sample) => {
          const isSelected = previewImage === sample.imageUrl && !isCameraActive;
          return (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              className={`group relative flex items-center gap-2 p-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/90 shadow-2xs ring-1 ring-blue-500'
                  : 'border-slate-200 hover:border-blue-300 hover:bg-white bg-white/70'
              }`}
            >
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                <img
                  src={sample.imageUrl}
                  alt={sample.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = SPORTS_FALLBACK_IMAGE;
                  }}
                />
              </div>
              <div className="flex-1 min-w-0 pr-1">
                <span className="text-[9.5px] font-bold text-blue-600 uppercase block truncate leading-tight">
                  {translateSport(sample.sport)}
                </span>
                <p className="text-[10px] font-medium text-slate-700 line-clamp-1 leading-tight mt-0.5">
                  {sample.title}
                </p>
              </div>
              {isSelected && (
                <div className="absolute top-1 right-1 text-blue-600">
                  <CheckCircle2 size={11} />
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

