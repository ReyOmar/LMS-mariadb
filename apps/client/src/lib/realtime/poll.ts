import axios from 'axios';
import api from '@/lib/api';
import type { RealtimeMessage } from './events';

/** Lo que contesta cada consulta (ver `RealtimeService.poll` en la API). */
interface EventBatch {
  cursor: number;
  reset: boolean;
  events: RealtimeMessage[];
  /** Cuánto pide el servidor que se espere, como mínimo, antes de la siguiente consulta. */
  next: number;
}

/** Cada cuánto pregunta, como mínimo, una pestaña a la vista y una en segundo plano; al volver a una, en el acto. */
const VISIBLE_INTERVAL_MS = 4_000;
const HIDDEN_INTERVAL_MS = 30_000;

/** Espera tras un fallo, que se dobla en cada uno hasta este tope. */
const MAX_RETRY_MS = 30_000;

/**
 * Plazo en el que se reparten al azar las recargas de las pantallas al volver la conexión. Con
 * 400 personas conectadas y la API reiniciándose, recargar todas en el acto dejaba durante unos
 * segundos las respuestas más lentas (el 5 %) en unos 6 s; repartidas en 10 s, en unos 2 s.
 */
const RESYNC_SPREAD_MS = 10_000;

interface PollOptions {
  onMessage: (message: RealtimeMessage) => void;
  /**
   * Cada pantalla tiene que volver a pedir sus datos: pudo perderse algún aviso o, tras un corte,
   * fallar alguna carga.
   */
  onResync: () => void;
  signal: AbortSignal;
}

/**
 * Pregunta al servidor qué ha pasado, cada pocos segundos, mientras no se aborte la señal.
 *
 * Son peticiones cortas, no un flujo abierto: en cPanel, un flujo por pestaña agotaría los
 * procesos de la cuenta (ver `RealtimeService` en la API). Una consulta que falla se reintenta
 * con la misma marca, así que tras un corte breve llega lo que pasó mientras tanto. Una sesión
 * que ya no vale la atiende `api`, que lleva al login con el motivo.
 */
export async function pollEvents({ onMessage, onResync, signal }: PollOptions): Promise<void> {
  let cursor: number | null = null;
  let serverInterval = 0;
  let failures = 0;
  /** La recarga ya prevista: cubre cualquier otra que se pida mientras tanto. */
  let resync: ReturnType<typeof setTimeout> | undefined;
  signal.addEventListener('abort', () => clearTimeout(resync), { once: true });

  while (!signal.aborted) {
    try {
      const params = cursor === null ? undefined : { after: cursor };
      const batch: EventBatch = (await api.get<EventBatch>('/realtime/events', { params, signal })).data;
      const delay = resyncDelay(batch.reset, failures);
      failures = 0;
      if (delay !== null && resync === undefined) {
        resync = setTimeout(() => {
          resync = undefined;
          onResync();
        }, delay);
      }
      cursor = batch.cursor;
      serverInterval = batch.next;
      batch.events.forEach(onMessage);
    } catch (error) {
      if (signal.aborted || (axios.isAxiosError(error) && error.response?.status === 401)) return;
      failures++;
    }
    const wait =
      failures > 0
        ? spread(Math.min(1_000 * 2 ** failures, MAX_RETRY_MS))
        : pollInterval(serverInterval, document.visibilityState === 'visible');
    await pause(wait, signal);
  }
}

/**
 * Espera hasta la siguiente consulta: la de la pestaña, a la vista o en segundo plano, o la que pida
 * el servidor si es mayor. Con mucha gente conectada, el servidor espacia las consultas para no
 * pasar de las que atiende con holgura.
 */
export function pollInterval(serverInterval: number, visible: boolean): number {
  return Math.max(visible ? VISIBLE_INTERVAL_MS : HIDDEN_INTERVAL_MS, serverInterval);
}

/**
 * Reparte la espera al azar entre la mitad y el total: si la API se reinicia, los navegadores
 * no vuelven todos en el mismo instante, cada uno pidiendo además los datos de su pantalla.
 */
export function spread(delay: number, random: () => number = Math.random): number {
  return delay / 2 + random() * (delay / 2);
}

/**
 * Cuánto esperar, tras una consulta que respondió, para que cada pantalla vuelva a pedir sus datos;
 * `null` si no hace falta.
 *
 * - Tras uno o más fallos vuelve la conexión: lo que falló durante el corte se reintenta solo. Si
 *   fue la API la que cayó, vuelven a la vez todos los navegadores, así que se reparte al azar.
 * - Sin fallos, `reset` es que la pestaña estuvo dormida y se perdieron avisos: se recarga ya,
 *   porque es cuando la persona vuelve a mirarla.
 */
export function resyncDelay(reset: boolean, failures: number, random: () => number = Math.random): number | null {
  if (failures > 0) return random() * RESYNC_SPREAD_MS;
  return reset ? 0 : null;
}

/** Espera `ms`, o menos si la pestaña vuelve a estar a la vista, vuelve la red o se aborta la señal. */
function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', done);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') done();
    };
    const timer = setTimeout(done, ms);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', done);
    signal.addEventListener('abort', done, { once: true });
  });
}
