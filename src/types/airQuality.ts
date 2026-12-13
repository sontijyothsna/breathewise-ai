export interface CityLocation {
  id: string;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}

export interface PollutantMetrics {
  pm2_5: number;
  pm10: number;
  ozone: number;
  nitrogen_dioxide: number;
  sulphur_dioxide: number;
  carbon_monoxide: number;
}

export interface WeatherMetrics {
  temperature_2m: number;
  relative_humidity_2m: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  uv_index: number;
}

export interface HourlyForecastPoint {
  time: string;
  label: string;
  us_aqi: number;
  pm2_5: number;
  pm10: number;
  ozone: number;
}

export interface AirQualitySnapshot {
  city: CityLocation;
  current: {
    us_aqi: number;
    european_aqi: number;
    pollutants: PollutantMetrics;
    weather: WeatherMetrics;
    dominantPollutant: string;
    observedAt: string;
  };
  hourly: HourlyForecastPoint[];
}

export interface DailyPrecautionItem {
  id: string;
  category: string;
  title: string;
  guidance: string;
  priority: 'Essential' | 'Recommended' | 'Optional';
  timingWindow: string;
}

export interface FamilyActivityGuide {
  id: string;
  activity: string;
  audience: string;
  safetyLevel: 'Go Ahead' | 'Modify' | 'Limit' | 'Move Indoors';
  summary: string;
  practicalSteps: string[];
}

export interface ProtectionGuidanceResponse {
  summary: string;
  bestOutdoorWindow: string;
  dailyPrecautions: DailyPrecautionItem[];
  familyActivities: FamilyActivityGuide[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
