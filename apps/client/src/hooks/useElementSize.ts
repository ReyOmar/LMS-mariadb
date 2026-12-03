'use client';

import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Tamaño de un elemento, medido antes de pintar y cada vez que cambia: lo que se dibuja a la medida
 * de su caja (las gráficas, la vista previa del certificado) se ajusta solo a la tarjeta, a la
 * rejilla de la página o al giro del teléfono.
 */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const width = Math.floor(element.clientWidth);
      const height = Math.floor(element.clientHeight);
      setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, size] as const;
}
