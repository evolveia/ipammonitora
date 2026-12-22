import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Download,
  Flame,
  Globe2,
  Layers,
  RefreshCw,
  RotateCcw,
  Satellite,
  ShieldCheck,
  Trees,
  Wind,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useFilteredHotspots } from '../hooks/useFilteredHotspots';
import {
  AIR_QUALITY_STATIONS,
  AMAZON_STATES,
  LAND_CATEGORIES,
  SEVERITY_META,
  STATE_NAMES,
  getApiIntegrationStatus,
} from '../services/amazonData';
import { BASEMAP_OPTIONS, attachBasemapLayers } from '../services/mapBasemaps';
import { downloadCsvFile, downloadJsonFile } from '../services/pdfReportService';
import type { BasemapStyle, FireHotspot, MapLayerIds, TimeRange } from '../types';

function getYesterdayUtcIsoDate(): string {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export const RealtimeMapModule: React.FC = () => {
  const {
    hotspots,
    publicForests,
    basemapStyle,
    setBasemapStyle,
    mapMode,
    setMapMode,
    mapFilters,
    updateMapFilters,
    resetMapFilters,
    activeLayers,
    toggleLayer,
    resolvedTheme,
    pushToast,
    addAuditEntry,
  } = useApp();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const basemapLayersRef = useRef<L.TileLayer[]>([]);
  const remoteLayersRef = useRef<{
    gibs?: L.TileLayer;
    firmsWms?: L.TileLayer.WMS;
    inpeWms?: L.TileLayer.WMS;
    waqi?: L.TileLayer;
  }>({});

  const [selectedSpot, setSelectedSpot] = useState<FireHotspot | null>(null);
  const [layerDrawerOpen, setLayerDrawerOpen] = useState(true);
  const [lastSync, setLastSync] = useState('Agora mesmo');

  const filteredHotspots = useFilteredHotspots(mapFilters);
  const apiStatus = useMemo(() => getApiIntegrationStatus(), []);

  const availableMunicipalities = useMemo(() => {
    const list = hotspots
      .filter((h) => mapFilters.state === 'Todos' || h.state === mapFilters.state)
      .map((h) => h.municipality);
    return ['Todos', ...Array.from(new Set(list)).sort()];
  }, [hotspots, mapFilters.state]);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-6.4, -57.2],
      zoom: 5,
      minZoom: 4,
      maxZoom: 17,
      zoomControl: true,
    });

    overlayGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      overlayGroupRef.current = null;
      basemapLayersRef.current = [];
      remoteLayersRef.current = {};
    };
  }, []);

  // Sync zero-key satellite / hybrid / topo / street / OSM basemap
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    basemapLayersRef.current.forEach((l) => map.removeLayer(l));
    basemapLayersRef.current = attachBasemapLayers(map, basemapStyle, resolvedTheme === 'dark');
  }, [basemapStyle, resolvedTheme]);

  // Sync optional remote satellite/OGC overlay layers (only when toggled / key exists)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // NASA GIBS GOES-East GeoColor WMTS (open, zero key)
    if (remoteLayersRef.current.gibs) {
      map.removeLayer(remoteLayersRef.current.gibs);
      remoteLayersRef.current.gibs = undefined;
    }
    if (activeLayers.gibsGeoColor) {
      const gibsDate = getYesterdayUtcIsoDate();
      remoteLayersRef.current.gibs = L.tileLayer(
        `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/GOES-East_ABI_GeoColor/default/${gibsDate}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.jpg`,
        {
          opacity: 0.42,
          maxZoom: 6,
          maxNativeZoom: 6,
          attribution: 'NASA GIBS / GOES-East',
        },
      ).addTo(map);
    }

    // NASA FIRMS WMS (only when env key is present)
    if (remoteLayersRef.current.firmsWms) {
      map.removeLayer(remoteLayersRef.current.firmsWms);
      remoteLayersRef.current.firmsWms = undefined;
    }
    const firmsKey = import.meta.env.VITE_FIRMS_MAP_KEY as string | undefined;
    if (activeLayers.firmsActive && firmsKey) {
      remoteLayersRef.current.firmsWms = L.tileLayer
        .wms(`https://firms.modaps.eosdis.nasa.gov/wms/key/${firmsKey}/`, {
          layers: 'fires_viirs_24',
          format: 'image/png',
          transparent: true,
          opacity: 0.85,
          attribution: 'NASA FIRMS VIIRS 375m',
        })
        .addTo(map);
    }

    // INPE Queimadas / TerraBrasilis WMS
    if (remoteLayersRef.current.inpeWms) {
      map.removeLayer(remoteLayersRef.current.inpeWms);
      remoteLayersRef.current.inpeWms = undefined;
    }
    if (activeLayers.inpeQueimadas) {
      remoteLayersRef.current.inpeWms = L.tileLayer
        .wms('https://terrabrasilis.dpi.inpe.br/geoserver/ows', {
          layers: 'queimadas:focos',
          format: 'image/png',
          transparent: true,
          opacity: 0.45,
          attribution: 'INPE TerraBrasilis',
        })
        .addTo(map);
    }

    // WAQI / Google Air Quality Tiles
    if (remoteLayersRef.current.waqi) {
      map.removeLayer(remoteLayersRef.current.waqi);
      remoteLayersRef.current.waqi = undefined;
    }
    const waqiToken = import.meta.env.VITE_WAQI_TOKEN as string | undefined;
    const googleKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
    if (activeLayers.airQuality && waqiToken) {
      remoteLayersRef.current.waqi = L.tileLayer(
        `https://tiles.aqicn.org/tiles/usepa-pm25/{z}/{x}/{y}.png?token=${waqiToken}`,
        { opacity: 0.55, attribution: 'WAQI PM2.5' },
      ).addTo(map);
    } else if (activeLayers.airQuality && googleKey) {
      remoteLayersRef.current.waqi = L.tileLayer(
        `https://airquality.googleapis.com/v1/mapTypes/UAQI_RED_GREEN/heatmapTiles/{z}/{x}/{y}?key=${googleKey}`,
        { opacity: 0.5, attribution: 'Google Air Quality' },
      ).addTo(map);
    }
  }, [activeLayers]);

  // Sync interactive filtered hotspots, forests, air quality, wind vectors
  useEffect(() => {
    const group = overlayGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    if (activeLayers.publicForests) {
      publicForests.forEach((fp) => {
        if (mapFilters.state !== 'Todos' && fp.state !== mapFilters.state) return;
        const radius = Math.sqrt(fp.areaHa) * 42;
        L.circle([fp.lat, fp.lng], {
          radius,
          color: '#34D399',
          weight: 2,
          dashArray: '6 5',
          fillColor: '#139E46',
          fillOpacity: 0.2,
        })
          .bindTooltip(`${fp.name} · ${fp.areaHa.toLocaleString('pt-BR')} ha`, { direction: 'top' })
          .addTo(group);
      });
    }

    if (activeLayers.airQuality) {
      AIR_QUALITY_STATIONS.forEach((st) => {
        if (mapFilters.state !== 'Todos' && st.state !== mapFilters.state) return;
        const color = st.aqi >= 180 ? '#EF4444' : st.aqi >= 150 ? '#38BDF8' : st.aqi >= 100 ? '#F59E0B' : '#10B981';
        L.circle([st.lat, st.lng], {
          radius: 98000,
          color: 'transparent',
          fillColor: color,
          fillOpacity: 0.26,
        }).addTo(group);

        L.circleMarker([st.lat, st.lng], {
          radius: 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#38BDF8',
          fillOpacity: 0.95,
        })
          .bindTooltip(`${st.city}/${st.state} · AQI ${st.aqi} · PM2.5 ${st.pm25} µg/m³`, { direction: 'top' })
          .addTo(group);
      });
    }

    if (activeLayers.firmsActive || activeLayers.inpeQueimadas) {
      filteredHotspots.forEach((spot) => {
        if (!activeLayers.firmsActive && spot.source === 'NASA FIRMS') return;
        if (!activeLayers.inpeQueimadas && spot.source === 'INPE Queimadas') return;

        const meta = SEVERITY_META[spot.severity];
        const marker = L.circleMarker([spot.lat, spot.lng], {
          radius: spot.severity === 'critico' ? 10 : spot.severity === 'alto' ? 8 : 6.5,
          color: '#FFFFFF',
          weight: 2,
          fillColor: meta.color,
          fillOpacity: 0.94,
        });

        marker.bindTooltip(`${spot.code} · ${spot.municipality}/${spot.state} · FRP ${spot.frp.toFixed(1)} MW`, {
          direction: 'top',
        });

        marker.on('click', () => {
          setSelectedSpot(spot);
          map.flyTo([spot.lat, spot.lng], Math.max(map.getZoom(), 8), { duration: 0.5 });
        });

        marker.addTo(group);

        if (activeLayers.windVectors && (spot.severity === 'critico' || spot.severity === 'alto')) {
          const rad = ((spot.windDirectionDeg - 90) * Math.PI) / 180;
          const dLat = Math.sin(rad) * 0.45;
          const dLng = Math.cos(rad) * 0.45;
          L.polyline(
            [
              [spot.lat, spot.lng],
              [spot.lat + dLat, spot.lng + dLng],
            ],
            {
              color: '#38BDF8',
              weight: 2.2,
              dashArray: '4 4',
              opacity: 0.9,
            },
          ).addTo(group);
        }
      });
    }

    if (filteredHotspots.length > 0 && mapFilters.state !== 'Todos') {
      const bounds = L.latLngBounds(filteredHotspots.map((s) => [s.lat, s.lng] as [number, number]));
      if (bounds.isValid()) {
        map.fitBounds(bounds.pad(0.45), { maxZoom: 8, duration: 0.45 });
      }
    }
  }, [activeLayers, filteredHotspots, publicForests, mapFilters.state]);

  const handleRefresh = () => {
    const now = new Date();
    setLastSync(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
    pushToast('Camadas sincronizadas', `${filteredHotspots.length} ocorrências exibidas no recorte atual.`, 'success');
  };

  const handleExportCsv = () => {
    const header = 'Codigo,Estado,Municipio,Categoria,Severidade,FRP_MW,Confianca,Area_ha,PM25,AQI,Fonte\n';
    const rows = filteredHotspots
      .map(
        (h) =>
          `${h.code},${h.state},"${h.municipality}","${h.category}",${h.severity},${h.frp},${h.confidence},${h.areaHa},${h.pm25},${h.aqi},"${h.source}"`,
      )
      .join('\n');
    downloadCsvFile(`ipam-monitora-focos-${mapFilters.state.toLowerCase()}.csv`, header + rows);
    addAuditEntry(`Exportou CSV com ${filteredHotspots.length} focos`, 'Mapa em Tempo Real');
    pushToast('CSV exportado', `${filteredHotspots.length} registros salvos.`, 'success');
  };

  const handleExportSpotJson = (spot: FireHotspot) => {
    downloadJsonFile(`foco-${spot.code.toLowerCase()}.json`, spot);
    pushToast('Download concluído', `Arquivo foco-${spot.code.toLowerCase()}.json salvo.`, 'success');
  };

  const layerItems: { id: keyof MapLayerIds; label: string; desc: string; latency: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'firmsActive', label: 'NASA FIRMS (VIIRS 375m / MODIS)', desc: 'Focos ativos de alta resolução', latency: '15 min', icon: Flame },
    { id: 'inpeQueimadas', label: 'INPE Queimadas / TerraBrasilis', desc: 'Camada OGC WMS/WFS oficial', latency: '15–45 min', icon: Flame },
    { id: 'publicForests', label: 'Florestas Públicas (FPND)', desc: 'Perímetros cadastrais prioritários', latency: 'Mensal', icon: Trees },
    { id: 'airQuality', label: 'Qualidade do Ar / Fumaça', desc: 'Estações PM2.5 / AQI', latency: '15 min', icon: Wind },
    { id: 'windVectors', label: 'Vetores de Vento', desc: 'Direção estimada de propagação', latency: 'Horária', icon: Wind },
    { id: 'gibsGeoColor', label: 'NASA GIBS (GOES-East GeoColor)', desc: 'Nuvens e cobertura geoestacionária WMTS', latency: '30–50 min', icon: Satellite },
  ];

  const periods: { id: TimeRange; label: string }[] = [
    { id: '6h', label: '6h' },
    { id: '24h', label: '24h' },
    { id: '48h', label: '48h' },
    { id: '7d', label: '7d' },
    { id: 'd1', label: 'D+1' },
  ];

  return (
    <div className="space-y-4 animate-ipam-enter">
      {/* Header & actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A241E] dark:text-[#F1F6F3]">
            Mapa de Geolocalização em Tempo Real
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#4D5E54] dark:text-[#B7C9BE]">
            {filteredHotspots.length} ocorrências visíveis · Base:{' '}
            {BASEMAP_OPTIONS.find((b) => b.id === basemapStyle)?.shortLabel} · Sincronizado: {lastSync}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-0.5 rounded-xl bg-[#ECF2EE] dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B]">
            <button
              type="button"
              onClick={() => setMapMode('simplificado')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                mapMode === 'simplificado'
                  ? 'bg-white dark:bg-[#0D2417] text-[#1A241E] dark:text-white'
                  : 'text-[#4D5E54] dark:text-[#849B8D]'
              }`}
            >
              Simplificado
            </button>
            <button
              type="button"
              onClick={() => setMapMode('cientifico')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                mapMode === 'cientifico'
                  ? 'bg-white dark:bg-[#0D2417] text-[#1A241E] dark:text-white'
                  : 'text-[#4D5E54] dark:text-[#849B8D]'
              }`}
            >
              Científico
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLayerDrawerOpen((v) => !v)}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5 text-[#139E46]" />
            Camadas
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-xl bg-[#139E46] hover:bg-[#0F843A] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={mapFilters.state}
          onChange={(e) => updateMapFilters({ state: e.target.value, municipality: 'Todos' })}
          aria-label="Filtrar por estado"
          className="h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
        >
          {AMAZON_STATES.map((st) => (
            <option key={st} value={st}>
              {st === 'Todos' ? 'Estado: Toda a Amazônia' : `${st} — ${STATE_NAMES[st]}`}
            </option>
          ))}
        </select>

        <select
          value={mapFilters.municipality}
          onChange={(e) => updateMapFilters({ municipality: e.target.value })}
          aria-label="Filtrar por município"
          className="h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
        >
          {availableMunicipalities.map((m) => (
            <option key={m} value={m}>
              {m === 'Todos' ? 'Município: Todos' : m}
            </option>
          ))}
        </select>

        <select
          value={mapFilters.category}
          onChange={(e) => updateMapFilters({ category: e.target.value as typeof mapFilters.category })}
          aria-label="Filtrar por categoria fundiária"
          className="h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-medium text-[#1A241E] dark:text-[#F1F6F3]"
        >
          {LAND_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'Todas' ? 'Categoria: Todas' : cat}
            </option>
          ))}
        </select>

        <div className="flex items-center p-0.5 rounded-xl bg-[#ECF2EE] dark:bg-[#0D2417] border border-[#DCE5DF] dark:border-[#1F3D2B]">
          {periods.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => updateMapFilters({ period: p.id })}
              className={`flex-1 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                mapFilters.period === p.id
                  ? 'bg-white dark:bg-[#142B1E] text-[#139E46]'
                  : 'text-[#4D5E54] dark:text-[#849B8D]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={resetMapFilters}
          className="h-9 px-3 rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] hover:bg-[#ECF2EE] dark:hover:bg-[#193525] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#4D5E54] dark:text-[#B7C9BE] inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Exibir tudo
        </button>
      </div>

      {/* Map viewport + side layer panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div
          className={`${
            layerDrawerOpen ? 'lg:col-span-8 xl:col-span-9' : 'lg:col-span-12'
          } relative rounded-2xl overflow-hidden border border-[#DCE5DF] dark:border-[#1F3D2B] min-h-[500px] h-[64vh] bg-[#0D2417]`}
        >
          <div ref={mapContainerRef} className="w-full h-full" />

          {/* Floating Basemap Model Switcher (zero-key satellite / hybrid / topo / street / OSM) */}
          <div className="absolute top-3 left-14 z-[400] flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-[#142B1E]/95 border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-md">
            <Globe2 className="h-3.5 w-3.5 text-[#139E46] mx-1.5 shrink-0 hidden sm:block" />
            {BASEMAP_OPTIONS.map((bm) => (
              <button
                key={bm.id}
                type="button"
                onClick={() => setBasemapStyle(bm.id as BasemapStyle)}
                title={bm.description}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  basemapStyle === bm.id
                    ? 'bg-[#139E46] text-white'
                    : 'text-[#1A241E] dark:text-[#F1F6F3] hover:bg-[#ECF2EE] dark:hover:bg-[#193525]'
                }`}
              >
                {bm.shortLabel}
              </button>
            ))}
          </div>

          {/* Forecast banner for D+1 */}
          {mapFilters.period === 'd1' && (
            <div className="absolute top-14 left-14 z-[400] max-w-xs rounded-xl bg-[#0D2417]/90 text-white border border-[#1F3D2B] px-3.5 py-2 text-xs shadow-lg">
              <strong className="font-semibold text-[#5CE08C]">Projeção D+1:</strong>{' '}
              estimativa baseada em vento predominante e umidade relativa do ar.
            </div>
          )}

          {/* Legend overlay */}
          <div className="absolute bottom-3 left-3 z-[400] rounded-xl bg-white/95 dark:bg-[#142B1E]/95 border border-[#DCE5DF] dark:border-[#1F3D2B] px-3 py-2 shadow-md flex flex-wrap items-center gap-3 text-[11px] font-medium text-[#1A241E] dark:text-[#F1F6F3]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
              Crítico
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
              Alto
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EAB308]" />
              Moderado
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
              PM2.5 / Ar
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" />
              FPND
            </span>
          </div>

          {/* Selected hotspot drawer card */}
          {selectedSpot && (
            <div className="absolute top-3 right-3 z-[400] w-72 max-w-[calc(100%-1.5rem)] rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-xl p-4 animate-ipam-enter">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono text-[#6C7D72] dark:text-[#849B8D]">
                    {selectedSpot.code} · {selectedSpot.sensor}
                  </p>
                  <h3 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.municipality}, {selectedSpot.state}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSpot(null)}
                  className="p-1 rounded-lg text-[#6C7D72] hover:bg-[#F4F7F5] dark:hover:bg-[#193525] cursor-pointer"
                  aria-label="Fechar detalhes do foco"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-[#4D5E54] dark:text-[#B7C9BE]">
                {selectedSpot.territoryName}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
                <div>
                  <span className="text-[#6C7D72] dark:text-[#849B8D] block">FRP</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.frp.toFixed(1)} MW
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#849B8D] block">Confiança</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.confidence}%
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#849B8D] block">Área estimada</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.areaHa.toLocaleString('pt-BR')} ha
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#849B8D] block">Qualidade do Ar</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.aqi} AQI
                  </strong>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center justify-between">
                <span className="text-[11px] text-[#6C7D72] dark:text-[#849B8D]">
                  {selectedSpot.source} · {selectedSpot.detectedAt}
                </span>
                <button
                  type="button"
                  onClick={() => handleExportSpotJson(selectedSpot)}
                  className="text-[11px] font-semibold text-[#139E46] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  JSON
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Layers & basemap metadata drawer */}
        {layerDrawerOpen && (
          <aside className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] p-4 flex flex-col gap-4 max-h-[64vh] overflow-y-auto">
            <div>
              <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-2">
                Modelos de mapa base (sem chave)
              </h2>
              <div className="space-y-1.5">
                {BASEMAP_OPTIONS.map((bm) => (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() => setBasemapStyle(bm.id as BasemapStyle)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                      basemapStyle === bm.id
                        ? 'bg-[#139E46]/10 border-[#139E46]/50 font-semibold text-[#139E46]'
                        : 'bg-[#F4F7F5] dark:bg-[#0D2417] border-transparent text-[#1A241E] dark:text-[#F1F6F3] hover:border-[#DCE5DF] dark:hover:border-[#1F3D2B]'
                    }`}
                  >
                    <p>{bm.label}</p>
                    <p className="text-[10px] font-normal text-[#6C7D72] dark:text-[#849B8D]">
                      {bm.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B]">
              <h2 className="text-sm font-bold text-[#1A241E] dark:text-[#F1F6F3] mb-2">
                Camadas operacionais
              </h2>
              <div className="space-y-2">
                {layerItems.map((layer) => {
                  const Icon = layer.icon;
                  const enabled = activeLayers[layer.id];
                  return (
                    <label
                      key={layer.id}
                      className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer ${
                        enabled
                          ? 'bg-[#139E46]/8 border-[#139E46]/40'
                          : 'bg-[#F4F7F5] dark:bg-[#0D2417] border-transparent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={enabled}
                        onChange={() => toggleLayer(layer.id)}
                        className="mt-0.5 accent-[#139E46] h-4 w-4 rounded cursor-pointer shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5 text-[#139E46] shrink-0" />
                          <span className="text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] leading-snug">
                            {layer.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[10px] text-[#6C7D72] dark:text-[#849B8D]">
                          {layer.desc} · {layer.latency}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {mapMode === 'cientifico' && (
              <div className="pt-3 border-t border-[#DCE5DF] dark:border-[#1F3D2B] space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#1A241E] dark:text-[#F1F6F3]">
                  <ShieldCheck className="h-4 w-4 text-[#139E46]" />
                  Metadados técnicos das fontes
                </div>
                {apiStatus.map((api) => (
                  <div key={api.id} className="rounded-xl bg-[#F4F7F5] dark:bg-[#0D2417] p-2.5 text-[11px] space-y-0.5">
                    <p className="font-semibold text-[#1A241E] dark:text-[#F1F6F3]">{api.name}</p>
                    <p className="text-[#4D5E54] dark:text-[#B7C9BE]">{api.mode}</p>
                    <p className="font-mono text-[10px] text-[#6C7D72] dark:text-[#849B8D] truncate">
                      {api.endpoint}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
};

export default RealtimeMapModule;
