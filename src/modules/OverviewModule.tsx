import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  ChevronRight,
  Download,
  Flame,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Trees,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { useApp } from '../contexts/AppContext';
import { useFilteredHotspots } from '../hooks/useFilteredHotspots';
import {
  AIR_QUALITY_STATIONS,
  AMAZON_STATES,
  LAND_CATEGORIES,
  SEVERITY_META,
  STATE_NAMES,
  TEMPORAL_EVOLUTION_DATA,
} from '../services/amazonData';
import { BASEMAP_OPTIONS, attachBasemapLayers } from '../services/mapBasemaps';
import { exportExecutivePdf } from '../services/pdfReportService';
import type { BasemapStyle, TimeRange } from '../types';

type OverviewTab = 'resumo' | 'ar' | 'municipios';

export const OverviewModule: React.FC = () => {
  const {
    user,
    setActiveModule,
    applyFilterAndOpenMap,
    resolvedTheme,
    mapFilters,
    updateMapFilters,
    resetMapFilters,
    basemapStyle,
    setBasemapStyle,
    publicForests,
    liveAirStations,
    pushToast,
    recordGeneratedReport,
  } = useApp();

  const [activeTab, setActiveTab] = useState<OverviewTab>('resumo');
  const [selectedQuickStateIdx, setSelectedQuickStateIdx] = useState<number>(0);

  const miniMapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const basemapLayersRef = useRef<L.TileLayer[]>([]);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);

  const filteredHotspots = useFilteredHotspots(mapFilters);
  const quickStates = ['Todos', 'PA', 'AM', 'RO', 'MT'];

  const filteredAir = useMemo(() => {
    const source = liveAirStations.length > 0 ? liveAirStations : AIR_QUALITY_STATIONS;
    return source.filter(
      (s) => mapFilters.state === 'Todos' || s.state === mapFilters.state,
    );
  }, [liveAirStations, mapFilters.state]);

  const stats = useMemo(() => {
    const totalFires = filteredHotspots.length;
    const totalArea = filteredHotspots.reduce((acc, h) => acc + h.areaHa, 0);
    const criticalCount = filteredHotspots.filter((h) => h.severity === 'critico').length;
    const avgAqi =
      filteredAir.length > 0
        ? Math.round(filteredAir.reduce((acc, s) => acc + s.aqi, 0) / filteredAir.length)
        : 0;
    const avgPm25 =
      filteredAir.length > 0
        ? Math.round(filteredAir.reduce((acc, s) => acc + s.pm25, 0) / filteredAir.length)
        : 0;
    const withBrigadePct =
      totalFires > 0
        ? Math.round((filteredHotspots.filter((h) => h.brigadeAssigned).length / totalFires) * 100)
        : 0;
    const coveragePct = totalFires > 0 ? Math.min(99.9, 92.4 + (filteredHotspots.length / 25) * 4.8) : 99.2;

    return { totalFires, totalArea, criticalCount, avgAqi, avgPm25, withBrigadePct, coveragePct };
  }, [filteredHotspots, filteredAir]);

  // Slim capsule bar data (mirroring reference Recent Activities chart)
  const temporalSeries = useMemo(() => {
    const ratio =
      mapFilters.state === 'Todos' && mapFilters.category === 'Todas'
        ? 1
        : Math.max(0.18, filteredHotspots.length / 18);
    const periodFactor =
      mapFilters.period === '6h' ? 0.35 : mapFilters.period === '24h' ? 0.72 : mapFilters.period === '48h' ? 0.88 : 1;

    return TEMPORAL_EVOLUTION_DATA.map((row) => ({
      day: row.day.slice(0, 2),
      fullDay: row.day,
      focos: Math.max(1, Math.round(row.focos * ratio * periodFactor)),
      media: Math.max(1, Math.round(row.mediaHistorica * ratio * periodFactor)),
    }));
  }, [filteredHotspots.length, mapFilters.state, mapFilters.category, mapFilters.period]);

  const landSeries = useMemo(() => {
    const palette: Record<string, string> = {
      'Florestas Públicas': '#139E46',
      'Unidades de Conservação': '#2E6B3E',
      Assentamentos: '#F59E0B',
      'Terras Indígenas': '#10B981',
      'Área Privada (CAR)': '#38BDF8',
    };
    const counts = new Map<string, { value: number; area: number }>();
    filteredHotspots.forEach((h) => {
      const c = counts.get(h.category) || { value: 0, area: 0 };
      counts.set(h.category, { value: c.value + 1, area: c.area + h.areaHa });
    });
    return Array.from(counts.entries())
      .map(([name, d]) => ({ name, value: d.value, area: d.area, color: palette[name] || '#139E46' }))
      .sort((a, b) => b.area - a.area);
  }, [filteredHotspots]);

  const municipalRanking = useMemo(() => {
    const map = new Map<
      string,
      { municipality: string; state: string; focos: number; areaHa: number; maxFrp: number; brigade: boolean }
    >();
    filteredHotspots.forEach((h) => {
      const key = `${h.municipality}-${h.state}`;
      const curr = map.get(key) || {
        municipality: h.municipality,
        state: h.state,
        focos: 0,
        areaHa: 0,
        maxFrp: 0,
        brigade: false,
      };
      map.set(key, {
        municipality: h.municipality,
        state: h.state,
        focos: curr.focos + 1,
        areaHa: curr.areaHa + h.areaHa,
        maxFrp: Math.max(curr.maxFrp, h.frp),
        brigade: curr.brigade || h.brigadeAssigned,
      });
    });
    return Array.from(map.values()).sort((a, b) => b.areaHa - a.areaHa);
  }, [filteredHotspots]);

  // Mount satellite mini-map
  useEffect(() => {
    if (!miniMapRef.current || mapInstanceRef.current) return;
    const map = L.map(miniMapRef.current, {
      center: [-6.4, -57.2],
      zoom: 4,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    markerGroupRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerGroupRef.current = null;
      basemapLayersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    basemapLayersRef.current.forEach((l) => map.removeLayer(l));
    basemapLayersRef.current = attachBasemapLayers(map, basemapStyle, resolvedTheme === 'dark');
  }, [basemapStyle, resolvedTheme, activeTab]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = markerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();
    filteredHotspots.forEach((spot) => {
      L.circleMarker([spot.lat, spot.lng], {
        radius: spot.severity === 'critico' ? 8 : 6,
        color: '#FFFFFF',
        weight: 1.5,
        fillColor: SEVERITY_META[spot.severity].color,
        fillOpacity: 0.92,
      })
        .bindTooltip(`${spot.municipality}/${spot.state} · FRP ${spot.frp.toFixed(0)} MW`, { direction: 'top' })
        .on('click', () =>
          applyFilterAndOpenMap({ state: spot.state, municipality: spot.municipality, period: '7d' }),
        )
        .addTo(group);
    });
    if (filteredHotspots.length > 0 && mapFilters.state !== 'Todos') {
      const b = L.latLngBounds(filteredHotspots.map((s) => [s.lat, s.lng] as [number, number]));
      if (b.isValid()) map.fitBounds(b.pad(0.45), { maxZoom: 7, duration: 0.45 });
    } else if (mapFilters.state === 'Todos') {
      map.setView([-6.4, -57.2], 4, { animate: true });
    }
  }, [filteredHotspots, mapFilters.state, applyFilterAndOpenMap, activeTab]);

  const handleQuickPdf = () => {
    const res = exportExecutivePdf({
      title: `Resumo Executivo — ${mapFilters.state === 'Todos' ? 'Amazônia Legal' : STATE_NAMES[mapFilters.state]}`,
      stateScope: mapFilters.state,
      period: mapFilters.period,
      author: user?.name || 'IPAM Monitora',
      notes: 'Síntese gerada diretamente do Dashboard Executivo conforme filtros ativos.',
      sections: { fireStats: true, airQuality: true, priorityMunicipalities: true, publicForests: true },
      hotspots: filteredHotspots,
      publicForests,
      airStations: liveAirStations.length > 0 ? liveAirStations : undefined,
    });
    recordGeneratedReport({
      title: `Resumo Executivo — ${mapFilters.state === 'Todos' ? 'Amazônia Legal' : STATE_NAMES[mapFilters.state]}`,
      stateScope: mapFilters.state,
      period: mapFilters.period,
      generatedAt: new Date().toLocaleString('pt-BR'),
      hotspotsCount: res.hotspotsCount,
      criticalCount: res.criticalCount,
      avgAqi: res.avgAqi,
      sections: { fireStats: true, airQuality: true, priorityMunicipalities: true, publicForests: true },
      author: user?.name || 'IPAM Monitora',
    });
    pushToast('PDF gerado e baixado', `${res.hotspotsCount} ocorrências incluídas.`, 'success');
  };

  const axisColor = resolvedTheme === 'dark' ? '#849B8D' : '#6C7D72';
  const gridColor = resolvedTheme === 'dark' ? '#1F3D2B' : '#E8EFEA';
  const tooltipStyle = {
    backgroundColor: resolvedTheme === 'dark' ? '#142B1E' : '#FFFFFF',
    borderColor: resolvedTheme === 'dark' ? '#1F3D2B' : '#DCE5DF',
    borderRadius: 14,
    fontSize: 12,
    color: resolvedTheme === 'dark' ? '#F1F6F3' : '#1A241E',
  };

  const donutData = [
    { name: 'Cobertura', value: stats.coveragePct, color: '#139E46' },
    { name: 'Restante', value: Math.max(0.1, 100 - stats.coveragePct), color: resolvedTheme === 'dark' ? '#1F3D2B' : '#E3EBE6' },
  ];

  const filterKey = `${mapFilters.state}-${mapFilters.category}-${mapFilters.period}-${filteredHotspots.length}`;

  return (
    <div className="space-y-5 animate-ipam-enter">
      {/* Greeting & Title Row matching reference */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-1">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Dashboard Executivo
          </h1>
          <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            Olá, {user?.name.split(' ')[0]} · Acompanhe métricas, fogo ativo, qualidade do ar e florestas públicas em um único painel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleQuickPdf}
            className="h-10 px-4 rounded-full ipam-surface text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 hover:border-[#139E46]/50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#139E46]" />
            Baixar PDF
          </button>
          <button
            type="button"
            onClick={() => setActiveModule('map')}
            className="h-10 px-5 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_6px_18px_-6px_rgba(19,158,70,0.65)] cursor-pointer"
          >
            Mapa satélite ao vivo
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Global filter bar (pill style adapted from reference) */}
      <section className="ipam-surface rounded-[22px] p-3 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 flex-1">
          <select
            value={mapFilters.state}
            onChange={(e) => {
              const st = e.target.value;
              updateMapFilters({ state: st, municipality: 'Todos' });
              const idx = quickStates.indexOf(st);
              if (idx >= 0) setSelectedQuickStateIdx(idx);
            }}
            aria-label="Filtrar por estado"
            className="h-9 px-4 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium"
          >
            {AMAZON_STATES.map((st) => (
              <option key={st} value={st}>
                {st === 'Todos' ? 'Estado: Toda a Amazônia Legal' : `${st} — ${STATE_NAMES[st]}`}
              </option>
            ))}
          </select>

          <select
            value={mapFilters.category}
            onChange={(e) => updateMapFilters({ category: e.target.value as typeof mapFilters.category })}
            aria-label="Filtrar por categoria fundiária"
            className="h-9 px-4 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium"
          >
            {LAND_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'Todas' ? 'Categoria: Todas as áreas' : cat}
              </option>
            ))}
          </select>

          <div className="flex items-center p-0.5 rounded-full bg-[#ECF2EE] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] sm:col-span-2 lg:w-auto">
            {(['6h', '24h', '48h', '7d'] as TimeRange[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateMapFilters({ period: p })}
                className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                  mapFilters.period === p
                    ? 'bg-[#139E46] text-white'
                    : 'text-[#4D5E54] dark:text-[#9FB4A7] hover:text-[#1A241E] dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-tabs right inside toolbar */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'resumo', label: 'Resumo' },
              { id: 'ar', label: 'Qualidade do Ar' },
              { id: 'municipios', label: 'Municípios' },
            ] as { id: OverviewTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.id
                  ? 'bg-[#0D2417] dark:bg-[#139E46] text-white'
                  : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]'
              }`}
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              resetMapFilters();
              setSelectedQuickStateIdx(0);
            }}
            title="Exibir toda a Amazônia"
            className="h-8 w-8 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] flex items-center justify-center text-[#4D5E54] dark:text-[#B7C9BE] hover:text-[#139E46] cursor-pointer shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {activeTab === 'resumo' && (
        <div key={filterKey} className="space-y-5">
          {/* Reference ROW 1: 3-column Bento (Metrics Summary | Recent Activities bars | Operational Management) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Card: Metrics Summary */}
            <div className="ipam-surface ipam-card-reveal lg:col-span-4 rounded-[24px] p-5 sm:p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Métricas do Território
                </h2>
                <span className="text-[11px] font-medium text-[#6C7D72] dark:text-[#9FB4A7]">
                  Tempo real
                </span>
              </div>

              <div className="space-y-3.5 flex-1 flex flex-col justify-center">
                {[
                  {
                    label: 'Focos Ativos',
                    sub: `${stats.criticalCount} em nível crítico`,
                    value: stats.totalFires,
                    suffix: '',
                    icon: Flame,
                    color: 'bg-red-500/12 text-[#EF4444]',
                    onClick: () => setActiveModule('fire'),
                    highlight: false,
                  },
                  {
                    label: 'Área sob Alerta',
                    sub: mapFilters.category === 'Todas' ? 'Amazônia Legal' : mapFilters.category,
                    value: stats.totalArea,
                    suffix: ' ha',
                    icon: ShieldAlert,
                    color: 'bg-[#139E46]/14 text-[#139E46]',
                    onClick: () => setActiveModule('forests'),
                    highlight: true,
                  },
                  {
                    label: 'Qualidade do Ar',
                    sub: `PM2.5 médio ${stats.avgPm25} µg/m³`,
                    value: stats.avgAqi,
                    suffix: ' AQI',
                    icon: Wind,
                    color: 'bg-sky-500/12 text-[#38BDF8]',
                    onClick: () => setActiveTab('ar'),
                    highlight: false,
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`h-10 w-10 rounded-xl ${row.color} flex items-center justify-center shrink-0`}>
                          <Icon className="h-[18px] w-[18px]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                            {row.label} · <AnimatedNumber value={row.value} suffix={row.suffix} />
                          </p>
                          <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7] truncate">
                            {row.sub}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={row.onClick}
                        className={`h-7 px-3 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-colors ${
                          row.highlight
                            ? 'bg-[#139E46] text-white hover:bg-[#0F843A]'
                            : 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-[#F1F6F3] border border-[#DCE5DF] dark:border-[#1F3D2B] hover:border-[#139E46]'
                        }`}
                      >
                        Ver mais
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Center Card: Recent Activities capsule vertical bars */}
            <div className="ipam-surface ipam-card-reveal lg:col-span-4 rounded-[24px] p-5 sm:p-6 flex flex-col" style={{ animationDelay: '60ms' }}>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Atividades Recentes
                  </h2>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                    Focos diários vs. média histórica
                  </p>
                </div>
                <span className="h-7 px-2.5 rounded-full bg-[#139E46]/12 text-[#139E46] text-[11px] font-semibold inline-flex items-center">
                  7 dias
                </span>
              </div>

              <div className="h-56 w-full mt-2 flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={temporalSeries} barGap={4} margin={{ top: 12, right: 6, left: -24, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="day" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="focos" name="Focos" fill="#139E46" radius={[99, 99, 99, 99]} barSize={10} isAnimationActive />
                    <Bar dataKey="media" name="Média" fill="#2E6B3E" fillOpacity={0.45} radius={[99, 99, 99, 99]} barSize={10} isAnimationActive />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Right Card: Operational Management (big number + 1..5 state selector + arrow rows) */}
            <div className="ipam-surface ipam-card-reveal lg:col-span-4 rounded-[24px] p-5 sm:p-6 flex flex-col justify-between" style={{ animationDelay: '120ms' }}>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Gestão Operacional
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveModule('fire')}
                    className="h-7 px-3 rounded-full bg-[#139E46] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Gerenciar CRUD
                  </button>
                </div>

                <p className="mt-2.5 text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
                  <AnimatedNumber value={stats.totalArea} suffix=" ha" />
                </p>

                {/* Numbered quick state buttons 1-5 mirroring reference */}
                <div className="mt-4 flex items-center gap-1.5">
                  {quickStates.map((st, idx) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setSelectedQuickStateIdx(idx);
                        updateMapFilters({ state: st, municipality: 'Todos' });
                      }}
                      title={st === 'Todos' ? 'Toda a Amazônia' : STATE_NAMES[st]}
                      className={`h-8 flex-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        selectedQuickStateIdx === idx
                          ? 'bg-[#139E46] text-white'
                          : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] hover:bg-[#ECF2EE]'
                      }`}
                    >
                      {st === 'Todos' ? 'All' : st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setActiveModule('forests')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold">Florestas Públicas</span>
                  <span className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    {publicForests.length} glebas
                    <span className="h-6 w-6 rounded-full bg-[#139E46] text-white flex items-center justify-center">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('copilot')}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold">Cobertura de Brigadas</span>
                  <span className="flex items-center gap-2 text-xs font-bold tabular-nums">
                    {stats.withBrigadePct}%
                    <span className="h-6 w-6 rounded-full bg-[#2E6B3E] text-white flex items-center justify-center">
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* Reference ROW 2: 2-column Bento (Reports & Analytics + Green featured card + Amazon photo | Notifications Donut Ring) */}
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left Wide Card */}
            <div className="ipam-surface ipam-card-reveal xl:col-span-8 rounded-[24px] p-5 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Análises e Relatórios Fundiários
                </h2>
                <button
                  type="button"
                  onClick={handleQuickPdf}
                  className="text-xs font-semibold text-[#139E46] hover:underline cursor-pointer"
                >
                  Exportar PDF
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Interactive category rows */}
                <div className="lg:col-span-7 divide-y divide-[#E3EBE6] dark:divide-[#1F3D2B]">
                  {landSeries.map((cat) => (
                    <div key={cat.name} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="h-8 w-8 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{ backgroundColor: cat.color }}
                        >
                          <Trees className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                            {cat.name}
                          </p>
                          <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                            {cat.value} ocorrências
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold tabular-nums text-[#1A241E] dark:text-[#F1F6F3] shrink-0">
                        {cat.area.toLocaleString('pt-BR')} ha
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          applyFilterAndOpenMap({
                            category: cat.name as typeof mapFilters.category,
                            period: mapFilters.period,
                          })
                        }
                        className="h-7 w-7 rounded-full bg-[#139E46]/12 hover:bg-[#139E46] text-[#139E46] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                        aria-label={`Ver ${cat.name} no mapa`}
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {landSeries.length === 0 && (
                    <p className="py-8 text-center text-xs text-[#6C7D72]">
                      Sem ocorrências para o filtro atual.
                    </p>
                  )}
                </div>

                {/* Right featured solid green stat card + aerial photo matching reference */}
                <div className="lg:col-span-5 flex flex-col gap-3">
                  <div className="rounded-[20px] bg-gradient-to-br from-[#139E46] to-[#0D2417] text-white p-4 relative overflow-hidden">
                    <p className="text-xs text-white/85 font-medium">Estatística de monitoramento</p>
                    <p className="mt-1 text-2xl font-bold tabular-nums">
                      <AnimatedNumber value={stats.coveragePct} decimals={2} suffix="%" />
                    </p>
                    <div className="h-20 w-full mt-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={temporalSeries}>
                          <Area
                            type="monotone"
                            dataKey="focos"
                            stroke="#FFFFFF"
                            strokeWidth={2}
                            fill="#FFFFFF"
                            fillOpacity={0.18}
                            isAnimationActive
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="relative rounded-[20px] overflow-hidden h-28 border border-[#DCE5DF] dark:border-[#1F3D2B]">
                    <img
                      src="/assets/og-ipam-plataforma-1200x630.png"
                      alt="Monitoramento aéreo da Amazônia"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-right"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0D2417]/85 via-[#0D2417]/30 to-transparent flex items-end p-3">
                      <span className="text-[11px] font-semibold text-white">
                        Amazônia Legal · Cobertura contínua por satélite
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Card: Donut Ring Alert Overview (mirroring reference right panel) */}
            <div className="ipam-surface ipam-card-reveal xl:col-span-4 rounded-[24px] p-5 sm:p-6 flex flex-col justify-between" style={{ animationDelay: '90ms' }}>
              <div>
                <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Notificações e Cobertura
                </h2>
                <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
                  Integridade das camadas ativas e alertas recentes
                </p>

                <div className="mt-4 grid grid-cols-2 items-center gap-3">
                  <div className="relative h-36 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          dataKey="value"
                          innerRadius={44}
                          outerRadius={58}
                          startAngle={90}
                          endAngle={-270}
                          stroke="none"
                          isAnimationActive
                        >
                          {donutData.map((d) => (
                            <Cell key={d.name} fill={d.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-lg font-bold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                        {stats.coveragePct.toFixed(1)}%
                      </span>
                      <span className="text-[10px] text-[#6C7D72]">ativo</span>
                    </div>
                  </div>

                  <ul className="space-y-2 text-[11px] text-[#4D5E54] dark:text-[#B7C9BE]">
                    <li>• Esri Satélite sem API Key</li>
                    <li>• NASA FIRMS VIIRS 375m</li>
                    <li>• INPE TerraBrasilis</li>
                    <li>• Estações AQI / PM2.5</li>
                    <li>• Exportação PDF agendada</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveModule('messages')}
                className="mt-4 w-full h-10 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                Ver central de alertas
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* Interactive Satellite Mini-Map row */}
          <section className="ipam-surface ipam-card-reveal rounded-[24px] overflow-hidden">
            <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E3EBE6] dark:border-[#1F3D2B]">
              <div>
                <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  Mapa Satélite Interativo da Amazônia
                </h2>
                <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
                  Alterne entre satélite real, híbrido ou relevo — clique em qualquer foco para detalhar
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {BASEMAP_OPTIONS.slice(0, 4).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBasemapStyle(b.id as BasemapStyle)}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      basemapStyle === b.id
                        ? 'bg-[#139E46] text-white'
                        : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]'
                    }`}
                  >
                    {b.shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <div ref={miniMapRef} className="w-full h-72 sm:h-80" />
          </section>
        </div>
      )}

      {activeTab === 'ar' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 ipam-card-reveal">
          <div className="ipam-surface lg:col-span-7 rounded-[24px] p-6">
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-4">
              Qualidade do Ar (AQI) e PM2.5 por cidade
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[...filteredAir].sort((a, b) => b.aqi - a.aqi)}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="city" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="aqi" name="AQI" radius={[99, 99, 0, 0]} isAnimationActive>
                    {[...filteredAir]
                      .sort((a, b) => b.aqi - a.aqi)
                      .map((s) => (
                        <Cell
                          key={s.id}
                          fill={s.aqi >= 180 ? '#EF4444' : s.aqi >= 150 ? '#F59E0B' : s.aqi >= 100 ? '#38BDF8' : '#139E46'}
                        />
                      ))}
                  </Bar>
                  <Bar dataKey="pm25" name="PM2.5 (µg/m³)" fill="#0E7490" radius={[99, 99, 0, 0]} isAnimationActive />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="ipam-surface lg:col-span-5 rounded-[24px] p-6 divide-y divide-[#E3EBE6] dark:divide-[#1F3D2B]">
            {[...filteredAir].sort((a, b) => b.aqi - a.aqi).map((st) => (
              <div key={st.id} className="py-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold">{st.city} / {st.state}</p>
                  <p className="text-[#6C7D72]">{st.source} · {st.updatedAt}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-bold">{st.aqi} AQI</p>
                  <p className="text-[#38BDF8] font-semibold">{st.pm25} µg/m³</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'municipios' && (
        <section className="ipam-surface rounded-[24px] overflow-hidden ipam-card-reveal">
          <div className="p-5 border-b border-[#E3EBE6] dark:border-[#1F3D2B] flex items-center justify-between">
            <h2 className="text-base font-bold">Ranking de municípios prioritários</h2>
            <button type="button" onClick={handleQuickPdf} className="text-xs font-semibold text-[#139E46] hover:underline cursor-pointer">
              Exportar PDF
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]">
                <tr>
                  <th className="py-3 px-4 font-semibold">#</th>
                  <th className="py-3 px-4 font-semibold">Município</th>
                  <th className="py-3 px-4 font-semibold text-right">Focos</th>
                  <th className="py-3 px-4 font-semibold text-right">Área (ha)</th>
                  <th className="py-3 px-4 font-semibold">Brigada</th>
                  <th className="py-3 px-4 font-semibold text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3EBE6] dark:divide-[#1F3D2B]">
                {municipalRanking.map((m, idx) => (
                  <tr key={`${m.municipality}-${m.state}`}>
                    <td className="py-3 px-4 tabular-nums font-bold text-[#6C7D72]">{idx + 1}</td>
                    <td className="py-3 px-4 font-semibold">{m.municipality} / {m.state}</td>
                    <td className="py-3 px-4 text-right tabular-nums">{m.focos}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#EF4444]">
                      {m.areaHa.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3 px-4">{m.brigade ? 'Alocada' : 'Pendente'}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => applyFilterAndOpenMap({ state: m.state, municipality: m.municipality, period: '7d' })}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#139E46] hover:underline cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        Ver no mapa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

export default OverviewModule;
