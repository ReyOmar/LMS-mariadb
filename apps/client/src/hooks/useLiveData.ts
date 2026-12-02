'use client';

import type { RealtimeEvent } from '@/lib/realtime/events';
import { useLiveRefresh } from './useLiveRefresh';
import { useLoaded } from './useLoaded';

/**
 * {@link useLoaded} al día: vuelve a pedir los datos con cada aviso de `events` y al volver la
 * conexión tras un corte.
 *
 * @param fetch Del módulo o memorizada: cambiarla vuelve a pedir los datos.
 * @param events Lista estable (una constante del módulo).
 */
export function useLiveData<T>(fetch: () => Promise<T>, failureMessage: string, events: readonly RealtimeEvent[]) {
  const loaded = useLoaded(fetch, failureMessage);
  useLiveRefresh(events, loaded.refresh);
  return loaded;
}
