import React, { useMemo, useState } from 'react';
import {
  Compass,
  Download,
  Eye,
  Flame,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Trees,
  Wind,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import propagacaoSateliteImg from '../assets/images/propagacao-satelite.jpg';
import temporalAntesImg from '../assets/images/temporal-antes.jpg';
import temporalDepoisImg from '../assets/images/temporal-depois.jpg';
import temporalDuranteImg from '../assets/images/temporal-durante.jpg';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { useApp } from '../contexts/AppContext';
import { AMAZON_STATES, LAND_CATEGORIES, SEVERITY_META } from '../services/amazonData';
import { downloadCsvFile, downloadJsonFile } from '../services/pdfReportService';
import type { FireHotspot, LandCategory, SeverityLevel } from '../types';

type FireTab = 'deteccao' | 'trajetoria' | 'cicatriz' | 'origem';

export const FireMonitorModule: React.FC = () => {
  const {
    hotspots,
    addHotspot,
    updateHotspot,
    deleteHotspot,
    applyFilterAndOpenMap,
    resolvedTheme,
    pushToast,
    liveWinds,
    windStatus,
  } = useApp();

  const [activeTab, setActiveTab] = useState<FireTab>('deteccao');
  const [stateFilter, setStateFilter] = useState('Todos');
  const [severityFilter, setSeverityFilter] = useState<'todas' | SeverityLevel>('todas');
  const [sliderPos, setSliderPos] = useState(52);
  const [comparePhase, setComparePhase] = useState<'antes-durante' | 'durante-depois'>('antes-durante');

  const [viewingSpot, setViewingSpot] = useState<FireHotspot | null>(null);
  const [editingSpot, setEditingSpot] = useState<FireHotspot | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FireHotspot | null>(null);

  const [formState, setFormState] = useState({
    code: '',
    state: 'PA',
    municipality: '',
    territoryName: '',
    category: 'Florestas Públicas' as Exclude<LandCategory, 'Todas'>,
    severity: 'alto' as SeverityLevel,
    frp: 85,
    confidence: 90,
    areaHa: 450,
    sensor: 'VIIRS 375m' as FireHotspot['sensor'],
    brigadeAssigned: false,
  });

  const filtered = useMemo(() => {
    return hotspots.filter((h) => {
      if (stateFilter !== 'Todos' && h.state !== stateFilter) return false;
      if (severityFilter !== 'todas' && h.severity !== severityFilter) return false;
      return true;
    });
  }, [hotspots, stateFilter, severityFilter]);

  const fuelData = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((h) => {
      map.set(h.fuelType, (map.get(h.fuelType) || 0) + h.areaHa);
    });
    return Array.from(map.entries())
      .map(([name, ha]) => ({ name, ha }))
      .sort((a, b) => b.ha - a.ha);
  }, [filtered]);

  const originSummary = useMemo(() => {
    const total = Math.max(1, filtered.length);
    const counts = new Map<string, number>();
    filtered.forEach((h) => counts.set(h.probableOrigin, (counts.get(h.probableOrigin) || 0) + 1));
    const palette: Record<string, string> = {
      'Desmatamento recente': '#EF4444',
      'Reincidência de borda': '#F59E0B',
      'Manejo agropecuário': '#EAB308',
      'Em investigação': '#38BDF8',
    };
    return Array.from(counts.entries()).map(([label, c]) => ({
      label,
      pct: Math.round((c / total) * 100),
      count: c,
      color: palette[label] || '#139E46',
    }));
  }, [filtered]);

  const totalArea = useMemo(() => filtered.reduce((s, h) => s + h.areaHa, 0), [filtered]);
  const avgFrp = useMemo(
    () => (filtered.length ? filtered.reduce((s, h) => s + h.frp, 0) / filtered.length : 0),
    [filtered],
  );
  const criticalCount = useMemo(() => filtered.filter((h) => h.severity === 'critico').length, [filtered]);

  const openCreate = () => {
    setFormState({
      code: `PA-NEW-${Math.floor(1000 + Math.random() * 8999)}`,
      state: stateFilter === 'Todos' ? 'PA' : stateFilter,
      municipality: '',
      territoryName: '',
      category: 'Florestas Públicas',
      severity: 'alto',
      frp: 92,
      confidence: 91,
      areaHa: 480,
      sensor: 'VIIRS 375m',
      brigadeAssigned: false,
    });
    setEditingSpot(null);
    setIsCreating(true);
  };

  const openEdit = (spot: FireHotspot) => {
    setFormState({
      code: spot.code,
      state: spot.state,
      municipality: spot.municipality,
      territoryName: spot.territoryName,
      category: spot.category,
      severity: spot.severity,
      frp: spot.frp,
      confidence: spot.confidence,
      areaHa: spot.areaHa,
      sensor: spot.sensor,
      brigadeAssigned: spot.brigadeAssigned,
    });
    setEditingSpot(spot);
    setIsCreating(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.municipality.trim() || !formState.territoryName.trim()) return;

    if (editingSpot) {
      updateHotspot(editingSpot.id, {
        ...formState,
        frp: Number(formState.frp),
        confidence: Number(formState.confidence),
        areaHa: Number(formState.areaHa),
      });
    } else {
      addHotspot({
        ...formState,
        code: formState.code.trim() || `${formState.state}-${Date.now().toString().slice(-4)}`,
        lat: -6.2 + (Math.random() - 0.5) * 3.5,
        lng: -56.5 + (Math.random() - 0.5) * 7.5,
        source: formState.sensor === 'VIIRS 375m' ? 'NASA FIRMS' : 'INPE Queimadas',
        detectedAt: 'Agora mesmo',
        hoursAgo: 0.2,
        pm25: 92,
        aqi: 168,
        windSpeedKmh: 18,
        windDirectionDeg: 280,
        windDirectionLabel: 'Oeste',
        fuelType: 'Floresta Degradada',
        probableOrigin: 'Em investigação',
        hasAnmOverlap: false,
        hasCarOverlap: true,
        frp: Number(formState.frp),
        confidence: Number(formState.confidence),
        areaHa: Number(formState.areaHa),
      });
    }

    setIsCreating(false);
    setEditingSpot(null);
  };

  const handleExportAllCsv = () => {
    const header = 'Codigo,Estado,Municipio,Territorio,Categoria,Sensor,FRP,Confianca,Area_ha,Severidade\n';
    const rows = filtered
      .map(
        (h) =>
          `${h.code},${h.state},"${h.municipality}","${h.territoryName}","${h.category}","${h.sensor}",${h.frp},${h.confidence},${h.areaHa},${h.severity}`,
      )
      .join('\n');
    downloadCsvFile(`ipam-monitor-fogo-${stateFilter.toLowerCase()}.csv`, header + rows);
    pushToast('CSV exportado', `${filtered.length} registros salvos.`, 'success');
  };

  const topPropagating = useMemo(
    () => [...filtered].sort((a, b) => b.windSpeedKmh - a.windSpeedKmh).slice(0, 6),
    [filtered],
  );

  // Operational wind & fire-spread dataset blending live Open-Meteo winds with active fronts
  const windFronts = useMemo(() => {
    const useLive = liveWinds.length > 0 && stateFilter === 'Todos';
    const baseList = useLive
      ? [...liveWinds]
          .sort((a, b) => b.gustKmh - a.gustKmh)
          .slice(0, 6)
          .map((w) => ({
            id: w.id,
            name: w.label,
            state: w.state,
            directionLabel: w.cardinal,
            directionDeg: w.directionDeg,
            speedKmh: w.speedKmh,
            gustKmh: w.gustKmh,
            baseAreaHa: Math.max(240, Math.round(w.gustKmh * 28)),
          }))
      : topPropagating.map((item) => ({
          id: item.id,
          name: item.municipality,
          state: item.state,
          directionLabel: item.windDirectionLabel,
          directionDeg: item.windDirectionDeg,
          speedKmh: item.windSpeedKmh,
          gustKmh: Math.round(item.windSpeedKmh * 1.38 * 10) / 10,
          baseAreaHa: item.areaHa,
        }));

    return baseList.map((f) => {
      const spreadRateMMin = Math.round((4.5 + f.speedKmh * 0.62 + (f.gustKmh - f.speedKmh) * 0.25) * 10) / 10;
      const area6hHa = Math.round(f.baseAreaHa + spreadRateMMin * 24.5);
      const area12hHa = Math.round(f.baseAreaHa + spreadRateMMin * 58.2);
      const riskLabel = f.gustKmh >= 30 || f.speedKmh >= 24 ? 'Crítico' : f.gustKmh >= 22 || f.speedKmh >= 17 ? 'Alto' : 'Moderado';
      const riskColor = riskLabel === 'Crítico' ? '#EF4444' : riskLabel === 'Alto' ? '#F59E0B' : '#10B981';
      return {
        ...f,
        shortLabel: `${f.name.slice(0, 12)}/${f.state}`,
        spreadRateMMin,
        area6hHa,
        area12hHa,
        riskLabel,
        riskColor,
      };
    });
  }, [liveWinds, stateFilter, topPropagating]);

  const dominantFront = windFronts[0] ?? {
    id: 'default',
    name: 'São Félix do Xingu',
    state: 'PA',
    directionLabel: 'ONO',
    directionDeg: 285,
    speedKmh: 24,
    gustKmh: 33,
    baseAreaHa: 1120,
    shortLabel: 'SFX/PA',
    spreadRateMMin: 21.6,
    area6hHa: 1649,
    area12hHa: 2377,
    riskLabel: 'Alto',
    riskColor: '#F59E0B',
  };

  // Cumulative fire-front expansion projection (0h -> +12h)
  const expansionProjectionData = useMemo(() => {
    const baseHa = Math.max(320, topPropagating.reduce((s, h) => s + h.areaHa, 0) || 1840);
    const speed = dominantFront.speedKmh;
    const gust = dominantFront.gustKmh;
    return [0, 2, 4, 6, 8, 10, 12].map((hr) => {
      const sustainedFactor = Math.pow(hr / 12, 1.18) * (0.35 + speed * 0.022);
      const gustFactor = Math.pow(hr / 12, 1.24) * (0.42 + gust * 0.026);
      return {
        hora: hr === 0 ? 'Agora' : `+${hr}h`,
        areaBase: Math.round(baseHa * (1 + sustainedFactor * 0.52)),
        areaRajada: Math.round(baseHa * (1 + gustFactor * 0.65)),
      };
    });
  }, [dominantFront.gustKmh, dominantFront.speedKmh, topPropagating]);

  const scarRecords = useMemo(
    () => [...filtered].sort((a, b) => b.areaHa - a.areaHa).slice(0, 8),
    [filtered],
  );

  const axisColor = resolvedTheme === 'dark' ? '#9FB4A7' : '#6C7D72';
  const gridColor = resolvedTheme === 'dark' ? '#1F3D2B' : '#E5ECE7';
  const tooltipStyle = {
    backgroundColor: resolvedTheme === 'dark' ? '#142B1E' : '#FFFFFF',
    borderColor: resolvedTheme === 'dark' ? '#1F3D2B' : '#DCE5DF',
    borderRadius: 12,
    fontSize: 12,
    color: resolvedTheme === 'dark' ? '#F1F6F3' : '#1A241E',
  };

  const tabs: { id: FireTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'deteccao', label: 'Detecção de Focos', icon: Flame },
    { id: 'trajetoria', label: 'Trajetória e Propagação', icon: Wind },
    { id: 'cicatriz', label: 'Cicatriz de Área Queimada', icon: Layers },
    { id: 'origem', label: 'Origem & Material Combustível', icon: Trees },
  ];

  const leftLabel = comparePhase === 'antes-durante' ? 'Antes · 12 Dez' : 'Durante · 19 Dez';
  const rightLabel = comparePhase === 'antes-durante' ? 'Durante · 19 Dez' : 'Depois · 22 Dez';
  const leftImage = comparePhase === 'antes-durante' ? temporalAntesImg : temporalDuranteImg;
  const rightImage = comparePhase === 'antes-durante' ? temporalDuranteImg : temporalDepoisImg;
  const comparatorMetrics =
    comparePhase === 'antes-durante'
      ? [
          { label: 'Área com fogo ativo', value: '1.865 ha', accent: 'text-[#EF4444]' },
          { label: 'Frente de chama', value: '6,4 km', accent: 'text-[#F59E0B]' },
          { label: 'Pluma de fumaça', value: 'Oeste · 18 km', accent: 'text-[#38BDF8]' },
          { label: 'Vegetação intacta', value: '68,2%', accent: 'text-[#139E46]' },
        ]
      : [
          { label: 'Cicatriz consolidada', value: '2.410 ha', accent: 'text-[#EF4444]' },
          { label: 'Aumento pós-19 Dez', value: '+29,2%', accent: 'text-[#F59E0B]' },
          { label: 'Brasas residuais', value: 'Baixa atividade', accent: 'text-[#38BDF8]' },
          { label: 'Cobertura preservada', value: '59,7%', accent: 'text-[#139E46]' },
        ];

  return (
    <div className="space-y-6 animate-ipam-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Monitor do Fogo
          </h1>
          <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            Gestão completa (CRUD) de focos, vetores de propagação, cicatrizes e material combustível.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportAllCsv}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="h-9 px-3.5 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Novo foco
          </button>
        </div>
      </div>

      {/* Filter & animated KPI strip */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-3 flex flex-col sm:flex-row gap-2.5">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filtrar focos por estado"
            className="flex-1 h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
          >
            {AMAZON_STATES.map((st) => (
              <option key={st} value={st}>
                {st === 'Todos' ? 'Todos os estados' : st}
              </option>
            ))}
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as 'todas' | SeverityLevel)}
            aria-label="Filtrar focos por severidade"
            className="flex-1 h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
          >
            <option value="todas">Todas as severidades</option>
            <option value="critico">Crítico</option>
            <option value="alto">Alto / Atenção</option>
            <option value="moderado">Moderado</option>
            <option value="baixo">Baixo</option>
          </select>
        </div>

        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] px-4 py-3">
            <span className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">Focos</span>
            <p className="text-lg font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              <AnimatedNumber value={filtered.length} />
            </p>
          </div>
          <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] px-4 py-3" style={{ animationDelay: '50ms' }}>
            <span className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">Críticos</span>
            <p className="text-lg font-bold text-[#EF4444]">
              <AnimatedNumber value={criticalCount} />
            </p>
          </div>
          <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] px-4 py-3" style={{ animationDelay: '90ms' }}>
            <span className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">Área total</span>
            <p className="text-lg font-bold text-[#F59E0B]">
              <AnimatedNumber value={totalArea} suffix=" ha" />
            </p>
          </div>
          <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] px-4 py-3" style={{ animationDelay: '130ms' }}>
            <span className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">FRP médio</span>
            <p className="text-lg font-bold text-[#139E46]">
              <AnimatedNumber value={avgFrp} decimals={1} suffix=" MW" />
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#139E46] text-white'
                  : 'bg-white dark:bg-[#142B1E] text-[#4D5E54] dark:text-[#B7C9BE] border border-[#DCE5DF] dark:border-[#1F3D2B] hover:border-[#139E46]/40'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'deteccao' && (
        <section className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Código</th>
                  <th className="py-3 px-4 font-semibold">Município / UF</th>
                  <th className="py-3 px-4 font-semibold">Território</th>
                  <th className="py-3 px-4 font-semibold text-right">FRP (MW)</th>
                  <th className="py-3 px-4 font-semibold text-right">Área (ha)</th>
                  <th className="py-3 px-4 font-semibold">Severidade</th>
                  <th className="py-3 px-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
                {filtered.map((h) => {
                  const meta = SEVERITY_META[h.severity];
                  return (
                    <tr key={h.id} className="hover:bg-[#F4F7F5]/60 dark:hover:bg-[#193525]/50 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-[#4D5E54] dark:text-[#B7C9BE] whitespace-nowrap">
                        {h.code}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#1A241E] dark:text-[#F1F6F3] whitespace-nowrap">
                        {h.municipality} / {h.state}
                      </td>
                      <td className="py-3 px-4 text-[#4D5E54] dark:text-[#B7C9BE] max-w-[220px] truncate">
                        {h.territoryName}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums">
                        {h.frp.toFixed(1)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {h.areaHa.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap font-semibold" style={{ color: meta.color }}>
                        {meta.label}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingSpot(h)}
                            title="Visualizar"
                            aria-label={`Visualizar ${h.code}`}
                            className="p-1.5 rounded-lg text-[#4D5E54] dark:text-[#B7C9BE] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(h)}
                            title="Editar"
                            aria-label={`Editar ${h.code}`}
                            className="p-1.5 rounded-lg text-[#139E46] hover:bg-[#139E46]/12 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadJsonFile(`foco-${h.code.toLowerCase()}.json`, h);
                              pushToast('Download concluído', `${h.code} exportado em JSON.`, 'success');
                            }}
                            title="Baixar JSON"
                            aria-label={`Baixar ${h.code}`}
                            className="p-1.5 rounded-lg text-[#38BDF8] hover:bg-sky-500/12 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(h)}
                            title="Excluir"
                            aria-label={`Excluir ${h.code}`}
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="p-10 text-center text-xs text-[#6C7D72]">
              Nenhum foco encontrado neste filtro.
            </div>
          )}
        </section>
      )}

      {activeTab === 'trajetoria' && (
        <div className="ipam-card-reveal space-y-6">
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            {/* Satellite wind-vector & spread cone canvas */}
            <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    Vetores estimados de propagação (vento em 10m)
                  </h2>
                  <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
                    Projeção direcional de avanço das frentes de fogo nas próximas 6 a 12 horas sobre base orbital
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-bold bg-[#139E46]/12 text-[#139E46] whitespace-nowrap">
                  <span className="h-2 w-2 rounded-full bg-[#139E46]" />
                  {windStatus === 'live' ? 'Ao vivo · Open-Meteo' : 'Contingência local'}
                </span>
              </div>

              <div className="relative rounded-2xl overflow-hidden bg-[#0D2417] border border-[#1F3D2B] h-72 sm:h-80 lg:h-[340px] flex-1">
                <img
                  src={propagacaoSateliteImg}
                  alt="Base orbital da Amazônia para projeção vetorial do vento"
                  className="absolute inset-0 w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-tr from-[#091810]/70 via-transparent to-[#091810]/45" />

                <svg
                  viewBox="0 0 640 300"
                  className="relative z-10 w-full h-full"
                  role="img"
                  aria-label="Mapa vetorial de propagação do fogo com cones de 6h e 12h"
                >
                  <defs>
                    <radialGradient id="fireFrontHot" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#EF4444" stopOpacity="0.92" />
                      <stop offset="48%" stopColor="#F59E0B" stopOpacity="0.52" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="cone12h" x1="100%" y1="50%" x2="0%" y2="50%">
                      <stop offset="0%" stopColor="#EF4444" stopOpacity="0.34" />
                      <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.20" />
                      <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.06" />
                    </linearGradient>
                    <marker id="windArrowHead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#38BDF8" />
                    </marker>
                  </defs>

                  {/* Cartographic graticule */}
                  {[60, 120, 180, 240].map((yPos) => (
                    <line key={`h-${yPos}`} x1="0" y1={yPos} x2="640" y2={yPos} stroke="#5CE08C" strokeOpacity="0.11" strokeDasharray="3 6" />
                  ))}
                  {[128, 256, 384, 512].map((xPos) => (
                    <line key={`v-${xPos}`} x1={xPos} y1="0" x2={xPos} y2="300" stroke="#5CE08C" strokeOpacity="0.11" strokeDasharray="3 6" />
                  ))}

                  {/* Oriented propagation cones (rotated by downwind vector) */}
                  <g transform={`rotate(${((dominantFront.directionDeg + 180 - 270 + 360) % 360) * 0.16 - 10} 410 155)`}>
                    {/* 12h outer expansion cone */}
                    <polygon
                      points="415,155 110,62 96,246"
                      fill="url(#cone12h)"
                      stroke="#F59E0B"
                      strokeDasharray="6 5"
                      strokeWidth="1.6"
                    />
                    {/* 6h high-risk inner cone */}
                    <polygon
                      points="415,155 245,105 238,204"
                      fill="#EF4444"
                      fillOpacity="0.22"
                      stroke="#EF4444"
                      strokeDasharray="4 3"
                      strokeWidth="1.5"
                    />
                    <text x="128" y="88" fill="#FCD34D" fontSize="11" fontWeight="700">
                      Projeção +12h
                    </text>
                    <text x="258" y="122" fill="#FCA5A5" fontSize="10.5" fontWeight="700">
                      Zona crítica +6h
                    </text>
                  </g>

                  {/* Active ignition zones */}
                  <circle cx="412" cy="155" r="54" fill="url(#fireFrontHot)" />
                  <circle cx="348" cy="122" r="36" fill="url(#fireFrontHot)" />
                  <circle cx="322" cy="182" r="32" fill="url(#fireFrontHot)" />
                  <circle cx="412" cy="155" r="5.5" fill="#FFFFFF" stroke="#EF4444" strokeWidth="2.5" />
                  <circle cx="348" cy="122" r="4.5" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
                  <circle cx="322" cy="182" r="4" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />

                  {/* Wind vector arrows across the field */}
                  {[
                    [535, 68, 450, 52],
                    [558, 126, 472, 108],
                    [548, 192, 464, 174],
                    [515, 248, 434, 232],
                    [402, 148, 300, 126],
                    [340, 172, 236, 150],
                    [275, 118, 182, 98],
                    [258, 212, 168, 194],
                  ].map(([x1, y1, x2, y2], idx) => (
                    <line
                      key={idx}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="#38BDF8"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      markerEnd="url(#windArrowHead)"
                      opacity="0.92"
                    />
                  ))}

                  {/* Compass rose */}
                  <g transform="translate(592, 46)">
                    <circle r="22" fill="#091810" fillOpacity="0.72" stroke="#1F3D2B" strokeWidth="1.2" />
                    <text y="-11" textAnchor="middle" fill="#5CE08C" fontSize="9" fontWeight="700">N</text>
                    <text y="16" textAnchor="middle" fill="#9FB4A7" fontSize="8">S</text>
                    <text x="14" y="3" textAnchor="middle" fill="#9FB4A7" fontSize="8">L</text>
                    <text x="-14" y="3" textAnchor="middle" fill="#9FB4A7" fontSize="8">O</text>
                    <line x1="0" y1="7" x2="0" y2="-7" stroke="#5CE08C" strokeWidth="1.6" />
                  </g>
                </svg>

                {/* HUD overlay pills */}
                <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#091810]/85 border border-[#1F3D2B] text-white text-[11px] font-semibold backdrop-blur-sm">
                    Vento predominante: <strong className="text-[#38BDF8]">{dominantFront.directionLabel} ({dominantFront.directionDeg}°)</strong> · {dominantFront.speedKmh} km/h
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#091810]/85 border border-[#1F3D2B] text-[#FCD34D] text-[11px] font-semibold backdrop-blur-sm">
                    Rajada máx.: {dominantFront.gustKmh} km/h
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/95">
                  <div className="flex flex-wrap items-center gap-3 px-3 py-1.5 rounded-lg bg-[#091810]/82 border border-[#1F3D2B]">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />Foco / +6h</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />Expansão +12h</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3.5 bg-[#38BDF8]" />Vetor 10m</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#091810]/82 border border-[#1F3D2B] font-mono text-[10px] text-[#5CE08C]">
                    Taxa est.: {dominantFront.spreadRateMMin} m/min
                  </span>
                </div>
              </div>
            </div>

            {/* Right column: live wind speed ranking */}
            <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    <Compass className="h-4 w-4 text-[#139E46]" />
                    Velocidade do vento nas frentes
                  </div>
                  <span className="text-[10px] font-semibold text-[#6C7D72] dark:text-[#9FB4A7]">
                    {windStatus === 'live' ? '10m · Tempo real' : 'Referência'}
                  </span>
                </div>
                <div className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
                  {windFronts.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                          {item.name} / {item.state}
                        </p>
                        <p className="text-[#6C7D72] dark:text-[#9FB4A7]">
                          Direção {item.directionLabel} ({item.directionDeg}°) · {item.spreadRateMMin} m/min
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="block font-bold tabular-nums text-[#0284C7] dark:text-[#38BDF8]">
                          {item.speedKmh} km/h
                        </span>
                        <span className="block text-[10px] tabular-nums text-[#F59E0B] font-semibold">
                          raj. {item.gustKmh} km/h
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] px-3.5 py-2.5 text-[11px] text-[#4D5E54] dark:text-[#B7C9BE]">
                Rajadas acima de <strong className="text-[#EF4444]">30 km/h</strong> aceleram fagulhamento à frente da linha de fogo e elevam o risco de transposição de aceiros.
              </div>
            </div>
          </section>

          {/* Two Recharts analytical visualizations for propagation */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6">
              <h3 className="text-sm sm:text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Projeção de expansão da área afetada (0h → +12h)
              </h3>
              <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] mb-4">
                Comparativo entre vento sustentado e cenário com rajadas contínuas (ha)
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={expansionProjectionData} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="areaBaseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#139E46" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#139E46" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="areaRajadaFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="hora" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area
                      type="monotone"
                      dataKey="areaRajada"
                      name="Cenário rajada (ha)"
                      stroke="#EF4444"
                      strokeWidth={2}
                      fill="url(#areaRajadaFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="areaBase"
                      name="Vento médio (ha)"
                      stroke="#139E46"
                      strokeWidth={2}
                      fill="url(#areaBaseFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6">
              <h3 className="text-sm sm:text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Vento sustentado vs. Rajada por frente (km/h)
              </h3>
              <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] mb-4">
                Intensidade atmosférica a 10m nas 6 frentes/estações mais expostas
              </p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={windFronts} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="shortLabel" tick={{ fill: axisColor, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="speedKmh" name="Vento (km/h)" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="gustKmh" name="Rajada (km/h)" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Operational projection table */}
          <section className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE5DF] dark:border-[#1F3D2B]">
              <h3 className="text-sm sm:text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Matriz operacional de projeção (+6h e +12h)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Frente / Estação</th>
                    <th className="py-3 px-4 font-semibold">Direção</th>
                    <th className="py-3 px-4 font-semibold text-right">Vento / Rajada</th>
                    <th className="py-3 px-4 font-semibold text-right">Taxa est.</th>
                    <th className="py-3 px-4 font-semibold text-right">Projeção +6h</th>
                    <th className="py-3 px-4 font-semibold text-right">Projeção +12h</th>
                    <th className="py-3 px-4 font-semibold text-center">Risco</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
                  {windFronts.map((row) => (
                    <tr key={row.id} className="hover:bg-[#F4F7F5]/60 dark:hover:bg-[#193525]/50">
                      <td className="py-3 px-4 font-semibold text-[#1A241E] dark:text-[#F1F6F3] whitespace-nowrap">
                        {row.name} / {row.state}
                      </td>
                      <td className="py-3 px-4 text-[#4D5E54] dark:text-[#B7C9BE] whitespace-nowrap">
                        {row.directionLabel} ({row.directionDeg}°)
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                        {row.speedKmh} / <strong className="text-[#F59E0B]">{row.gustKmh} km/h</strong>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {row.spreadRateMMin} m/min
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {row.area6hHa.toLocaleString('pt-BR')} ha
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold text-[#EF4444]">
                        {row.area12hHa.toLocaleString('pt-BR')} ha
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                          style={{
                            color: row.riskColor,
                            backgroundColor: `${row.riskColor}1F`,
                          }}
                        >
                          {row.riskLabel}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {activeTab === 'cicatriz' && (
        <section className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5">
          <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-4">
            Maiores cicatrizes de área queimada monitoradas
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scarRecords.map((item) => {
              const pct = Math.min(100, Math.round((item.areaHa / Math.max(totalArea * 0.4, 1000)) * 100));
              return (
                <div key={item.id} className="space-y-2 pb-3 border-b border-[#DCE5DF] dark:border-[#1F3D2B]">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                      {item.territoryName}
                    </span>
                    <span className="font-bold tabular-nums text-[#EF4444] shrink-0">
                      {item.areaHa.toLocaleString('pt-BR')} ha
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#ECF2EE] dark:bg-[#0D2417] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: SEVERITY_META[item.severity].color }}
                    />
                  </div>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                    {item.municipality}/{item.state} · {item.category} · {item.fuelType}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'origem' && (
        <section className="ipam-card-reveal grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-4">
              Área queimada por material combustível (ha)
            </h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fuelData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="ha" name="Área (ha)" radius={[6, 6, 0, 0]} isAnimationActive>
                    {fuelData.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? '#EF4444' : i === 1 ? '#F59E0B' : '#2E6B3E'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Classificação de origem provável
            </h2>
            {originSummary.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1A241E] dark:text-[#F1F6F3]">{row.label}</span>
                  <span className="font-bold tabular-nums" style={{ color: row.color }}>
                    {row.pct}% ({row.count})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#ECF2EE] dark:bg-[#0D2417] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Temporal comparison slider */}
      <section className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Comparador temporal: Antes / Durante / Depois
            </h2>
            <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
              Arraste o controle deslizante para comparar a evolução da cicatriz na Gleba Triunfo do Xingu (PA)
            </p>
          </div>
          <div className="flex items-center p-0.5 rounded-xl bg-[#ECF2EE] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]">
            <button
              type="button"
              onClick={() => setComparePhase('antes-durante')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                comparePhase === 'antes-durante'
                  ? 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-white'
                  : 'text-[#4D5E54] dark:text-[#9FB4A7]'
              }`}
            >
              Antes / Durante
            </button>
            <button
              type="button"
              onClick={() => setComparePhase('durante-depois')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                comparePhase === 'durante-depois'
                  ? 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-white'
                  : 'text-[#4D5E54] dark:text-[#9FB4A7]'
              }`}
            >
              Durante / Depois
            </button>
          </div>
        </div>

        <div className="relative h-72 sm:h-96 lg:h-[420px] w-full rounded-2xl overflow-hidden border border-[#DCE5DF] dark:border-[#1F3D2B] select-none bg-[#0D2417]">
          {/* Right (newer) satellite image */}
          <img
            src={rightImage}
            alt={`Imagem de satélite ${rightLabel} na Gleba Triunfo do Xingu`}
            draggable={false}
            className="absolute inset-0 w-full h-full object-cover"
          />

          {/* Left (earlier) clipped satellite image */}
          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}>
            <img
              src={leftImage}
              alt={`Imagem de satélite ${leftLabel} na Gleba Triunfo do Xingu`}
              draggable={false}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.65)] pointer-events-none" style={{ left: `${sliderPos}%` }}>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-10 w-10 rounded-full bg-white text-[#0D2417] shadow-xl border border-[#DCE5DF] flex items-center justify-center font-bold text-sm">
              ⇆
            </div>
          </div>

          <span className="absolute top-3 left-3 px-3 py-1.5 rounded-lg bg-[#091810]/85 border border-white/15 text-white text-xs font-semibold backdrop-blur-sm">
            {leftLabel}
          </span>
          <span className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#091810]/85 border border-white/15 text-white text-xs font-semibold backdrop-blur-sm">
            {rightLabel}
          </span>
          <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-[#091810]/78 text-[#C2D4C9] text-[10px] font-mono backdrop-blur-sm">
            Gleba Triunfo do Xingu · PA (-6.64°, -51.99°)
          </span>

          <input
            type="range"
            min={5}
            max={95}
            value={sliderPos}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            aria-label="Comparador temporal antes, durante e depois"
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {comparatorMetrics.map((m) => (
            <div
              key={m.label}
              className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] px-3.5 py-2.5"
            >
              <span className="block text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">{m.label}</span>
              <strong className={`text-sm sm:text-base font-bold tabular-nums ${m.accent}`}>
                {m.value}
              </strong>
            </div>
          ))}
        </div>
      </section>

      {/* View hotspot modal */}
      {viewingSpot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setViewingSpot(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-4 animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-mono text-[#6C7D72]">{viewingSpot.code} · {viewingSpot.sensor}</p>
                <h3 className="text-lg font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  {viewingSpot.municipality}, {viewingSpot.state}
                </h3>
                <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE]">{viewingSpot.territoryName}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingSpot(null)}
                className="p-1 rounded-lg text-[#6C7D72] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
              <div><span className="text-[#6C7D72] block">Categoria</span><strong>{viewingSpot.category}</strong></div>
              <div><span className="text-[#6C7D72] block">Severidade</span><strong style={{ color: SEVERITY_META[viewingSpot.severity].color }}>{SEVERITY_META[viewingSpot.severity].label}</strong></div>
              <div><span className="text-[#6C7D72] block">FRP</span><strong className="tabular-nums">{viewingSpot.frp.toFixed(1)} MW</strong></div>
              <div><span className="text-[#6C7D72] block">Área estimada</span><strong className="tabular-nums">{viewingSpot.areaHa.toLocaleString('pt-BR')} ha</strong></div>
              <div><span className="text-[#6C7D72] block">Combustível</span><strong>{viewingSpot.fuelType}</strong></div>
              <div><span className="text-[#6C7D72] block">Brigada</span><strong>{viewingSpot.brigadeAssigned ? 'Alocada em campo' : 'Pendente'}</strong></div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  downloadJsonFile(`foco-${viewingSpot.code.toLowerCase()}.json`, viewingSpot);
                  pushToast('JSON baixado', viewingSpot.code, 'success');
                }}
                className="h-9 px-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-semibold cursor-pointer"
              >
                Baixar JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  const s = viewingSpot;
                  setViewingSpot(null);
                  applyFilterAndOpenMap({ state: s.state, municipality: s.municipality, period: '7d' });
                }}
                className="h-9 px-3.5 rounded-xl bg-[#139E46] text-white text-xs font-semibold cursor-pointer"
              >
                Abrir no mapa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit modal */}
      {isCreating && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setIsCreating(false)}
        >
          <form
            onSubmit={handleSaveForm}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-4 animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                {editingSpot ? `Editar foco ${editingSpot.code}` : 'Registrar novo foco de calor'}
              </h3>
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="p-1 rounded-lg text-[#6C7D72] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={formState.code}
                onChange={(e) => setFormState((p) => ({ ...p, code: e.target.value }))}
                placeholder="Código"
                required
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={formState.state}
                onChange={(e) => setFormState((p) => ({ ...p, state: e.target.value }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                {AMAZON_STATES.filter((s) => s !== 'Todos').map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={formState.municipality}
                onChange={(e) => setFormState((p) => ({ ...p, municipality: e.target.value }))}
                placeholder="Município"
                required
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={formState.category}
                onChange={(e) => setFormState((p) => ({ ...p, category: e.target.value as Exclude<LandCategory, 'Todas'> }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                {LAND_CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="text"
                value={formState.territoryName}
                onChange={(e) => setFormState((p) => ({ ...p, territoryName: e.target.value }))}
                placeholder="Nome do território / gleba"
                required
                className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="number"
                value={formState.frp}
                onChange={(e) => setFormState((p) => ({ ...p, frp: Number(e.target.value) }))}
                placeholder="FRP (MW)"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="number"
                value={formState.areaHa}
                onChange={(e) => setFormState((p) => ({ ...p, areaHa: Number(e.target.value) }))}
                placeholder="Área estimada (ha)"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={formState.severity}
                onChange={(e) => setFormState((p) => ({ ...p, severity: e.target.value as SeverityLevel }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                <option value="critico">Crítico</option>
                <option value="alto">Alto / Atenção</option>
                <option value="moderado">Moderado</option>
                <option value="baixo">Baixo</option>
              </select>
              <label className="flex items-center gap-2 px-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.brigadeAssigned}
                  onChange={(e) => setFormState((p) => ({ ...p, brigadeAssigned: e.target.checked }))}
                  className="accent-[#139E46] h-4 w-4 rounded"
                />
                Brigada alocada
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreating(false)}
                className="h-9 px-4 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                {editingSpot ? 'Salvar alterações' : 'Adicionar foco'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Excluir registro de foco"
        description="Esta ação removerá o foco selecionado da visualização local, gráficos e estatísticas."
        itemLabel={deleteTarget ? `${deleteTarget.code} — ${deleteTarget.municipality}/${deleteTarget.state}` : undefined}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteHotspot(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

export default FireMonitorModule;
