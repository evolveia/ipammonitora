import React, { useRef, useState } from 'react';
import {
  CalendarClock,
  Download,
  FileText,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  Printer,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { IpamLogo } from '../components/IpamLogo';
import { useApp } from '../contexts/AppContext';
import {
  AIR_QUALITY_STATIONS,
  AMAZON_STATES,
  ROLE_LABELS,
  STATE_NAMES,
} from '../services/amazonData';
import { COPILOT_SUGGESTIONS, generateCopilotResponse } from '../services/copilotEngine';
import { exportExecutivePdf } from '../services/pdfReportService';
import type {
  CopilotMessage,
  GeneratedReport,
  ReportFrequency,
  ReportSchedule,
  ReportSections,
  TimeRange,
} from '../types';

const FREQ_LABELS: Record<ReportFrequency, string> = {
  diario: 'Diário',
  semanal: 'Semanal',
  mensal: 'Mensal',
  sob_demanda: 'Sob demanda',
};

export const CopilotBulletinsModule: React.FC = () => {
  const {
    user,
    hotspots,
    publicForests,
    applyFilterAndOpenMap,
    addAuditEntry,
    pushToast,
    reportSchedules,
    generatedReports,
    addReportSchedule,
    updateReportSchedule,
    toggleReportSchedule,
    deleteReportSchedule,
    runReportScheduleNow,
    recordGeneratedReport,
    deleteGeneratedReport,
    liveAirStations,
  } = useApp();

  const [subTab, setSubTab] = useState<'scheduler' | 'bulletin' | 'copilot'>('scheduler');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'cp-welcome',
      role: 'assistant',
      timestamp: 'Agora',
      content:
        'Olá! Sou o Copiloto Territorial do IPAM Monitora. Posso cruzar rapidamente os dados ativos de fogo, qualidade do ar, ANM, CAR e Florestas Públicas — e aplicar o recorte diretamente no mapa.',
      recommendations: [
        'Pergunte sobre florestas públicas no Pará com requerimento da ANM ativa.',
        'Use a aba "Relatórios PDF & Agendamento" para automatizar e baixar resumos customizados.',
      ],
    },
  ]);

  // Custom bulletin state
  const [bulletinTitle, setBulletinTitle] = useState('Boletim Executivo — Sala de Situação do Fogo');
  const [bulletinScope, setBulletinScope] = useState('Todos');
  const [bulletinPeriod, setBulletinPeriod] = useState<TimeRange>('24h');
  const [bulletinNotes, setBulletinNotes] = useState(
    'As frentes de maior severidade concentram-se no eixo Altamira / São Félix do Xingu (PA), Lábrea / Apuí (AM) e Porto Velho (RO). Recomenda-se reforço imediato nas glebas com requerimento minerário ativo e crescimento acelerado de registros de CAR pós-fogo.',
  );
  const [bulletinSections, setBulletinSections] = useState<ReportSections>({
    fireStats: true,
    airQuality: true,
    priorityMunicipalities: true,
    publicForests: true,
  });

  // Schedule CRUD state
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<ReportSchedule | null>(null);
  const [deleteScheduleTarget, setDeleteScheduleTarget] = useState<ReportSchedule | null>(null);
  const [deleteReportTarget, setDeleteReportTarget] = useState<GeneratedReport | null>(null);

  const [schForm, setSchForm] = useState({
    name: '',
    stateScope: 'Todos',
    period: '24h' as TimeRange,
    frequency: 'diario' as ReportFrequency,
    runTime: '07:00',
    recipients: '',
    sections: {
      fireStats: true,
      airQuality: true,
      priorityMunicipalities: true,
      publicForests: true,
    } as ReportSections,
    active: true,
  });

  const threadEndRef = useRef<HTMLDivElement>(null);

  const handleSend = (promptText?: string) => {
    const query = (promptText ?? input).trim();
    if (!query) return;

    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const userMsg: CopilotMessage = {
      id: `cp-u-${Date.now()}`,
      role: 'user',
      timestamp: ts,
      content: query,
    };

    const reply = generateCopilotResponse(query, user?.role || 'publico');
    const botMsg: CopilotMessage = {
      id: `cp-a-${Date.now() + 1}`,
      timestamp: ts,
      ...reply,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
    addAuditEntry(`Consultou Copiloto: "${query.slice(0, 48)}"`, 'Copiloto IA & Boletins');
    window.setTimeout(() => threadEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  };

  const handleDownloadCustomPdf = () => {
    const res = exportExecutivePdf({
      title: bulletinTitle,
      stateScope: bulletinScope,
      period: bulletinPeriod,
      author: user?.name || 'IPAM Monitora',
      notes: bulletinNotes,
      sections: bulletinSections,
      hotspots,
      publicForests,
      airStations: liveAirStations.length > 0 ? liveAirStations : undefined,
    });
    recordGeneratedReport({
      title: bulletinTitle,
      stateScope: bulletinScope,
      period: bulletinPeriod,
      generatedAt: new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      hotspotsCount: res.hotspotsCount,
      criticalCount: res.criticalCount,
      avgAqi: res.avgAqi,
      sections: bulletinSections,
      author: user?.name || 'IPAM Monitora',
    });
    pushToast('PDF gerado e baixado', `Resumo salvo com ${res.hotspotsCount} focos.`, 'success');
  };

  const openCreateSchedule = () => {
    setEditingSchedule(null);
    setSchForm({
      name: '',
      stateScope: 'Todos',
      period: '24h',
      frequency: 'diario',
      runTime: '07:00',
      recipients: user?.email || '',
      sections: {
        fireStats: true,
        airQuality: true,
        priorityMunicipalities: true,
        publicForests: true,
      },
      active: true,
    });
    setScheduleModalOpen(true);
  };

  const openEditSchedule = (s: ReportSchedule) => {
    setEditingSchedule(s);
    setSchForm({
      name: s.name,
      stateScope: s.stateScope,
      period: s.period,
      frequency: s.frequency,
      runTime: s.runTime,
      recipients: s.recipients,
      sections: { ...s.sections },
      active: s.active,
    });
    setScheduleModalOpen(true);
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!schForm.name.trim()) return;
    if (editingSchedule) {
      updateReportSchedule(editingSchedule.id, schForm);
    } else {
      addReportSchedule(schForm);
    }
    setScheduleModalOpen(false);
    setEditingSchedule(null);
  };

  const criticalCount = hotspots.filter((h) => h.severity === 'critico').length;
  const totalArea = hotspots.reduce((s, h) => s + h.areaHa, 0);
  const airSource = liveAirStations.length > 0 ? liveAirStations : AIR_QUALITY_STATIONS;
  const worstAir = [...airSource].sort((a, b) => b.aqi - a.aqi)[0];
  const criticalForests = publicForests.filter((p) => p.riskLevel === 'critico');

  return (
    <div className="space-y-6 animate-ipam-enter w-full max-w-full min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 min-w-0 no-print">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Copiloto IA & Relatórios PDF
          </h1>
          <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            Exportação automatizada e agendamento de resumos em PDF com fogo ativo, qualidade do ar e municípios prioritários.
          </p>
        </div>

        <div className="w-full lg:w-auto max-w-full min-w-0 overflow-x-auto">
          <div className="inline-flex items-center p-1 rounded-full bg-[#ECF2EE] dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] gap-1 min-w-max">
            <button
              type="button"
              onClick={() => setSubTab('scheduler')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer transition-colors ${
                subTab === 'scheduler'
                  ? 'bg-[#139E46] text-white shadow-xs'
                  : 'text-[#4D5E54] dark:text-[#9FB4A7] hover:text-[#139E46]'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 shrink-0" />
              Agendamentos PDF
            </button>
            <button
              type="button"
              onClick={() => setSubTab('bulletin')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer transition-colors ${
                subTab === 'bulletin'
                  ? 'bg-[#139E46] text-white shadow-xs'
                  : 'text-[#4D5E54] dark:text-[#9FB4A7] hover:text-[#139E46]'
              }`}
            >
              <FileText className="h-3.5 w-3.5 shrink-0" />
              Personalizar Boletim
            </button>
            <button
              type="button"
              onClick={() => setSubTab('copilot')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-full whitespace-nowrap cursor-pointer transition-colors ${
                subTab === 'copilot'
                  ? 'bg-[#139E46] text-white shadow-xs'
                  : 'text-[#4D5E54] dark:text-[#9FB4A7] hover:text-[#139E46]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Chat contextual
            </button>
          </div>
        </div>
      </div>

      {/* Automated PDF Report Scheduler & History */}
      {subTab === 'scheduler' && (
        <div className="space-y-6 ipam-card-reveal w-full min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Rotinas agendadas de exportação PDF ({reportSchedules.length})
              </h2>
              <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
                Crie, edite, pause, execute imediatamente ou exclua agendamentos customizados.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateSchedule}
              className="h-10 px-4 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Plus className="h-4 w-4" />
              Novo agendamento PDF
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 w-full min-w-0">
            {reportSchedules.map((sch) => (
              <div
                key={sch.id}
                className="ipam-surface rounded-[24px] p-5 flex flex-col justify-between gap-4 min-w-0 overflow-hidden"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-3 min-w-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-[#139E46] break-words">
                        {FREQ_LABELS[sch.frequency]} · {sch.runTime} ·{' '}
                        {sch.stateScope === 'Todos' ? 'Amazônia Legal' : sch.stateScope}
                      </p>
                      <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3] break-words mt-0.5">
                        {sch.name}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        sch.active
                          ? 'bg-[#139E46]/12 text-[#139E46]'
                          : 'bg-[#ECF2EE] dark:bg-[#0D2417] text-[#6C7D72]'
                      }`}
                    >
                      {sch.active ? 'Ativo' : 'Pausado'}
                    </span>
                  </div>

                  <p className="text-xs text-[#4D5E54] dark:text-[#B7C9BE] break-words">
                    Destinatários:{' '}
                    <span className="break-all">{sch.recipients || 'Download local'}</span>
                  </p>
                  <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7] break-words">
                    Seções:{' '}
                    {[
                      sch.sections.fireStats && 'Fogo Ativo',
                      sch.sections.airQuality && 'Qualidade do Ar',
                      sch.sections.priorityMunicipalities && 'Municípios Prioritários',
                      sch.sections.publicForests && 'Florestas Públicas',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <p className="text-[11px] tabular-nums text-[#6C7D72] dark:text-[#9FB4A7] break-words">
                    Próxima execução:{' '}
                    <strong className="text-[#1A241E] dark:text-[#F1F6F3]">{sch.nextRunAt}</strong>
                    {sch.lastRunAt ? ` · Última: ${sch.lastRunAt}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
                  <button
                    type="button"
                    onClick={() => runReportScheduleNow(sch)}
                    className="h-9 px-4 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Gerar PDF agora
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggleReportSchedule(sch.id)}
                      title={sch.active ? 'Pausar' : 'Ativar'}
                      aria-label={sch.active ? 'Pausar agendamento' : 'Ativar agendamento'}
                      className="p-2 rounded-full text-[#4D5E54] dark:text-[#B7C9BE] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] cursor-pointer"
                    >
                      {sch.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditSchedule(sch)}
                      title="Editar"
                      aria-label="Editar agendamento"
                      className="p-2 rounded-full text-[#139E46] hover:bg-[#139E46]/12 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteScheduleTarget(sch)}
                      title="Excluir"
                      aria-label="Excluir agendamento"
                      className="p-2 rounded-full text-[#EF4444] hover:bg-red-500/12 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Generated PDF history CRUD (stacked cards on mobile, table on md+) */}
          <section className="ipam-surface rounded-[24px] overflow-hidden w-full min-w-0">
            <div className="p-5 border-b border-[#DCE5DF] dark:border-[#1F3D2B]">
              <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                Histórico de relatórios exportados
              </h2>
              <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] mt-0.5">
                Baixe novamente qualquer resumo customizado ou remova do histórico
              </p>
            </div>

            {/* Mobile stacked layout */}
            <div className="md:hidden divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
              {generatedReports.map((rep) => (
                <div key={rep.id} className="p-4 space-y-3 min-w-0">
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] break-words">
                      {rep.title}
                    </h3>
                    <p className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7] mt-0.5 tabular-nums">
                      {rep.stateScope === 'Todos' ? 'Amazônia Legal' : rep.stateScope} · {rep.generatedAt}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] px-3 py-2">
                      <span className="block text-[10px] text-[#6C7D72] dark:text-[#9FB4A7]">Focos</span>
                      <strong className="font-bold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                        {rep.hotspotsCount}
                      </strong>
                    </div>
                    <div className="rounded-2xl bg-[#F4F7F5] dark:bg-[#0D2417] px-3 py-2">
                      <span className="block text-[10px] text-[#6C7D72] dark:text-[#9FB4A7]">AQI Médio</span>
                      <strong className="font-bold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                        {rep.avgAqi}
                      </strong>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        exportExecutivePdf({
                          title: rep.title,
                          stateScope: rep.stateScope,
                          period: rep.period,
                          author: rep.author,
                          sections: rep.sections,
                          hotspots,
                          publicForests,
                          airStations: liveAirStations.length > 0 ? liveAirStations : undefined,
                        });
                        pushToast('PDF baixado novamente', rep.title, 'success');
                      }}
                      className="h-8 px-3.5 rounded-full bg-[#139E46]/12 text-[#139E46] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteReportTarget(rep)}
                      aria-label="Excluir do histórico"
                      className="h-8 w-8 rounded-full bg-red-500/10 text-[#EF4444] inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table layout */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F7F5] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Título</th>
                    <th className="py-3 px-4 font-semibold">Escopo</th>
                    <th className="py-3 px-4 font-semibold text-right">Focos</th>
                    <th className="py-3 px-4 font-semibold text-right">AQI Médio</th>
                    <th className="py-3 px-4 font-semibold">Gerado em</th>
                    <th className="py-3 px-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
                  {generatedReports.map((rep) => (
                    <tr key={rep.id} className="hover:bg-[#F4F7F5]/60 dark:hover:bg-[#193525]/50">
                      <td className="py-3 px-4 font-semibold text-[#1A241E] dark:text-[#F1F6F3]">{rep.title}</td>
                      <td className="py-3 px-4">{rep.stateScope === 'Todos' ? 'Amazônia Legal' : rep.stateScope}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{rep.hotspotsCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{rep.avgAqi}</td>
                      <td className="py-3 px-4 tabular-nums text-[#6C7D72]">{rep.generatedAt}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              exportExecutivePdf({
                                title: rep.title,
                                stateScope: rep.stateScope,
                                period: rep.period,
                                author: rep.author,
                                sections: rep.sections,
                                hotspots,
                                publicForests,
                                airStations: liveAirStations.length > 0 ? liveAirStations : undefined,
                              });
                              pushToast('PDF baixado novamente', rep.title, 'success');
                            }}
                            title="Baixar PDF"
                            className="p-1.5 rounded-full text-[#139E46] hover:bg-[#139E46]/12 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteReportTarget(rep)}
                            title="Excluir do histórico"
                            className="p-1.5 rounded-full text-[#EF4444] hover:bg-red-500/12 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Custom Bulletin Preview + real binary PDF export */}
      {subTab === 'bulletin' && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start ipam-card-reveal">
          <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-4 no-print">
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Customizar resumo PDF
            </h2>
            <input
              type="text"
              value={bulletinTitle}
              onChange={(e) => setBulletinTitle(e.target.value)}
              placeholder="Título"
              className="w-full h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={bulletinScope}
                onChange={(e) => setBulletinScope(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs"
              >
                {AMAZON_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s === 'Todos' ? 'Amazônia Legal' : STATE_NAMES[s]}
                  </option>
                ))}
              </select>
              <select
                value={bulletinPeriod}
                onChange={(e) => setBulletinPeriod(e.target.value as TimeRange)}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs"
              >
                <option value="6h">6 horas</option>
                <option value="24h">24 horas</option>
                <option value="48h">48 horas</option>
                <option value="7d">7 dias</option>
              </select>
            </div>
            <div className="space-y-2 text-xs">
              <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3]">Seções incluídas</p>
              {(
                [
                  ['fireStats', 'Estatísticas de fogo ativo'],
                  ['priorityMunicipalities', 'Lista de municípios prioritários'],
                  ['airQuality', 'Índices de qualidade do ar (AQI / PM2.5)'],
                  ['publicForests', 'Florestas públicas & ANM/CAR'],
                ] as [keyof ReportSections, string][]
              ).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulletinSections[k]}
                    onChange={(e) =>
                      setBulletinSections((prev) => ({ ...prev, [k]: e.target.checked }))
                    }
                    className="accent-[#139E46] h-4 w-4 rounded"
                  />
                  {label}
                </label>
              ))}
            </div>
            <textarea
              rows={4}
              value={bulletinNotes}
              onChange={(e) => setBulletinNotes(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs leading-relaxed"
            />
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={handleDownloadCustomPdf}
                className="w-full h-11 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Baixar PDF agora
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full h-10 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir visualização
              </button>
            </div>
          </div>

          <article className="xl:col-span-8 print-bulletin rounded-2xl bg-white text-[#1A241E] border border-[#DCE5DF] shadow-sm p-6 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#DCE5DF]">
              <IpamLogo variant="color" className="h-12" />
              <div className="sm:text-right">
                <p className="text-xs font-semibold text-[#139E46]">
                  {bulletinScope === 'Todos' ? 'Amazônia Legal' : STATE_NAMES[bulletinScope]} · {bulletinPeriod}
                </p>
                <p className="text-xs text-[#6C7D72] tabular-nums">
                  Emitido em {new Date().toLocaleDateString('pt-BR')} · IPAM Monitora
                </p>
              </div>
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0D2417]">{bulletinTitle}</h2>
              <p className="mt-2 text-sm text-[#3E3F39] leading-relaxed">{bulletinNotes}</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#DCE5DF]">
              <div>
                <p className="text-[11px] text-[#6C7D72]">Críticos</p>
                <p className="text-xl font-bold tabular-nums text-[#EF4444]">{criticalCount}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#6C7D72]">Área estimada</p>
                <p className="text-xl font-bold tabular-nums">{totalArea.toLocaleString('pt-BR')} ha</p>
              </div>
              <div>
                <p className="text-[11px] text-[#6C7D72]">Pior AQI</p>
                <p className="text-xl font-bold tabular-nums text-[#38BDF8]">{worstAir.aqi} AQI</p>
              </div>
              <div>
                <p className="text-[11px] text-[#6C7D72]">FPND críticas</p>
                <p className="text-xl font-bold tabular-nums text-[#F59E0B]">{criticalForests.length}</p>
              </div>
            </div>
            <footer className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#6C7D72]">
              <span>Responsável: {user?.name} ({user ? ROLE_LABELS[user.role] : 'Visitante'})</span>
              <span>IPAM Amazônia · Termo de Referência 71.2026.4752</span>
            </footer>
          </article>
        </section>
      )}

      {/* Copilot contextual chat */}
      {subTab === 'copilot' && (
        <section className="ipam-card-reveal grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] flex flex-col h-[580px]">
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#139E46] text-white'
                        : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#1A241E] dark:text-[#F1F6F3] border border-[#DCE5DF] dark:border-[#1F3D2B]'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {msg.highlights && (
                      <div className="mt-3 pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B] grid grid-cols-3 gap-2">
                        {msg.highlights.map((h) => (
                          <div key={h.label}>
                            <span className="block text-[10px] text-[#6C7D72]">{h.label}</span>
                            <strong className="text-xs font-bold tabular-nums">{h.value}</strong>
                          </div>
                        ))}
                      </div>
                    )}
                    {msg.filterAction && (
                      <button
                        type="button"
                        onClick={() => applyFilterAndOpenMap(msg.filterAction!.filter)}
                        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        {msg.filterAction.label}
                      </button>
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[10px] tabular-nums text-[#6C7D72]">{msg.timestamp}</span>
                </div>
              ))}
              <div ref={threadEndRef} />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="p-3.5 border-t border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pergunte sobre focos, estados, ANM, CAR ou qualidade do ar..."
                className="flex-1 h-11 px-4 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-sm"
              />
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </form>
          </div>
          <aside className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">Perguntas sugeridas</h2>
            {COPILOT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleSend(s)}
                className="w-full text-left p-3.5 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] text-xs font-medium cursor-pointer"
              >
                {s}
              </button>
            ))}
          </aside>
        </section>
      )}

      {/* Schedule Create/Edit Modal */}
      {scheduleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
          onClick={() => setScheduleModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSchedule}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-6 space-y-4 animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                {editingSchedule ? 'Editar agendamento PDF' : 'Novo agendamento de relatório PDF'}
              </h3>
              <button type="button" onClick={() => setScheduleModalOpen(false)} className="p-1 text-[#6C7D72] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                value={schForm.name}
                onChange={(e) => setSchForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Nome do relatório agendado"
                required
                className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={schForm.stateScope}
                onChange={(e) => setSchForm((p) => ({ ...p, stateScope: e.target.value }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                {AMAZON_STATES.map((s) => (
                  <option key={s} value={s}>{s === 'Todos' ? 'Amazônia Legal' : STATE_NAMES[s]}</option>
                ))}
              </select>
              <select
                value={schForm.frequency}
                onChange={(e) => setSchForm((p) => ({ ...p, frequency: e.target.value as ReportFrequency }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                <option value="diario">Diário</option>
                <option value="semanal">Semanal</option>
                <option value="mensal">Mensal</option>
                <option value="sob_demanda">Sob demanda</option>
              </select>
              <input
                type="time"
                value={schForm.runTime}
                onChange={(e) => setSchForm((p) => ({ ...p, runTime: e.target.value }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
              <select
                value={schForm.period}
                onChange={(e) => setSchForm((p) => ({ ...p, period: e.target.value as TimeRange }))}
                className="h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              >
                <option value="6h">Janela 6h</option>
                <option value="24h">Janela 24h</option>
                <option value="48h">Janela 48h</option>
                <option value="7d">Janela 7 dias</option>
              </select>
              <input
                type="text"
                value={schForm.recipients}
                onChange={(e) => setSchForm((p) => ({ ...p, recipients: e.target.value }))}
                placeholder="E-mails destinatários (separados por vírgula)"
                className="sm:col-span-2 h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(
                [
                  ['fireStats', 'Fogo ativo'],
                  ['airQuality', 'Qualidade do ar (AQI)'],
                  ['priorityMunicipalities', 'Municípios prioritários'],
                  ['publicForests', 'Florestas públicas & ANM/CAR'],
                ] as [keyof ReportSections, string][]
              ).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schForm.sections[k]}
                    onChange={(e) =>
                      setSchForm((p) => ({ ...p, sections: { ...p.sections, [k]: e.target.checked } }))
                    }
                    className="accent-[#139E46] h-4 w-4 rounded"
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScheduleModalOpen(false)}
                className="h-9 px-4 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 px-4 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold cursor-pointer"
              >
                {editingSchedule ? 'Salvar alterações' : 'Agendar relatório'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteScheduleTarget)}
        title="Excluir agendamento de relatório"
        description="Esta rotina deixará de gerar resumos automáticos em PDF."
        itemLabel={deleteScheduleTarget?.name}
        onCancel={() => setDeleteScheduleTarget(null)}
        onConfirm={() => {
          if (deleteScheduleTarget) deleteReportSchedule(deleteScheduleTarget.id);
          setDeleteScheduleTarget(null);
        }}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteReportTarget)}
        title="Remover relatório do histórico"
        description="O registro será removido apenas da lista de exportações recentes."
        itemLabel={deleteReportTarget?.title}
        onCancel={() => setDeleteReportTarget(null)}
        onConfirm={() => {
          if (deleteReportTarget) deleteGeneratedReport(deleteReportTarget.id);
          setDeleteReportTarget(null);
        }}
      />
    </div>
  );
};

export default CopilotBulletinsModule;
