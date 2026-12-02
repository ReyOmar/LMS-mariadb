/**
 * Versión nueva publicada con la página abierta.
 *
 * Next.js reparte el código en trozos que el navegador pide al entrar en cada apartado. Al publicar
 * una versión, los trozos de la anterior dejan de existir, y quien tenía la página abierta falla al
 * entrar en un apartado que aún no había visitado. Recargar la página trae la versión nueva.
 */

/** Falta un trozo del código de la página: casi siempre, porque se publicó otra versión. */
export function isStaleCodeError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === 'ChunkLoadError' || /Loading (CSS )?chunk \S+ failed/i.test(error.message);
}

const RELOAD_KEY = 'lms:recarga-por-version';

/** Si una recarga no lo arregló, el trozo falta de verdad: no se vuelve a recargar hasta pasado este tiempo. */
const RELOAD_GUARD_MS = 30_000;

interface MarkStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

/**
 * Si se puede recargar sin riesgo de hacerlo en bucle: la última recarga por este motivo fue hace
 * más de {@link RELOAD_GUARD_MS}, y queda apuntada. Si no se puede apuntar, no se recarga.
 */
export function claimReload(storage: MarkStorage, now: number = Date.now()): boolean {
  const last = Number(storage.read(RELOAD_KEY));
  if (Number.isFinite(last) && now - last < RELOAD_GUARD_MS) return false;
  const mark = String(now);
  storage.write(RELOAD_KEY, mark);
  return storage.read(RELOAD_KEY) === mark;
}
