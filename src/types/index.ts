export type UserRole = 'pesquisador' | 'gestor' | 'publico';

export type ModuleId =
  | 'overview'
  | 'map'
  | 'fire'
  | 'forests'
  | 'copilot'
  | 'messages'
  | 'settings'
  | 'profile';

export type MapMode = 'simplificado' | 'cientifico';

export type TimeRange = '6h' | '24h' | '48h' | '7d' | 'd1';

export type ThemePreference = 'light' | 'dark' | 'system';

export type LandCategory =
  | 'Todas'
  | 'Terras Indígenas'
  | 'Unidades de Conservação'
  | 'Assentamentos'
  | 'Florestas Públicas'
  | 'Área Privada (CAR)';

export type SeverityLevel = 'critico' | 'alto' | 'moderado' | 'baixo';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  institution: string;
  role: UserRole;
  jobTitle: string;
  avatarUrl?: string;
  lastAccess: string;
  authProvider: 'email' | 'google' | 'demo';
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  module: string;
}

export interface FireHotspot {
  id: string;
  code: string;
  lat: number;
  lng: number;
  state: string;
  municipality: string;
  category: Exclude<LandCategory, 'Todas'>;
  territoryName: string;
  severity: SeverityLevel;
  frp: number; // Fire Radiative Power (MW)
  confidence: number; // 0-100
  sensor: 'VIIRS 375m' | 'MODIS 1km' | 'GOES-East';
  source: 'NASA FIRMS' | 'INPE Queimadas' | 'NASA GIBS';
  detectedAt: string;
  hoursAgo: number;
  areaHa: number;
  pm25: number;
  aqi: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windDirectionLabel: string;
  fuelType: 'Floresta Densa' | 'Floresta Degradada' | 'Pastagem' | 'Capoeira / Borda' | 'Vegetação de Várzea';
  probableOrigin: 'Desmatamento recente' | 'Reincidência de borda' | 'Manejo agropecuário' | 'Em investigação';
  hasAnmOverlap: boolean;
  hasCarOverlap: boolean;
  brigadeAssigned: boolean;
}

export interface PublicForestRecord {
  id: string;
  name: string;
  code: string;
  state: string;
  municipality: string;
  areaHa: number;
  cleaningStatus: 'Validada' | 'Em revisão' | 'Sobreposição detectada';
  activeFires: number;
  burnedAreaHa: number;
  anmStatus: 'Requerimento ativo' | 'Pesquisa autorizada' | 'Garimpo detectado' | 'Sem registro';
  carBeforeFire: number;
  carAfterFire: number;
  deforestationTrend: 'Alta' | 'Moderada' | 'Estável';
  riskLevel: SeverityLevel;
  participatoryNote: string; // restricted for 'publico'
  internalBaseRef: string; // restricted for 'publico'
  lat: number;
  lng: number;
}

export interface AirQualityStation {
  id: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  aqi: number;
  pm25: number;
  category: 'Boa' | 'Moderada' | 'Sensível' | 'Ruim' | 'Muito Ruim';
  source: string;
  updatedAt: string;
}

export interface SystemMessage {
  id: string;
  type: 'alert' | 'team';
  title: string;
  sender: string;
  senderRole?: string;
  category: 'Fogo Crítico' | 'Fumaça / Saúde' | 'Atualização de Base' | 'Coordenação de Brigada' | 'Nota Técnica';
  severity: SeverityLevel;
  timestamp: string;
  read: boolean;
  preview: string;
  body: string;
  relatedState?: string;
  relatedMunicipality?: string;
}

export interface MapLayerIds {
  gibsGeoColor: boolean;
  firmsActive: boolean;
  inpeQueimadas: boolean;
  airQuality: boolean;
  publicForests: boolean;
  windVectors: boolean;
}

export interface MapFilterState {
  state: string;
  municipality: string;
  category: LandCategory;
  period: TimeRange;
  searchQuery: string;
}

export interface AppSettings {
  themePreference: ThemePreference;
  defaultMapMode: MapMode;
  defaultLayers: MapLayerIds;
  refreshMinutes: 5 | 15 | 30 | 60;
  emailAlertsCritical: boolean;
  emailAlertsSmoke: boolean;
  pushNotifications: boolean;
  dailyDigestHour: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  timestamp: string;
  content: string;
  highlights?: { label: string; value: string }[];
  recommendations?: string[];
  filterAction?: {
    label: string;
    filter: Partial<MapFilterState>;
  };
}

export type BasemapStyle = 'satellite' | 'hybrid' | 'topo' | 'street' | 'osm';

export type ReportFrequency = 'diario' | 'semanal' | 'mensal' | 'sob_demanda';

export interface ReportSections {
  fireStats: boolean;
  airQuality: boolean;
  priorityMunicipalities: boolean;
  publicForests: boolean;
}

export interface ReportSchedule {
  id: string;
  name: string;
  stateScope: string;
  period: TimeRange;
  frequency: ReportFrequency;
  runTime: string; // HH:mm
  recipients: string;
  sections: ReportSections;
  active: boolean;
  lastRunAt?: string;
  nextRunAt: string;
  createdAt: string;
}

export interface GeneratedReport {
  id: string;
  scheduleId?: string;
  title: string;
  stateScope: string;
  period: TimeRange;
  generatedAt: string;
  hotspotsCount: number;
  criticalCount: number;
  avgAqi: number;
  sections: ReportSections;
  author: string;
}

