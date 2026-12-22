import { useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import type { MapFilterState } from '../types';

export function useFilteredHotspots(filters: MapFilterState) {
  const { hotspots } = useApp();

  return useMemo(() => {
    const maxHours =
      filters.period === '6h'
        ? 6
        : filters.period === '24h'
          ? 24
          : filters.period === '48h'
            ? 48
            : filters.period === '7d'
              ? 168
              : 24;

    const q = filters.searchQuery.trim().toLowerCase();

    return hotspots.filter((h) => {
      if (filters.state !== 'Todos' && h.state !== filters.state) return false;
      if (filters.municipality !== 'Todos' && h.municipality !== filters.municipality) return false;
      if (filters.category !== 'Todas' && h.category !== filters.category) return false;
      if (filters.period !== 'd1' && h.hoursAgo > maxHours) return false;
      if (q) {
        const hay = `${h.code} ${h.municipality} ${h.state} ${h.territoryName} ${h.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hotspots, filters]);
}
