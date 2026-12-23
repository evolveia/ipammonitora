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
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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

  const scarRecords = useMemo(
    () => [...filtered].sort((a, b) => b.areaHa - a.areaHa).slice(0, 8),
    [filtered],
  );

  const axisColor = resolvedTheme === 'dark' ? '#849B8D' : '#6C7D72';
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
        <section className="ipam-card-reveal grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Vetores estimados de propagação (vento em 10m)
            </h2>
            <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] mb-4">
              Projeção direcional de avanço das frentes de fogo nas próximas 6 a 12 horas
            </p>
            <div className="relative rounded-2xl overflow-hidden bg-[#0D2417] border border-[#1F3D2B] h-72">
              <svg viewBox="0 0 640 280" className="w-full h-full" role="img" aria-label="Mapa vetorial de propagação do fogo">
                <defs>
                  <radialGradient id="fireFront" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#EF4444" stopOpacity="0.85" />
                    <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <path d="M0 70 Q180 40 340 85 T640 60" stroke="#1F3D2B" strokeWidth="1.5" fill="none" />
                <path d="M0 140 Q210 110 380 155 T640 130" stroke="#1F3D2B" strokeWidth="1.5" fill="none" />
                <path d="M0 210 Q190 185 370 225 T640 198" stroke="#1F3D2B" strokeWidth="1.5" fill="none" />
                <circle cx="380" cy="142" r="56" fill="url(#fireFront)" />
                <circle cx="305" cy="112" r="38" fill="url(#fireFront)" />
                <circle cx="240" cy="162" r="32" fill="url(#fireFront)" />
                <polygon points="380,142 155,78 140,185" fill="#F59E0B" fillOpacity="0.16" stroke="#F59E0B" strokeDasharray="5 5" strokeWidth="1.5" />
                {[
                  [460, 90, 390, 72],
                  [490, 145, 410, 125],
                  [445, 202, 365, 182],
                  [350, 138, 255, 114],
                  [290, 152, 195, 128],
                ].map(([x1, y1, x2, y2], idx) => (
                  <g key={idx} stroke="#38BDF8" strokeWidth="2">
                    <line x1={x1} y1={y1} x2={x2} y2={y2} />
                    <circle cx={x2} cy={y2} r="3" fill="#38BDF8" />
                  </g>
                ))}
                <text x="20" y="30" fill="#B7C9BE" fontSize="12" fontWeight="600">
                  Vento predominante: Oeste / ONO · {topPropagating[0]?.windSpeedKmh || 22} km/h
                </text>
              </svg>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              <Compass className="h-4 w-4 text-[#139E46]" />
              Velocidade do vento nas frentes
            </div>
            <div className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
              {topPropagating.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                      {item.municipality} / {item.state}
                    </p>
                    <p className="text-[#6C7D72] dark:text-[#9FB4A7]">
                      Direção {item.windDirectionLabel} ({item.windDirectionDeg}°)
                    </p>
                  </div>
                  <span className="font-bold tabular-nums text-[#38BDF8] shrink-0">
                    {item.windSpeedKmh} km/h
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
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

        <div className="relative h-64 sm:h-72 w-full rounded-2xl overflow-hidden border border-[#DCE5DF] dark:border-[#1F3D2B] select-none">
          <svg viewBox="0 0 900 320" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 w-full h-full">
            <rect width="900" height="320" fill={comparePhase === 'antes-durante' ? '#243B29' : '#2C2A27'} />
            <path d="M0 180 Q220 140 450 185 T900 155 L900 320 L0 320Z" fill={comparePhase === 'antes-durante' ? '#1E3323' : '#1F1E1B'} />
            {comparePhase === 'antes-durante' ? (
              <>
                <ellipse cx="470" cy="175" rx="220" ry="86" fill="#47281A" opacity="0.9" />
                <ellipse cx="430" cy="170" rx="140" ry="54" fill="#F59E0B" opacity="0.55" />
                <ellipse cx="405" cy="168" rx="68" ry="28" fill="#EF4444" opacity="0.88" />
                <path d="M350 140 Q250 100 140 120 Q230 155 340 175Z" fill="#CBD5E1" opacity="0.28" />
              </>
            ) : (
              <>
                <ellipse cx="465" cy="172" rx="275" ry="102" fill="#181817" opacity="0.95" />
                <ellipse cx="470" cy="175" rx="215" ry="74" fill="#3E3A36" opacity="0.85" />
                <circle cx="385" cy="148" r="14" fill="#EF4444" opacity="0.7" />
              </>
            )}
          </svg>

          <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}>
            <svg viewBox="0 0 900 320" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
              <rect width="900" height="320" fill={comparePhase === 'antes-durante' ? '#174A2B' : '#243B29'} />
              <path d="M0 175 Q210 130 450 180 T900 150 L900 320 L0 320Z" fill={comparePhase === 'antes-durante' ? '#123A22' : '#1E3323'} />
              {comparePhase === 'antes-durante' ? (
                <>
                  <circle cx="230" cy="145" r="34" fill="#2E6B3E" opacity="0.7" />
                  <circle cx="510" cy="130" r="42" fill="#2E6B3E" opacity="0.65" />
                  <circle cx="670" cy="175" r="38" fill="#139E46" opacity="0.35" />
                </>
              ) : (
                <>
                  <ellipse cx="470" cy="175" rx="220" ry="86" fill="#47281A" opacity="0.9" />
                  <ellipse cx="430" cy="170" rx="140" ry="54" fill="#F59E0B" opacity="0.55" />
                  <ellipse cx="405" cy="168" rx="68" ry="28" fill="#EF4444" opacity="0.88" />
                </>
              )}
            </svg>
          </div>

          <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg pointer-events-none" style={{ left: `${sliderPos}%` }}>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-9 w-9 rounded-full bg-white text-[#0D2417] shadow-lg flex items-center justify-center font-bold text-xs">
              ⇆
            </div>
          </div>

          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#0D2417]/85 text-white text-[11px] font-semibold">
            {leftLabel}
          </span>
          <span className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#0D2417]/85 text-white text-[11px] font-semibold">
            {rightLabel}
          </span>

          <input
            type="range"
            min={5}
            max={95}
            value={sliderPos}
            onChange={(e) => setSliderPos(Number(e.target.value))}
            aria-label="Comparador temporal antes e depois"
            className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
          />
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
