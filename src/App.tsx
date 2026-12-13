import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { AqiDashboard } from './components/AqiDashboard';
import { AirAssistantView } from './components/AirAssistantView';
import { DailyProtectionView, HOUSEHOLD_PROFILES } from './components/DailyProtectionView';
import { FamilyProtectionView } from './components/FamilyProtectionView';
import type {
  AirQualitySnapshot,
  CityLocation,
  ProtectionGuidanceResponse,
} from './types/airQuality';
import {
  PRESET_CITIES,
  buildBaselineProtection,
  getAqiMeta,
} from './utils/aqi';

type ActiveTab = 'dashboard' | 'daily' | 'family' | 'assistant';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'AQI Dashboard', Icon: LayoutDashboard },
  { id: 'daily', label: 'Daily Protection', Icon: ShieldCheck },
  { id: 'family', label: 'Family Protection', Icon: Users },
  { id: 'assistant', label: 'AI Air Assistant', Icon: MessageSquare },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedCity, setSelectedCity] = useState<CityLocation>(PRESET_CITIES[0]);
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [dataError, setDataError] = useState<string | null>(null);

  const [selectedProfileId, setSelectedProfileId] = useState<string>('general');
  const [aiGuidance, setAiGuidance] = useState<ProtectionGuidanceResponse | null>(null);
  const [isAiGuidanceLoading, setIsAiGuidanceLoading] = useState<boolean>(false);
  const [aiGuidanceError, setAiGuidanceError] = useState<string | null>(null);

  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);

  // City search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityLocation[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);

  const activeProfile =
    HOUSEHOLD_PROFILES.find((p) => p.id === selectedProfileId) ?? HOUSEHOLD_PROFILES[0];

  const fetchAirQuality = useCallback(async (city: CityLocation) => {
    setIsLoadingData(true);
    setDataError(null);
    try {
      const params = new URLSearchParams({
        lat: String(city.latitude),
        lon: String(city.longitude),
        name: city.name,
        country: city.country,
        admin1: city.admin1 ?? '',
      });
      const res = await fetch(`/api/air-quality?${params.toString()}`);
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || `Air quality request failed (${res.status})`);
      }
      const data = (await res.json()) as AirQualitySnapshot;
      setSnapshot(data);
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load air quality data.');
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  const fetchAiGuidance = useCallback(
    async (snap: AirQualitySnapshot, householdContext: string) => {
      setIsAiGuidanceLoading(true);
      setAiGuidanceError(null);
      try {
        const res = await fetch('/api/protection/guidance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ snapshot: snap, householdContext }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errBody.error || `AI guidance failed (${res.status})`);
        }
        const data = (await res.json()) as ProtectionGuidanceResponse;
        setAiGuidance(data);
      } catch (err) {
        setAiGuidance(null);
        setAiGuidanceError(
          err instanceof Error ? err.message : 'Unable to personalize guidance.'
        );
      } finally {
        setIsAiGuidanceLoading(false);
      }
    },
    []
  );

  // Load initial & updated city AQI
  useEffect(() => {
    setAiGuidance(null);
    void fetchAirQuality(selectedCity);
  }, [selectedCity, fetchAirQuality]);

  // Fetch AI-tailored guidance whenever snapshot or household profile updates
  useEffect(() => {
    if (!snapshot) return;
    void fetchAiGuidance(snapshot, activeProfile.context);
  }, [snapshot, activeProfile.context, fetchAiGuidance]);

  // Debounced city search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/cities/search?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) return;
        const data = (await res.json()) as { cities?: CityLocation[] };
        setSearchResults(data.cities ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 260);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectCity = (city: CityLocation) => {
    setSelectedCity(city);
    setSearchQuery('');
    setIsSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const handleAskQuestion = (question: string) => {
    setPendingQuestion(question);
    setActiveTab('assistant');
  };

  const effectiveGuidance: ProtectionGuidanceResponse | null = snapshot
    ? aiGuidance ?? buildBaselineProtection(snapshot)
    : null;

  const activeAqiMeta = snapshot ? getAqiMeta(snapshot.current.us_aqi) : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 px-4 py-6 justify-between">
        <div className="space-y-8">
          <div className="px-2">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('dashboard');
              }}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
            >
              BreatheWise AI
            </a>
          </div>

          <nav className="space-y-1" aria-label="Primary sections">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Quick-Switch Global Cities */}
          <div className="space-y-2 pt-4 border-t border-slate-100">
            <div className="px-3 text-xs font-medium text-slate-400">
              Quick Switch Cities
            </div>
            <div className="space-y-0.5">
              {PRESET_CITIES.map((city) => {
                const isSelected =
                  selectedCity.name === city.name && selectedCity.country === city.country;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => handleSelectCity(city)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-100 font-semibold text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate">{city.name}</span>
                    <span className="text-[11px] text-slate-400 shrink-0 ml-2">
                      {city.country === 'United States' ? 'US' : city.country === 'United Kingdom' ? 'UK' : city.country}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-3 pt-4 border-t border-slate-100 text-[11px] text-slate-400 leading-relaxed">
          Your personal guide to cleaner air. Live sensor telemetry via Open-Meteo.
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: 3 clean zones */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 lg:gap-8">
            {/* Zone 1: Brand / Location Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <span className="lg:hidden text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
                BreatheWise AI
              </span>

              <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500 min-w-0">
                <MapPin className="w-4 h-4 text-teal-700 shrink-0" />
                <span className="font-medium text-slate-900 truncate">
                  {selectedCity.name}
                </span>
                {snapshot && activeAqiMeta && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${activeAqiMeta.textClass}`}>
                      AQI {snapshot.current.us_aqi} ({activeAqiMeta.shortLabel})
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Zone 2: Live City Search */}
            <div ref={searchContainerRef} className="relative flex-1 max-w-md">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchOpen(true);
                  }}
                  placeholder="Search any city worldwide…"
                  aria-label="Search city for air quality"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:bg-white transition-colors"
                />
              </div>

              {isSearchOpen && (searchQuery.trim().length >= 2 || searchResults.length > 0) && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-40">
                  {isSearching ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      Searching cities…
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      No matching cities found for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                      {searchResults.map((city) => (
                        <li key={city.id}>
                          <button
                            type="button"
                            onClick={() => handleSelectCity(city)}
                            className="w-full text-left px-4 py-2.5 hover:bg-slate-50 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <span className="text-sm font-medium text-slate-900 truncate">
                              {city.name}
                            </span>
                            <span className="text-xs text-slate-500 truncate shrink-0">
                              {[city.admin1, city.country].filter(Boolean).join(', ')}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Zone 3: 1 Primary Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => void fetchAirQuality(selectedCity)}
                disabled={isLoadingData}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingData ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh Air</span>
              </button>
            </div>
          </div>

          {/* Mobile Navigation Drawer */}
          {mobileMenuOpen && (
            <div className="lg:hidden pt-3 pb-1 border-t border-slate-100 mt-3 space-y-3">
              <nav className="grid grid-cols-2 gap-1.5" aria-label="Mobile sections">
                {NAV_ITEMS.map(({ id, label, Icon }) => {
                  const isActive = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveTab(id);
                        setMobileMenuOpen(false);
                      }}
                      className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-teal-50 text-teal-800'
                          : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {PRESET_CITIES.map((city) => {
                  const isSelected =
                    selectedCity.name === city.name && selectedCity.country === city.country;
                  return (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => handleSelectCity(city)}
                      className={`px-2.5 py-1.5 text-xs rounded-md transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 text-white font-medium'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {city.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </header>

        {/* Main Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <div className="max-w-6xl mx-auto">
            {isLoadingData && !snapshot ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
                  <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
                </div>
                <div className="h-64 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
              </div>
            ) : dataError && !snapshot ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3 max-w-lg mx-auto my-12">
                <AlertCircle className="w-7 h-7 text-red-600 mx-auto" />
                <h2 className="text-base font-semibold text-slate-900">
                  Unable to load air quality data
                </h2>
                <p className="text-sm text-slate-600">{dataError}</p>
                <button
                  type="button"
                  onClick={() => void fetchAirQuality(selectedCity)}
                  className="px-4 py-2 text-xs font-medium bg-teal-700 text-white rounded-lg hover:bg-teal-800 transition-colors cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : snapshot && effectiveGuidance ? (
              <>
                {dataError && (
                  <div className="mb-5 flex items-center justify-between gap-3 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>Could not refresh latest reading: {dataError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void fetchAirQuality(selectedCity)}
                      className="font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {activeTab === 'dashboard' && (
                  <AqiDashboard
                    snapshot={snapshot}
                    guidance={effectiveGuidance}
                    onNavigate={(tab) => setActiveTab(tab)}
                    onAskQuestion={handleAskQuestion}
                  />
                )}

                {activeTab === 'daily' && (
                  <DailyProtectionView
                    snapshot={snapshot}
                    guidance={effectiveGuidance}
                    isAiLoading={isAiGuidanceLoading}
                    aiError={aiGuidanceError}
                    isAiPersonalized={Boolean(aiGuidance)}
                    selectedProfileId={selectedProfileId}
                    onSelectProfile={setSelectedProfileId}
                    onRefreshGuidance={() =>
                      void fetchAiGuidance(snapshot, activeProfile.context)
                    }
                    onAskQuestion={handleAskQuestion}
                  />
                )}

                {activeTab === 'family' && (
                  <FamilyProtectionView
                    snapshot={snapshot}
                    guidance={effectiveGuidance}
                    onAskQuestion={handleAskQuestion}
                  />
                )}

                {activeTab === 'assistant' && (
                  <AirAssistantView
                    snapshot={snapshot}
                    householdContext={activeProfile.context}
                    pendingQuestion={pendingQuestion}
                    onConsumePendingQuestion={() => setPendingQuestion(null)}
                  />
                )}
              </>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
