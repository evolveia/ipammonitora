interface VercelResponseLike {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

const WIND_GRID = [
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

export default async function handler(_req: unknown, res: VercelResponseLike) {
  res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=180');

  const lats = WIND_GRID.map((p) => p.lat).join(',');
  const lngs = WIND_GRID.map((p) => p.lng).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&timezone=America/Sao_Paulo`;

  try {
    const upstream = await fetch(url);
    if (!upstream.ok) {
      res.status(502).json({ source: 'error', vectors: [] });
      return;
    }
    const payload = await upstream.json();
    const list = Array.isArray(payload) ? payload : [payload];

    const vectors = WIND_GRID.map((p, idx) => {
      const cur = list[idx]?.current;
      const speedKmh = Math.round(Number(cur?.wind_speed_10m ?? 0) * 10) / 10;
      const gustKmh = Math.round(Number(cur?.wind_gusts_10m ?? speedKmh) * 10) / 10;
      const directionDeg = Math.round(Number(cur?.wind_direction_10m ?? 0));
      const cardinal = CARDINALS[Math.round((((directionDeg % 360) + 360) % 360) / 45) % 8];
      const rawTime = String(cur?.time ?? '');
      const observedAt = rawTime.includes('T') ? rawTime.split('T')[1].slice(0, 5) : 'Agora';

      return {
        ...p,
        speedKmh,
        gustKmh,
        directionDeg,
        cardinal,
        observedAt,
        source: 'Open-Meteo',
      };
    });

    res.status(200).json({
      source: 'Open-Meteo',
      fetchedAt: new Date().toISOString(),
      vectors,
    });
  } catch {
    res.status(500).json({ source: 'error', vectors: [] });
  }
}
