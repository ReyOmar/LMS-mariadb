'use client';

import { useState, type ReactNode } from 'react';
import { fileUrlFor } from '@/lib/api';

/**
 * La portada de un curso en un listado. Es decorativa (el título va al lado), se descarga cuando va a
 * verse y se decodifica sin frenar la página. Sin portada, o si su archivo ya no está, se ve
 * `fallback` en lugar del icono de imagen rota.
 */
export function CourseCover({
  path,
  fallback,
  className = 'h-full w-full object-cover',
}: {
  /** Ruta guardada del archivo (`coverImage`). */
  path: string | null | undefined;
  fallback: ReactNode;
  className?: string;
}) {
  const url = fileUrlFor(path);
  const [broken, setBroken] = useState<string | null>(null);
  if (!url || broken === url) return <>{fallback}</>;

  return <img src={url} alt="" loading="lazy" decoding="async" className={className} onError={() => setBroken(url)} />;
}
