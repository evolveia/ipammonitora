interface VercelResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

const AIR_STATIONS = [
  { id: 'aq-pa-alt', city: 'Altamira', state: 'PA', lat: -3.2, lng: -52.21 },
  { id: 'aq-pa-sfx', city: 'São Félix do Xingu', state: 'PA', lat: -6.64, lng: -51.99 },
  { id: 'aq-pa-stm', city: 'Santarém', state: 'PA', lat: -2.44, lng: -54.71 },
  { id: 'aq-pa-bel', city: 'Belém', state: 'PA', lat: -1.45, lng: -48.5 },
  { id: 'aq-am-lab', city: 'Lábrea', state: 'AM', lat: -7.26, lng: -64.8 },
  { id: 'aq-am-mao', city: 'Manaus', state: 'AM', lat: -3.12, lng: -60.02 },
  { id: 'aq-ro-pvh', city: 'Porto Velho', state: 'RO', lat: -8.76, lng: -63.9 },
  { id: 'aq-ac-rbr', city: 'Rio Branco', state: 'AC', lat: -9.97, lng: -67.81 },
  { id: 'aq-mt-afl', city: 'Alta Floresta', state: 'MT', lat: -9.87, lng: -56.08 },
  { id: 'aq-rr-bvb', city: 'Boa Vista', state: 'RR', lat: 2.82, lng: -60.67 },
  { id: 'aq-ap-mcp', city: 'Macapá', state: 'AP', lat: 0.03, lng: -51.07 },
  { id: 'aq-to-pmw', city: 'Palmas', state: 'TO', lat: -10.18, lng: -48.33 },
  { id: 'aq-ma-imp', city: 'Imperatriz', state: 'MA', lat: -5.53, lng: -47.49 },
];

function classifyAqi(aqi: number): string {
  if (aqi >= 200) return 'Muito Insalubre';
  if (aqi >= 150) return 'Insalubre';
  if (aqi >= 100) return 'Sensível';
  if (aqi >= 50) return 'Moderada';
  return 'Boa';
}

export default async function handler(_req: unknown, res: VercelResponseLike) {
  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=300');

  const lats = AIR_STATIONS.map((s) => s.lat).join(',');
  const lngs = AIR_STATIONS.map((s) => s.lng).join(',');
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,us_aqi,carbon_monoxide&timezone=America/Sao_Paulo`;

  try {
    const upstream = await fetch(url);
    if (!upstream.ok) {
      res.status(502).json({ source: 'error', stations: [] });
      return;
    }
    const payload = await upstream.json();
    const list = Array.isArray(payload) ? payload : [payload];

    const stations = AIR_STATIONS.map((st, idx) => {
      const cur = list[idx]?.current;
      const pm25 = Math.round((Number(cur?.pm2_5 ?? 0)) * 10) / 10;
      const pm10 = Math.round((Number(cur?.pm10 ?? 0)) * 10) / 10;
      const aqi = Math.round(Number(cur?.us_aqi ?? 0));
      const co = Math.round(Number(cur?.carbon_monoxide ?? 0));
      const rawTime = String(cur?.time ?? '');
      const updatedAt = rawTime.includes('T') ? rawTime.split('T')[1].slice(0, 5) : 'Agora';

      return {
        ...st,
        aqi,
        pm25,
        pm10,
        co,
        category: classifyAqi(aqi),
        source: 'Open-Meteo Air Quality',
        updatedAt,
      };
    });

    res.status(200).json({
      source: 'Open-Meteo Air Quality',
      fetchedAt: new Date().toISOString(),
      stations,
    });
  } catch {
    res.status(500).json({ source: 'error', stations: [] });
  }
}
