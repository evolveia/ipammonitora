interface VercelRequestLike {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

const AMAZON_BBOX = '-74,-18,-44,5';

function inferSeverity(frp: number, confidence: number): 'critico' | 'alto' | 'moderado' | 'baixo' {
  if (frp >= 90 || (frp >= 55 && confidence >= 85)) return 'critico';
  if (frp >= 35 || confidence >= 80) return 'alto';
  if (frp >= 15) return 'moderado';
  return 'baixo';
}

function parseConfidence(raw: string): number {
  const s = raw.trim().toLowerCase();
  if (s === 'h' || s === 'high') return 92;
  if (s === 'n' || s === 'nominal') return 72;
  if (s === 'l' || s === 'low') return 45;
  const num = Number(s);
  return Number.isFinite(num) ? Math.max(0, Math.min(100, Math.round(num))) : 70;
}

function guessStateFromCoords(lat: number, lng: number): string {
  if (lat > 1.0 && lng < -58.5) return 'RR';
  if (lat > -1.0 && lng > -54.5 && lng < -49.5) return 'AP';
  if (lng < -66.5 && lat < -7.0) return 'AC';
  if (lng < -59.5 && lat < -8.0 && lat > -13.8) return 'RO';
  if (lat < -9.5 && lng >= -61.5 && lng <= -50.2) return 'MT';
  if (lat < -5.5 && lng > -50.2 && lng <= -46.0) return 'TO';
  if (lng > -47.5 && lat >= -10.5) return 'MA';
  if (lng < -58.5) return 'AM';
  return 'PA';
}

function parseFirmsCsv(csv: string) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const header = lines[0].split(',').map((h) => h.trim());
  const idx = (name: string) => header.indexOf(name);

  const iLat = idx('latitude');
  const iLng = idx('longitude');
  const iFrp = idx('frp');
  const iConf = idx('confidence');
  const iDate = idx('acq_date');
  const iTime = idx('acq_time');
  const iSat = idx('satellite');

  const now = Date.now();
  const rows = lines.slice(1).slice(0, 120);

  return rows
    .map((line, i) => {
      const cols = line.split(',');
      const lat = Number(cols[iLat]);
      const lng = Number(cols[iLng]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const frp = Number(cols[iFrp]) || 12;
      const confidence = parseConfidence(cols[iConf] || 'n');
      const acqDate = (cols[iDate] || '').trim();
      const acqTime = (cols[iTime] || '0000').trim().padStart(4, '0');
      const iso = acqDate
        ? `${acqDate}T${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)}:00Z`
        : new Date().toISOString();
      const parsedTs = Date.parse(iso);
      const hoursAgo = Number.isFinite(parsedTs)
        ? Math.max(0.2, Math.round(((now - parsedTs) / 36e5) * 10) / 10)
        : 2;

      const severity = inferSeverity(frp, confidence);
      const state = guessStateFromCoords(lat, lng);
      const pm25 = Math.round(Math.max(12, Math.min(220, frp * 1.15)));
      const aqi = Math.round(Math.min(350, pm25 * 1.85));
      const satLabel = (cols[iSat] || 'SNPP').trim();

      return {
        id: `firms-${i + 1}-${Math.round(lat * 100)}-${Math.round(lng * 100)}`,
        code: `FRM-${String(i + 1).padStart(3, '0')}`,
        municipality: `Satélite ${satLabel}`,
        state,
        lat,
        lng,
        category: 'Florestas Públicas',
        territoryName: `Detecção orbital (${lat.toFixed(2)}, ${lng.toFixed(2)})`,
        severity,
        frp: Math.round(frp * 10) / 10,
        confidence,
        areaHa: Math.round(Math.max(15, frp * 14)),
        pm25,
        aqi,
        windSpeedKmh: 14,
        windDirectionDeg: 115,
        windDirectionLabel: 'ESE',
        fuelType: 'Floresta Degradada',
        probableOrigin: 'Em investigação',
        detectedAt: acqDate ? `${acqDate} ${acqTime.slice(0, 2)}:${acqTime.slice(2, 4)} UTC` : 'Recente',
        hoursAgo: Math.min(168, hoursAgo),
        sensor: 'VIIRS 375m',
        source: 'NASA FIRMS',
        brigadeAssigned: severity === 'critico',
        hasCarOverlap: false,
        hasAnmOverlap: false,
      };
    })
    .filter(Boolean);
}

export default async function handler(req: VercelRequestLike, res: VercelResponseLike) {
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=300');

  const key = process.env.FIRMS_MAP_KEY?.trim();
  if (!key) {
    res.status(200).json({
      configured: false,
      source: 'fallback',
      hotspots: [],
      message: 'Defina FIRMS_MAP_KEY nas variáveis de ambiente da Vercel para ativar focos NASA FIRMS reais.',
    });
    return;
  }

  const rawDays = Array.isArray(req.query?.days) ? req.query?.days[0] : req.query?.days;
  const days = Math.max(1, Math.min(3, Number(rawDays) || 1));
  const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(key)}/VIIRS_SNPP_NRT/${AMAZON_BBOX}/${days}`;

  try {
    const upstream = await fetch(url);
    if (!upstream.ok) {
      res.status(200).json({
        configured: true,
        source: 'fallback',
        hotspots: [],
        error: `NASA FIRMS respondeu HTTP ${upstream.status}`,
      });
      return;
    }

    const csv = await upstream.text();
    const hotspots = parseFirmsCsv(csv);

    res.status(200).json({
      configured: true,
      source: 'NASA FIRMS VIIRS 375m',
      fetchedAt: new Date().toISOString(),
      count: hotspots.length,
      hotspots,
    });
  } catch {
    res.status(200).json({
      configured: true,
      source: 'fallback',
      hotspots: [],
      error: 'Falha de rede ao consultar NASA FIRMS',
    });
  }
}
