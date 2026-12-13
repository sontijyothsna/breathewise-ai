import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  AirQualitySnapshot,
  CityLocation,
  ProtectionGuidanceResponse,
} from './src/types/airQuality.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getDominantPollutant(p: {
  pm2_5: number;
  pm10: number;
  ozone: number;
  nitrogen_dioxide: number;
  sulphur_dioxide: number;
  carbon_monoxide: number;
}): string {
  // Normalize against WHO 24h / 8h reference thresholds to identify the primary driver
  const ratios: Array<{ label: string; ratio: number }> = [
    { label: 'PM2.5', ratio: p.pm2_5 / 15 },
    { label: 'PM10', ratio: p.pm10 / 45 },
    { label: 'Ozone (O₃)', ratio: p.ozone / 100 },
    { label: 'NO₂', ratio: p.nitrogen_dioxide / 25 },
    { label: 'SO₂', ratio: p.sulphur_dioxide / 40 },
    { label: 'CO', ratio: p.carbon_monoxide / 4000 },
  ];
  ratios.sort((a, b) => b.ratio - a.ratio);
  return ratios[0].label;
}

function formatHourLabel(isoTime: string): string {
  const parts = isoTime.split('T');
  if (parts.length < 2) return isoTime;
  const [hourStr] = parts[1].split(':');
  const hour = Number(hourStr);
  if (Number.isNaN(hour)) return parts[1];
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 10000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`Upstream API returned ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/cities/search', async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2) {
      res.json({ cities: [] });
      return;
    }

    try {
      const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=8&language=en&format=json`;
      const data = (await fetchJsonWithTimeout(url)) as {
        results?: Array<{
          id: number;
          name: string;
          country?: string;
          admin1?: string;
          latitude: number;
          longitude: number;
          timezone?: string;
        }>;
      };

      const cities: CityLocation[] = (data.results ?? []).map((item) => ({
        id: String(item.id),
        name: item.name,
        country: item.country ?? '',
        admin1: item.admin1,
        latitude: item.latitude,
        longitude: item.longitude,
        timezone: item.timezone,
      }));

      res.json({ cities });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to search cities';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/air-quality', async (req, res) => {
    try {
      const latParam = Number(req.query.lat);
      const lonParam = Number(req.query.lon);
      const nameParam = typeof req.query.name === 'string' && req.query.name.trim() ? req.query.name.trim() : 'San Francisco';
      const countryParam = typeof req.query.country === 'string' ? req.query.country.trim() : 'United States';
      const admin1Param = typeof req.query.admin1 === 'string' ? req.query.admin1.trim() : 'California';

      const lat = Number.isFinite(latParam) && req.query.lat !== undefined ? latParam : 37.7749;
      const lon = Number.isFinite(lonParam) && req.query.lon !== undefined ? lonParam : -122.4194;

      const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,uv_index&hourly=us_aqi,pm2_5,pm10,ozone&timezone=auto&forecast_days=2`;
      const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&timezone=auto`;

      const [aqData, weatherData] = (await Promise.all([
        fetchJsonWithTimeout(aqUrl),
        fetchJsonWithTimeout(weatherUrl),
      ])) as [
        {
          timezone?: string;
          current?: {
            time?: string;
            us_aqi?: number;
            european_aqi?: number;
            pm10?: number;
            pm2_5?: number;
            carbon_monoxide?: number;
            nitrogen_dioxide?: number;
            sulphur_dioxide?: number;
            ozone?: number;
            uv_index?: number;
          };
          hourly?: {
            time?: string[];
            us_aqi?: number[];
            pm2_5?: number[];
            pm10?: number[];
            ozone?: number[];
          };
        },
        {
          current?: {
            temperature_2m?: number;
            relative_humidity_2m?: number;
            wind_speed_10m?: number;
            wind_direction_10m?: number;
          };
        }
      ];

      if (!aqData.current) {
        res.status(502).json({ error: 'Air quality sensor data unavailable for this location.' });
        return;
      }

      const pollutants = {
        pm2_5: Number((aqData.current.pm2_5 ?? 0).toFixed(1)),
        pm10: Number((aqData.current.pm10 ?? 0).toFixed(1)),
        ozone: Number((aqData.current.ozone ?? 0).toFixed(1)),
        nitrogen_dioxide: Number((aqData.current.nitrogen_dioxide ?? 0).toFixed(1)),
        sulphur_dioxide: Number((aqData.current.sulphur_dioxide ?? 0).toFixed(1)),
        carbon_monoxide: Math.round(aqData.current.carbon_monoxide ?? 0),
      };

      const weather = {
        temperature_2m: Number((weatherData.current?.temperature_2m ?? 0).toFixed(1)),
        relative_humidity_2m: Math.round(weatherData.current?.relative_humidity_2m ?? 0),
        wind_speed_10m: Number((weatherData.current?.wind_speed_10m ?? 0).toFixed(1)),
        wind_direction_10m: Math.round(weatherData.current?.wind_direction_10m ?? 0),
        uv_index: Number((aqData.current.uv_index ?? 0).toFixed(1)),
      };

      const hourlyTimes = aqData.hourly?.time ?? [];
      const currentTime = aqData.current.time ?? '';
      const currentHourPrefix = currentTime.slice(0, 13);
      let startIdx = hourlyTimes.findIndex((t) => t.startsWith(currentHourPrefix));
      if (startIdx < 0) startIdx = 0;

      const hourly = hourlyTimes.slice(startIdx, startIdx + 24).map((time, offset) => {
        const idx = startIdx + offset;
        return {
          time,
          label: offset === 0 ? 'Now' : formatHourLabel(time),
          us_aqi: Math.round(aqData.hourly?.us_aqi?.[idx] ?? aqData.current?.us_aqi ?? 0),
          pm2_5: Number((aqData.hourly?.pm2_5?.[idx] ?? pollutants.pm2_5).toFixed(1)),
          pm10: Number((aqData.hourly?.pm10?.[idx] ?? pollutants.pm10).toFixed(1)),
          ozone: Number((aqData.hourly?.ozone?.[idx] ?? pollutants.ozone).toFixed(1)),
        };
      });

      const snapshot: AirQualitySnapshot = {
        city: {
          id: `${lat.toFixed(3)},${lon.toFixed(3)}`,
          name: nameParam,
          country: countryParam,
          admin1: admin1Param || undefined,
          latitude: lat,
          longitude: lon,
          timezone: aqData.timezone,
        },
        current: {
          us_aqi: Math.round(aqData.current.us_aqi ?? 0),
          european_aqi: Math.round(aqData.current.european_aqi ?? 0),
          pollutants,
          weather,
          dominantPollutant: getDominantPollutant(pollutants),
          observedAt: aqData.current.time ?? new Date().toISOString(),
        },
        hourly,
      };

      res.json(snapshot);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to fetch air quality data';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/protection/guidance', async (req, res) => {
    try {
      const { snapshot, householdContext } = req.body as {
        snapshot?: AirQualitySnapshot;
        householdContext?: string;
      };

      if (!snapshot || !snapshot.city || !snapshot.current) {
        res.status(400).json({ error: 'Missing air quality snapshot.' });
        return;
      }

      const ai = getGeminiClient();

      const hourlyBrief = snapshot.hourly
        .slice(0, 18)
        .filter((_, idx) => idx % 2 === 0)
        .map((h) => `${h.label}: AQI ${h.us_aqi}`)
        .join(', ');

      const prompt = [
        `City: ${snapshot.city.name}${snapshot.city.admin1 ? `, ${snapshot.city.admin1}` : ''}, ${snapshot.city.country}`,
        `Current US AQI: ${snapshot.current.us_aqi} (Dominant pollutant: ${snapshot.current.dominantPollutant})`,
        `Pollutants (ug/m3): PM2.5=${snapshot.current.pollutants.pm2_5}, PM10=${snapshot.current.pollutants.pm10}, Ozone=${snapshot.current.pollutants.ozone}, NO2=${snapshot.current.pollutants.nitrogen_dioxide}, SO2=${snapshot.current.pollutants.sulphur_dioxide}, CO=${snapshot.current.pollutants.carbon_monoxide}`,
        `Weather: Temp ${snapshot.current.weather.temperature_2m}C, Humidity ${snapshot.current.weather.relative_humidity_2m}%, Wind ${snapshot.current.weather.wind_speed_10m} km/h, UV ${snapshot.current.weather.uv_index}`,
        `Upcoming 18h AQI trend: ${hourlyBrief}`,
        householdContext ? `Household focus: ${householdContext}` : 'Household focus: General family with children, adults, and older relatives.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are BreatheWise AI, a calm, science-backed public health and air quality advisor. Given live city air quality and weather readings, provide clear, practical, realistic daily precautions and everyday family activity guidance. Tailor advice specifically to the AQI level, dominant pollutant, wind/humidity, and upcoming hourly curve. Keep every sentence concise, warm, non-alarmist, and immediately actionable.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Two concise sentences summarizing current air conditions, what pollutant is driving them, and what that means today.',
              },
              bestOutdoorWindow: {
                type: Type.STRING,
                description: 'Short label for the cleanest upcoming outdoor time window based on the hourly AQI trend, e.g. "6:00 AM – 10:00 AM (AQI ~38)" or "Anytime today".',
              },
              dailyPrecautions: {
                type: Type.ARRAY,
                description: 'Exactly 4 practical daily precautions tailored to current AQI: Mask & Commute, Home Ventilation, Indoor Air & Filtration, Outdoor Exercise.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { type: Type.STRING },
                    title: { type: Type.STRING },
                    guidance: { type: Type.STRING },
                    priority: {
                      type: Type.STRING,
                      description: 'One of: Essential, Recommended, Optional',
                    },
                    timingWindow: { type: Type.STRING },
                  },
                  required: ['id', 'category', 'title', 'guidance', 'priority', 'timingWindow'],
                },
              },
              familyActivities: {
                type: Type.ARRAY,
                description: 'Exactly 6 everyday family activity guides covering: School Commute & Playgrounds, Baby & Stroller Walks, Seniors & Sensitive Lungs, Youth Sports & Recess, Home Cooking & Indoor Air, Pet Walks.',
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    activity: { type: Type.STRING },
                    audience: { type: Type.STRING },
                    safetyLevel: {
                      type: Type.STRING,
                      description: 'One of: Go Ahead, Modify, Limit, Move Indoors',
                    },
                    summary: { type: Type.STRING },
                    practicalSteps: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['id', 'activity', 'audience', 'safetyLevel', 'summary', 'practicalSteps'],
                },
              },
            },
            required: ['summary', 'bestOutdoorWindow', 'dailyPrecautions', 'familyActivities'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as ProtectionGuidanceResponse;
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to generate AI protection guidance.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const { message, history, snapshot, householdProfile } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      snapshot?: AirQualitySnapshot;
      householdProfile?: string;
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Please enter a question.' });
      return;
    }

    try {
      const ai = getGeminiClient();

      const contextBlock = snapshot
        ? [
            `Selected City: ${snapshot.city.name}${snapshot.city.admin1 ? `, ${snapshot.city.admin1}` : ''}, ${snapshot.city.country}`,
            `Live US AQI: ${snapshot.current.us_aqi} (EU AQI: ${snapshot.current.european_aqi}), Dominant Pollutant: ${snapshot.current.dominantPollutant}`,
            `Pollutants: PM2.5 ${snapshot.current.pollutants.pm2_5} ug/m3, PM10 ${snapshot.current.pollutants.pm10} ug/m3, Ozone ${snapshot.current.pollutants.ozone} ug/m3, NO2 ${snapshot.current.pollutants.nitrogen_dioxide} ug/m3, SO2 ${snapshot.current.pollutants.sulphur_dioxide} ug/m3, CO ${snapshot.current.pollutants.carbon_monoxide} ug/m3`,
            `Weather: ${snapshot.current.weather.temperature_2m}C, Humidity ${snapshot.current.weather.relative_humidity_2m}%, Wind ${snapshot.current.weather.wind_speed_10m} km/h, UV ${snapshot.current.weather.uv_index}`,
            `Next 12h AQI: ${snapshot.hourly.slice(0, 12).map((h) => `${h.label}:${h.us_aqi}`).join(', ')}`,
            householdProfile ? `Household context: ${householdProfile}` : '',
          ]
            .filter(Boolean)
            .join('\n')
        : 'No city selected yet.';

      const conversationHistory = (history ?? [])
        .slice(-10)
        .map((turn) => `${turn.role === 'user' ? 'User' : 'BreatheWise AI'}: ${turn.content}`)
        .join('\n\n');

      const fullPrompt = [
        'Current Environmental Telemetry:',
        contextBlock,
        conversationHistory ? `\nRecent Conversation:\n${conversationHistory}` : '',
        `\nUser Question: ${message.trim()}`,
      ]
        .filter(Boolean)
        .join('\n');

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: fullPrompt,
        config: {
          systemInstruction:
            'You are BreatheWise AI, a knowledgeable, calm, and clear air quality & environmental health assistant. Answer questions about air pollution, pollutants (PM2.5, PM10, Ozone, NO2, SO2, CO), health effects, home air quality, masks, purifiers, and family outdoor decisions. Always reference the live city metrics provided in context when relevant. Use crisp formatting with short paragraphs or concise bullet points, and never claim to diagnose medical conditions—recommend consulting a doctor for persistent symptoms.',
        },
      });

      for await (const chunk of stream) {
        const text = chunk.text;
        if (text) {
          res.write(`data: ${JSON.stringify({ text })}\n\n`);
        }
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : 'Failed to get response from AI Air Assistant.';
      if (!res.headersSent) {
        res.status(500).json({ error: errMsg });
      } else {
        res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
        res.end();
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BreatheWise AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BreatheWise AI server:', err);
  process.exit(1);
});
