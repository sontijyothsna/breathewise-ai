import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Home,
  MessageSquare,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AirQualitySnapshot,
  FamilyActivityGuide,
  ProtectionGuidanceResponse,
} from '../types/airQuality';
import { getAqiMeta } from '../utils/aqi';

interface FamilyProtectionViewProps {
  snapshot: AirQualitySnapshot;
  guidance: ProtectionGuidanceResponse;
  onAskQuestion: (question: string) => void;
}

function getSafetyMeta(level: FamilyActivityGuide['safetyLevel']) {
  switch (level) {
    case 'Go Ahead':
      return {
        label: 'Go Ahead',
        textClass: 'text-emerald-700',
        Icon: CheckCircle2,
      };
    case 'Modify':
      return {
        label: 'Modify Plan',
        textClass: 'text-amber-700',
        Icon: AlertTriangle,
      };
    case 'Limit':
      return {
        label: 'Limit Exposure',
        textClass: 'text-orange-700',
        Icon: ShieldAlert,
      };
    case 'Move Indoors':
      return {
        label: 'Move Indoors',
        textClass: 'text-red-700',
        Icon: Home,
      };
  }
}

export const FamilyProtectionView: React.FC<FamilyProtectionViewProps> = ({
  snapshot,
  guidance,
  onAskQuestion,
}) => {
  const [customPlanQuery, setCustomPlanQuery] = useState('');
  const [safetyFilter, setSafetyFilter] = useState<'all' | 'caution'>('all');

  const { city, current } = snapshot;
  const meta = getAqiMeta(current.us_aqi);

  const visibleActivities =
    safetyFilter === 'all'
      ? guidance.familyActivities
      : guidance.familyActivities.filter((a) => a.safetyLevel !== 'Go Ahead');

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customPlanQuery.trim();
    if (!trimmed) return;
    onAskQuestion(trimmed);
    setCustomPlanQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Family Overview Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Family Protection & Everyday Activities
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {city.name} · US AQI {current.us_aqi} ({meta.label}) · Best window: {guidance.bestOutdoorWindow}
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setSafetyFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                safetyFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Activities ({guidance.familyActivities.length})
            </button>
            <button
              type="button"
              onClick={() => setSafetyFilter('caution')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                safetyFilter === 'caution'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Needs Adjustment ({guidance.familyActivities.filter((a) => a.safetyLevel !== 'Go Ahead').length})
            </button>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Children breathe faster than adults and spend more time at exhaust height, while older adults are more sensitive to fine particulates and ozone. Below is practical guidance for everyday family routines today.
        </p>
      </section>

      {/* Family Activity Cards */}
      {visibleActivities.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <Users className="w-6 h-6 text-emerald-700 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900">
            All everyday family activities are cleared today
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            With AQI at {current.us_aqi} in {city.name}, no family activities currently require restrictions.
          </p>
          <button
            type="button"
            onClick={() => setSafetyFilter('all')}
            className="mt-2 px-3.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 rounded-lg hover:bg-teal-100 transition-colors cursor-pointer"
          >
            View all {guidance.familyActivities.length} activities
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleActivities.map((item) => {
            const safety = getSafetyMeta(item.safetyLevel);
            const SafetyIcon = safety.Icon;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        {item.audience}
                      </div>
                      <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                        {item.activity}
                      </h3>
                    </div>

                    <div className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${safety.textClass}`}>
                      <SafetyIcon className="w-4 h-4 shrink-0" />
                      <span>{safety.label}</span>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.summary}
                  </p>

                  <ul className="space-y-1.5 pt-1">
                    {item.practicalSteps.map((step, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                      >
                        <span className="text-teal-700 font-mono mt-0.5" aria-hidden="true">
                          •
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onAskQuestion(
                        `For "${item.activity}" (${item.audience}) in ${city.name} today at AQI ${current.us_aqi}, what extra precautions do you suggest?`
                      )
                    }
                    className="text-xs font-medium text-teal-700 hover:text-teal-800 cursor-pointer"
                  >
                    Ask AI about {item.activity.split('&')[0].trim()} →
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Custom Family Scenario Prompt */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-teal-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            Check a Specific Family Plan
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          Ask about a school field trip, toddler park visit, weekend picnic, or grandparent visit in {city.name}.
        </p>

        <form onSubmit={handlePlanSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={customPlanQuery}
            onChange={(e) => setCustomPlanQuery(e.target.value)}
            placeholder={`e.g. Is a 4 PM soccer practice safe for kids in ${city.name} today?`}
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white transition-colors"
          />
          <button
            type="submit"
            disabled={!customPlanQuery.trim()}
            className="px-4 py-2.5 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ask AI Assistant
          </button>
        </form>
      </section>
    </div>
  );
};
