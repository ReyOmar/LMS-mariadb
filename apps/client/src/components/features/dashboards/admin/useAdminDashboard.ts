'use client';

import api from '@/lib/api';
import { useLiveData } from '@/hooks/useLiveData';
import type { RealtimeEvent } from '@/lib/realtime/events';
import type { CountrySummary } from '@/types/models';

const EVENTS: readonly RealtimeEvent[] = [
  'request:new',
  'request:resolved',
  'enrollment:changed',
  'course:created',
  'course:updated',
  'course:deleted',
  'course:maintenance',
  'user:created',
  'user:deleted',
];

async function fetchSummary(): Promise<CountrySummary> {
  const { data } = await api.get<CountrySummary>('/dashboards/admin');
  return data;
}

/** Las cifras de la sede, al día con las altas, las solicitudes y los cambios de cursos. */
export function useAdminDashboard() {
  return useLiveData(fetchSummary, 'No se pudo cargar el panel de la sede.', EVENTS);
}
