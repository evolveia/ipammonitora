import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AIR_QUALITY_STATIONS,
  FIRE_HOTSPOTS,
  INITIAL_MESSAGES,
  PUBLIC_FORESTS,
  ROLE_LABELS,
} from '../services/amazonData';
import {
  computeAlertThresholds,
  fetchConservationUnitsGeoJson,
  fetchLiveAirQuality,
  fetchLiveConservationUnitsSummary,
  fetchLiveFirmsHotspots,
  fetchLiveWindVectors,
  type AlertThresholdSummary,
  type GeoJsonFeatureCollection,
  type LiveAirStation,
  type LiveConservationSummary,
  type LiveWindVector,
} from '../services/liveDataService';
import { exportExecutivePdf } from '../services/pdfReportService';
import type {
  AppSettings,
  AuditEntry,
  BasemapStyle,
  FireHotspot,
  GeneratedReport,
  MapFilterState,
  MapLayerIds,
  MapMode,
  ModuleId,
  PublicForestRecord,
  ReportFrequency,
  ReportSchedule,
  SystemMessage,
  ThemePreference,
  ToastItem,
  UserProfile,
  UserRole,
} from '../types';

const STORAGE_KEYS = {
  user: 'ipam_monitora_user_v1',
  settings: 'ipam_monitora_settings_v1',
  messages: 'ipam_monitora_messages_v1',
  audit: 'ipam_monitora_audit_v1',
  sidebar: 'ipam_monitora_sidebar_v1',
  hotspots: 'ipam_monitora_hotspots_v2',
  forests: 'ipam_monitora_forests_v2',
  schedules: 'ipam_monitora_schedules_v1',
  reports: 'ipam_monitora_reports_v1',
  basemap: 'ipam_monitora_basemap_v1',
};

const DEFAULT_LAYERS: MapLayerIds = {
  gibsGeoColor: true, // NASA GIBS GOES-East GeoColor WMTS (Level7, real-time)
  firmsActive: true,
  inpeQueimadas: true,
  airQuality: true, // Open-Meteo Air Quality (live, zero key)
  publicForests: true,
  windVectors: true,
};

const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'light',
  defaultMapMode: 'simplificado',
  defaultLayers: DEFAULT_LAYERS,
  refreshMinutes: 15,
  emailAlertsCritical: true,
  emailAlertsSmoke: true,
  pushNotifications: true,
  dailyDigestHour: '07:00',
};

const DEFAULT_FILTERS: MapFilterState = {
  state: 'Todos',
  municipality: 'Todos',
  category: 'Todas',
  period: '7d',
  searchQuery: '',
};

const INITIAL_AUDIT: AuditEntry[] = [
  { id: 'au-1', timestamp: 'Hoje, 13:45', action: 'Consultou camada Satélite + VIIRS 375m na Amazônia Legal', module: 'Mapa em Tempo Real' },
  { id: 'au-2', timestamp: 'Hoje, 11:20', action: 'Gerou prévia do Boletim Executivo de Sala de Situação', module: 'Copiloto IA & Boletins' },
  { id: 'au-3', timestamp: 'Ontem, 18:02', action: 'Revisou cruzamento CAR pós-fogo na Gleba Triunfo do Xingu', module: 'Florestas Públicas' },
];

export function computeNextRunLabel(frequency: ReportFrequency, runTime: string): string {
  const now = new Date();
  const [hh, mm] = runTime.split(':').map((n) => Number(n) || 0);
  const next = new Date(now);
  next.setHours(hh, mm, 0, 0);
  if (frequency === 'sob_demanda') return 'Sob demanda';
  if (frequency === 'diario') {
    if (next <= now) next.setDate(next.getDate() + 1);
  } else if (frequency === 'semanal') {
    next.setDate(next.getDate() + 7);
  } else if (frequency === 'mensal') {
    next.setMonth(next.getMonth() + 1);
  }
  return next.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const INITIAL_SCHEDULES: ReportSchedule[] = [
  {
    id: 'sch-01',
    name: 'Resumo Diário Sala de Situação — Amazônia Legal',
    stateScope: 'Todos',
    period: '24h',
    frequency: 'diario',
    runTime: '07:00',
    recipients: 'sala.situacao@ipam.org.br, coordenacao@defesacivil.pa.gov.br',
    sections: {
      fireStats: true,
      airQuality: true,
      priorityMunicipalities: true,
      publicForests: true,
    },
    active: true,
    lastRunAt: 'Hoje, 07:00',
    nextRunAt: computeNextRunLabel('diario', '07:00'),
    createdAt: '15/12/2026',
  },
  {
    id: 'sch-02',
    name: 'Monitoramento Semanal FPND & ANM — Pará',
    stateScope: 'PA',
    period: '7d',
    frequency: 'semanal',
    runTime: '08:30',
    recipients: 'florestas.publicas@ipam.org.br',
    sections: {
      fireStats: true,
      airQuality: false,
      priorityMunicipalities: true,
      publicForests: true,
    },
    active: true,
    lastRunAt: '16/12/2026, 08:30',
    nextRunAt: computeNextRunLabel('semanal', '08:30'),
    createdAt: '10/12/2026',
  },
];

const INITIAL_GENERATED_REPORTS: GeneratedReport[] = [
  {
    id: 'rep-01',
    scheduleId: 'sch-01',
    title: 'Resumo Diário Sala de Situação — Amazônia Legal',
    stateScope: 'Todos',
    period: '24h',
    generatedAt: '22/12/2026, 07:00',
    hotspotsCount: 14,
    criticalCount: 5,
    avgAqi: 144,
    sections: {
      fireStats: true,
      airQuality: true,
      priorityMunicipalities: true,
      publicForests: true,
    },
    author: 'Agendamento automático',
  },
];

export const DEMO_PROFILES: Record<UserRole, UserProfile> = {
  pesquisador: {
    id: 'usr-pesq',
    name: 'Dra. Helena Albuquerque',
    email: 'helena.albuquerque@ipam.org.br',
    institution: 'IPAM Amazônia',
    role: 'pesquisador',
    jobTitle: 'Pesquisadora em Monitoramento do Fogo',
    lastAccess: 'Agora',
    authProvider: 'demo',
  },
  gestor: {
    id: 'usr-gest',
    name: 'Carlos Eduardo Ribeiro',
    email: 'carlos.ribeiro@defesacivil.pa.gov.br',
    institution: 'Sala de Situação Estadual · PA',
    role: 'gestor',
    jobTitle: 'Coordenador de Brigadas e Prevenção',
    lastAccess: 'Agora',
    authProvider: 'demo',
  },
  publico: {
    id: 'usr-pub',
    name: 'Juliana Nascimento',
    email: 'juliana.n@sociedade.org.br',
    institution: 'Acesso Público',
    role: 'publico',
    jobTitle: 'Leitora / Sociedade Civil',
    lastAccess: 'Agora',
    authProvider: 'demo',
  },
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

interface AppContextValue {
  user: UserProfile | null;
  loginAsRole: (role: UserRole, provider?: 'demo' | 'google') => void;
  loginWithEmail: (email: string, name?: string, role?: UserRole, institution?: string) => void;
  logout: () => void;
  logoutConfirmOpen: boolean;
  requestLogout: () => void;
  cancelLogout: () => void;
  confirmLogout: () => void;
  updateUserProfile: (patch: Partial<UserProfile>) => void;

  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;

  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;

  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resolvedTheme: 'light' | 'dark';
  toggleTheme: () => void;

  basemapStyle: BasemapStyle;
  setBasemapStyle: (style: BasemapStyle) => void;

  mapMode: MapMode;
  setMapMode: (mode: MapMode) => void;
  mapFilters: MapFilterState;
  updateMapFilters: (patch: Partial<MapFilterState>) => void;
  resetMapFilters: () => void;
  activeLayers: MapLayerIds;
  toggleLayer: (layer: keyof MapLayerIds) => void;
  applyFilterAndOpenMap: (filter: Partial<MapFilterState>) => void;

  globalSearch: string;
  setGlobalSearch: (q: string) => void;

  // Live CRUD Hotspots
  hotspots: FireHotspot[];
  addHotspot: (spot: Omit<FireHotspot, 'id'>) => void;
  updateHotspot: (id: string, patch: Partial<FireHotspot>) => void;
  deleteHotspot: (id: string) => void;

  // Live CRUD Public Forests
  publicForests: PublicForestRecord[];
  addPublicForest: (record: Omit<PublicForestRecord, 'id'>) => void;
  updatePublicForest: (id: string, patch: Partial<PublicForestRecord>) => void;
  deletePublicForest: (id: string) => void;

  // Automated PDF Report Scheduler & History
  reportSchedules: ReportSchedule[];
  generatedReports: GeneratedReport[];
  addReportSchedule: (
    data: Omit<ReportSchedule, 'id' | 'nextRunAt' | 'createdAt' | 'lastRunAt'>,
  ) => void;
  updateReportSchedule: (id: string, patch: Partial<ReportSchedule>) => void;
  toggleReportSchedule: (id: string) => void;
  deleteReportSchedule: (id: string) => void;
  runReportScheduleNow: (schedule: ReportSchedule) => void;
  recordGeneratedReport: (report: Omit<GeneratedReport, 'id'>) => void;
  deleteGeneratedReport: (id: string) => void;

  messages: SystemMessage[];
  unreadCount: number;
  markMessageRead: (id: string) => void;
  markAllMessagesRead: () => void;
  sendTeamMessage: (recipient: string, title: string, body: string) => void;
  deleteMessage: (id: string) => void;

  auditLog: AuditEntry[];
  addAuditEntry: (action: string, module: string) => void;

  toasts: ToastItem[];
  pushToast: (title: string, description?: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Live Open-Meteo / INPE GeoJSON / Serverless FIRMS feeds
  liveAirStations: LiveAirStation[];
  airStatus: 'loading' | 'live' | 'fallback';
  liveWinds: LiveWindVector[];
  windStatus: 'loading' | 'live' | 'fallback';
  ucGeoJson: GeoJsonFeatureCollection | null;
  ucSummary: LiveConservationSummary | null;
  firmsLiveActive: boolean;
  firmsLiveCount: number;
  lastLiveSync: string;
  refreshingLive: boolean;
  alertSummary: AlertThresholdSummary;
  syncLiveFeeds: (force?: boolean) => Promise<void>;
}

const GLOBAL_CONTEXT_KEY = '__IPAM_MONITORA_APP_CONTEXT__';

const globalStore = globalThis as unknown as Record<string, React.Context<AppContextValue | null> | undefined>;
const AppContext: React.Context<AppContextValue | null> =
  globalStore[GLOBAL_CONTEXT_KEY] ?? (globalStore[GLOBAL_CONTEXT_KEY] = createContext<AppContextValue | null>(null));

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => safeRead<UserProfile | null>(STORAGE_KEYS.user, null));
  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...safeRead<Partial<AppSettings>>(STORAGE_KEYS.settings, {}),
  }));
  const [basemapStyle, setBasemapStyle] = useState<BasemapStyle>(() =>
    safeRead<BasemapStyle>(STORAGE_KEYS.basemap, 'satellite'),
  );
  const [messages, setMessages] = useState<SystemMessage[]>(() =>
    safeRead<SystemMessage[]>(STORAGE_KEYS.messages, INITIAL_MESSAGES),
  );
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(() =>
    safeRead<AuditEntry[]>(STORAGE_KEYS.audit, INITIAL_AUDIT),
  );
  const [sidebarCollapsed, setSidebarCollapsedState] = useState<boolean>(() =>
    safeRead<boolean>(STORAGE_KEYS.sidebar, false),
  );

  const [hotspots, setHotspots] = useState<FireHotspot[]>(() =>
    safeRead<FireHotspot[]>(STORAGE_KEYS.hotspots, FIRE_HOTSPOTS),
  );
  const [publicForests, setPublicForests] = useState<PublicForestRecord[]>(() =>
    safeRead<PublicForestRecord[]>(STORAGE_KEYS.forests, PUBLIC_FORESTS),
  );
  const [reportSchedules, setReportSchedules] = useState<ReportSchedule[]>(() =>
    safeRead<ReportSchedule[]>(STORAGE_KEYS.schedules, INITIAL_SCHEDULES),
  );
  const [generatedReports, setGeneratedReports] = useState<GeneratedReport[]>(() =>
    safeRead<GeneratedReport[]>(STORAGE_KEYS.reports, INITIAL_GENERATED_REPORTS),
  );

  const [activeModule, setActiveModuleState] = useState<ModuleId>('overview');
  const setActiveModule = useCallback((module: ModuleId) => {
    setActiveModuleState(module);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, []);
  const [mapMode, setMapMode] = useState<MapMode>(() => settings.defaultMapMode);
  const [mapFilters, setMapFilters] = useState<MapFilterState>(DEFAULT_FILTERS);
  const [activeLayers, setActiveLayers] = useState<MapLayerIds>(() => settings.defaultLayers);
  const [globalSearch, setGlobalSearch] = useState('');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
  );

  // Live telemetry feeds state
  const [liveAirStations, setLiveAirStations] = useState<LiveAirStation[]>([]);
  const [airStatus, setAirStatus] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [liveWinds, setLiveWinds] = useState<LiveWindVector[]>([]);
  const [windStatus, setWindStatus] = useState<'loading' | 'live' | 'fallback'>('loading');
  const [ucGeoJson, setUcGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [ucSummary, setUcSummary] = useState<LiveConservationSummary | null>(null);
  const [firmsLiveActive, setFirmsLiveActive] = useState(false);
  const [firmsLiveCount, setFirmsLiveCount] = useState(0);
  const [lastLiveSync, setLastLiveSync] = useState('Sincronizando...');
  const [refreshingLive, setRefreshingLive] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    if (settings.themePreference === 'system') return systemDark ? 'dark' : 'light';
    return settings.themePreference;
  }, [settings.themePreference, systemDark]);

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  useEffect(() => { safeWrite(STORAGE_KEYS.settings, settings); }, [settings]);
  useEffect(() => { safeWrite(STORAGE_KEYS.basemap, basemapStyle); }, [basemapStyle]);
  useEffect(() => { safeWrite(STORAGE_KEYS.messages, messages); }, [messages]);
  useEffect(() => { safeWrite(STORAGE_KEYS.audit, auditLog); }, [auditLog]);
  useEffect(() => { safeWrite(STORAGE_KEYS.user, user); }, [user]);
  useEffect(() => { safeWrite(STORAGE_KEYS.sidebar, sidebarCollapsed); }, [sidebarCollapsed]);
  useEffect(() => { safeWrite(STORAGE_KEYS.hotspots, hotspots); }, [hotspots]);
  useEffect(() => { safeWrite(STORAGE_KEYS.forests, publicForests); }, [publicForests]);
  useEffect(() => { safeWrite(STORAGE_KEYS.schedules, reportSchedules); }, [reportSchedules]);
  useEffect(() => { safeWrite(STORAGE_KEYS.reports, generatedReports); }, [generatedReports]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastItem['tone'] = 'info') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4200);
    },
    [dismissToast],
  );

  const syncLiveFeeds = useCallback(
    async (force = false) => {
      setRefreshingLive(true);
      try {
        const [windRes, airRes, geoRes, ucRes, firmsRes] = await Promise.allSettled([
          fetchLiveWindVectors(force),
          fetchLiveAirQuality(force),
          fetchConservationUnitsGeoJson(force),
          fetchLiveConservationUnitsSummary(force),
          fetchLiveFirmsHotspots(1),
        ]);

        if (windRes.status === 'fulfilled' && windRes.value.length > 0) {
          setLiveWinds(windRes.value);
          setWindStatus('live');
        } else {
          setWindStatus('fallback');
        }

        if (airRes.status === 'fulfilled' && airRes.value.length > 0) {
          setLiveAirStations(airRes.value);
          setAirStatus('live');
        } else {
          setAirStatus('fallback');
        }

        if (geoRes.status === 'fulfilled') {
          setUcGeoJson(geoRes.value);
        }

        if (ucRes.status === 'fulfilled') {
          setUcSummary(ucRes.value);
        }

        if (firmsRes.status === 'fulfilled' && firmsRes.value?.configured && firmsRes.value.hotspots.length > 0) {
          setFirmsLiveActive(true);
          setFirmsLiveCount(firmsRes.value.hotspots.length);
          setHotspots((prev) => {
            const existingIds = new Set(prev.filter((h) => !h.id.startsWith('firms-')).map((h) => h.id));
            const manual = prev.filter((h) => existingIds.has(h.id));
            return [...firmsRes.value!.hotspots, ...manual];
          });
        } else {
          setFirmsLiveActive(false);
          setFirmsLiveCount(0);
        }

        const now = new Date();
        setLastLiveSync(
          `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
        );

        if (force) {
          const windLabel =
            windRes.status === 'fulfilled'
              ? `${windRes.value.length} ventos`
              : 'vento local';
          const airLabel =
            airRes.status === 'fulfilled'
              ? `${airRes.value.length} estações PM2.5/AQI`
              : 'ar local';
          pushToast(
            'Dados ao vivo atualizados',
            `${airLabel} · ${windLabel} · NASA GIBS e INPE ativos.`,
            'success',
          );
        }
      } finally {
        setRefreshingLive(false);
      }
    },
    [pushToast],
  );

  // Initial sync & automatic periodic refresh honoring settings.refreshMinutes
  useEffect(() => {
    void syncLiveFeeds(false);
    const intervalMs = Math.max(1, settings.refreshMinutes) * 60 * 1000;
    const id = window.setInterval(() => {
      void syncLiveFeeds(false);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [settings.refreshMinutes, syncLiveFeeds]);

  const alertSummary = useMemo(
    () =>
      computeAlertThresholds({
        airStations: liveAirStations.length > 0 ? liveAirStations : AIR_QUALITY_STATIONS,
        winds: liveWinds,
        hotspots,
      }),
    [hotspots, liveAirStations, liveWinds],
  );

  const addAuditEntry = useCallback((action: string, module: string) => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setAuditLog((prev) => [
      { id: `au-${Date.now()}`, timestamp: `Hoje, ${hh}:${mm}`, action, module },
      ...prev.slice(0, 19),
    ]);
  }, []);

  const loginAsRole = useCallback(
    (role: UserRole, provider: 'demo' | 'google' = 'demo') => {
      const profile: UserProfile = {
        ...DEMO_PROFILES[role],
        authProvider: provider,
        lastAccess: 'Agora mesmo',
      };
      setUser(profile);
      setActiveModule('overview');
      setMapFilters(DEFAULT_FILTERS);
      addAuditEntry(`Sessão iniciada como ${ROLE_LABELS[role]}`, 'Autenticação');
      pushToast(
        provider === 'google' ? 'Conectado via Google' : 'Acesso autorizado',
        `Perfil ativo: ${ROLE_LABELS[role]}`,
        'success',
      );
    },
    [addAuditEntry, pushToast],
  );

  const loginWithEmail = useCallback(
    (email: string, name?: string, role: UserRole = 'pesquisador', institution?: string) => {
      const derivedName =
        name?.trim() ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());

      const profile: UserProfile = {
        id: `usr-${Date.now()}`,
        name: derivedName,
        email: email.trim(),
        institution: institution?.trim() || (role === 'publico' ? 'Acesso Público' : 'IPAM Amazônia'),
        role,
        jobTitle: ROLE_LABELS[role],
        lastAccess: 'Agora mesmo',
        authProvider: 'email',
      };
      setUser(profile);
      setActiveModule('overview');
      setMapFilters(DEFAULT_FILTERS);
      addAuditEntry(`Acesso realizado por e-mail (${ROLE_LABELS[role]})`, 'Autenticação');
      pushToast('Bem-vindo ao IPAM Monitora', `Sessão iniciada como ${derivedName}`, 'success');
    },
    [addAuditEntry, pushToast],
  );

  const logout = useCallback(() => {
    setLogoutConfirmOpen(true);
  }, []);

  const requestLogout = useCallback(() => {
    setLogoutConfirmOpen(true);
  }, []);

  const cancelLogout = useCallback(() => {
    setLogoutConfirmOpen(false);
  }, []);

  const confirmLogout = useCallback(() => {
    setLogoutConfirmOpen(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.user);
    } catch {
      // ignore
    }
    setUser(null);
    setActiveModule('overview');
    pushToast('Sessão encerrada', 'Você saiu da plataforma com segurança.', 'info');
  }, [pushToast]);

  const updateUserProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setUser((prev) => (prev ? { ...prev, ...patch } : prev));
      addAuditEntry('Atualizou dados cadastrais do perfil', 'Perfil');
      pushToast('Perfil atualizado', 'Suas alterações foram salvas neste navegador.', 'success');
    },
    [addAuditEntry, pushToast],
  );

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    if (patch.defaultMapMode) setMapMode(patch.defaultMapMode);
    if (patch.defaultLayers) setActiveLayers(patch.defaultLayers);
  }, []);

  const setSidebarCollapsed = useCallback((collapsed: boolean) => {
    setSidebarCollapsedState(collapsed);
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsedState((prev) => !prev);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, themePreference: next }));
    pushToast(next === 'dark' ? 'Modo escuro ativado' : 'Modo claro ativado', undefined, 'info');
  }, [pushToast, resolvedTheme]);

  const updateMapFilters = useCallback((patch: Partial<MapFilterState>) => {
    setMapFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetMapFilters = useCallback(() => {
    setMapFilters(DEFAULT_FILTERS);
    pushToast('Filtros limpos', 'Exibindo toda a Amazônia Legal.', 'info');
  }, [pushToast]);

  const toggleLayer = useCallback((layer: keyof MapLayerIds) => {
    setActiveLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  const applyFilterAndOpenMap = useCallback(
    (filter: Partial<MapFilterState>) => {
      setMapFilters((prev) => ({ ...prev, ...filter }));
      setActiveModule('map');
      addAuditEntry('Aplicou filtro rápido ao Mapa em Tempo Real', 'Mapa em Tempo Real');
      pushToast('Filtro aplicado ao mapa', 'Visualizando a seleção solicitada.', 'success');
    },
    [addAuditEntry, pushToast],
  );

  // Hotspot CRUD
  const addHotspot = useCallback(
    (spot: Omit<FireHotspot, 'id'>) => {
      const created: FireHotspot = { ...spot, id: `hs-${Date.now()}` };
      setHotspots((prev) => [created, ...prev]);
      addAuditEntry(`Registrou novo foco (${created.code}) em ${created.municipality}/${created.state}`, 'Monitor do Fogo');
      pushToast('Foco registrado', `${created.code} adicionado com sucesso.`, 'success');
    },
    [addAuditEntry, pushToast],
  );

  const updateHotspot = useCallback(
    (id: string, patch: Partial<FireHotspot>) => {
      setHotspots((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)));
      addAuditEntry(`Atualizou foco ${patch.code || id}`, 'Monitor do Fogo');
      pushToast('Registro atualizado', 'As alterações no foco foram salvas.', 'success');
    },
    [addAuditEntry, pushToast],
  );

  const deleteHotspot = useCallback(
    (id: string) => {
      setHotspots((prev) => {
        const target = prev.find((h) => h.id === id);
        if (target) {
          addAuditEntry(`Excluiu foco ${target.code} (${target.municipality}/${target.state})`, 'Monitor do Fogo');
        }
        return prev.filter((h) => h.id !== id);
      });
      pushToast('Registro excluído', 'O foco foi removido da base local.', 'info');
    },
    [addAuditEntry, pushToast],
  );

  // Public Forest CRUD
  const addPublicForest = useCallback(
    (record: Omit<PublicForestRecord, 'id'>) => {
      const created: PublicForestRecord = { ...record, id: `fp-${Date.now()}` };
      setPublicForests((prev) => [created, ...prev]);
      addAuditEntry(`Cadastrou gleba FPND ${created.name}`, 'Florestas Públicas');
      pushToast('Gleba cadastrada', `${created.code} adicionada com sucesso.`, 'success');
    },
    [addAuditEntry, pushToast],
  );

  const updatePublicForest = useCallback(
    (id: string, patch: Partial<PublicForestRecord>) => {
      setPublicForests((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
      addAuditEntry(`Atualizou gleba ${patch.name || id}`, 'Florestas Públicas');
      pushToast('Gleba atualizada', 'Dados cadastrais salvos com sucesso.', 'success');
    },
    [addAuditEntry, pushToast],
  );

  const deletePublicForest = useCallback(
    (id: string) => {
      setPublicForests((prev) => {
        const target = prev.find((f) => f.id === id);
        if (target) addAuditEntry(`Excluiu gleba ${target.code}`, 'Florestas Públicas');
        return prev.filter((f) => f.id !== id);
      });
      pushToast('Gleba removida', 'Registro excluído da visualização.', 'info');
    },
    [addAuditEntry, pushToast],
  );

  // Automated Report Scheduler CRUD
  const recordGeneratedReport = useCallback((report: Omit<GeneratedReport, 'id'>) => {
    setGeneratedReports((prev) => [{ ...report, id: `rep-${Date.now()}` }, ...prev].slice(0, 25));
  }, []);

  const addReportSchedule = useCallback(
    (data: Omit<ReportSchedule, 'id' | 'nextRunAt' | 'createdAt' | 'lastRunAt'>) => {
      const created: ReportSchedule = {
        ...data,
        id: `sch-${Date.now()}`,
        nextRunAt: computeNextRunLabel(data.frequency, data.runTime),
        createdAt: new Date().toLocaleDateString('pt-BR'),
      };
      setReportSchedules((prev) => [created, ...prev]);
      addAuditEntry(`Agendou relatório "${created.name}" (${created.frequency})`, 'Relatórios PDF');
      pushToast('Agendamento criado', `Próxima execução: ${created.nextRunAt}.`, 'success');
    },
    [addAuditEntry, pushToast],
  );

  const updateReportSchedule = useCallback(
    (id: string, patch: Partial<ReportSchedule>) => {
      setReportSchedules((prev) =>
        prev.map((s) => {
          if (s.id !== id) return s;
          const merged = { ...s, ...patch };
          return {
            ...merged,
            nextRunAt: computeNextRunLabel(merged.frequency, merged.runTime),
          };
        }),
      );
      pushToast('Agendamento atualizado', 'As configurações foram salvas.', 'success');
    },
    [pushToast],
  );

  const toggleReportSchedule = useCallback(
    (id: string) => {
      setReportSchedules((prev) =>
        prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
      );
      pushToast('Status alterado', 'Agendamento atualizado com sucesso.', 'info');
    },
    [pushToast],
  );

  const deleteReportSchedule = useCallback(
    (id: string) => {
      setReportSchedules((prev) => prev.filter((s) => s.id !== id));
      addAuditEntry(`Removeu agendamento de relatório ${id}`, 'Relatórios PDF');
      pushToast('Agendamento excluído', 'A rotina foi removida.', 'info');
    },
    [addAuditEntry, pushToast],
  );

  const runReportScheduleNow = useCallback(
    (schedule: ReportSchedule) => {
      const stats = exportExecutivePdf({
        title: schedule.name,
        stateScope: schedule.stateScope,
        period: schedule.period,
        author: user?.name || 'IPAM Monitora',
        notes: `Relatório automático gerado a partir da rotina "${schedule.name}" destinada a: ${schedule.recipients || 'uso interno'}.`,
        sections: schedule.sections,
        hotspots,
        publicForests,
        airStations: liveAirStations.length > 0 ? liveAirStations : undefined,
      });

      const nowStr = new Date().toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      setReportSchedules((prev) =>
        prev.map((s) =>
          s.id === schedule.id
            ? {
                ...s,
                lastRunAt: nowStr,
                nextRunAt: computeNextRunLabel(s.frequency, s.runTime),
              }
            : s,
        ),
      );

      recordGeneratedReport({
        scheduleId: schedule.id,
        title: schedule.name,
        stateScope: schedule.stateScope,
        period: schedule.period,
        generatedAt: nowStr,
        hotspotsCount: stats.hotspotsCount,
        criticalCount: stats.criticalCount,
        avgAqi: stats.avgAqi,
        sections: schedule.sections,
        author: user?.name || 'Agendamento',
      });

      addAuditEntry(`Exportou PDF do agendamento "${schedule.name}"`, 'Relatórios PDF');
      pushToast('PDF exportado com sucesso', `${stats.hotspotsCount} focos incluídos no relatório.`, 'success');
    },
    [addAuditEntry, hotspots, liveAirStations, publicForests, pushToast, recordGeneratedReport, user?.name],
  );

  const deleteGeneratedReport = useCallback(
    (id: string) => {
      setGeneratedReports((prev) => prev.filter((r) => r.id !== id));
      pushToast('Registro removido', 'Entrada removida do histórico de exportações.', 'info');
    },
    [pushToast],
  );

  // Messages
  const markMessageRead = useCallback((id: string) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, read: true } : m)));
  }, []);

  const markAllMessagesRead = useCallback(() => {
    setMessages((prev) => prev.map((m) => ({ ...m, read: true })));
    pushToast('Tudo lido', 'Todas as mensagens e alertas foram marcados como lidos.', 'success');
  }, [pushToast]);

  const sendTeamMessage = useCallback(
    (recipient: string, title: string, body: string) => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const newMsg: SystemMessage = {
        id: `msg-${Date.now()}`,
        type: 'team',
        title,
        sender: user?.name || 'Você',
        senderRole: `Enviada para ${recipient}`,
        category: 'Coordenação de Brigada',
        severity: 'baixo',
        timestamp: `Hoje, ${hh}:${mm}`,
        read: true,
        preview: body.slice(0, 110),
        body,
      };
      setMessages((prev) => [newMsg, ...prev]);
      addAuditEntry(`Enviou mensagem interna: ${title}`, 'Mensagens');
      pushToast('Mensagem enviada', `Encaminhada para ${recipient}.`, 'success');
    },
    [addAuditEntry, pushToast, user?.name],
  );

  const deleteMessage = useCallback(
    (id: string) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));
      pushToast('Mensagem excluída', 'O item foi removido da sua caixa.', 'info');
    },
    [pushToast],
  );

  const unreadCount = useMemo(() => messages.filter((m) => !m.read).length, [messages]);

  const value: AppContextValue = {
    user,
    loginAsRole,
    loginWithEmail,
    logout,
    logoutConfirmOpen,
    requestLogout,
    cancelLogout,
    confirmLogout,
    updateUserProfile,
    activeModule,
    setActiveModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    toggleSidebar,
    settings,
    updateSettings,
    resolvedTheme,
    toggleTheme,
    basemapStyle,
    setBasemapStyle,
    mapMode,
    setMapMode,
    mapFilters,
    updateMapFilters,
    resetMapFilters,
    activeLayers,
    toggleLayer,
    applyFilterAndOpenMap,
    globalSearch,
    setGlobalSearch,
    hotspots,
    addHotspot,
    updateHotspot,
    deleteHotspot,
    publicForests,
    addPublicForest,
    updatePublicForest,
    deletePublicForest,
    reportSchedules,
    generatedReports,
    addReportSchedule,
    updateReportSchedule,
    toggleReportSchedule,
    deleteReportSchedule,
    runReportScheduleNow,
    recordGeneratedReport,
    deleteGeneratedReport,
    messages,
    unreadCount,
    markMessageRead,
    markAllMessagesRead,
    sendTeamMessage,
    deleteMessage,
    auditLog,
    addAuditEntry,
    toasts,
    pushToast,
    dismissToast,
    liveAirStations,
    airStatus,
    liveWinds,
    windStatus,
    ucGeoJson,
    ucSummary,
    firmsLiveActive,
    firmsLiveCount,
    lastLiveSync,
    refreshingLive,
    alertSummary,
    syncLiveFeeds,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser utilizado dentro de AppProvider');
  return ctx;
}
