import React from 'react';
import { getAqiMeta } from '../utils/aqi';

interface AqiGaugeProps {
  aqi: number;
}

export const AqiGauge: React.FC<AqiGaugeProps> = ({ aqi }) => {
  const meta = getAqiMeta(aqi);
  const clamped = Math.max(0, Math.min(aqi, 300));
  const ratio = clamped / 300;

  // Semi-circle arc from 180deg to 0deg (left to right)
  const radius = 84;
  const cx = 110;
  const cy = 104;
  const angleRad = Math.PI * (1 - ratio);
  const markerX = cx + radius * Math.cos(angleRad);
  const markerY = cy - radius * Math.sin(angleRad);

  const segments = [
    { start: 0, end: 50 / 300, color: '#16A34A' },
    { start: 50 / 300, end: 100 / 300, color: '#D97706' },
    { start: 100 / 300, end: 150 / 300, color: '#EA580C' },
    { start: 150 / 300, end: 200 / 300, color: '#DC2626' },
    { start: 200 / 300, end: 1, color: '#7E22CE' },
  ];

  function describeArc(startFrac: number, endFrac: number): string {
    const a1 = Math.PI * (1 - startFrac);
    const a2 = Math.PI * (1 - endFrac);
    const x1 = cx + radius * Math.cos(a1);
    const y1 = cy - radius * Math.sin(a1);
    const x2 = cx + radius * Math.cos(a2);
    const y2 = cy - radius * Math.sin(a2);
    return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  }

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <svg
        viewBox="0 0 220 124"
        className="w-full max-w-[230px] overflow-visible"
        role="img"
        aria-label={`US Air Quality Index is ${aqi}, categorized as ${meta.label}`}
      >
        {/* Background track */}
        <path
          d={describeArc(0, 1)}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* EPA spectrum segments */}
        {segments.map((seg, index) => (
          <path
            key={index}
            d={describeArc(seg.start, seg.end)}
            fill="none"
            stroke={seg.color}
            strokeWidth="12"
            strokeOpacity={0.22}
            strokeLinecap={index === 0 || index === segments.length - 1 ? 'round' : 'butt'}
          />
        ))}

        {/* Active filled progress arc */}
        {ratio > 0.01 && (
          <path
            d={describeArc(0, ratio)}
            fill="none"
            stroke={meta.hex}
            strokeWidth="12"
            strokeLinecap="round"
          />
        )}

        {/* Indicator dot on arc */}
        <circle
          cx={markerX}
          cy={markerY}
          r="7"
          fill="#FFFFFF"
          stroke={meta.hex}
          strokeWidth="3.5"
        />

        {/* Center AQI numeric readout */}
        <text
          x={cx}
          y={cy - 16}
          textAnchor="middle"
          className="fill-slate-900 font-mono font-semibold tabular-nums"
          style={{ fontSize: '36px' }}
        >
          {aqi}
        </text>
        <text
          x={cx}
          y={cy + 4}
          textAnchor="middle"
          className="fill-slate-500 font-sans font-medium"
          style={{ fontSize: '11px', letterSpacing: '0.04em' }}
        >
          US AQI
        </text>

        {/* Scale anchors */}
        <text x={24} y={120} textAnchor="middle" className="fill-slate-400 font-mono text-[10px]">
          0
        </text>
        <text x={110} y={10} textAnchor="middle" className="fill-slate-400 font-mono text-[10px]">
          150
        </text>
        <text x={196} y={120} textAnchor="middle" className="fill-slate-400 font-mono text-[10px]">
          300+
        </text>
      </svg>
    </div>
  );
};
