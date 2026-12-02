'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageLoader } from '@/components/ui/PageLoader';
import { tabStorage } from '@/lib/local-storage';
import { claimReload, isStaleCodeError } from '@/lib/version-reload';

/** Cada cuánto se vuelve a comprobar si la página responde, para recargarla en cuanto lo haga. */
const PROBE_INTERVAL_MS = 10_000;

/**
 * Un fallo inesperado al pintar una pantalla. Se ofrece reintentar sin perder la sesión.
 *
 * Si lo que falta es código de una versión anterior —se publicó otra con la página abierta—, la
 * página se recarga sola para traer la nueva, salvo si acaba de hacerlo.
 */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const staleCode = isStaleCodeError(error);
  const [reloadRefused, setReloadRefused] = useState(false);

  useEffect(() => {
    if (!staleCode) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const attempt = async () => {
      // Sin red, o con el servidor aún arrancando la versión nueva, recargar enseñaría una página de
      // error del navegador o del alojamiento: se recarga cuando la página responde.
      const reachable = await fetch(window.location.href, {
        method: 'HEAD',
        cache: 'no-store',
        signal: AbortSignal.timeout(PROBE_INTERVAL_MS),
      }).then(
        (response) => response.ok,
        () => false,
      );
      if (!active) return;
      if (reachable && claimReload(tabStorage)) return window.location.reload();
      setReloadRefused(true);
      if (!reachable) timer = setTimeout(() => void attempt(), PROBE_INTERVAL_MS);
    };
    void attempt();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [staleCode]);

  if (staleCode && !reloadRefused) return <PageLoader message="Actualizando la página…" />;

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <EmptyState
        icon={<AlertTriangle className="h-10 w-10" />}
        title="Algo salió mal"
        description="Esta pantalla tuvo un problema al mostrarse. Vuelve a intentarlo; si se repite, recarga la página."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              <RotateCcw className="h-4 w-4" /> Reintentar
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-border px-5 py-2.5 text-sm font-bold hover:bg-muted transition-colors"
            >
              <Home className="h-4 w-4" /> Volver al inicio
            </Link>
          </div>
        }
      />
    </main>
  );
}
