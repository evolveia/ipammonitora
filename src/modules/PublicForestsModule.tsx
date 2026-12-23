import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  Lock,
  MapPin,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { useApp } from '../contexts/AppContext';
import { ROLE_LABELS, SEVERITY_META } from '../services/amazonData';
import { downloadCsvFile, downloadJsonFile } from '../services/pdfReportService';
import type { PublicForestRecord, SeverityLevel } from '../types';

type ForestTab = 'glebas' | 'cruzamento' | 'graficos';

export const PublicForestsModule: React.FC = () => {
  const {
    user,
    publicForests,
    addPublicForest,
    updatePublicForest,
    deletePublicForest,
    applyFilterAndOpenMap,
    setActiveModule,
    resolvedTheme,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<ForestTab>('glebas');
  const [stateFilter, setStateFilter] = useState('Todos');
  const [anmOnly, setAnmOnly] = useState(false);
  const [selected, setSelected] = useState<PublicForestRecord | null>(publicForests[0] || null);
  const [editing, setEditing] = useState<PublicForestRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PublicForestRecord | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    state: 'PA',
    municipality: '',
    areaHa: 185000,
    cleaningStatus: 'Em revisão' as PublicForestRecord['cleaningStatus'],
    anmStatus: 'Requerimento ativo' as PublicForestRecord['anmStatus'],
    carBeforeFire: 8,
    carAfterFire: 19,
    activeFires: 5,
    burnedAreaHa: 720,
    riskLevel: 'alto' as SeverityLevel,
  });

  const isRestricted = user?.role === 'publico';

  const records = useMemo(() => {
    return publicForests.filter((fp) => {
      if (stateFilter !== 'Todos' && fp.state !== stateFilter) return false;
      if (anmOnly && fp.anmStatus === 'Sem registro') return false;
      return true;
    });
  }, [publicForests, stateFilter, anmOnly]);

  const totalArea = useMemo(() => records.reduce((s, r) => s + r.areaHa, 0), [records]);
  const totalFires = useMemo(() => records.reduce((s, r) => s + r.activeFires, 0), [records]);
  const withAnm = useMemo(() => records.filter((r) => r.anmStatus !== 'Sem registro').length, [records]);

  const openCreate = () => {
    setForm({
      name: '',
      code: `CNFP-PA-${Math.floor(1000 + Math.random() * 8999)}`,
      state: 'PA',
      municipality: '',
      areaHa: 185000,
      cleaningStatus: 'Em revisão',
      anmStatus: 'Requerimento ativo',
      carBeforeFire: 8,
      carAfterFire: 19,
      activeFires: 5,
      burnedAreaHa: 720,
      riskLevel: 'alto',
    });
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (fp: PublicForestRecord) => {
    setForm({
      name: fp.name,
      code: fp.code,
      state: fp.state,
      municipality: fp.municipality,
      areaHa: fp.areaHa,
      cleaningStatus: fp.cleaningStatus,
      anmStatus: fp.anmStatus,
      carBeforeFire: fp.carBeforeFire,
      carAfterFire: fp.carAfterFire,
      activeFires: fp.activeFires,
      burnedAreaHa: fp.burnedAreaHa,
      riskLevel: fp.riskLevel,
    });
    setEditing(fp);
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.municipality.trim()) return;

    if (editing) {
      updatePublicForest(editing.id, {
        ...form,
        areaHa: Number(form.areaHa),
        carBeforeFire: Number(form.carBeforeFire),
        carAfterFire: Number(form.carAfterFire),
        activeFires: Number(form.activeFires),
        burnedAreaHa: Number(form.burnedAreaHa),
      });
    } else {
      addPublicForest({
        ...form,
        areaHa: Number(form.areaHa),
        carBeforeFire: Number(form.carBeforeFire),
        carAfterFire: Number(form.carAfterFire),
        activeFires: Number(form.activeFires),
        burnedAreaHa: Number(form.burnedAreaHa),
        deforestationTrend: 'Moderada',
        participatoryNote: 'Registro inserido pela equipe técnica para acompanhamento cadastral.',
        internalBaseRef: `BASE-INT-${Date.now().toString().slice(-4)}`,
        lat: -6.4 + (Math.random() - 0.5) * 3,
        lng: -56 + (Math.random() - 0.5) * 7,
      });
    }
    setFormOpen(false);
    setEditing(null);
  };

  const handleExportCsv = () => {
    const header = 'Codigo,Nome,Estado,Municipio,Area_ha,Limpeza,ANM,CAR_Antes,CAR_Depois,Focos\n';
    const rows = records
      .map(
        (f) =>
          `${f.code},"${f.name}",${f.state},"${f.municipality}",${f.areaHa},"${f.cleaningStatus}","${f.anmStatus}",${f.carBeforeFire},${f.carAfterFire},${f.activeFires}`,
      )
      .join('\n');
    downloadCsvFile(`ipam-florestas-publicas-${stateFilter.toLowerCase()}.csv`, header + rows);
    pushToast('CSV exportado', `${records.length} glebas salvas.`, 'success');
  };

  const axisColor = resolvedTheme === 'dark' ? '#849B8D' : '#6C7D72';
  const gridColor = resolvedTheme === 'dark' ? '#1F3D2B' : '#E5ECE7';
  const tooltipStyle = {
    backgroundColor: resolvedTheme === 'dark' ? '#142B1E' : '#FFFFFF',
    borderColor: resolvedTheme === 'dark' ? '#1F3D2B' : '#DCE5DF',
    borderRadius: 12,
    fontSize: 12,
    color: resolvedTheme === 'dark' ? '#F1F6F3' : '#1A241E',
  };

  return (
    <div className="space-y-6 animate-ipam-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Florestas Públicas Não Destinadas
          </h1>
          <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            Limpeza cadastral, cruzamento MapBiomas Mineração/ANM, CAR antes e depois do fogo com CRUD controlado por RBAC.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            aria-label="Filtrar por estado"
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
          >
            {['Todos', 'PA', 'AM', 'RR', 'MT'].map((st) => (
              <option key={st} value={st}>
                {st === 'Todos' ? 'Estado: Todos' : st}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAnmOnly((v) => !v)}
            className={`h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer whitespace-nowrap ${
              anmOnly
                ? 'bg-[#139E46] text-white border-[#139E46]'
                : 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-[#F1F6F3] border-[#DCE5DF] dark:border-[#1F3D2B]'
            }`}
          >
            Com ANM
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          {!isRestricted && (
            <button
              type="button"
              onClick={openCreate}
              className="h-9 px-3.5 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Nova gleba
            </button>
          )}
        </div>
      </div>

      {/* RBAC Restricted Banner */}
      {isRestricted && (
        <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Acesso restrito para perfil {ROLE_LABELS.publico}
              </h2>
              <p className="mt-0.5 text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
                Mapeamento participativo, edição e exclusão de registros cadastrais exigem perfil Pesquisador IPAM ou Gestor Estadual.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('profile')}
            className="h-9 px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            Ver nível de acesso
          </button>
        </div>
      )}

      {/* Animated summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5">
          <p className="text-xs font-medium text-[#4D5E54] dark:text-[#B7C9BE]">Área monitorada (recorte)</p>
          <p className="mt-2 text-2xl font-bold text-[#1A241E] dark:text-[#F1F6F3]">
            <AnimatedNumber value={totalArea} suffix=" ha" />
          </p>
        </div>
        <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5" style={{ animationDelay: '60ms' }}>
          <p className="text-xs font-medium text-[#4D5E54] dark:text-[#B7C9BE]">Focos ativos em FPND</p>
          <p className="mt-2 text-2xl font-bold text-[#EF4444]">
            <AnimatedNumber value={totalFires} />
          </p>
        </div>
        <div className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5" style={{ animationDelay: '120ms' }}>
          <p className="text-xs font-medium text-[#4D5E54] dark:text-[#B7C9BE]">Glebas com registro ANM</p>
          <p className="mt-2 text-2xl font-bold text-[#F59E0B]">
            <AnimatedNumber value={withAnm} /> / {records.length}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'glebas', label: 'Glebas Cadastradas' },
            { id: 'cruzamento', label: 'Cruzamento ANM & CAR' },
            { id: 'graficos', label: 'Gráficos Comparativos' },
          ] as { id: ForestTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id
                ? 'bg-[#139E46] text-white'
                : 'bg-white dark:bg-[#142B1E] text-[#4D5E54] dark:text-[#B7C9BE] border border-[#DCE5DF] dark:border-[#1F3D2B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'glebas' && (
        <div className="ipam-card-reveal grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Floresta Pública</th>
                    <th className="py-3 px-4 font-semibold">Limpeza</th>
                    <th className="py-3 px-4 font-semibold">ANM</th>
                    <th className="py-3 px-4 font-semibold text-right">Focos</th>
                    <th className="py-3 px-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
                  {records.map((fp) => {
                    const isSel = selected?.id === fp.id;
                    return (
                      <tr
                        key={fp.id}
                        onClick={() => setSelected(fp)}
                        className={`cursor-pointer transition-colors ${
                          isSel ? 'bg-[#139E46]/8' : 'hover:bg-[#F4F7F5]/60 dark:hover:bg-[#193525]/50'
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3]">{fp.name}</p>
                          <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
                            {fp.municipality}/{fp.state} · {fp.areaHa.toLocaleString('pt-BR')} ha
                          </p>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#4D5E54] dark:text-[#B7C9BE]">
                          {fp.cleaningStatus}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[#1A241E] dark:text-[#F1F6F3]">
                          {fp.anmStatus}
                        </td>
                        <td
                          className="py-3.5 px-4 text-right tabular-nums font-bold"
                          style={{ color: SEVERITY_META[fp.riskLevel].color }}
                        >
                          {fp.activeFires}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelected(fp)}
                              title="Visualizar"
                              className="p-1.5 rounded-lg text-[#4D5E54] dark:text-[#B7C9BE] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {!isRestricted && (
                              <button
                                type="button"
                                onClick={() => openEdit(fp)}
                                title="Editar"
                                className="p-1.5 rounded-lg text-[#139E46] hover:bg-[#139E46]/12 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                downloadJsonFile(`${fp.code.toLowerCase()}.json`, fp);
                                pushToast('Download concluído', `${fp.code} exportado em JSON.`, 'success');
                              }}
                              title="Download JSON"
                              className="p-1.5 rounded-lg text-[#38BDF8] hover:bg-sky-500/12 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </button>
                            {!isRestricted && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(fp)}
                                title="Excluir"
                                className="p-1.5 rounded-lg text-[#EF4444] hover:bg-red-500/12 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-4">
            {selected ? (
              <>
                <div>
                  <p className="text-[11px] font-mono text-[#6C7D72] dark:text-[#9FB4A7]">{selected.code}</p>
                  <h3 className="mt-0.5 text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">{selected.name}</h3>
                  <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
                    {selected.municipality}, {selected.state} · CAR {selected.carBeforeFire} → {selected.carAfterFire}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
                  <div className="flex items-center gap-1.5 text-xs font-bold mb-2">
                    {isRestricted ? (
                      <ShieldAlert className="h-4 w-4 text-amber-500" />
                    ) : (
                      <ShieldCheck className="h-4 w-4 text-[#139E46]" />
                    )}
                    Mapeamento participativo e base interna
                  </div>

                  {isRestricted ? (
                    <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-dashed border-[#DCE5DF] dark:border-[#1F3D2B] p-4 text-xs text-[#6C7D72] flex items-center gap-2.5">
                      <Lock className="h-4 w-4 shrink-0" />
                      Conteúdo reservado a pesquisadores e gestores autorizados.
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] p-3.5 text-xs space-y-2">
                      <p className="leading-relaxed">{selected.participatoryNote}</p>
                      <p className="font-mono text-[11px] text-[#6C7D72]">Ref.: {selected.internalBaseRef}</p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    applyFilterAndOpenMap({
                      state: selected.state,
                      municipality: selected.municipality,
                      category: 'Florestas Públicas',
                      period: '7d',
                    })
                  }
                  className="w-full h-10 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Abrir gleba no Mapa
                </button>
              </>
            ) : null}
          </aside>
        </div>
      )}

      {tab === 'cruzamento' && (
        <section className="ipam-card-reveal grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((fp) => {
            const growth = fp.carAfterFire - fp.carBeforeFire;
            return (
              <div
                key={fp.id}
                className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-3"
              >
                <div>
                  <p className="font-mono text-[11px] text-[#6C7D72]">{fp.code}</p>
                  <h3 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">{fp.name}</h3>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] p-2.5">
                    <span className="text-[10px] text-[#6C7D72] block">CAR antes</span>
                    <strong className="tabular-nums text-sm">{fp.carBeforeFire}</strong>
                  </div>
                  <div className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] p-2.5">
                    <span className="text-[10px] text-[#6C7D72] block">CAR pós-fogo</span>
                    <strong className="tabular-nums text-sm text-[#EF4444]">{fp.carAfterFire} (+{growth})</strong>
                  </div>
                </div>
                <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
                  Mineração/ANM: <strong className="text-[#1A241E] dark:text-white">{fp.anmStatus}</strong>
                </p>
              </div>
            );
          })}
        </section>
      )}

      {tab === 'graficos' && (
        <section className="ipam-card-reveal rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-6">
          <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-1">
            Comparativo de CAR antes e depois do fogo por gleba
          </h2>
          <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] mb-4">
            Aumento súbito de registros indica possível apropriação pós-distúrbio
          </p>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={records.map((r) => ({ name: r.municipality, antes: r.carBeforeFire, depois: r.carAfterFire }))}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="antes" name="CAR antes do fogo" fill="#2E6B3E" radius={[6, 6, 0, 0]} isAnimationActive />
                <Bar dataKey="depois" name="CAR pós-fogo" fill="#EF4444" radius={[6, 6, 0, 0]} isAnimationActive />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Create / Edit modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-4 animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                {editing ? `Editar ${editing.code}` : 'Cadastrar nova gleba FPND'}
              </h3>
              <button type="button" onClick={() => setFormOpen(false)} className="p-1 text-[#6C7D72] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Nome da gleba"
                required
                className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="Código CNFP"
                required
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                {['PA', 'AM', 'MT', 'RO', 'RR', 'AC'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input
                type="text"
                value={form.municipality}
                onChange={(e) => setForm((p) => ({ ...p, municipality: e.target.value }))}
                placeholder="Município"
                required
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="number"
                value={form.areaHa}
                onChange={(e) => setForm((p) => ({ ...p, areaHa: Number(e.target.value) }))}
                placeholder="Área (ha)"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={form.anmStatus}
                onChange={(e) => setForm((p) => ({ ...p, anmStatus: e.target.value as PublicForestRecord['anmStatus'] }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                <option value="Requerimento ativo">Requerimento ativo</option>
                <option value="Pesquisa autorizada">Pesquisa autorizada</option>
                <option value="Garimpo detectado">Garimpo detectado</option>
                <option value="Sem registro">Sem registro</option>
              </select>
              <input
                type="number"
                value={form.activeFires}
                onChange={(e) => setForm((p) => ({ ...p, activeFires: Number(e.target.value) }))}
                placeholder="Focos ativos"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="number"
                value={form.carBeforeFire}
                onChange={(e) => setForm((p) => ({ ...p, carBeforeFire: Number(e.target.value) }))}
                placeholder="CAR antes"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <input
                type="number"
                value={form.carAfterFire}
                onChange={(e) => setForm((p) => ({ ...p, carAfterFire: Number(e.target.value) }))}
                placeholder="CAR pós-fogo"
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-9 px-4 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                {editing ? 'Salvar' : 'Cadastrar'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Excluir gleba de Floresta Pública"
        description="Tem certeza de que deseja remover este registro cadastral da plataforma?"
        itemLabel={deleteTarget ? `${deleteTarget.code} — ${deleteTarget.name}` : undefined}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deletePublicForest(deleteTarget.id);
            if (selected?.id === deleteTarget.id) setSelected(null);
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

export default PublicForestsModule;
