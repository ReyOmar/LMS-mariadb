'use client';

import { useRef } from 'react';
import { angleAt, arcCentroid, donutArcs, ringPath } from './chart-math';
import {
  Announcement,
  CHART_ROOT,
  ChartLegend,
  ChartTable,
  ChartTooltip,
  NoData,
  chartLabel,
  pointerIn,
  useActiveMark,
  useNumberFormat,
  type ScreenPoint,
} from './ChartFrame';
import { useElementSize } from '@/hooks/useElementSize';
import { COLOR } from './palette';
import type { Slice } from './types';

const INNER = 55;
const OUTER = 80;
/** Hueco entre porciones, en grados: es lo que las separa, sin bordes alrededor. */
const PADDING = 4;

/**
 * Anillo con leyenda al lado. Se usa para repartos de dos o tres estados.
 *
 * Una porción del color «vacío» no es un dato: es el anillo gris de «todavía no hay nada», así que
 * no enseña ninguna cifra.
 */
export function Donut({
  data,
  empty,
  legend = true,
}: {
  data: Slice[];
  empty?: string;
  /** Se desactiva cuando el panel ya lista las porciones aparte, para no repetirlas. */
  legend?: boolean;
}) {
  const format = useNumberFormat();
  const [box, size] = useElementSize<HTMLDivElement>();
  const svg = useRef<SVGSVGElement>(null);
  const arcs = donutArcs(
    data.map((slice) => slice.value),
    PADDING,
  );
  // Sólo se recorren las porciones que se ven: las que valen cero no ocupan nada.
  const shown = data.map((_, index) => index).filter((index) => arcs[index] !== null);
  const { active, byKeyboard, point, rootProps } = useActiveMark(shown.length);
  if (data.length === 0) return <NoData message={empty ?? 'Todavía no hay datos.'} />;

  const cx = size.width / 2;
  const cy = size.height / 2;
  const index = active !== null && active < shown.length ? shown[active] : null;
  const slice = index === null ? null : data[index];
  const arc = index === null ? null : arcs[index];
  const amount = (item: Slice) => (item.color === COLOR.empty ? '—' : format(item.value));
  // El globo va encima o debajo del anillo entero, nunca sobre él, centrado en la porción activa.
  const below = arc !== null && (arc.start + arc.end) / 2 > 180;
  const tooltipAnchor = arc && { x: arcCentroid(cx, cy, OUTER, arc).x, y: below ? cy + OUTER + 4 : cy - OUTER - 4 };

  const sliceAt = (event: ScreenPoint) => {
    const at = pointerIn(svg.current, event);
    if (!at) return null;
    const distance = Math.hypot(at.x - cx, at.y - cy);
    if (distance < INNER - 6 || distance > OUTER + 6) return null;
    const angle = angleAt(cx, cy, at.x, at.y);
    const found = shown.findIndex((position) => {
      const candidate = arcs[position];
      return candidate !== null && angle >= candidate.start && angle <= candidate.end;
    });
    return found === -1 ? null : found;
  };

  return (
    <div className="flex h-full w-full items-center">
      <div
        {...rootProps}
        role="group"
        aria-label={chartLabel('Gráfica circular', shown.length, ['parte', 'partes'])}
        className={`${CHART_ROOT} h-full min-w-0 flex-1`}
      >
        <div ref={box} className="absolute inset-0">
          {size.width > 0 && (
            <svg
              ref={svg}
              width={size.width}
              height={size.height}
              aria-hidden
              className="block"
              onPointerMove={(event) => point(sliceAt(event))}
              onPointerDown={(event) => point(sliceAt(event))}
            >
              {data.map((item, position) => {
                const itemArc = arcs[position];
                if (!itemArc) return null;
                return (
                  <path
                    key={`${item.name}-${position}`}
                    d={ringPath(cx, cy, INNER, OUTER, itemArc)}
                    fill={item.color}
                    opacity={index !== null && index !== position ? 0.55 : 1}
                  />
                );
              })}
            </svg>
          )}
          {slice && tooltipAnchor && (
            <ChartTooltip
              key={index}
              anchor={tooltipAnchor}
              below={below}
              rows={[{ color: slice.color, value: amount(slice), label: slice.name }]}
              width={size.width}
            />
          )}
        </div>
        <ChartTable
          caption="Datos de la gráfica"
          headers={['Parte', 'Cantidad']}
          rows={data.map((item) => [item.name, amount(item)])}
        />
        <Announcement text={byKeyboard && slice ? `${slice.name}: ${amount(slice)}` : null} />
      </div>
      {legend && (
        <ChartLegend
          items={data.map(({ name, color }) => ({ label: name, color }))}
          shape="circle"
          className="flex shrink-0 flex-col gap-1.5 pl-5 text-[13px] font-medium"
        />
      )}
    </div>
  );
}
