import type {
  AirQualitySnapshot,
  CityLocation,
  DailyPrecautionItem,
  FamilyActivityGuide,
  ProtectionGuidanceResponse,
} from '../types/airQuality';

export const PRESET_CITIES: CityLocation[] = [
  {
    id: 'sf',
    name: 'San Francisco',
    admin1: 'California',
    country: 'United States',
    latitude: 37.7749,
    longitude: -122.4194,
  },
  {
    id: 'london',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    latitude: 51.5074,
    longitude: -0.1278,
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    admin1: 'Tokyo',
    country: 'Japan',
    latitude: 35.6762,
    longitude: 139.6503,
  },
  {
    id: 'delhi',
    name: 'New Delhi',
    admin1: 'Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
  },
  {
    id: 'la',
    name: 'Los Angeles',
    admin1: 'California',
    country: 'United States',
    latitude: 34.0522,
    longitude: -118.2437,
  },
  {
    id: 'paris',
    name: 'Paris',
    admin1: 'Île-de-France',
    country: 'France',
    latitude: 48.8566,
    longitude: 2.3522,
  },
];

export interface AqiCategoryMeta {
  label: string;
  shortLabel: string;
  advisory: string;
  hex: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
}

export function getAqiMeta(aqi: number): AqiCategoryMeta {
  if (aqi <= 50) {
    return {
      label: 'Good',
      shortLabel: 'Good',
      advisory: 'Air quality is satisfactory, and air pollution poses little or no risk for daily outdoor routines.',
      hex: '#16A34A',
      textClass: 'text-emerald-700',
      surfaceClass: 'bg-emerald-50/70',
      borderClass: 'border-emerald-200',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate',
      shortLabel: 'Moderate',
      advisory: 'Air quality is acceptable, though unusually sensitive individuals may notice mild respiratory irritation during sustained exertion.',
      hex: '#D97706',
      textClass: 'text-amber-700',
      surfaceClass: 'bg-amber-50/70',
      borderClass: 'border-amber-200',
    };
  }
  if (aqi <= 150) {
    return {
      label: 'Unhealthy for Sensitive Groups',
      shortLabel: 'Sensitive Alert',
      advisory: 'Children, older adults, and people with asthma or heart conditions should reduce prolonged or heavy outdoor exertion.',
      hex: '#EA580C',
      textClass: 'text-orange-700',
      surfaceClass: 'bg-orange-50/70',
      borderClass: 'border-orange-200',
    };
  }
  if (aqi <= 200) {
    return {
      label: 'Unhealthy',
      shortLabel: 'Unhealthy',
      advisory: 'Everyone may begin to experience health effects; sensitive groups should avoid outdoor exertion and stay in filtered indoor air.',
      hex: '#DC2626',
      textClass: 'text-red-700',
      surfaceClass: 'bg-red-50/70',
      borderClass: 'border-red-200',
    };
  }
  if (aqi <= 300) {
    return {
      label: 'Very Unhealthy',
      shortLabel: 'Very Unhealthy',
      advisory: 'Health alert: everyone is more likely to be affected. Keep windows sealed, run HEPA filtration, and move activities indoors.',
      hex: '#7E22CE',
      textClass: 'text-purple-700',
      surfaceClass: 'bg-purple-50/70',
      borderClass: 'border-purple-200',
    };
  }
  return {
    label: 'Hazardous',
    shortLabel: 'Hazardous',
    advisory: 'Emergency air conditions. Avoid all outdoor physical activity, wear a well-fitted N95/FFP2 respirator if stepping outside, and filter indoor air continuously.',
    hex: '#881337',
    textClass: 'text-rose-900',
    surfaceClass: 'bg-rose-50/80',
    borderClass: 'border-rose-300',
  };
}

export interface PollutantSpec {
  key: 'pm2_5' | 'pm10' | 'ozone' | 'nitrogen_dioxide' | 'sulphur_dioxide' | 'carbon_monoxide';
  name: string;
  symbol: string;
  unit: string;
  whoGuideline: number;
  scaleMax: number;
  summary: string;
}

export const POLLUTANT_SPECS: PollutantSpec[] = [
  {
    key: 'pm2_5',
    name: 'Fine Particulate Matter',
    symbol: 'PM2.5',
    unit: 'µg/m³',
    whoGuideline: 15,
    scaleMax: 75,
    summary: 'Microscopic particles from traffic, smoke, and industry that penetrate deep into lungs.',
  },
  {
    key: 'pm10',
    name: 'Coarse Particulates',
    symbol: 'PM10',
    unit: 'µg/m³',
    whoGuideline: 45,
    scaleMax: 150,
    summary: 'Inhalable dust, pollen, and road debris that irritate airways and eyes.',
  },
  {
    key: 'ozone',
    name: 'Ground-Level Ozone',
    symbol: 'O₃',
    unit: 'µg/m³',
    whoGuideline: 100,
    scaleMax: 200,
    summary: 'Forms when sunlight reacts with vehicle and industrial emissions; peaks in warm afternoons.',
  },
  {
    key: 'nitrogen_dioxide',
    name: 'Nitrogen Dioxide',
    symbol: 'NO₂',
    unit: 'µg/m³',
    whoGuideline: 25,
    scaleMax: 120,
    summary: 'Traffic and combustion gas concentrated near busy roads; heightens asthma sensitivity.',
  },
  {
    key: 'sulphur_dioxide',
    name: 'Sulphur Dioxide',
    symbol: 'SO₂',
    unit: 'µg/m³',
    whoGuideline: 40,
    scaleMax: 120,
    summary: 'Emitted from fuel burning and shipping; can trigger bronchospasm at elevated levels.',
  },
  {
    key: 'carbon_monoxide',
    name: 'Carbon Monoxide',
    symbol: 'CO',
    unit: 'µg/m³',
    whoGuideline: 4000,
    scaleMax: 10000,
    summary: 'Colorless combustion gas from idling vehicles and indoor fuel appliances.',
  },
];

export function formatObservedTime(iso: string): string {
  if (!iso) return 'Just now';
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return iso;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

export function findCleanestWindow(snapshot: AirQualitySnapshot): string {
  if (!snapshot.hourly.length) return 'Check hourly forecast';
  const slice = snapshot.hourly.slice(0, 16);
  let bestIdx = 0;
  let minAqi = slice[0].us_aqi;
  for (let i = 1; i < slice.length; i++) {
    if (slice[i].us_aqi < minAqi) {
      minAqi = slice[i].us_aqi;
      bestIdx = i;
    }
  }
  const endIdx = Math.min(bestIdx + 2, slice.length - 1);
  if (minAqi <= 50) {
    return `${slice[bestIdx].label} – ${slice[endIdx].label} (AQI ~${minAqi}, Cleanest)`;
  }
  return `${slice[bestIdx].label} – ${slice[endIdx].label} (Lowest AQI ~${minAqi})`;
}

export function buildBaselineProtection(snapshot: AirQualitySnapshot): ProtectionGuidanceResponse {
  const aqi = snapshot.current.us_aqi;
  const dominant = snapshot.current.dominantPollutant;
  const bestWindow = findCleanestWindow(snapshot);
  const meta = getAqiMeta(aqi);

  const isClean = aqi <= 50;
  const isModerate = aqi > 50 && aqi <= 100;
  const isSensitive = aqi > 100 && aqi <= 150;
  const isUnhealthy = aqi > 150;

  const dailyPrecautions: DailyPrecautionItem[] = [
    {
      id: 'mask-commute',
      category: 'Mask & Commute',
      title: isUnhealthy
        ? 'Wear a fitted N95 or KN95 outdoors'
        : isSensitive
          ? 'Keep a KN95 ready for busy corridors'
          : 'No respirator needed for routine errands',
      guidance: isUnhealthy
        ? `With ${dominant} driving AQI to ${aqi}, wear a well-sealed N95/FFP2 respirator during commutes and avoid walking along heavy traffic lanes.`
        : isSensitive
          ? `Sensitive individuals should wear a fitted KN95 when walking near congested roads while ${dominant} remains elevated.`
          : `Current air quality (${meta.label}) allows normal commuting without respiratory protection.`,
      priority: isUnhealthy ? 'Essential' : isSensitive ? 'Recommended' : 'Optional',
      timingWindow: isUnhealthy ? 'All outdoor travel' : 'Peak traffic hours',
    },
    {
      id: 'home-ventilation',
      category: 'Home Ventilation',
      title: isUnhealthy
        ? 'Keep windows closed and seal drafts'
        : isSensitive || isModerate
          ? 'Ventilate selectively during cleaner hours'
          : 'Open windows for fresh cross-ventilation',
      guidance: isUnhealthy
        ? 'Keep exterior windows and doors shut. Run kitchen and bath exhaust fans only briefly while cooking or showering.'
        : isSensitive || isModerate
          ? `Air out rooms briefly during your cleanest window (${bestWindow}), then close windows if haze or afternoon ozone builds.`
          : `Great conditions for 15–30 minutes of natural cross-ventilation to flush indoor CO₂ and cooking odors.`,
      priority: isUnhealthy ? 'Essential' : 'Recommended',
      timingWindow: bestWindow,
    },
    {
      id: 'indoor-filtration',
      category: 'Indoor Air & Filtration',
      title: isUnhealthy
        ? 'Run HEPA air purifiers continuously'
        : isSensitive
          ? 'Use HEPA filtration in bedrooms'
          : 'Maintain standard MERV-13 / clean filters',
      guidance: isUnhealthy
        ? 'Set portable HEPA purifiers to medium-high in living areas and bedrooms, and switch HVAC fans to recirculate mode.'
        : isSensitive
          ? 'Run a bedroom air purifier overnight on low-medium so sensitive sleepers get 8 hours of clean recovery air.'
          : 'Standard ventilation is sufficient today; vacuum with a HEPA filter and avoid burning scented candles indoors.',
      priority: isUnhealthy ? 'Essential' : isSensitive ? 'Recommended' : 'Optional',
      timingWindow: 'Overnight & living hours',
    },
    {
      id: 'outdoor-exercise',
      category: 'Exercise & Hydration',
      title: isUnhealthy
        ? 'Move workouts and runs indoors'
        : isSensitive
          ? 'Shorten intensity and shift earlier'
          : 'Full outdoor workouts cleared',
      guidance: isUnhealthy
        ? 'Deep breathing during cardio draws particulates deeper into airways. Swap outdoor runs for indoor strength or studio sessions.'
        : isSensitive
          ? `Choose lower-intensity walks or cycle during ${bestWindow}, and pause if you notice coughing or throat dryness.`
          : `Safe for running, cycling, and outdoor training. Stay hydrated to keep nasal passages moist.`,
      priority: isUnhealthy ? 'Essential' : isSensitive ? 'Recommended' : 'Optional',
      timingWindow: bestWindow,
    },
  ];

  const familyActivities: FamilyActivityGuide[] = [
    {
      id: 'school-playground',
      activity: 'School Commute & Playgrounds',
      audience: 'Children Ages 4–14',
      safetyLevel: isUnhealthy ? 'Move Indoors' : isSensitive ? 'Modify' : 'Go Ahead',
      summary: isUnhealthy
        ? 'Keep recess and after-school play inside filtered classrooms or gyms.'
        : isSensitive
          ? 'Normal school drop-off is fine; shorten vigorous playground running and take water breaks.'
          : 'Safe for walking to school, playground climbing, and full outdoor recess.',
      practicalSteps: isUnhealthy
        ? [
            'Use car recirculation mode during school drop-off lines.',
            'Coordinate indoor play corners or library time instead of park visits.',
            'Keep rescue inhalers packed if any child has asthma.',
          ]
        : [
            'Walk along tree-lined side streets rather than idling main roads.',
            isClean ? 'Enjoy normal playground time.' : 'Offer water breaks every 20 minutes during active play.',
            'Wash hands and face after outdoor play to remove settled dust.',
          ],
    },
    {
      id: 'baby-stroller',
      activity: 'Baby & Stroller Walks',
      audience: 'Infants & Toddlers',
      safetyLevel: isUnhealthy ? 'Move Indoors' : isSensitive ? 'Limit' : 'Go Ahead',
      summary: isUnhealthy
        ? 'Babies breathe faster per pound of body weight; skip outdoor stroller walks until AQI drops.'
        : isSensitive
          ? 'Keep stroller walks under 20–30 minutes in shaded parks away from traffic.'
          : 'Ideal air for morning or afternoon stroller walks in neighborhood parks.',
      practicalSteps: isUnhealthy
        ? [
            'Do indoor tummy time and sensory play in a HEPA-filtered room.',
            'Avoid stroller covers that trap heat without filtering fine PM2.5.',
          ]
        : [
            'Time walks during your cleanest morning window.',
            'Choose parks or pedestrian paths set back from vehicle exhaust.',
          ],
    },
    {
      id: 'seniors-care',
      activity: 'Seniors & Sensitive Lungs',
      audience: 'Older Adults & Asthma/COPD',
      safetyLevel: isUnhealthy ? 'Move Indoors' : isSensitive ? 'Limit' : isModerate ? 'Modify' : 'Go Ahead',
      summary: isUnhealthy
        ? 'Stay indoors with clean air filtration and monitor for shortness of breath or fatigue.'
        : isSensitive
          ? 'Avoid midday exertion and keep prescribed inhalers or medications within reach.'
          : 'Comfortable conditions for gentle garden time and neighborhood walks.',
      practicalSteps: [
        isClean ? 'Maintain normal daily walks at a comfortable pace.' : 'Shift errands and gentle walks to early morning hours.',
        'Keep indoor rooms dust-free and avoid smoke or incense.',
        'Check in if wheezing, chest tightness, or unusual fatigue appears.',
      ],
    },
    {
      id: 'youth-sports',
      activity: 'Youth Sports & Practice',
      audience: 'Teens & Active Families',
      safetyLevel: isUnhealthy ? 'Move Indoors' : isSensitive ? 'Modify' : 'Go Ahead',
      summary: isUnhealthy
        ? 'Reschedule field scrimmages or move drills to a ventilated indoor court.'
        : isSensitive
          ? 'Substitute high-sprint drills with lower-exertion skill work and frequent rests.'
          : 'Clear conditions for soccer, track, tennis, and weekend hikes.',
      practicalSteps: [
        isUnhealthy ? 'Cancel prolonged endurance runs.' : 'Schedule team warmups away from parking lot idling zones.',
        'Watch athletes with seasonal allergies or exercise-induced asthma.',
        'Hydrate before and after practice.',
      ],
    },
    {
      id: 'home-cooking',
      activity: 'Home Cooking & Indoor Air',
      audience: 'Whole Household',
      safetyLevel: isUnhealthy ? 'Modify' : 'Go Ahead',
      summary: isUnhealthy
        ? 'High outdoor pollution means indoor smoke from frying or candles has nowhere to vent safely.'
        : 'Use your range hood consistently while cooking to keep indoor PM2.5 and NO₂ low.',
      practicalSteps: [
        'Turn on your stove exhaust hood before lighting burners or searing food.',
        'Prefer steaming, baking, or slow-cooking on hazy days to cut indoor particles.',
        'Skip scented candles, aerosol sprays, and wood fireplaces.',
      ],
    },
    {
      id: 'pet-walks',
      activity: 'Dog Walks & Outdoor Pets',
      audience: 'Dogs & Household Pets',
      safetyLevel: isUnhealthy ? 'Limit' : isSensitive ? 'Modify' : 'Go Ahead',
      summary: isUnhealthy
        ? 'Keep potty breaks brief and skip fetch or jogging with dogs.'
        : isSensitive
          ? 'Opt for shorter sniff walks and watch flat-nosed breeds closely.'
          : 'Great weather for longer park walks and outdoor play with pets.',
      practicalSteps: [
        isUnhealthy ? 'Keep walks to 10 minutes for essentials only.' : 'Walk on shaded paths away from hot asphalt and traffic.',
        'Provide plenty of fresh water and wipe paws when returning inside.',
      ],
    },
  ];

  return {
    summary: `${snapshot.city.name} is currently at US AQI ${aqi} (${meta.label}), with ${dominant} as the primary pollutant driver. ${meta.advisory}`,
    bestOutdoorWindow: bestWindow,
    dailyPrecautions,
    familyActivities,
  };
}
