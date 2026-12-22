import L from 'leaflet';
import type { BasemapStyle } from '../types';

export interface BasemapDefinition {
  id: BasemapStyle;
  label: string;
  shortLabel: string;
  description: string;
  url: string;
  labelsUrl?: string;
  attribution: string;
  maxZoom: number;
  darkCssFilter?: boolean;
}

export const BASEMAP_OPTIONS: BasemapDefinition[] = [
  {
    id: 'satellite',
    label: 'Satélite (Esri World Imagery)',
    shortLabel: 'Satélite',
    description: 'Imagens de satélite de alta resolução sem necessidade de chave.',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
  {
    id: 'hybrid',
    label: 'Satélite Híbrido (Com Rótulos)',
    shortLabel: 'Híbrido',
    description: 'Imagem de satélite com divisas estaduais e nomes de municípios.',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    labelsUrl:
      'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — Boundaries &amp; Places',
    maxZoom: 18,
  },
  {
    id: 'topo',
    label: 'Topográfico (Esri World Topo)',
    shortLabel: 'Relevo',
    description: 'Relevo, hidrografia e unidades administrativas.',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri — USGS, NOAA',
    maxZoom: 18,
  },
  {
    id: 'street',
    label: 'Vias e Municípios (Esri Street)',
    shortLabel: 'Vias',
    description: 'Malha rodoviária, acessos e localidades.',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 18,
  },
  {
    id: 'osm',
    label: 'OpenStreetMap',
    shortLabel: 'OSM',
    description: 'Mapa colaborativo aberto sem necessidade de chave.',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18,
    darkCssFilter: true,
  },
];

export function attachBasemapLayers(
  map: L.Map,
  style: BasemapStyle,
  isDarkTheme: boolean,
): L.TileLayer[] {
  const def = BASEMAP_OPTIONS.find((b) => b.id === style) || BASEMAP_OPTIONS[0];
  const created: L.TileLayer[] = [];

  const base = L.tileLayer(def.url, {
    attribution: def.attribution,
    maxZoom: def.maxZoom,
    className: def.darkCssFilter && isDarkTheme ? 'ipam-osm-dark' : '',
  }).addTo(map);
  base.bringToBack();
  created.push(base);

  if (def.labelsUrl) {
    const labels = L.tileLayer(def.labelsUrl, {
      maxZoom: def.maxZoom,
      opacity: 0.92,
      pane: 'overlayPane',
    }).addTo(map);
    created.push(labels);
  }

  return created;
}
