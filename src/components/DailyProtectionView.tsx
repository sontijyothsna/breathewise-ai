import React from 'react';
import {
  AlertCircle,
  Clock,
  RefreshCw,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import type { AirQualitySnapshot, ProtectionGuidanceResponse } from '../types/airQuality';
import { getAqiMeta } from '../utils/aqi';

export const HOUSEHOLD_PROFILES = [
  { id: 'general', label: 'General Adult', context: 'General adult household with standard daily routines and commuting.' },
  { id: 'respiratory', label: 'Asthma / Sensitive', context: 'Household includes someone with asthma, allergies, or sensitive airways.' },
  { id: 'commuter', label: 'Outdoor Runner / Commuter', context: 'Active outdoor runner or cyclist commuting during peak hours.' },
  { id: 'senior', label: 'Older Adults (65+)', context: 'Household includes older adults 65+ managing cardiovascular or respiratory health.' },
] as const;

interface DailyProtectionViewProps {
  snapshot: AirQualitySnapshot;
  guidance: ProtectionGuidanceResponse;
  isAiLoading: boolean;
  aiError: string | null;
  isAiPersonalized: boolean;
  selectedProfileId: string;
  onSelectProfile: (profileId: string) => void;
  onRefreshGuidance: () => void;
  onAskQuestion: (question: string) => void;
}

const AQI_REFERENCE_LEVELS = [
  { range: '0 – 50', level: 'Good', outdoor: 'Unrestricted outdoor activity', indoor: 'Open windows for fresh cross-breeze', mask: 'Not needed', color: '#16A34A' },
  { range: '51 – 100', level: 'Moderate', outdoor: 'Normal activity; sensitive individuals pace effort', indoor: 'Ventilate during low-traffic morning hours', mask: 'Optional near heavy traffic', color: '#D97706' },
  { range: '101 – 150', level: 'Sensitive Alert', outdoor: 'Shorten prolonged exertion; take breaks', indoor: 'Close roadside windows; run bedroom HEPA', mask: 'KN95 for sensitive groups', color: '#EA580C' },
  { range: '151 – 200', level: 'Unhealthy', outdoor: 'Move vigorous workouts indoors', indoor: 'Seal windows; HEPA purifiers on medium-high', mask: 'Fitted N95/KN95 outdoors', color: '#DC2626' },
  { range: '201 – 300+', level: 'Very Unhealthy', outdoor: 'Avoid outdoor exertion completely', indoor: 'Continuous indoor HEPA filtration & recirculation', mask: 'Required N95/FFP2 for any trip', color: '#7E22CE' },
];

export const DailyProtectionView: React.FC<DailyProtectionViewProps> = ({
  snapshot,
  guidance,
  isAiLoading,
  aiError,
  isAiPersonalized,
  selectedProfileId,
  onSelectProfile,
  onRefreshGuidance,
  onAskQuestion,
}) => {
  const { city, current } = snapshot;
  const meta = getAqiMeta(current.us_aqi);

  return (
    <div className="space-y-6">
      {/* Header & Sensitivity Profile Switcher */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Daily Protection Plan
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {city.name} · US AQI {current.us_aqi} ({meta.label}) · Wind {current.weather.wind_speed_10m} km/h · {isAiPersonalized ? 'Personalized guidance active' : 'Standard EPA baseline'}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-auto">
            <button
              type="button"
              onClick={onRefreshGuidance}
              disabled={isAiLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
              {isAiLoading ? 'Updating guidance…' : 'Refresh AI Guidance'}
            </button>
            <button
              type="button"
              onClick={() =>
                onAskQuestion(
                  `What specific daily precautions should I follow today in ${city.name} at AQI ${current.us_aqi}?`
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask AI Assistant
            </button>
          </div>
        </div>

        {/* Profile Segmented Selector */}
        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-700">
            Tailor precautions for:
          </div>
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit max-w-full">
            {HOUSEHOLD_PROFILES.map((profile) => {
              const isSelected = profile.id === selectedProfileId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectProfile(profile.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {profile.label}
                </button>
              );
            })}
          </div>
        </div>

        {aiError && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                Personalized AI update unavailable ({aiError}). Showing deterministic EPA baseline precautions below.
              </span>
            </div>
            <button
              type="button"
              onClick={onRefreshGuidance}
              className="text-xs font-semibold text-red-900 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              Retry AI update
            </button>
          </div>
        )}

        {/* Summary & Cleanest Window */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-8 text-sm text-slate-700 leading-relaxed">
            {guidance.summary}
          </div>
          <div className="md:col-span-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Clock className="w-3.5 h-3.5 text-teal-700" />
              <span>Optimal Outdoor Window</span>
            </div>
            <div className="text-xs font-semibold text-slate-900 tabular-nums">
              {guidance.bestOutdoorWindow}
            </div>
          </div>
        </div>
      </section>

      {/* 4-Card Practical Precautions Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {guidance.dailyPrecautions.map((item) => {
          const priorityColor =
            item.priority === 'Essential'
              ? 'text-red-700'
              : item.priority === 'Recommended'
                ? 'text-amber-700'
                : 'text-emerald-700';

          return (
            <article
              key={item.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-500">
                    {item.category}
                  </span>
                  <span className={`font-semibold ${priorityColor}`}>
                    {item.priority}
                  </span>
                </div>

                <h3 className="text-base font-semibold text-slate-900">
                  {item.title}
                </h3>

                <p className="text-sm text-slate-600 leading-relaxed">
                  {item.guidance}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5 text-slate-400" />
                  Timing: {item.timingWindow}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onAskQuestion(
                      `Give me practical tips for "${item.category}" in ${city.name} today (${item.title}).`
                    )
                  }
                  className="font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                >
                  Details →
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* AQI Threshold Action Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              AQI Action Threshold Guide
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick reference showing how daily habits adjust across EPA air quality bands
            </p>
          </div>
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4 whitespace-nowrap">US AQI</th>
                <th className="py-2.5 pr-4 whitespace-nowrap">Category</th>
                <th className="py-2.5 pr-4">Outdoor Routine</th>
                <th className="py-2.5 pr-4">Indoor Air</th>
                <th className="py-2.5 whitespace-nowrap">Mask Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {AQI_REFERENCE_LEVELS.map((row) => {
                const isActive =
                  (row.level === 'Good' && current.us_aqi <= 50) ||
                  (row.level === 'Moderate' && current.us_aqi > 50 && current.us_aqi <= 100) ||
                  (row.level === 'Sensitive Alert' && current.us_aqi > 100 && current.us_aqi <= 150) ||
                  (row.level === 'Unhealthy' && current.us_aqi > 150 && current.us_aqi <= 200) ||
                  (row.level === 'Very Unhealthy' && current.us_aqi > 200);

                return (
                  <tr
                    key={row.range}
                    className={isActive ? 'bg-teal-50/50 font-medium text-slate-900' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap">
                      {row.range}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        {row.level}
                        {isActive ? ' (Current)' : ''}
                      </span>
                    </td>
                    <td className="py-3 pr-4">{row.outdoor}</td>
                    <td className="py-3 pr-4">{row.indoor}</td>
                    <td className="py-3 whitespace-nowrap">{row.mask}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
