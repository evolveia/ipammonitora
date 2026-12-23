import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareText,
  Moon,
  Search,
  Settings,
  Sparkles,
  Sun,
  Trees,
  UserCircle,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { ROLE_LABELS } from '../services/amazonData';
import type { ModuleId } from '../types';
import { IpamLogo } from './IpamLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface NavItem {
  id: ModuleId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Visão Geral', shortLabel: 'Painel', icon: LayoutDashboard },
  { id: 'map', label: 'Mapa em Tempo Real', shortLabel: 'Mapa', icon: Map },
  { id: 'fire', label: 'Monitor do Fogo', shortLabel: 'Fogo', icon: Flame },
  { id: 'forests', label: 'Florestas Públicas', shortLabel: 'Florestas', icon: Trees },
  { id: 'copilot', label: 'Copiloto & PDF', shortLabel: 'Relatórios', icon: Sparkles },
  { id: 'messages', label: 'Mensagens e Alertas', shortLabel: 'Mensagens', icon: MessageSquareText },
  { id: 'settings', label: 'Configurações', shortLabel: 'Ajustes', icon: Settings },
  { id: 'profile', label: 'Perfil do Usuário', shortLabel: 'Perfil', icon: UserCircle },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    user,
    requestLogout,
    activeModule,
    setActiveModule,
    sidebarCollapsed,
    toggleSidebar,
    resolvedTheme,
    toggleTheme,
    mapMode,
    setMapMode,
    globalSearch,
    setGlobalSearch,
    unreadCount,
    alertSummary,
    applyFilterAndOpenMap,
  } = useApp();

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const resetScroll = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (mainRef.current) mainRef.current.scrollTop = 0;
    };
    resetScroll();
    const rafId = requestAnimationFrame(resetScroll);
    const timerId = window.setTimeout(resetScroll, 60);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [activeModule]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentNav = NAV_ITEMS.find((i) => i.id === activeModule) || NAV_ITEMS[0];
  const initials = (user?.name || 'IP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    applyFilterAndOpenMap({ searchQuery: globalSearch.trim(), period: '7d' });
  };

  const renderAvatar = (sizeClass = 'h-9 w-9') =>
    user?.avatarUrl ? (
      <img
        src={user.avatarUrl}
        alt={user.name}
        className={`${sizeClass} rounded-full object-cover shrink-0 border-2 border-[#139E46]/40`}
      />
    ) : (
      <div
        className={`${sizeClass} rounded-full bg-gradient-to-br from-[#139E46] to-[#2E6B3E] text-white text-xs font-bold flex items-center justify-center shrink-0`}
      >
        {initials}
      </div>
    );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-[#F4F7F5] dark:bg-[#091810] text-[#1A241E] dark:text-[#F1F6F3]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#139E46] focus:text-white focus:text-xs focus:font-bold focus:shadow-lg"
      >
        Ir para o conteúdo principal
      </a>
      {/* Reference-inspired curved vertical sidebar rail (IPAM deep green) */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-[#0D2417] text-white sticky top-3 my-3 ml-3 h-[calc(100vh-1.5rem)] rounded-[28px] shadow-[0_14px_34px_-14px_rgba(13,36,23,0.45)] border border-[#1F3D2B] transition-[width] duration-200 ease-out z-30 no-print ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[248px]'
        }`}
      >
        <div
          className={`h-20 flex items-center px-4 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="text-white hover:text-[#5CE08C] transition-colors cursor-pointer"
              title="IPAM Monitora"
              aria-label="IPAM Monitora"
            >
              <IpamLogo variant="mark-white" className="h-9 w-9" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveModule('overview')}
              className="flex items-center gap-2.5 text-left cursor-pointer px-1"
            >
              <IpamLogo variant="white" className="h-8" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto py-2 px-3 space-y-1.5" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            const showBadge = item.id === 'messages' && unreadCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative w-full flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#139E46] text-white shadow-[0_6px_16px_-6px_rgba(19,158,70,0.75)]'
                    : 'text-[#C6D6CC] hover:bg-[#142B1E] hover:text-white'
                } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                {!sidebarCollapsed && (
                  <span className="truncate whitespace-nowrap flex-1 text-left">
                    {item.label}
                  </span>
                )}
                {!sidebarCollapsed && showBadge && (
                  <span className="px-2 py-0.5 text-[11px] font-bold tabular-nums rounded-full bg-[#EF4444] text-white">
                    {unreadCount}
                  </span>
                )}
                {sidebarCollapsed && showBadge && (
                  <span className="absolute top-1.5 right-2.5 h-2.5 w-2.5 rounded-full bg-[#EF4444] ring-2 ring-[#0D2417]" />
                )}
                {sidebarCollapsed && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-full ml-3.5 px-3 py-1.5 rounded-full bg-[#0D2417] border border-[#1F3D2B] text-white text-xs font-medium whitespace-nowrap shadow-xl z-50">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#1F3D2B]/80 space-y-2">
          <div className={sidebarCollapsed ? 'flex justify-center' : ''}>
            <PWAInstallButton compact={sidebarCollapsed} />
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className={`w-full flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-[#B7C9BE] hover:bg-[#142B1E] hover:text-white transition-colors cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-0' : 'justify-between'
            }`}
            aria-label={sidebarCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          >
            {!sidebarCollapsed && <span className="whitespace-nowrap">Recolher menu</span>}
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Reference-inspired floating rounded Topbar */}
        <header className="sticky top-0 z-20 px-4 lg:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 no-print">
          <div className="ipam-surface h-16 rounded-[22px] px-4 lg:px-5 flex items-center justify-between gap-3">
            {/* Left: compact brand mark on mobile + module title + quick pill shortcut */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden rounded-xl bg-[#0D2417] p-1.5 shrink-0">
                <IpamLogo variant="mark-white" className="h-5 w-5 text-white" />
              </div>
              <span className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] truncate whitespace-nowrap">
                {currentNav.label}
              </span>
              <div className="hidden xl:flex items-center gap-2 ml-2">
                <button
                  type="button"
                  onClick={() => setActiveModule('map')}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeModule === 'map'
                      ? 'bg-[#139E46] text-white'
                      : 'bg-[#139E46]/12 text-[#0F843A] dark:text-[#5CE08C] hover:bg-[#139E46]/20'
                  }`}
                >
                  Mapa ao vivo
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('settings')}
                  className={`h-8 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeModule === 'settings'
                      ? 'bg-[#139E46] text-white'
                      : 'bg-[#ECF2EE] dark:bg-[#0D2417] text-[#4D5E54] dark:text-[#B7C9BE] hover:text-[#139E46]'
                  }`}
                >
                  Configurações
                </button>
              </div>
            </div>

            {/* Center: pill global search */}
            <form onSubmit={handleGlobalSearchSubmit} className="hidden md:flex flex-1 max-w-sm lg:max-w-md mx-2">
              <div className="relative w-full">
                <Search className="h-4 w-4 text-[#6C7D72] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Buscar município, gleba ou foco..."
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs text-[#1A241E] dark:text-[#F1F6F3] placeholder:text-[#6C7D72] focus:outline-none focus:ring-2 focus:ring-[#139E46]/35 focus:border-[#139E46]"
                />
              </div>
            </form>

            {/* Right: segmented Claro/Escuro pill + mode + bell + avatar */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                className="hidden sm:inline-flex items-center gap-1 p-1 rounded-full bg-[#ECF2EE] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] cursor-pointer"
                aria-label="Alternar tema claro e escuro"
                title="Alternar tema"
              >
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    resolvedTheme === 'light'
                      ? 'bg-[#139E46] text-white'
                      : 'text-[#849B8D]'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" />
                  Claro
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    resolvedTheme === 'dark'
                      ? 'bg-[#139E46] text-white'
                      : 'text-[#4D5E54]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  Escuro
                </span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="sm:hidden h-9 w-9 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] flex items-center justify-center text-[#4D5E54] dark:text-[#B7C9BE] cursor-pointer"
                aria-label="Alternar tema"
              >
                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {alertSummary.totalAlerts > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveModule('map')}
                  className="hidden md:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-red-500/12 text-red-700 dark:text-red-300 border border-red-500/25 text-[11px] font-bold hover:bg-red-500/20 transition-colors cursor-pointer whitespace-nowrap"
                  title={alertSummary.reasons.join(' · ')}
                  aria-label={`Ver ${alertSummary.totalAlerts} alerta(s) de limiar excedido no mapa`}
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span className="tabular-nums">{alertSummary.totalAlerts}</span>
                  <span className="hidden xl:inline">alerta(s)</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveModule('messages')}
                className="relative h-9 w-9 rounded-full bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] flex items-center justify-center text-[#4D5E54] dark:text-[#B7C9BE] transition-colors cursor-pointer"
                aria-label={`Notificações e mensagens (${unreadCount} não lidas)`}
              >
                <Bell className="h-[17px] w-[17px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveModule('copilot')}
                className="hidden lg:inline-flex h-9 px-4 rounded-full bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                Relatórios PDF
              </button>

              {/* User Avatar Menu */}
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full p-0.5 hover:ring-2 hover:ring-[#139E46]/35 transition-all cursor-pointer"
                  aria-label="Menu do usuário"
                >
                  {renderAvatar('h-9 w-9')}
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-2.5 w-64 rounded-3xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-2xl p-2.5 z-50 animate-ipam-enter">
                    <div className="flex items-center gap-3 px-3 py-2.5 border-b border-[#DCE5DF] dark:border-[#1F3D2B]">
                      {renderAvatar('h-10 w-10')}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] truncate">
                          {user?.name}
                        </p>
                        <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7] truncate">
                          {user ? ROLE_LABELS[user.role] : ''}
                        </p>
                      </div>
                    </div>
                    <div className="pt-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModule('profile');
                          setUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] cursor-pointer"
                      >
                        <UserCircle className="h-4 w-4 text-[#139E46]" />
                        Editar Perfil e Foto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModule('settings');
                          setUserMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] cursor-pointer"
                      >
                        <Settings className="h-4 w-4 text-[#6C7D72]" />
                        Configurações
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          requestLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-2xl text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                        Sair da Plataforma
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable module viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          ref={mainRef}
          className="flex-1 w-full max-w-[1640px] mx-auto px-4 lg:px-6 pt-3 pb-24 lg:pb-8 focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile / Tablet Bottom Navigation Bar (< 1024px) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0D2417]/95 backdrop-blur border-t border-[#DCE5DF] dark:border-[#1F3D2B] safe-pb no-print"
        aria-label="Navegação inferior"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {[
            { id: 'overview' as ModuleId, label: 'Painel', icon: LayoutDashboard },
            { id: 'map' as ModuleId, label: 'Mapa', icon: Map },
            { id: 'fire' as ModuleId, label: 'Alertas', icon: Flame },
            { id: 'messages' as ModuleId, label: 'Mensagens', icon: MessageSquareText, badge: unreadCount },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeModule === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveModule(tab.id);
                  setMobileMoreOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#139E46]' : 'text-[#4D5E54] dark:text-[#9FB4A7]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[11px] font-medium whitespace-nowrap">{tab.label}</span>
                {tab.badge && tab.badge > 0 ? (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-[16px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
              mobileMoreOpen || ['forests', 'copilot', 'settings', 'profile'].includes(activeModule)
                ? 'text-[#139E46]'
                : 'text-[#4D5E54] dark:text-[#9FB4A7]'
            }`}
          >
            <Menu className="h-5 w-5" />
            <span className="text-[11px] font-medium whitespace-nowrap">Mais</span>
          </button>
        </div>
      </nav>

      {/* Mobile slide-up menu sheet */}
      {mobileMoreOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex items-end bg-black/45 no-print" onClick={() => setMobileMoreOpen(false)}>
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-[#142B1E] border-t border-[#DCE5DF] dark:border-[#1F3D2B] p-5 safe-pb animate-ipam-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">Mais módulos</h3>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="p-2 rounded-xl text-[#6C7D72] cursor-pointer"
                aria-label="Fechar menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) => ['forests', 'copilot', 'settings', 'profile'].includes(i.id)).map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex items-center gap-2.5 p-3.5 rounded-2xl border text-left text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#139E46] text-white border-[#139E46]'
                        : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#1A241E] dark:text-[#F1F6F3] border-[#DCE5DF] dark:border-[#1F3D2B]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 pt-4 border-t border-[#DCE5DF] dark:border-[#1F3D2B] space-y-3">
              <PWAInstallButton />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 p-1 rounded-full bg-[#ECF2EE] dark:bg-[#0D2417]">
                  <button
                    type="button"
                    onClick={() => setMapMode('simplificado')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full cursor-pointer ${
                      mapMode === 'simplificado'
                        ? 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-white'
                        : 'text-[#4D5E54] dark:text-[#9FB4A7]'
                    }`}
                  >
                    Simplificado
                  </button>
                  <button
                    type="button"
                    onClick={() => setMapMode('cientifico')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full cursor-pointer ${
                      mapMode === 'cientifico'
                        ? 'bg-white dark:bg-[#142B1E] text-[#1A241E] dark:text-white'
                        : 'text-[#4D5E54] dark:text-[#9FB4A7]'
                    }`}
                  >
                    Científico
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    requestLogout();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Sair
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
