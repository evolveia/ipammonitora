import React, { useMemo } from 'react';
import { CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getApiIntegrationStatus } from '../services/amazonData';
import type { MapLayerIds, ThemePreference } from '../types';

export const SettingsModule: React.FC = () => {
  const { settings, updateSettings, pushToast } = useApp();
  const integrations = useMemo(() => getApiIntegrationStatus(), []);

  const toggleDefaultLayer = (key: keyof MapLayerIds) => {
    updateSettings({
      defaultLayers: { ...settings.defaultLayers, [key]: !settings.defaultLayers[key] },
    });
    pushToast('Preferência salva', 'As camadas padrão foram atualizadas.', 'success');
  };

  return (
    <div className="w-full space-y-6 animate-ipam-enter">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
          Configurações
        </h1>
        <p className="mt-1 text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
          Personalize aparência, comportamento inicial do mapa, alertas e acompanhe o status das integrações de dados.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Appearance & Map defaults */}
      <section className="xl:col-span-7 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-2">
              Tema da interface
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'light', label: 'Claro' },
                  { id: 'dark', label: 'Escuro' },
                  { id: 'system', label: 'Sistema' },
                ] as { id: ThemePreference; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    updateSettings({ themePreference: t.id });
                    pushToast('Tema atualizado', `Modo selecionado: ${t.label}.`, 'info');
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.themePreference === t.id
                      ? 'bg-[#139E46] text-white border-[#139E46]'
                      : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#1A241E] dark:text-[#F1F6F3] border-[#DCE5DF] dark:border-[#1F3D2B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-2">
              Modo inicial do mapa
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'simplificado', label: 'Simplificado' },
                  { id: 'cientifico', label: 'Científico' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    updateSettings({ defaultMapMode: m.id });
                    pushToast('Modo padrão salvo', `O mapa abrirá em modo ${m.label}.`, 'success');
                  }}
                  className={`h-10 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.defaultMapMode === m.id
                      ? 'bg-[#139E46] text-white border-[#139E46]'
                      : 'bg-[#F4F7F5] dark:bg-[#0D2417] text-[#1A241E] dark:text-[#F1F6F3] border-[#DCE5DF] dark:border-[#1F3D2B]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
          <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-3">
            Camadas ativas por padrão no mapa
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {(
              [
                ['gibsGeoColor', 'NASA GIBS GeoColor'],
                ['firmsActive', 'NASA FIRMS VIIRS 375m'],
                ['inpeQueimadas', 'INPE Queimadas WMS'],
                ['airQuality', 'Qualidade do Ar / Fumaça'],
                ['publicForests', 'Florestas Públicas (FPND)'],
                ['windVectors', 'Vetores de Vento'],
              ] as [keyof MapLayerIds, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={settings.defaultLayers[key]}
                  onChange={() => toggleDefaultLayer(key)}
                  className="accent-[#139E46] h-4 w-4 rounded cursor-pointer"
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        <div className="pt-5 border-t border-[#DCE5DF] dark:border-[#1F3D2B] grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-2">
              Frequência de atualização automática
            </label>
            <select
              value={settings.refreshMinutes}
              onChange={(e) => {
                updateSettings({ refreshMinutes: Number(e.target.value) as 5 | 15 | 30 | 60 });
                pushToast('Frequência atualizada', `Intervalo definido para ${e.target.value} min.`, 'info');
              }}
              className="w-full h-10 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
            >
              <option value={5}>A cada 5 minutos</option>
              <option value={15}>A cada 15 minutos</option>
              <option value={30}>A cada 30 minutos</option>
              <option value={60}>A cada 1 hora</option>
            </select>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Alertas por e-mail e notificação
            </h2>
            {[
              ['emailAlertsCritical', 'Alertas de fogo crítico por e-mail'],
              ['emailAlertsSmoke', 'Alertas de fumaça e PM2.5 severo'],
              ['pushNotifications', 'Notificações imediatas no navegador'],
            ].map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-xs text-[#4D5E54] dark:text-[#B7C9BE] cursor-pointer">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={settings[key as 'emailAlertsCritical' | 'emailAlertsSmoke' | 'pushNotifications']}
                  onChange={(e) =>
                    updateSettings({ [key]: e.target.checked } as Partial<typeof settings>)
                  }
                  className="accent-[#139E46] h-4 w-4 rounded cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Integration status panel (never exposing secret values) */}
      <section className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#139E46]" />
          <div>
            <h2 className="text-base font-bold text-[#1A241E] dark:text-[#F1F6F3]">
              Status das integrações geoespaciais
            </h2>
            <p className="text-xs text-[#6C7D72] dark:text-[#9FB4A7]">
              Variáveis verificadas via ambiente de build sem exposição de credenciais no navegador.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[#DCE5DF] dark:divide-[#1F3D2B]">
          {integrations.map((item) => (
            <div key={item.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3]">{item.name}</p>
                <p className="text-[#6C7D72] dark:text-[#9FB4A7] font-mono text-[11px]">
                  {item.envVar} · Latência: {item.latency}
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 font-semibold shrink-0">
                {item.configured ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-[#139E46]" />
                    <span className="text-[#139E46]">{item.mode}</span>
                  </>
                ) : (
                  <>
                    <Info className="h-4 w-4 text-[#F59E0B]" />
                    <span className="text-amber-700 dark:text-amber-400">{item.mode}</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
};

export default SettingsModule;
