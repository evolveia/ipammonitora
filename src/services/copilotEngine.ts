import { AIR_QUALITY_STATIONS, FIRE_HOTSPOTS, PUBLIC_FORESTS, STATE_NAMES } from './amazonData';
import type { CopilotMessage, MapFilterState, UserRole } from '../types';

export const COPILOT_SUGGESTIONS = [
  'Quais florestas públicas no Pará tiveram fogo ativo e requerimento da ANM hoje?',
  'Onde estão os focos críticos sem brigada alocada agora?',
  'Qual a situação da qualidade do ar e plumas de fumaça na Amazônia Legal?',
  'Quais Terras Indígenas e Unidades de Conservação exigem monitoramento imediato?',
];

export function generateCopilotResponse(query: string, role: UserRole): Omit<CopilotMessage, 'id' | 'timestamp'> {
  const q = query.toLowerCase();

  const stateMatch = Object.entries(STATE_NAMES).find(
    ([abbr, name]) =>
      q.includes(name.toLowerCase()) ||
      new RegExp(`\\b${abbr.toLowerCase()}\\b`).test(q),
  );
  const selectedState = stateMatch ? stateMatch[0] : undefined;

  if (q.includes('anm') || q.includes('minera') || q.includes('floresta') || q.includes('fpnd') || q.includes('car')) {
    const matches = PUBLIC_FORESTS.filter((fp) => {
      const stateOk = !selectedState || fp.state === selectedState;
      const anmOk = q.includes('anm') || q.includes('minera') ? fp.anmStatus !== 'Sem registro' : true;
      return stateOk && anmOk && fp.activeFires > 0;
    });

    const totalFires = matches.reduce((acc, item) => acc + item.activeFires, 0);
    const totalArea = matches.reduce((acc, item) => acc + item.burnedAreaHa, 0);
    const targetLabel = selectedState ? STATE_NAMES[selectedState] : 'Amazônia Legal';

    if (matches.length === 0) {
      return {
        role: 'assistant',
        content: `Não foram encontradas Florestas Públicas Não Destinadas com os critérios informados em ${targetLabel} na janela atual.`,
        recommendations: ['Amplie o filtro para todos os estados da Amazônia Legal ou verifique o período de 7 dias.'],
      };
    }

    const lines = matches
      .slice(0, 4)
      .map(
        (m) =>
          `• ${m.name} (${m.municipality}/${m.state}): ${m.activeFires} focos ativos, ${m.burnedAreaHa.toLocaleString('pt-BR')} ha sob cicatriz, ANM "${m.anmStatus}", CAR saltou de ${m.carBeforeFire} para ${m.carAfterFire} registros pós-fogo.`,
      )
      .join('\n');

    const restrictionNote =
      role === 'publico'
        ? '\n\nNota de acesso: anotações de mapeamento participativo e códigos internos estão ocultos para o perfil Público Geral.'
        : '';

    const filter: Partial<MapFilterState> = {
      state: selectedState || 'Todos',
      category: 'Florestas Públicas',
      period: '24h',
      searchQuery: '',
    };

    return {
      role: 'assistant',
      content: `Identifiquei ${matches.length} Florestas Públicas Não Destinadas em ${targetLabel} com fogo ativo e sobreposição cadastral/minerária:\n\n${lines}${restrictionNote}`,
      highlights: [
        { label: 'Glebas prioritárias', value: `${matches.length}` },
        { label: 'Focos ativos', value: `${totalFires}` },
        { label: 'Área queimada', value: `${totalArea.toLocaleString('pt-BR')} ha` },
      ],
      recommendations: [
        'Priorizar vistoria cadastral nas glebas com crescimento de CAR pós-fogo.',
        'Cruzar rotas de acesso e vetores de vento antes do despacho de brigadas.',
      ],
      filterAction: {
        label: `Aplicar filtro no mapa (${selectedState || 'Amazônia'} · Florestas Públicas)`,
        filter,
      },
    };
  }

  if (q.includes('ar') || q.includes('fumaça') || q.includes('fumaca') || q.includes('pm2') || q.includes('aqi') || q.includes('saúde')) {
    const ordered = [...AIR_QUALITY_STATIONS]
      .filter((s) => !selectedState || s.state === selectedState)
      .sort((a, b) => b.aqi - a.aqi);
    const worst = ordered.slice(0, 4);
    const avgPm = Math.round(ordered.reduce((acc, s) => acc + s.pm25, 0) / Math.max(ordered.length, 1));

    return {
      role: 'assistant',
      content: `As estações de monitoramento apontam concentração elevada de material particulado fino (PM2.5) impulsionada pelas plumas do corredor Sul do Amazonas, Rondônia e Sul do Pará:\n\n${worst
        .map((s) => `• ${s.city}/${s.state}: ${s.aqi} AQI · PM2.5 ${s.pm25} µg/m³ (${s.category})`)
        .join('\n')}`,
      highlights: [
        { label: 'PM2.5 médio', value: `${avgPm} µg/m³` },
        { label: 'Ponto mais crítico', value: worst[0] ? `${worst[0].city} (${worst[0].aqi})` : '—' },
        { label: 'Estações em alerta', value: `${ordered.filter((s) => s.aqi >= 150).length}` },
      ],
      recommendations: [
        'Emitir comunicado preventivo para escolas e unidades de saúde nos municípios com AQI acima de 150.',
        'Ativar a camada de Qualidade do Ar / Fumaça no mapa para acompanhar o deslocamento das plumas.',
      ],
      filterAction: {
        label: 'Visualizar no mapa de tempo real',
        filter: {
          state: worst[0]?.state || 'Todos',
          category: 'Todas',
          period: '24h',
        },
      },
    };
  }

  if (q.includes('brigada') || q.includes('sem brigada') || q.includes('crítico') || q.includes('critico') || q.includes('urgente')) {
    const candidates = FIRE_HOTSPOTS.filter(
      (h) =>
        (!selectedState || h.state === selectedState) &&
        (!q.includes('sem brigada') || !h.brigadeAssigned) &&
        (h.severity === 'critico' || h.severity === 'alto'),
    ).sort((a, b) => b.frp - a.frp);

    const top = candidates.slice(0, 4);
    const totalArea = candidates.reduce((acc, h) => acc + h.areaHa, 0);

    return {
      role: 'assistant',
      content: `Localizei ${candidates.length} focos prioritários${q.includes('sem brigada') ? ' sem brigada alocada' : ''} na leitura atual:\n\n${top
        .map(
          (h) =>
            `• ${h.municipality}/${h.state} (${h.code}): FRP ${h.frp.toFixed(1)} MW, ${h.areaHa.toLocaleString('pt-BR')} ha, ${h.category}, vento ${h.windDirectionLabel} (${h.windSpeedKmh} km/h).`,
        )
        .join('\n')}`,
      highlights: [
        { label: 'Focos prioritários', value: `${candidates.length}` },
        { label: 'Área sob alerta', value: `${totalArea.toLocaleString('pt-BR')} ha` },
        { label: 'Maior FRP', value: top[0] ? `${top[0].frp.toFixed(1)} MW` : '—' },
      ],
      recommendations: [
        'Priorizar envio imediato para Lábrea (AM) e Itaituba (PA), onde não há brigada confirmada.',
        'Estabelecer aceiros preventivos a oeste dos polígonos conforme vento predominante.',
      ],
      filterAction: {
        label: `Filtrar focos prioritários (${top[0]?.state || 'Todos'})`,
        filter: {
          state: top[0]?.state || 'Todos',
          category: 'Todas',
          period: '24h',
        },
      },
    };
  }

  if (q.includes('indígena') || q.includes('indigena') || q.includes('uc') || q.includes('conservação') || q.includes('protegida')) {
    const protectedSpots = FIRE_HOTSPOTS.filter(
      (h) =>
        (h.category === 'Terras Indígenas' || h.category === 'Unidades de Conservação') &&
        (!selectedState || h.state === selectedState),
    );
    const categoryFilter = q.includes('indígena') || q.includes('indigena') ? 'Terras Indígenas' : 'Unidades de Conservação';

    return {
      role: 'assistant',
      content: `Há ${protectedSpots.length} focos ativos monitorados em zonas de borda ou interior de Terras Indígenas e Unidades de Conservação:\n\n${protectedSpots
        .slice(0, 5)
        .map((h) => `• ${h.territoryName} (${h.municipality}/${h.state}) — Severidade ${h.severity.toUpperCase()}, FRP ${h.frp.toFixed(1)} MW.`)
        .join('\n')}`,
      highlights: [
        { label: 'Áreas sob pressão', value: `${protectedSpots.length}` },
        { label: 'Críticos', value: `${protectedSpots.filter((h) => h.severity === 'critico').length}` },
        { label: 'Com brigada', value: `${protectedSpots.filter((h) => h.brigadeAssigned).length}` },
      ],
      recommendations: [
        'Reforçar alerta precoce nos entornos da TI Baú, TI Awá e Flona Jacundá.',
        'Integrar os registros de campo à coordenação estadual de prevenção.',
      ],
      filterAction: {
        label: `Aplicar filtro: ${categoryFilter}`,
        filter: {
          state: selectedState || 'Todos',
          category: categoryFilter,
          period: '48h',
        },
      },
    };
  }

  const allCritical = FIRE_HOTSPOTS.filter((h) => h.severity === 'critico');
  const totalAreaAll = FIRE_HOTSPOTS.reduce((acc, h) => acc + h.areaHa, 0);

  return {
    role: 'assistant',
    content: `Resumo executivo imediato da Amazônia Legal: monitoramos ${FIRE_HOTSPOTS.length} ocorrências consolidadas (${allCritical.length} em nível crítico), concentradas principalmente no eixo Pará, Amazonas, Rondônia e Mato Grosso. A maior pressão atual incide sobre Florestas Públicas Não Destinadas com sobreposição cadastral e frentes de vento de direção Oeste/ONO.\n\nVocê pode perguntar por estado específico (ex.: Pará, Amazonas), sobreposição com ANM/CAR, qualidade do ar ou focos sem brigada.`,
    highlights: [
      { label: 'Ocorrências críticas', value: `${allCritical.length}` },
      { label: 'Área mapeada', value: `${totalAreaAll.toLocaleString('pt-BR')} ha` },
      { label: 'Glebas FPND sob fogo', value: `${PUBLIC_FORESTS.filter((p) => p.activeFires > 0).length}` },
    ],
    recommendations: [
      'Acompanhar os focos ativos na camada VIIRS 375m do Mapa em Tempo Real.',
      'Gerar o Boletim Executivo de Sala de Situação na aba ao lado para compartilhamento.',
    ],
    filterAction: {
      label: 'Abrir Mapa em Tempo Real (24h)',
      filter: {
        state: 'Todos',
        category: 'Todas',
        period: '24h',
      },
    },
  };
}
