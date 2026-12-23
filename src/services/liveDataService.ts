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
  source: 'Open-Meteo';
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
  source: 'INPE TerraBrasilis WFS';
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
  INPE_UC_WFS_URL:
    'https://terrabrasilis.dpi.inpe.br/geoserver/prodes-amazon-nb/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=prodes-amazon-nb:conservation_units_amazon_biome&outputFormat=application/json&maxFeatures=30&propertyName=id,nome,categoria,grupo,esfera,ano_cria',
  OPEN_METEO_FORECAST_URL: 'https://api.open-meteo.com/v1/forecast',
} as const;

interface WindGridPoint {
  id: string;
  label: string;
  state: string;
  lat: number;
  lng: number;
}

export const AMAZON_WIND_GRID: WindGridPoint[] = [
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

const CARDINALS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];

export function degToCardinal(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return CARDINALS[idx];
}

let windCache: { data: LiveWindVector[]; ts: number } | null = null;
const WIND_CACHE_MS = 5 * 60 * 1000;

export async function fetchLiveWindVectors(force = false): Promise<LiveWindVector[]> {
  if (!force && windCache && Date.now() - windCache.ts < WIND_CACHE_MS) {
    return windCache.data;
  }

  const lats = AMAZON_WIND_GRID.map((p) => p.lat).join(',');
  const lngs = AMAZON_WIND_GRID.map((p) => p.lng).join(',');
  const url = `${VERIFIED_ENDPOINTS.OPEN_METEO_FORECAST_URL}?latitude=${lats}&longitude=${lngs}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=America/Sao_Paulo`;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
    const payload = await res.json();
    const list = Array.isArray(payload) ? payload : [payload];

    const vectors: LiveWindVector[] = [];
    for (let i = 0; i < AMAZON_WIND_GRID.length; i += 1) {
      const point = AMAZON_WIND_GRID[i];
      const item = list[i];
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
  } finally {
    window.clearTimeout(timeout);
  }
}

let ucCache: { data: LiveConservationSummary; ts: number } | null = null;
const UC_CACHE_MS = 15 * 60 * 1000;

export async function fetchLiveConservationUnitsSummary(
  force = false,
): Promise<LiveConservationSummary> {
  if (!force && ucCache && Date.now() - ucCache.ts < UC_CACHE_MS) {
    return ucCache.data;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);

  try {
    const res = await fetch(VERIFIED_ENDPOINTS.INPE_UC_WFS_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`INPE WFS HTTP ${res.status}`);
    const json = await res.json();
    const features: Array<{ properties?: Record<string, unknown> }> = Array.isArray(json?.features)
      ? json.features
      : [];

    const units: ConservationUnitSample[] = features.map((f, idx) => {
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

    const summary: LiveConservationSummary = {
      units,
      totalSampled: units.length,
      federalCount,
      stateCount,
      fetchedAt,
      source: 'INPE TerraBrasilis WFS',
    };

    ucCache = { data: summary, ts: Date.now() };
    return summary;
  } finally {
    window.clearTimeout(timeout);
  }
}
