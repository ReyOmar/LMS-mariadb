'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { EmptyState } from './EmptyState';

/**
 * Cada cuánto se vuelve a intentar sola una carga que falló, mientras la pestaña está a la vista.
 * Cubre lo que el tiempo real no avisa: un servidor que tardó más de la cuenta en responder, o una
 * pantalla que no lo escucha.
 */
const AUTO_RETRY_MS = 10_000;

/**
 * Una carga falló: se dice y se ofrece reintentar, en lugar de un vacío que no es cierto. Además se
 * reintenta sola cada poco, al volver a la pestaña y al volver la red, para que nadie tenga que
 * pulsar nada cuando el problema se resuelve.
 *
 * @param onRetry No debe avisar si vuelve a fallar: también se llama sin que nadie lo pida.
 */
export function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  useAutoRetry(onRetry);

  return (
    <EmptyState
      className="bg-card border border-dashed border-border rounded-2xl"
      icon={<AlertTriangle className="h-10 w-10" />}
      title="No se pudo cargar"
      description={message}
      action={
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <RotateCcw className="h-4 w-4" /> Reintentar
        </button>
      }
    />
  );
}

/** Llama a `retry` cada {@link AUTO_RETRY_MS} con la pestaña a la vista, al volver a ella y al volver la red. */
function useAutoRetry(retry: () => void): void {
  const latest = useRef(retry);
  latest.current = retry;

  useEffect(() => {
    const attempt = () => {
      if (document.visibilityState === 'visible') latest.current();
    };
    const timer = setInterval(attempt, AUTO_RETRY_MS);
    document.addEventListener('visibilitychange', attempt);
    window.addEventListener('online', attempt);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', attempt);
      window.removeEventListener('online', attempt);
    };
  }, []);
}
