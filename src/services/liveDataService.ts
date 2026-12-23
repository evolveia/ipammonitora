import type { AirQualityStation, FireHotspot } from '../types';

export interface LiveWindVector {
  id: string;
  label: string;
  state: string;
  lat: number;
  lng: number;
  speedKmh: number;
  gustKmh: number;
  directionDeg: number;
  cardinal: string;
  observedAt: string;
  source: 'Open-Meteo' | 'Open-Meteo (/api/wind)';
}

export interface LiveAirStation extends AirQualityStation {
  pm10: number;
  co: number;
}

export interface ConservationUnitSample {
  id: number;
  nome: string;
  categoria: string;
  grupo: string;
  esfera: string;
  anoCria: string;
}

export interface LiveConservationSummary {
  units: ConservationUnitSample[];
  totalSampled: number;
  federalCount: number;
  stateCount: number;
  fetchedAt: string;
  source: 'INPE TerraBrasilis WFS' | 'INPE GeoJSON';
}

export interface GeoJsonFeatureProperties {
  id?: number | string;
  nome?: string;
  categoria?: string;
  grupo?: string;
  esfera?: string;
  ano_cria?: string | number;
  [key: string]: unknown;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: GeoJsonFeatureProperties;
    geometry: {
      type: 'Polygon' | 'MultiPolygon';
      coordinates: unknown;
    };
  }>;
}

export interface AlertThresholdSummary {
  highAqiCount: number;
  highPm25Count: number;
  highGustCount: number;
  criticalHotspotsCount: number;
  totalAlerts: number;
  maxAqi: number;
  maxPm25: number;
  maxGustKmh: number;
  reasons: string[];
}

export interface LiveFirmsResult {
  configured: boolean;
  source: string;
  hotspots: FireHotspot[];
}

/**
 * Verified public, CORS-enabled, zero-API-key geospatial endpoints.
 */
export const VERIFIED_ENDPOINTS = {
  GIBS_GEOCOLOR_TILE_URL:
    'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_GeoColor/default/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png',
  INPE_QUEIMADAS_WMS_URL: 'https://terrabrasilis.dpi.inpe.br/queimadas/geoserver/wms',
  INPE_QUEIMADAS_LAYER: 'dados_abertos:focos_2025_br_satref',
  INPE_GOES_ALERT_LAYER: 'dados_abertos:areas_atencao_goes',
  INPE_PRODES_WMS_URL: 'https://terrabrasilis.dpi.inpe.br/geoserver/ows',
  INPE_UC_LAYER: 'prodes-amazon-nb:conservation_units_amazon_biome',
  INPE_AMZ_BORDER_LAYER: 'prodes-legal-amz:brazilian_legal_amazon',
  INPE_UC_GEOJSON_URL: '/data/amazon-conservation-units.geojson',
  OPEN_METEO_FORECAST_URL: 'https://api.open-meteo.com/v1/forecast',
  OPEN_METEO_AIR_QUALITY_URL: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  PROXY_WIND_URL: '/api/wind',
  PROXY_AIR_QUALITY_URL: '/api/air-quality',
  PROXY_FIRMS_URL: '/api/firms',
} as const;

interface GridStationPoint {
  id: string;
  label: string;
  state: string;
  lat: number;
  lng: number;
}

export const AMAZON_WIND_GRID: GridStationPoint[] = [
  { id: 'pa-altamira', label: 'Altamira', state: 'PA', lat: -3.2, lng: -52.21 },
  { id: 'pa-sfx', label: 'São Félix do Xingu', state: 'PA', lat: -6.64, lng: -51.99 },
  { id: 'pa-santarem', label: 'Santarém', state: 'PA', lat: -2.44, lng: -54.71 },
  { id: 'pa-belem', label: 'Belém', state: 'PA', lat: -1.45, lng: -48.5 },
  { id: 'am-labrea', label: 'Lábrea', state: 'AM', lat: -7.26, lng: -64.8 },
  { id: 'am-apui', label: 'Apuí', state: 'AM', lat: -7.19, lng: -59.89 },
  { id: 'am-manaus', label: 'Manaus', state: 'AM', lat: -3.12, lng: -60.02 },
  { id: 'am-tefe', label: 'Tefé', state: 'AM', lat: -3.35, lng: -64.71 },
  { id: 'ro-pvh', label: 'Porto Velho', state: 'RO', lat: -8.76, lng: -63.9 },
  { id: 'ro-vilhena', label: 'Vilhena', state: 'RO', lat: -12.74, lng: -60.14 },
  { id: 'mt-altafloresta', label: 'Alta Floresta', state: 'MT', lat: -9.87, lng: -56.08 },
  { id: 'mt-sinop', label: 'Sinop', state: 'MT', lat: -11.86, lng: -55.5 },
  { id: 'ac-riobranco', label: 'Rio Branco', state: 'AC', lat: -9.97, lng: -67.81 },
  { id: 'rr-boavista', label: 'Boa Vista', state: 'RR', lat: 2.82, lng: -60.67 },
  { id: 'ap-macapa', label: 'Macapá', state: 'AP', lat: 0.03, lng: -51.07 },
  { id: 'to-palmas', label: 'Palmas', state: 'TO', lat: -10.18, lng: -48.33 },
  { id: 'ma-imperatriz', label: 'Imperatriz', state: 'MA', lat: -5.53, lng: -47.49 },
];

export const AMAZON_AIR_GRID: GridStationPoint[] = [
  { id: 'aq-pa-alt', label: 'Altamira', state: 'PA', lat: -3.2, lng: -52.21 },
  { id: 'aq-pa-sfx', label: 'São Félix do Xingu', state: 'PA', lat: -6.64, lng: -51.99 },
  { id: 'aq-pa-stm', label: 'Santarém', state: 'PA', lat: -2.44, lng: -54.71 },
  { id: 'aq-pa-bel', label: 'Belém', state: 'PA', lat: -1.45, lng: -48.5 },
  { id: 'aq-am-lab', label: 'Lábrea', state: 'AM', lat: -7.26, lng: -64.8 },
  { id: 'aq-am-mao', label: 'Manaus', state: 'AM', lat: -3.12, lng: -60.02 },
  { id: 'aq-ro-pvh', label: 'Porto Velho', state: 'RO', lat: -8.76, lng: -63.9 },
  { id: 'aq-ac-rbr', label: 'Rio Branco', state: 'AC', lat: -9.97, lng: -67.81 },
  { id: 'aq-mt-afl', label: 'Alta Floresta', state: 'MT', lat: -9.87, lng: -56.08 },
  { id: 'aq-rr-bvb', label: 'Boa Vista', state: 'RR', lat: 2.82, lng: -60.67 },
  { id: 'aq-ap-mcp', label: 'Macapá', state: 'AP', lat: 0.03, lng: -51.07 },
  { id: 'aq-to-pmw', label: 'Palmas', state: 'TO', lat: -10.18, lng: -48.33 },
  { id: 'aq-ma-imp', label: 'Imperatriz', state: 'MA', lat: -5.53, lng: -47.49 },
];

const CARDINALS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

export function degToCardinal(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return CARDINALS[idx];
}

export function classifyAqiCategory(aqi: number): AirQualityStation['category'] {
  if (aqi >= 200) return 'Muito Ruim';
  if (aqi >= 150) return 'Ruim';
  if (aqi >= 100) return 'Sensível';
  if (aqi >= 50) return 'Moderada';
  return 'Boa';
}

function normalizeServerCategory(raw: unknown, aqi: number): AirQualityStation['category'] {
  const s = String(raw ?? '').toLowerCase();
  if (s.includes('muito')) return 'Muito Ruim';
  if (s.includes('insalubre') || s.includes('ruim')) return 'Ruim';
  if (s.includes('sens')) return 'Sensível';
  if (s.includes('moder')) return 'Moderada';
  if (s.includes('boa')) return 'Boa';
  return classifyAqiCategory(aqi);
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) {
      throw new Error('Non-JSON response');
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

let windCache: { data: LiveWindVector[]; ts: number } | null = null;
const WIND_CACHE_MS = 5 * 60 * 1000;

export async function fetchLiveWindVectors(force = false): Promise<LiveWindVector[]> {
  if (!force && windCache && Date.now() - windCache.ts < WIND_CACHE_MS) {
    return windCache.data;
  }

  // Try Vercel serverless proxy first, then direct CORS-enabled Open-Meteo API
  try {
    const proxy = await fetchJsonWithTimeout<{ vectors?: LiveWindVector[] }>(
      VERIFIED_ENDPOINTS.PROXY_WIND_URL,
      4500,
    );
    if (Array.isArray(proxy?.vectors) && proxy.vectors.length > 0) {
      const normalized: LiveWindVector[] = proxy.vectors.map((v) => ({
        ...v,
        speedKmh: Math.round(Number(v.speedKmh ?? 0) * 10) / 10,
        gustKmh: Math.round(Number(v.gustKmh ?? v.speedKmh ?? 0) * 10) / 10,
        directionDeg: Math.round(Number(v.directionDeg ?? 0)),
        cardinal: v.cardinal || degToCardinal(Number(v.directionDeg ?? 0)),
        observedAt: v.observedAt || 'Agora',
        source: 'Open-Meteo (/api/wind)',
      }));
      windCache = { data: normalized, ts: Date.now() };
      return normalized;
    }
  } catch {
    // Expected in local Vite preview where serverless routes are not mounted
  }

  const lats = AMAZON_WIND_GRID.map((p) => p.lat).join(',');
  const lngs = AMAZON_WIND_GRID.map((p) => p.lng).join(',');
  const url = `${VERIFIED_ENDPOINTS.OPEN_METEO_FORECAST_URL}?latitude=${lats}&longitude=${lngs}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=America/Sao_Paulo`;

  const payload = await fetchJsonWithTimeout<unknown>(url, 9000);
  const list = Array.isArray(payload) ? payload : [payload];

  const vectors: LiveWindVector[] = [];
  for (let i = 0; i < AMAZON_WIND_GRID.length; i += 1) {
    const point = AMAZON_WIND_GRID[i];
    const item = list[i] as { current?: Record<string, unknown> } | undefined;
    const current = item?.current;
    if (!current) continue;
    const speedKmh = Number(current.wind_speed_10m ?? 0);
    const gustKmh = Number(current.wind_gusts_10m ?? speedKmh);
    const directionDeg = Number(current.wind_direction_10m ?? 0);
    const rawTime = String(current.time ?? '');
    const observedAt = rawTime.includes('T') ? rawTime.split('T')[1].slice(0, 5) : 'Agora';

    vectors.push({
      id: point.id,
      label: point.label,
      state: point.state,
      lat: point.lat,
      lng: point.lng,
      speedKmh: Math.round(speedKmh * 10) / 10,
      gustKmh: Math.round(gustKmh * 10) / 10,
      directionDeg: Math.round(directionDeg),
      cardinal: degToCardinal(directionDeg),
      observedAt,
      source: 'Open-Meteo',
    });
  }

  if (vectors.length > 0) {
    windCache = { data: vectors, ts: Date.now() };
  }
  return vectors;
}

let airCache: { data: LiveAirStation[]; ts: number } | null = null;
const AIR_CACHE_MS = 5 * 60 * 1000;

export async function fetchLiveAirQuality(force = false): Promise<LiveAirStation[]> {
  if (!force && airCache && Date.now() - airCache.ts < AIR_CACHE_MS) {
    return airCache.data;
  }

  // Try Vercel serverless proxy first
  try {
    const proxy = await fetchJsonWithTimeout<{ stations?: Array<Record<string, unknown>> }>(
      VERIFIED_ENDPOINTS.PROXY_AIR_QUALITY_URL,
      4500,
    );
    if (Array.isArray(proxy?.stations) && proxy.stations.length > 0) {
      const stations: LiveAirStation[] = proxy.stations.map((s, idx) => {
        const aqi = Math.round(Number(s.aqi ?? 0));
        return {
          id: String(s.id ?? `aq-${idx}`),
          city: String(s.city ?? 'Estação'),
          state: String(s.state ?? 'PA'),
          lat: Number(s.lat ?? 0),
          lng: Number(s.lng ?? 0),
          aqi,
          pm25: Math.round(Number(s.pm25 ?? 0) * 10) / 10,
          pm10: Math.round(Number(s.pm10 ?? 0) * 10) / 10,
          co: Math.round(Number(s.co ?? 0)),
          category: normalizeServerCategory(s.category, aqi),
          source: 'Open-Meteo (/api/air-quality)',
          updatedAt: String(s.updatedAt ?? 'Agora'),
        };
      });
      airCache = { data: stations, ts: Date.now() };
      return stations;
    }
  } catch {
    // Fallback to direct public Open-Meteo Air Quality API
  }

  const lats = AMAZON_AIR_GRID.map((p) => p.lat).join(',');
  const lngs = AMAZON_AIR_GRID.map((p) => p.lng).join(',');
  const url = `${VERIFIED_ENDPOINTS.OPEN_METEO_AIR_QUALITY_URL}?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,us_aqi,carbon_monoxide&timezone=America/Sao_Paulo`;

  const payload = await fetchJsonWithTimeout<unknown>(url, 9000);
  const list = Array.isArray(payload) ? payload : [payload];

  const stations: LiveAirStation[] = [];
  for (let i = 0; i < AMAZON_AIR_GRID.length; i += 1) {
    const point = AMAZON_AIR_GRID[i];
    const item = list[i] as { current?: Record<string, unknown> } | undefined;
    const cur = item?.current;
    if (!cur) continue;
    const pm25 = Math.round(Number(cur.pm2_5 ?? 0) * 10) / 10;
    const pm10 = Math.round(Number(cur.pm10 ?? 0) * 10) / 10;
    const aqi = Math.round(Number(cur.us_aqi ?? 0));
    const co = Math.round(Number(cur.carbon_monoxide ?? 0));
    const rawTime = String(cur.time ?? '');
    const updatedAt = rawTime.includes('T') ? rawTime.split('T')[1].slice(0, 5) : 'Agora';

    stations.push({
      id: point.id,
      city: point.label,
      state: point.state,
      lat: point.lat,
      lng: point.lng,
      aqi,
      pm25,
      pm10,
      co,
      category: classifyAqiCategory(aqi),
      source: 'Open-Meteo Air Quality',
      updatedAt,
    });
  }

  if (stations.length > 0) {
    airCache = { data: stations, ts: Date.now() };
  }
  return stations;
}

export async function fetchLiveFirmsHotspots(days = 1): Promise<LiveFirmsResult | null> {
  try {
    const payload = await fetchJsonWithTimeout<{
      configured?: boolean;
      source?: string;
      hotspots?: Array<Record<string, unknown>>;
    }>(`${VERIFIED_ENDPOINTS.PROXY_FIRMS_URL}?days=${days}`, 7000);

    if (!payload?.configured || !Array.isArray(payload.hotspots) || payload.hotspots.length === 0) {
      return {
        configured: Boolean(payload?.configured),
        source: payload?.source || 'fallback',
        hotspots: [],
      };
    }

    const hotspots: FireHotspot[] = payload.hotspots.map((h, idx) => ({
      id: String(h.id ?? `firms-${idx}`),
      code: String(h.code ?? `FRM-${String(idx + 1).padStart(3, '0')}`),
      lat: Number(h.lat ?? 0),
      lng: Number(h.lng ?? 0),
      state: String(h.state ?? 'PA'),
      municipality: String(h.municipality ?? 'Detecção Satélite'),
      category: 'Florestas Públicas',
      territoryName: String(h.territoryName ?? 'Detecção orbital'),
      severity:
        h.severity === 'critico' || h.severity === 'alto' || h.severity === 'moderado' || h.severity === 'baixo'
          ? h.severity
          : 'alto',
      frp: Number(h.frp ?? 0),
      confidence: Number(h.confidence ?? 75),
      sensor: 'VIIRS 375m',
      source: 'NASA FIRMS',
      detectedAt: String(h.detectedAt ?? 'Recente'),
      hoursAgo: Number(h.hoursAgo ?? 1),
      areaHa: Number(h.areaHa ?? 100),
      pm25: Number(h.pm25 ?? 25),
      aqi: Number(h.aqi ?? 60),
      windSpeedKmh: Number(h.windSpeedKmh ?? 14),
      windDirectionDeg: Number(h.windDirectionDeg ?? 115),
      windDirectionLabel: String(h.windDirectionLabel ?? 'ESE'),
      fuelType: 'Floresta Degradada',
      probableOrigin: 'Em investigação',
      hasAnmOverlap: Boolean(h.hasAnmOverlap ?? h.anmOverlap ?? false),
      hasCarOverlap: Boolean(h.hasCarOverlap ?? h.carOverlap ?? false),
      brigadeAssigned: Boolean(h.brigadeAssigned ?? false),
    }));

    return {
      configured: true,
      source: payload.source || 'NASA FIRMS VIIRS 375m',
      hotspots,
    };
  } catch {
    return null;
  }
}

let ucGeoJsonCache: GeoJsonFeatureCollection | null = null;

export async function fetchConservationUnitsGeoJson(
  force = false,
): Promise<GeoJsonFeatureCollection> {
  if (!force && ucGeoJsonCache) {
    return ucGeoJsonCache;
  }
  const data = await fetchJsonWithTimeout<GeoJsonFeatureCollection>(
    VERIFIED_ENDPOINTS.INPE_UC_GEOJSON_URL,
    10000,
  );
  if (data && data.type === 'FeatureCollection' && Array.isArray(data.features)) {
    ucGeoJsonCache = data;
    return data;
  }
  throw new Error('GeoJSON de UCs inválido');
}

export async function fetchLiveConservationUnitsSummary(
  force = false,
): Promise<LiveConservationSummary> {
  const geojson = await fetchConservationUnitsGeoJson(force);
  const units: ConservationUnitSample[] = geojson.features.map((f, idx) => {
    const p = f.properties ?? {};
    return {
      id: Number(p.id ?? idx),
      nome: String(p.nome ?? 'Unidade de Conservação'),
      categoria: String(p.categoria ?? 'UC'),
      grupo: String(p.grupo ?? ''),
      esfera: String(p.esfera ?? 'federal'),
      anoCria: String(p.ano_cria ?? '—'),
    };
  });

  const federalCount = units.filter((u) => u.esfera.toLowerCase().includes('fed')).length;
  const stateCount = units.filter((u) => u.esfera.toLowerCase().includes('est')).length;
  const now = new Date();
  const fetchedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes(),
  ).padStart(2, '0')}`;

  return {
    units,
    totalSampled: units.length,
    federalCount,
    stateCount,
    fetchedAt,
    source: 'INPE GeoJSON',
  };
}

export const ALERT_THRESHOLDS = {
  AQI: 150,
  PM25: 35,
  WIND_GUST_KMH: 30,
  CRITICAL_HOTSPOTS: 1,
} as const;

export function computeAlertThresholds(params: {
  airStations: AirQualityStation[];
  winds: LiveWindVector[];
  hotspots: FireHotspot[];
}): AlertThresholdSummary {
  const highAqiCount = params.airStations.filter((s) => s.aqi >= ALERT_THRESHOLDS.AQI).length;
  const highPm25Count = params.airStations.filter((s) => s.pm25 >= ALERT_THRESHOLDS.PM25).length;
  const highGustCount = params.winds.filter((w) => w.gustKmh >= ALERT_THRESHOLDS.WIND_GUST_KMH).length;
  const criticalHotspotsCount = params.hotspots.filter((h) => h.severity === 'critico').length;

  const maxAqi = params.airStations.reduce((m, s) => Math.max(m, s.aqi), 0);
  const maxPm25 = params.airStations.reduce((m, s) => Math.max(m, s.pm25), 0);
  const maxGustKmh = params.winds.reduce((m, w) => Math.max(m, w.gustKmh), 0);

  const reasons: string[] = [];
  if (criticalHotspotsCount >= ALERT_THRESHOLDS.CRITICAL_HOTSPOTS) {
    reasons.push(`${criticalHotspotsCount} foco(s) crítico(s)`);
  }
  if (highAqiCount > 0) {
    reasons.push(`${highAqiCount} estação(ões) com AQI ≥ ${ALERT_THRESHOLDS.AQI}`);
  }
  if (highPm25Count > 0) {
    reasons.push(`${highPm25Count} estação(ões) com PM2.5 ≥ ${ALERT_THRESHOLDS.PM25} µg/m³`);
  }
  if (highGustCount > 0) {
    reasons.push(`${highGustCount} ponto(s) com rajada ≥ ${ALERT_THRESHOLDS.WIND_GUST_KMH} km/h`);
  }

  return {
    highAqiCount,
    highPm25Count,
    highGustCount,
    criticalHotspotsCount,
    totalAlerts: reasons.length,
    maxAqi: Math.round(maxAqi),
    maxPm25: Math.round(maxPm25 * 10) / 10,
    maxGustKmh: Math.round(maxGustKmh * 10) / 10,
    reasons,
  };
}
