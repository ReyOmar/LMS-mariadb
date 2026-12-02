'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage } from '@/lib/api';
import { useCurrentList } from './useCurrentList';

/**
 * Lo que una pantalla pide a la API al abrirse, sin que una respuesta atrasada pise a otra más
 * reciente. Sólo un fallo de la primera carga llega a `error`, para que la pantalla ofrezca
 * reintentar; si falla un refresco, se conserva lo que se ve.
 *
 * @param fetch Del módulo o memorizada. Cambiarla vuelve a pedir los datos y deja a la vista los
 *   anteriores hasta que llegan. Para pedir otra cosa —otro curso— la pantalla se monta de nuevo
 *   con otra `key`, como hace Next con cada ruta dinámica.
 * @param failureMessage Lo que se dice si la primera carga falla y la API no explica por qué.
 */
export function useLoaded<T>(fetch: () => Promise<T>, failureMessage: string) {
  const requests = useCurrentList();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const loaded = useRef(false);

  /** Vuelve a pedir los datos sin quitar los que se ven. */
  const refresh = useCallback(async () => {
    const isCurrent = requests.start();
    try {
      const fresh = await fetch();
      if (!isCurrent()) return;
      loaded.current = true;
      setData(fresh);
      setError(null);
    } catch (failure) {
      if (isCurrent() && !loaded.current) setError(errorMessage(failure, failureMessage));
    }
  }, [fetch, failureMessage, requests]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  /** Tras un fallo de la primera carga: vuelve a «cargando» y lo intenta de nuevo. */
  const retry = useCallback(() => {
    setError(null);
    return refresh();
  }, [refresh]);

  /** Cambia lo que se ve sin volver a pedirlo, tras una acción que ya confirmó el servidor. */
  const update = useCallback((change: (current: T) => T) => {
    setData((current) => (current === null ? current : change(current)));
  }, []);

  return { data, loading: data === null && error === null, error, retry, refresh, update };
}
