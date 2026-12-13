import React from 'react';
import {
  ArrowRight,
  Clock,
  Droplets,
  Sun,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { AirQualitySnapshot, ProtectionGuidanceResponse } from '../types/airQuality';
import {
  POLLUTANT_SPECS,
  formatObservedTime,
  getAqiMeta,
} from '../utils/aqi';
import { AqiGauge } from './AqiGauge';
import { HourlyChart } from './HourlyChart';

interface AqiDashboardProps {
  snapshot: AirQualitySnapshot;
  guidance: ProtectionGuidanceResponse;
  onNavigate: (tab: 'daily' | 'family' | 'assistant') => void;
  onAskQuestion: (question: string) => void;
}

export const AqiDashboard: React.FC<AqiDashboardProps> = ({
  snapshot,
  guidance,
  onNavigate,
  onAskQuestion,
}) => {
  const { city, current, hourly } = snapshot;
  const meta = getAqiMeta(current.us_aqi);

  return (
    <div className="space-y-6">
      {/* Primary Split Row: AQI Instrument + Atmospheric Context */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Dominant Focal Anchor - Live AQI Reading */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {city.name}
                {city.admin1 ? `, ${city.admin1}` : ''}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {city.country} · Observed {formatObservedTime(current.observedAt)} · Primary driver: {current.dominantPollutant}
              </p>
            </div>
            <div className="text-xs font-mono text-slate-500 tabular-nums">
              EU AQI {current.european_aqi}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center py-5">
            <div className="sm:col-span-5 flex justify-center">
              <AqiGauge aqi={current.us_aqi} />
            </div>

            <div className="sm:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: meta.hex }}
                  aria-hidden="true"
                />
                <span className={`text-lg font-semibold ${meta.textClass}`}>
                  {meta.label}
                </span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                {guidance.summary}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('daily')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Daily Precautions
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskQuestion(
                      `Why is ${city.name}'s AQI currently ${current.us_aqi} and what should I watch out for today?`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Explain this reading
                </button>
              </div>
            </div>
          </div>

          {/* Cleanest Outdoor Window strip */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Clock className="w-3.5 h-3.5 text-teal-700" />
              Best outdoor window
            </span>
            <span className="font-medium text-slate-900 tabular-nums">
              {guidance.bestOutdoorWindow}
            </span>
          </div>
        </section>

        {/* Right: Weather Dispersion & Household Snapshot */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Dispersion & Weather
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Wind and humidity directly affect how quickly particles clear.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Temperature</span>
                <Thermometer className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-slate-900 tabular-nums">
                {current.weather.temperature_2m}°C
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Wind Speed</span>
                <Wind className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-slate-900 tabular-nums">
                {current.weather.wind_speed_10m} <span className="text-xs font-normal text-slate-500">km/h</span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Humidity</span>
                <Droplets className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-slate-900 tabular-nums">
                {current.weather.relative_humidity_2m}%
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>UV Index</span>
                <Sun className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 text-xl font-mono font-semibold text-slate-900 tabular-nums">
                {current.weather.uv_index}
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-900 truncate">
                Family Activity Readiness
              </p>
              <p className="text-xs text-slate-500 truncate mt-0.5">
                {guidance.familyActivities[0]?.activity}: {guidance.familyActivities[0]?.safetyLevel}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('family')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Family guide →
            </button>
          </div>
        </aside>
      </div>

      {/* 24-Hour Trend Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <HourlyChart hourly={hourly} />
      </section>

      {/* Pollutant Concentration Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Pollutant Concentration Breakdown
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live concentrations compared against World Health Organization 24-hour / 8-hour reference levels
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onAskQuestion(
                `Explain how ${current.dominantPollutant} and the other pollutants measured in ${city.name} affect breathing.`
              )
            }
            className="text-xs font-medium text-teal-700 hover:text-teal-800 self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask AI about pollutants →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {POLLUTANT_SPECS.map((spec) => {
            const value = current.pollutants[spec.key];
            const ratioPct = Math.min(100, Math.round((value / spec.scaleMax) * 100));
            const exceedsWho = value > spec.whoGuideline;

            return (
              <div
                key={spec.key}
                className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-slate-900">
                      {spec.symbol}
                    </span>
                    <span className="text-xs text-slate-500 ml-1.5 truncate">
                      {spec.name}
                    </span>
                  </div>
                  <div className="text-sm font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {value} <span className="text-[11px] font-normal text-slate-500">{spec.unit}</span>
                  </div>
                </div>

                {/* Progress Track */}
                <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, ratioPct)}%`,
                      backgroundColor: exceedsWho ? '#EA580C' : '#0D9488',
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                  <span>WHO limit: {spec.whoGuideline} {spec.unit}</span>
                  <span className={exceedsWho ? 'text-orange-700 font-medium' : 'text-emerald-700 font-medium'}>
                    {exceedsWho ? 'Above guideline' : 'Within guideline'}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {spec.summary}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
