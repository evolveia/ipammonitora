import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import ipamLogoPng from '../assets/logo-ipam-pdf.png?inline';
import { AIR_QUALITY_STATIONS, STATE_NAMES } from './amazonData';
import type {
  AirQualityStation,
  FireHotspot,
  PublicForestRecord,
  ReportSections,
  TimeRange,
} from '../types';

export interface PdfReportPayload {
  title: string;
  stateScope: string;
  period: TimeRange;
  author: string;
  notes?: string;
  sections: ReportSections;
  hotspots: FireHotspot[];
  publicForests: PublicForestRecord[];
  airStations?: AirQualityStation[];
  filename?: string;
}

const PERIOD_LABELS: Record<TimeRange, string> = {
  '6h': 'Últimas 6 horas',
  '24h': 'Últimas 24 horas',
  '48h': 'Últimas 48 horas',
  '7d': 'Últimos 7 dias',
  d1: 'Projeção D+1',
};

export function exportExecutivePdf(payload: PdfReportPayload): {
  hotspotsCount: number;
  criticalCount: number;
  avgAqi: number;
} {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const nowStr = new Date().toLocaleString('pt-BR');

  const maxHours =
    payload.period === '6h'
      ? 6
      : payload.period === '24h'
        ? 24
        : payload.period === '48h'
          ? 48
          : payload.period === '7d'
            ? 168
            : 24;

  const filteredHotspots = payload.hotspots.filter((h) => {
    if (payload.stateScope !== 'Todos' && h.state !== payload.stateScope) return false;
    if (payload.period !== 'd1' && h.hoursAgo > maxHours) return false;
    return true;
  });

  const airSource =
    payload.airStations && payload.airStations.length > 0
      ? payload.airStations
      : AIR_QUALITY_STATIONS;

  const filteredAir = airSource.filter(
    (s) => payload.stateScope === 'Todos' || s.state === payload.stateScope,
  );

  const filteredForests = payload.publicForests.filter(
    (f) => payload.stateScope === 'Todos' || f.state === payload.stateScope,
  );

  const criticalCount = filteredHotspots.filter((h) => h.severity === 'critico').length;
  const totalAreaHa = filteredHotspots.reduce((sum, h) => sum + h.areaHa, 0);
  const avgFrp =
    filteredHotspots.length > 0
      ? filteredHotspots.reduce((sum, h) => sum + h.frp, 0) / filteredHotspots.length
      : 0;
  const avgAqi =
    filteredAir.length > 0
      ? Math.round(filteredAir.reduce((sum, s) => sum + s.aqi, 0) / filteredAir.length)
      : 0;

  // Institutional dark green header banner with official IPAM Amazônia logo badge
  doc.setFillColor(13, 36, 23);
  doc.rect(0, 0, pageWidth, 36, 'F');
  doc.setFillColor(19, 158, 70);
  doc.rect(0, 36, pageWidth, 2, 'F');

  // Crisp white rounded badge framing the official IPAM color logo (aspect 280 x 327)
  const badgeX = 14;
  const badgeY = 5.5;
  const badgeW = 24;
  const badgeH = 25;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.5, 2.5, 'F');
  try {
    doc.addImage(ipamLogoPng, 'PNG', badgeX + 3.2, badgeY + 2, 17.6, 20.6, undefined, 'FAST');
  } catch {
    // Graceful fallback if image decoding fails in unusual browser contexts
  }

  const headerTextX = badgeX + badgeW + 6;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.text('IPAM Monitora', headerTextX, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(183, 201, 190);
  doc.text('Relatório Executivo — Monitoramento do Fogo, Qualidade do Ar e Florestas Públicas', headerTextX, 21.5);
  doc.setFontSize(8.2);
  doc.text(
    `Escopo: ${
      payload.stateScope === 'Todos'
        ? 'Amazônia Legal (Todos os estados)'
        : `${payload.stateScope} — ${STATE_NAMES[payload.stateScope] || payload.stateScope}`
    }  |  Janela: ${PERIOD_LABELS[payload.period]}  |  Emitido: ${nowStr}`,
    headerTextX,
    27.8,
  );

  let y = 47;

  // Report title & notes
  doc.setTextColor(13, 36, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(payload.title, 14, y);
  y += 6;

  if (payload.notes) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(62, 63, 57);
    const wrapped = doc.splitTextToSize(payload.notes, pageWidth - 28);
    doc.text(wrapped, 14, y);
    y += wrapped.length * 4.5 + 4;
  }

  // Executive KPI cards row
  const kpiBoxW = (pageWidth - 28 - 9) / 4;
  const kpis = [
    { label: 'Focos no recorte', value: String(filteredHotspots.length), color: [26, 36, 30] as [number, number, number] },
    { label: 'Focos críticos', value: String(criticalCount), color: [239, 68, 68] as [number, number, number] },
    { label: 'Área estimada', value: `${totalAreaHa.toLocaleString('pt-BR')} ha`, color: [19, 158, 70] as [number, number, number] },
    { label: 'AQI médio', value: `${avgAqi} AQI`, color: [56, 189, 248] as [number, number, number] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 14 + idx * (kpiBoxW + 3);
    doc.setFillColor(244, 247, 245);
    doc.setDrawColor(220, 229, 223);
    doc.roundedRect(x, y, kpiBoxW, 18, 2, 2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(108, 125, 114);
    doc.text(kpi.label, x + 3.5, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.value, x + 3.5, y + 13.5);
  });
  y += 26;

  // Section 1: Active fire statistics
  if (payload.sections.fireStats) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 36, 23);
    doc.text('1. Estatísticas de Fogo Ativo', 14, y);
    y += 4;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(77, 94, 84);
    doc.text(
      `Potência radiativa média (FRP): ${avgFrp.toFixed(1)} MW  |  Total com brigada alocada: ${
        filteredHotspots.filter((h) => h.brigadeAssigned).length
      } de ${filteredHotspots.length}`,
      14,
      y + 1,
    );
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Código', 'Município/UF', 'Categoria', 'Sensor', 'FRP (MW)', 'Área (ha)', 'Severidade']],
      body:
        filteredHotspots.length > 0
          ? filteredHotspots.slice(0, 12).map((h) => [
              h.code,
              `${h.municipality}/${h.state}`,
              h.category,
              h.sensor,
              h.frp.toFixed(1),
              h.areaHa.toLocaleString('pt-BR'),
              h.severity.toUpperCase(),
            ])
          : [['—', 'Nenhum foco encontrado para o recorte selecionado', '—', '—', '—', '—', '—']],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [26, 36, 30] },
      headStyles: { fillColor: [46, 107, 62], textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 6;

    // Vector chart 1: Severity stacked horizontal percentage bar
    if (filteredHotspots.length > 0) {
      if (y > pageHeight - 52) {
        doc.addPage();
        y = 20;
      }

      const sevOrder: Array<{
        key: FireHotspot['severity'];
        label: string;
        rgb: [number, number, number];
      }> = [
        { key: 'critico', label: 'Crítico', rgb: [239, 68, 68] },
        { key: 'alto', label: 'Alto', rgb: [245, 158, 11] },
        { key: 'moderado', label: 'Moderado', rgb: [234, 179, 8] },
        { key: 'baixo', label: 'Baixo', rgb: [16, 185, 129] },
      ];

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(13, 36, 23);
      doc.text('Distribuição por Severidade', 14, y);
      y += 3;

      const barX = 14;
      const barW = pageWidth - 28;
      const barH = 6.5;
      let cursorX = barX;
      const total = filteredHotspots.length;

      sevOrder.forEach((seg) => {
        const count = filteredHotspots.filter((h) => h.severity === seg.key).length;
        if (count === 0) return;
        const w = (count / total) * barW;
        doc.setFillColor(seg.rgb[0], seg.rgb[1], seg.rgb[2]);
        doc.rect(cursorX, y, w, barH, 'F');
        cursorX += w;
      });
      doc.setDrawColor(220, 229, 223);
      doc.rect(barX, y, barW, barH, 'S');
      y += barH + 4;

      let legendX = 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      sevOrder.forEach((seg) => {
        const count = filteredHotspots.filter((h) => h.severity === seg.key).length;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        doc.setFillColor(seg.rgb[0], seg.rgb[1], seg.rgb[2]);
        doc.rect(legendX, y - 2.2, 2.5, 2.5, 'F');
        doc.setTextColor(62, 63, 57);
        const text = `${seg.label}: ${count} (${pct}%)`;
        doc.text(text, legendX + 3.6, y);
        legendX += doc.getTextWidth(text) + 9;
      });
      y += 7;

      // Vector chart 2: Horizontal bar chart — Hotspots by State (UF)
      const stateCounts = new Map<string, number>();
      filteredHotspots.forEach((h) => {
        stateCounts.set(h.state, (stateCounts.get(h.state) ?? 0) + 1);
      });
      const rankedStates = Array.from(stateCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 7);

      if (rankedStates.length > 0) {
        const chartHeight = 7 + rankedStates.length * 5.2;
        if (y + chartHeight > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(13, 36, 23);
        doc.text('Focos por Estado (UF)', 14, y);
        y += 4;

        const maxCount = Math.max(...rankedStates.map((r) => r[1]), 1);
        const plotX = 28;
        const plotW = pageWidth - 52;

        rankedStates.forEach(([uf, count]) => {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.2);
          doc.setTextColor(26, 36, 30);
          doc.text(uf, 14, y + 3);

          doc.setFillColor(236, 242, 238);
          doc.roundedRect(plotX, y, plotW, 3.6, 0.8, 0.8, 'F');

          const fillW = Math.max(2, (count / maxCount) * plotW);
          doc.setFillColor(19, 158, 70);
          doc.roundedRect(plotX, y, fillW, 3.6, 0.8, 0.8, 'F');

          doc.setFont('helvetica', 'normal');
          doc.setTextColor(77, 94, 84);
          doc.text(String(count), plotX + plotW + 3, y + 3);
          y += 5.2;
        });
        y += 5;
      }
    }
  }

  // Section 2: Priority municipal lists
  if (payload.sections.priorityMunicipalities) {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = 20;
    }

    const byMunicipality = new Map<
      string,
      { state: string; fires: number; areaHa: number; maxFrp: number; brigade: boolean }
    >();
    filteredHotspots.forEach((h) => {
      const key = `${h.municipality} (${h.state})`;
      const curr = byMunicipality.get(key) || {
        state: h.state,
        fires: 0,
        areaHa: 0,
        maxFrp: 0,
        brigade: false,
      };
      byMunicipality.set(key, {
        state: h.state,
        fires: curr.fires + 1,
        areaHa: curr.areaHa + h.areaHa,
        maxFrp: Math.max(curr.maxFrp, h.frp),
        brigade: curr.brigade || h.brigadeAssigned,
      });
    });

    const ranked = Array.from(byMunicipality.entries())
      .map(([name, d]) => ({ name, ...d }))
      .sort((a, b) => b.areaHa - a.areaHa)
      .slice(0, 10);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 36, 23);
    doc.text('2. Lista de Municípios Prioritários', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Município', 'Ocorrências', 'Área sob Alerta (ha)', 'FRP Máx (MW)', 'Brigada']],
      body:
        ranked.length > 0
          ? ranked.map((r) => [
              r.name,
              String(r.fires),
              r.areaHa.toLocaleString('pt-BR'),
              r.maxFrp.toFixed(1),
              r.brigade ? 'Alocada' : 'Pendente',
            ])
          : [['Sem municípios no recorte selecionado', '0', '0', '0', '—']],
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2.3 },
      headStyles: { fillColor: [19, 158, 70], textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 9;
  }

  // Section 3: Air Quality Indexes
  if (payload.sections.airQuality) {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 36, 23);
    doc.text('3. Índices de Qualidade do Ar e Material Particulado (PM2.5)', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Cidade / UF', 'AQI', 'PM2.5 (µg/m³)', 'Classificação', 'Fonte', 'Atualização']],
      body:
        filteredAir.length > 0
          ? [...filteredAir]
              .sort((a, b) => b.aqi - a.aqi)
              .map((s) => [
                `${s.city}/${s.state}`,
                String(s.aqi),
                String(s.pm25),
                s.category,
                s.source,
                s.updatedAt,
              ])
          : [['Sem estações neste recorte', '—', '—', '—', '—', '—']],
      theme: 'grid',
      styles: { fontSize: 7.8, cellPadding: 2.2 },
      headStyles: { fillColor: [14, 116, 144], textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });

    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 6;

    // Vector chart 3: AQI by station with reference line at AQI 100
    if (filteredAir.length > 0) {
      const sortedAir = [...filteredAir].sort((a, b) => b.aqi - a.aqi).slice(0, 8);
      const chartH = 12 + sortedAir.length * 5.2;
      if (y + chartH > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(13, 36, 23);
      doc.text('Qualidade do Ar — AQI por Estação (linha tracejada = AQI 100)', 14, y);
      y += 4;

      const maxAqiScale = Math.max(200, ...sortedAir.map((s) => s.aqi));
      const plotX = 46;
      const plotW = pageWidth - 70;
      const ref100X = plotX + (100 / maxAqiScale) * plotW;
      const chartStartY = y;

      sortedAir.forEach((st) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(26, 36, 30);
        doc.text(`${st.city.slice(0, 18)}/${st.state}`, 14, y + 3);

        doc.setFillColor(236, 242, 238);
        doc.roundedRect(plotX, y, plotW, 3.6, 0.8, 0.8, 'F');

        const rgb: [number, number, number] =
          st.aqi >= 180
            ? [239, 68, 68]
            : st.aqi >= 150
              ? [249, 115, 22]
              : st.aqi >= 100
                ? [245, 158, 11]
                : [16, 185, 129];
        const fillW = Math.max(2, (st.aqi / maxAqiScale) * plotW);
        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.roundedRect(plotX, y, fillW, 3.6, 0.8, 0.8, 'F');

        doc.setTextColor(62, 63, 57);
        doc.text(`${st.aqi} (${st.pm25} µg)`, plotX + plotW + 2.5, y + 3);
        y += 5.2;
      });

      // Vertical reference line at AQI 100
      doc.setDrawColor(100, 116, 139);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.line(ref100X, chartStartY - 1, ref100X, y - 1);
      doc.setLineDashPattern([], 0);
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text('100', ref100X, y + 2.4, { align: 'center' });
      y += 7;
    }
  }

  // Section 4: Public Forests / ANM / CAR
  if (payload.sections.publicForests) {
    if (y > pageHeight - 60) {
      doc.addPage();
      y = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(13, 36, 23);
    doc.text('4. Florestas Públicas Não Destinadas e Cruzamentos ANM / CAR', 14, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Código', 'Gleba / Município', 'Limpeza', 'ANM / Mineração', 'CAR Antes → Depois', 'Focos']],
      body:
        filteredForests.length > 0
          ? filteredForests.map((f) => [
              f.code,
              `${f.name} (${f.municipality}/${f.state})`,
              f.cleaningStatus,
              f.anmStatus,
              `${f.carBeforeFire} → ${f.carAfterFire}`,
              String(f.activeFires),
            ])
          : [['—', 'Nenhuma gleba FPND no recorte selecionado', '—', '—', '—', '0']],
      theme: 'striped',
      styles: { fontSize: 7.2, cellPadding: 2.1 },
      headStyles: { fillColor: [13, 36, 23], textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });
  }

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(108, 125, 114);
    doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
    doc.text(
      `IPAM Amazônia · Termo de Referência 71.2026.4752  |  Responsável: ${payload.author}`,
      14,
      pageHeight - 8,
    );
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }

  const safeSlug = payload.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const dateStamp = new Date().toISOString().slice(0, 10);
  doc.save(payload.filename || `ipam-monitora-${safeSlug}-${dateStamp}.pdf`);

  return { hotspotsCount: filteredHotspots.length, criticalCount, avgAqi };
}

export function downloadJsonFile(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
