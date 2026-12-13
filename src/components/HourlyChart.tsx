import React, { useState } from 'react';
import type { HourlyForecastPoint } from '../types/airQuality';
import { getAqiMeta } from '../utils/aqi';

interface HourlyChartProps {
  hourly: HourlyForecastPoint[];
}

export const HourlyChart: React.FC<HourlyChartProps> = ({ hourly }) => {
  const [metric, setMetric] = useState<'us_aqi' | 'pm2_5'>('us_aqi');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!hourly.length) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Hourly forecast data is unavailable for this location.
      </div>
    );
  }

  const points = hourly.slice(0, 24);
  const values = points.map((p) => (metric === 'us_aqi' ? p.us_aqi : p.pm2_5));
  const rawMax = Math.max(...values, metric === 'us_aqi' ? 60 : 20);
  const yMax = Math.ceil(rawMax * 1.18);

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] : points[0];
  const activeMeta = getAqiMeta(activePoint.us_aqi);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            24-Hour Air Quality Trajectory
          </h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {activePoint.label} · US AQI {activePoint.us_aqi} ({activeMeta.shortLabel}) · PM2.5 {activePoint.pm2_5} µg/m³
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setMetric('us_aqi')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metric === 'us_aqi'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            US AQI
          </button>
          <button
            type="button"
            onClick={() => setMetric('pm2_5')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metric === 'pm2_5'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            PM2.5 (µg/m³)
          </button>
        </div>
      </div>

      {/* Interactive Bar Chart */}
      <div className="relative pt-2">
        <div className="flex items-end gap-1 sm:gap-1.5 h-44 border-b border-slate-200 pb-2">
          {points.map((pt, idx) => {
            const val = metric === 'us_aqi' ? pt.us_aqi : pt.pm2_5;
            const heightPct = Math.max(8, Math.round((val / yMax) * 100));
            const barMeta = getAqiMeta(pt.us_aqi);
            const isHovered = hoveredIndex === idx;

            return (
              <button
                key={pt.time}
                type="button"
                onMouseEnter={() => setHoveredIndex(idx)}
                onFocus={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                aria-label={`${pt.label}: AQI ${pt.us_aqi}, PM2.5 ${pt.pm2_5} micrograms per cubic meter`}
                className="group relative flex-1 h-full flex flex-col justify-end items-center focus:outline-none cursor-pointer"
              >
                <div
                  className="w-full rounded-t-sm transition-opacity duration-150"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor: barMeta.hex,
                    opacity: hoveredIndex === null ? (idx === 0 ? 1 : 0.72) : isHovered ? 1 : 0.35,
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* Time axis labels */}
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums pt-2">
          <span>{points[0]?.label}</span>
          <span className="hidden sm:inline">{points[6]?.label}</span>
          <span>{points[12]?.label}</span>
          <span className="hidden sm:inline">{points[18]?.label}</span>
          <span>{points[points.length - 1]?.label}</span>
        </div>
      </div>
    </div>
  );
};
