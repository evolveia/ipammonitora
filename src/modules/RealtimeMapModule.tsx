import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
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
import { VERIFIED_ENDPOINTS } from '../services/liveDataService';
import { downloadCsvFile, downloadJsonFile } from '../services/pdfReportService';
import type { BasemapStyle, FireHotspot, MapLayerIds, TimeRange } from '../types';

function windColor(speedKmh: number): string {
  if (speedKmh >= 25) return '#EF4444';
  if (speedKmh >= 16) return '#F59E0B';
  if (speedKmh >= 9) return '#38BDF8';
  return '#5CE08C';
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
    settings,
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
  } = useApp();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const basemapLayersRef = useRef<L.TileLayer[]>([]);
  const remoteLayersRef = useRef<{
    gibs?: L.TileLayer;
    firmsWms?: L.TileLayer.WMS;
    inpeWms?: L.TileLayer.WMS;
    inpeAlertsWms?: L.TileLayer.WMS;
    ucWms?: L.TileLayer.WMS;
    amzBorderWms?: L.TileLayer.WMS;
    waqi?: L.TileLayer;
  }>({});

  const [selectedSpot, setSelectedSpot] = useState<FireHotspot | null>(null);
  const [layerDrawerOpen, setLayerDrawerOpen] = useState(true);

  const filteredHotspots = useFilteredHotspots(mapFilters);
  const apiStatus = useMemo(() => getApiIntegrationStatus(), []);
  const airStations = liveAirStations.length > 0 ? liveAirStations : AIR_QUALITY_STATIONS;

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

  // Sync verified real satellite/OGC overlay layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // 1. NASA GIBS GOES-East GeoColor WMTS (Level 7, always-latest, zero key)
    if (remoteLayersRef.current.gibs) {
      map.removeLayer(remoteLayersRef.current.gibs);
      remoteLayersRef.current.gibs = undefined;
    }
    if (activeLayers.gibsGeoColor) {
      remoteLayersRef.current.gibs = L.tileLayer(VERIFIED_ENDPOINTS.GIBS_GEOCOLOR_TILE_URL, {
        opacity: 0.36,
        maxZoom: 12,
        maxNativeZoom: 7,
        attribution: 'NASA GIBS / GOES-East GeoColor',
      }).addTo(map);
    }

    // 2. Florestas Públicas / UCs & Limite Amazônia Legal (INPE TerraBrasilis WMS, zero key)
    if (remoteLayersRef.current.ucWms) {
      map.removeLayer(remoteLayersRef.current.ucWms);
      remoteLayersRef.current.ucWms = undefined;
    }
    if (remoteLayersRef.current.amzBorderWms) {
      map.removeLayer(remoteLayersRef.current.amzBorderWms);
      remoteLayersRef.current.amzBorderWms = undefined;
    }
    if (activeLayers.publicForests) {
      remoteLayersRef.current.amzBorderWms = L.tileLayer
        .wms(VERIFIED_ENDPOINTS.INPE_PRODES_WMS_URL, {
          layers: VERIFIED_ENDPOINTS.INPE_AMZ_BORDER_LAYER,
          format: 'image/png',
          transparent: true,
          opacity: 0.72,
          attribution: 'INPE Amazônia Legal',
        })
        .addTo(map);

      remoteLayersRef.current.ucWms = L.tileLayer
        .wms(VERIFIED_ENDPOINTS.INPE_PRODES_WMS_URL, {
          layers: VERIFIED_ENDPOINTS.INPE_UC_LAYER,
          format: 'image/png',
          transparent: true,
          opacity: 0.45,
          attribution: 'INPE / Unidades de Conservação',
        })
        .addTo(map);
    }

    // 3. NASA FIRMS WMS (only when env key is present)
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

    // 4. INPE Queimadas WMS (verified endpoint + active layers, zero key)
    if (remoteLayersRef.current.inpeWms) {
      map.removeLayer(remoteLayersRef.current.inpeWms);
      remoteLayersRef.current.inpeWms = undefined;
    }
    if (remoteLayersRef.current.inpeAlertsWms) {
      map.removeLayer(remoteLayersRef.current.inpeAlertsWms);
      remoteLayersRef.current.inpeAlertsWms = undefined;
    }
    if (activeLayers.inpeQueimadas) {
      remoteLayersRef.current.inpeWms = L.tileLayer
        .wms(VERIFIED_ENDPOINTS.INPE_QUEIMADAS_WMS_URL, {
          layers: VERIFIED_ENDPOINTS.INPE_QUEIMADAS_LAYER,
          format: 'image/png',
          transparent: true,
          opacity: 0.72,
          attribution: 'INPE Queimadas / TerraBrasilis',
        })
        .addTo(map);

      remoteLayersRef.current.inpeAlertsWms = L.tileLayer
        .wms(VERIFIED_ENDPOINTS.INPE_QUEIMADAS_WMS_URL, {
          layers: VERIFIED_ENDPOINTS.INPE_GOES_ALERT_LAYER,
          format: 'image/png',
          transparent: true,
          opacity: 0.45,
          attribution: 'INPE Alertas GOES',
        })
        .addTo(map);
    }

    // 5. WAQI / Google Air Quality Tiles (when key exists)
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
      // Real clickable INPE TerraBrasilis Conservation Unit polygons (GeoJSON)
      if (ucGeoJson && ucGeoJson.features.length > 0) {
        const ucLayer = L.geoJSON(ucGeoJson as unknown as GeoJSON.GeoJsonObject, {
          style: () => ({
            color: '#10B981',
            weight: 1.8,
            dashArray: '5 4',
            fillColor: '#139E46',
            fillOpacity: 0.14,
          }),
          onEachFeature: (feature, layer) => {
            const p = (feature?.properties ?? {}) as Record<string, unknown>;
            const nome = escapeHtml(p.nome || 'Unidade de Conservação');
            const categoria = escapeHtml(p.categoria || 'UC');
            const grupo = escapeHtml(p.grupo || '—');
            const esfera = escapeHtml(p.esfera || '—');
            const anoCria = escapeHtml(p.ano_cria || '—');

            layer.bindPopup(
              `<div style="padding:10px 12px;font-size:12px;line-height:1.45;min-width:210px;">
                <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#139E46;letter-spacing:0.04em;">INPE TerraBrasilis · ${esfera}</div>
                <div style="font-weight:700;margin-top:2px;">${nome}</div>
                <div style="margin-top:6px;display:grid;grid-template-columns:1fr 1fr;gap:4px;font-size:11px;opacity:0.88;">
                  <span><strong>Categoria:</strong> ${categoria}</span>
                  <span><strong>Criação:</strong> ${anoCria}</span>
                  <span style="grid-column:1 / -1;"><strong>Grupo:</strong> ${grupo}</span>
                </div>
              </div>`,
            );
            layer.on('mouseover', () => {
              if ('setStyle' in layer && typeof layer.setStyle === 'function') {
                layer.setStyle({ weight: 2.8, fillOpacity: 0.28, color: '#34D399' });
              }
            });
            layer.on('mouseout', () => {
              ucLayer.resetStyle(layer);
            });
          },
        });
        ucLayer.addTo(group);
      }

      publicForests.forEach((fp) => {
        if (mapFilters.state !== 'Todos' && fp.state !== mapFilters.state) return;
        const radius = Math.sqrt(fp.areaHa) * 42;
        L.circle([fp.lat, fp.lng], {
          radius,
          color: '#34D399',
          weight: 2,
          dashArray: '6 5',
          fillColor: '#139E46',
          fillOpacity: 0.16,
        })
          .bindTooltip(`${fp.name} · ${fp.areaHa.toLocaleString('pt-BR')} ha`, { direction: 'top' })
          .addTo(group);
      });
    }

    if (activeLayers.airQuality) {
      airStations.forEach((st) => {
        if (mapFilters.state !== 'Todos' && st.state !== mapFilters.state) return;
        const isAlert = st.aqi >= 150 || st.pm25 >= 35;
        const color =
          st.aqi >= 180 ? '#EF4444' : st.aqi >= 150 ? '#F97316' : st.aqi >= 100 ? '#F59E0B' : '#10B981';
        L.circle([st.lat, st.lng], {
          radius: isAlert ? 112000 : 88000,
          color: isAlert ? color : 'transparent',
          weight: isAlert ? 1.5 : 0,
          fillColor: color,
          fillOpacity: isAlert ? 0.24 : 0.16,
        }).addTo(group);

        const pm10Val = 'pm10' in st ? Number(st.pm10) : null;
        const coVal = 'co' in st ? Number(st.co) : null;

        L.circleMarker([st.lat, st.lng], {
          radius: isAlert ? 8.5 : 7,
          color: '#FFFFFF',
          weight: 2,
          fillColor: color,
          fillOpacity: 0.96,
        })
          .bindTooltip(
            `<div style="padding:6px 9px;font-size:11px;line-height:1.45;">
              <strong>${escapeHtml(st.city)}/${escapeHtml(st.state)} · ${escapeHtml(st.category)}</strong><br/>
              AQI <strong>${st.aqi}</strong> · PM2.5 <strong>${st.pm25} µg/m³</strong>${
                pm10Val !== null ? ` · PM10 ${pm10Val}` : ''
              }${coVal !== null ? `<br/>CO: ${coVal} µg/m³` : ''}<br/>
              <span style="opacity:0.75;">${escapeHtml(st.updatedAt)} · ${escapeHtml(st.source)}</span>
            </div>`,
            { direction: 'top' },
          )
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

        if (activeLayers.windVectors && windStatus !== 'live' && (spot.severity === 'critico' || spot.severity === 'alto')) {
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

    // Live Open-Meteo 10m wind vectors across all 9 Amazônia Legal states
    if (activeLayers.windVectors && liveWinds.length > 0) {
      liveWinds.forEach((w) => {
        if (mapFilters.state !== 'Todos' && w.state !== mapFilters.state) return;
        const color = windColor(w.speedKmh);
        const angle = (w.directionDeg + 180) % 360; // meteorological "from" -> visual vector "towards"
        const icon = L.divIcon({
          className: '',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          html: `<div style="width:34px;height:34px;display:flex;align-items:center;justify-content:center;pointer-events:auto;">
            <svg width="28" height="28" viewBox="0 0 28 28" style="transform:rotate(${angle}deg);filter:drop-shadow(0 1px 3px rgba(0,0,0,0.65));">
              <line x1="14" y1="23" x2="14" y2="6" stroke="${color}" stroke-width="2.6" stroke-linecap="round" />
              <polyline points="8.5,11.5 14,5.5 19.5,11.5" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>`,
        });

        L.marker([w.lat, w.lng], { icon })
          .bindTooltip(
            `<div style="padding:6px 9px;font-size:11px;line-height:1.45;">
              <strong>Vento real · ${w.label}/${w.state}</strong><br/>
              ${w.speedKmh} km/h (raj. ${w.gustKmh} km/h) · ${w.cardinal} (${w.directionDeg}°)<br/>
              <span style="opacity:0.75;">${w.observedAt} · Open-Meteo</span>
            </div>`,
            { direction: 'top' },
          )
          .addTo(group);
      });
    }

    if (filteredHotspots.length > 0 && mapFilters.state !== 'Todos') {
      const bounds = L.latLngBounds(filteredHotspots.map((s) => [s.lat, s.lng] as [number, number]));
      if (bounds.isValid()) {
        map.fitBounds(bounds.pad(0.45), { maxZoom: 8, duration: 0.45 });
      }
    }
  }, [activeLayers, filteredHotspots, publicForests, mapFilters.state, liveWinds, windStatus, ucGeoJson, airStations]);

  const handleRefresh = () => {
    void syncLiveFeeds(true);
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

  const layerItems: {
    id: keyof MapLayerIds;
    label: string;
    desc: string;
    latency: string;
    liveTag?: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'gibsGeoColor',
      label: 'NASA GIBS (GOES-East GeoColor)',
      desc: 'Cobertura geoestacionária WMTS Level 7',
      latency: 'Tempo quase real',
      liveTag: 'Ao vivo',
      icon: Satellite,
    },
    {
      id: 'inpeQueimadas',
      label: 'INPE Queimadas WMS',
      desc: 'focos_2025_br_satref + alertas GOES',
      latency: 'OGC oficial',
      liveTag: 'Ao vivo',
      icon: Flame,
    },
    {
      id: 'publicForests',
      label: 'Florestas Públicas (FPND / UCs)',
      desc: ucSummary
        ? `WMS Amazônia Legal + ${ucSummary.totalSampled} polígonos clicáveis (INPE GeoJSON)`
        : 'WMS UCs Amazônia Legal + FPND cadastral',
      latency: 'OGC / GeoJSON',
      liveTag: ucGeoJson ? 'GeoJSON real' : 'WMS',
      icon: Trees,
    },
    {
      id: 'windVectors',
      label: 'Vetores de Vento (10m)',
      desc:
        windStatus === 'live'
          ? `Open-Meteo · ${liveWinds.length} estações na Amazônia`
          : 'Direção estimada de propagação',
      latency: windStatus === 'live' ? 'Tempo real' : 'Contingência',
      liveTag: windStatus === 'live' ? 'Ao vivo' : undefined,
      icon: Wind,
    },
    {
      id: 'firmsActive',
      label: 'NASA FIRMS (VIIRS 375m / MODIS)',
      desc: firmsLiveActive
        ? `${firmsLiveCount} focos orbitais via proxy /api/firms`
        : 'Proxy /api/firms pronto + base local ativa',
      latency: '15 min',
      liveTag: firmsLiveActive
        ? 'Ao vivo · Serverless'
        : import.meta.env.VITE_FIRMS_MAP_KEY
          ? 'Ao vivo'
          : undefined,
      icon: Flame,
    },
    {
      id: 'airQuality',
      label: 'Qualidade do Ar / PM2.5',
      desc:
        airStatus === 'live'
          ? `Open-Meteo AQ · ${liveAirStations.length} estações (AQI, PM2.5, CO)`
          : 'Estações PM2.5 / AQI de contingência',
      latency: airStatus === 'live' ? 'Tempo real' : 'Contingência',
      liveTag: airStatus === 'live' ? 'Ao vivo · Open-Meteo' : undefined,
      icon: Wind,
    },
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
            {BASEMAP_OPTIONS.find((b) => b.id === basemapStyle)?.shortLabel} · Sincronizado: {lastLiveSync}{' '}
            <span className="text-[#139E46] dark:text-[#5CE08C] font-medium">
              (Auto · {settings.refreshMinutes} min)
            </span>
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
                  : 'text-[#4D5E54] dark:text-[#9FB4A7]'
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
                  : 'text-[#4D5E54] dark:text-[#9FB4A7]'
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
            disabled={refreshingLive}
            className="h-9 px-3 rounded-xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingLive ? 'animate-spin text-[#139E46]' : ''}`} />
            {refreshingLive ? 'Atualizando...' : 'Atualizar'}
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

      {/* Live threshold alerts banner */}
      {alertSummary.totalAlerts > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-red-500/8 dark:bg-red-500/12 border border-red-500/25 px-3.5 py-2.5 flex flex-wrap items-center gap-2 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-red-700 dark:text-red-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Limiares excedidos ({alertSummary.totalAlerts}):
          </span>
          {alertSummary.criticalHotspotsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 font-semibold tabular-nums">
              {alertSummary.criticalHotspotsCount} foco(s) crítico(s)
            </span>
          )}
          {alertSummary.highAqiCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold tabular-nums">
              {alertSummary.highAqiCount} est. AQI ≥ 150 (máx {alertSummary.maxAqi})
            </span>
          )}
          {alertSummary.highPm25Count > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-800 dark:text-sky-300 font-semibold tabular-nums">
              {alertSummary.highPm25Count} est. PM2.5 ≥ 35 (máx {alertSummary.maxPm25} µg/m³)
            </span>
          )}
          {alertSummary.highGustCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-800 dark:text-orange-300 font-semibold tabular-nums">
              {alertSummary.highGustCount} rajada(s) ≥ 30 km/h (máx {alertSummary.maxGustKmh})
            </span>
          )}
        </div>
      )}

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
                  : 'text-[#4D5E54] dark:text-[#9FB4A7]'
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
              FPND / UCs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#5CE08C]" />
              Vento 10m
            </span>
          </div>

          {/* Selected hotspot drawer card */}
          {selectedSpot && (
            <div className="absolute top-3 right-3 z-[400] w-72 max-w-[calc(100%-1.5rem)] rounded-2xl bg-white dark:bg-[#142B1E] border border-[#DCE5DF] dark:border-[#1F3D2B] shadow-xl p-4 animate-ipam-enter">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono text-[#6C7D72] dark:text-[#9FB4A7]">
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
                  <span className="text-[#6C7D72] dark:text-[#9FB4A7] block">FRP</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.frp.toFixed(1)} MW
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#9FB4A7] block">Confiança</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.confidence}%
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#9FB4A7] block">Área estimada</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.areaHa.toLocaleString('pt-BR')} ha
                  </strong>
                </div>
                <div>
                  <span className="text-[#6C7D72] dark:text-[#9FB4A7] block">Qualidade do Ar</span>
                  <strong className="font-semibold tabular-nums text-[#1A241E] dark:text-[#F1F6F3]">
                    {selectedSpot.aqi} AQI
                  </strong>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#DCE5DF] dark:border-[#1F3D2B] flex items-center justify-between">
                <span className="text-[11px] text-[#6C7D72] dark:text-[#9FB4A7]">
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
                    <p className="text-[10px] font-normal text-[#6C7D72] dark:text-[#9FB4A7]">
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Icon className="h-3.5 w-3.5 text-[#139E46] shrink-0" />
                          <span className="text-xs font-semibold text-[#1A241E] dark:text-[#F1F6F3] leading-snug">
                            {layer.label}
                          </span>
                          {layer.liveTag && (
                            <span className="px-1.5 py-0.5 rounded-full bg-[#139E46]/15 text-[#139E46] text-[9px] font-bold leading-none">
                              {layer.liveTag}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[10px] text-[#6C7D72] dark:text-[#9FB4A7]">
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
                    <p className="font-mono text-[10px] text-[#6C7D72] dark:text-[#9FB4A7] truncate">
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
