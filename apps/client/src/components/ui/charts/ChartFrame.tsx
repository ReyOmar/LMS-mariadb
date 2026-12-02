'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { useCountry } from '@/contexts/CountryContext';
import { formatNumber } from '@/lib/country';
import { scaleValue } from './chart-math';

/** Cifras de ejes y globos escritas como en las tarjetas de la sede: 2.069 en Colombia, 2,069 en México. */
export function useNumberFormat(): (value: number) => string {
  const { country } = useCountry();
  return useCallback((value: number) => formatNumber(value, country), [country]);
}

export function NoData({ message, icon }: { message: string; icon?: ReactNode }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-2 text-muted-foreground text-sm text-center">
      {icon}
      <span>{message}</span>
    </div>
  );
}

/**
 * Tamaño del contenedor, medido antes de pintar y cada vez que cambia: cada gráfica se dibuja a la
 * medida de su tarjeta. El alto lo fija el panel; el ancho, la rejilla de la página.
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

interface Active {
  index: number;
  /** Elegida con el teclado: se anuncia a los lectores de pantalla. */
  byKeyboard: boolean;
}

/**
 * La marca activa: la que señala el puntero o la que se elige con las flechas una vez la gráfica
 * tiene el foco. Con el dedo no hay «salir» de la gráfica, así que tocar fuera la cierra.
 *
 * @param onPick Al pulsar la marca, o Intro sobre la elegida con el teclado.
 */
export function useActiveMark(count: number, onPick?: (index: number) => void) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Active | null>(null);

  useEffect(() => {
    if (!active || active.byKeyboard) return;
    const closeOutside = (event: globalThis.PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [active]);

  const point = useCallback((index: number | null) => {
    setActive((current) =>
      index === null ? null : current?.index === index && !current.byKeyboard ? current : { index, byKeyboard: false },
    );
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    if (count === 0) return;
    const current = active?.index ?? -1;
    const moves: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowDown: current + 1,
      ArrowLeft: current - 1,
      ArrowUp: current - 1,
      Home: 0,
      End: count - 1,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive({ index: Math.min(count - 1, Math.max(0, moves[event.key])), byKeyboard: true });
    } else if (event.key === 'Escape') {
      setActive(null);
    } else if ((event.key === 'Enter' || event.key === ' ') && active && onPick) {
      event.preventDefault();
      onPick(active.index);
    }
  };

  return {
    active: active?.index ?? null,
    byKeyboard: active?.byKeyboard ?? false,
    point,
    /** Para el contenedor de la gráfica: el foco, el teclado y la salida del puntero. */
    rootProps: {
      ref: root,
      tabIndex: count > 0 ? 0 : -1,
      onKeyDown,
      // Al llegar con el tabulador se enseña la primera marca, como pista de que hay más.
      onFocus: (event: FocusEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget && event.currentTarget.matches(':focus-visible') && count > 0) {
          setActive((current) => current ?? { index: 0, byKeyboard: true });
        }
      },
      onBlur: () => setActive(null),
      onPointerLeave: (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse') setActive(null);
      },
    },
  };
}

/** Clases del contenedor de cada gráfica, que se ve cuando tiene el foco; el tamaño lo pone cada una. */
export const CHART_ROOT = 'relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary/40';

/** Ayuda para quien llega con el teclado; los datos completos están en la tabla de cada gráfica. */
export function chartLabel(kind: string, count: number, noun: readonly [one: string, many: string]): string {
  return `${kind} con ${count} ${count === 1 ? noun[0] : noun[1]}. Usa las flechas para recorrer los valores.`;
}

export interface TooltipRow {
  color: string;
  value: string;
  label: string;
}

/**
 * El globo con los valores de la marca activa, encima de ella y sin salirse de la gráfica. Manda el
 * valor; el nombre de la serie va al lado, en gris. Cada fila lleva un trazo del color de su serie.
 */
export function ChartTooltip({
  anchor,
  title,
  rows,
  width,
  below = false,
}: {
  anchor: { x: number; y: number };
  title?: string;
  rows: TooltipRow[];
  /** Ancho de la gráfica, para no salirse por los lados. */
  width: number;
  /** Debajo del punto en lugar de encima: para una marca de la mitad de abajo, que así no queda tapada. */
  below?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const left = Math.min(Math.max(anchor.x - box.offsetWidth / 2, 0), Math.max(0, width - box.offsetWidth));
    const above = anchor.y - box.offsetHeight - 10;
    setPlace({ left, top: !below && above >= 0 ? above : anchor.y + 12 });
  }, [anchor.x, anchor.y, width, below]);

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute z-10 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-lg"
      style={{ left: place?.left ?? 0, top: place?.top ?? 0, visibility: place ? 'visible' : 'hidden' }}
    >
      {title && <p className="mb-1 font-medium text-muted-foreground whitespace-nowrap">{title}</p>}
      <ul className="space-y-0.5">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-2 whitespace-nowrap">
            <span className="h-0.5 w-3 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
            <span className="font-bold text-foreground">{row.value}</span>
            <span className="font-medium text-muted-foreground">{row.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface LegendItem {
  label: string;
  color: string;
}

/** Qué es cada color. El texto va en el color del texto: el verde o el ámbar sobre blanco no se leen. */
export function ChartLegend({
  items,
  shape,
  className = '',
}: {
  items: LegendItem[];
  /** Círculo para porciones, rectángulo para barras: la marca de la leyenda imita a la de la gráfica. */
  shape: 'circle' | 'bar';
  className?: string;
}) {
  return (
    <ul className={`text-foreground ${className}`}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className={shape === 'circle' ? 'h-2 w-2 shrink-0 rounded-full' : 'h-2.5 w-3.5 shrink-0 rounded-sm'}
            style={{ backgroundColor: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Los mismos datos en una tabla que sólo leen los lectores de pantalla: la gráfica nunca es la única
 * forma de saber un valor.
 */
export function ChartTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([first, ...cells], index) => (
          <tr key={`${first}-${index}`}>
            <th scope="row">{first}</th>
            {cells.map((cell, column) => (
              <td key={column}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Lo que se elige con las flechas, dicho en voz alta por el lector de pantalla. */
export function Announcement({ text }: { text: string | null }) {
  return (
    <p className="sr-only" aria-live="polite">
      {text}
    </p>
  );
}

/** Líneas de referencia, discretas y continuas, y las cifras del eje de valores. */
export function ValueAxis({
  ticks,
  left,
  right,
  top,
  bottom,
  format,
}: {
  ticks: number[];
  left: number;
  right: number;
  top: number;
  bottom: number;
  format: (value: number) => string;
}) {
  const max = ticks[ticks.length - 1];
  return (
    <g>
      <g className="text-border" stroke="currentColor" strokeWidth={1}>
        {ticks.map((tick) => {
          const y = Math.round(scaleValue(tick, max, top, bottom)) + 0.5;
          return <line key={tick} x1={left} x2={right} y1={y} y2={y} />;
        })}
      </g>
      <g className="text-muted-foreground" fill="currentColor" fontSize={12} textAnchor="end">
        {ticks.map((tick) => (
          <text key={tick} x={left - 10} y={scaleValue(tick, max, top, bottom)} dy="0.32em">
            {format(tick)}
          </text>
        ))}
      </g>
    </g>
  );
}

/** Dónde está el puntero en la pantalla: lo que traen los eventos de puntero y de clic. */
export interface ScreenPoint {
  clientX: number;
  clientY: number;
}

/** Posición del puntero dentro del dibujo. */
export function pointerIn(svg: SVGSVGElement | null, event: ScreenPoint) {
  const bounds = svg?.getBoundingClientRect();
  return bounds ? { x: event.clientX - bounds.left, y: event.clientY - bounds.top } : null;
}
