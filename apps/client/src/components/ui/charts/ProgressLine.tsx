'use client';

import { useRef } from 'react';
import { labelInterval, monotonePath, nearestPoint, scaleValue, valueAxisWidth, valueTicks } from './chart-math';
import {
  Announcement,
  CHART_ROOT,
  ChartTable,
  ChartTooltip,
  NoData,
  ValueAxis,
  chartLabel,
  pointerIn,
  useActiveMark,
  useNumberFormat,
  type ScreenPoint,
} from './ChartFrame';
import { useElementSize } from '@/hooks/useElementSize';
import { COLOR } from './palette';
import type { GroupedSeries } from './types';

const MARGIN_TOP = 10;
const MARGIN_RIGHT = 20;
/** Alto de los rótulos bajo el eje. */
const AXIS_HEIGHT = 30;

/**
 * Una línea con puntos marcados. Se usa para el avance a lo largo del tiempo. La guía vertical sigue
 * al puntero y salta al punto más cercano: no hace falta acertar en la línea para leer un valor.
 */
export function ProgressLine({
  data,
  dataKey,
  label = 'Avance',
  unit = '%',
  empty,
}: {
  data: GroupedSeries[];
  dataKey: string;
  /** Nombre del dato en el globo. */
  label?: string;
  unit?: string;
  empty?: string;
}) {
  const format = useNumberFormat();
  const [box, size] = useElementSize<HTMLDivElement>();
  const svg = useRef<SVGSVGElement>(null);
  const { active, byKeyboard, point, rootProps } = useActiveMark(data.length);
  if (data.length === 0) return <NoData message={empty ?? 'Todavía no hay avance registrado.'} />;

  const values = data.map((row) => Number(row[dataKey] ?? 0));
  const ticks = valueTicks(Math.max(0, ...values));
  const max = ticks[ticks.length - 1];
  const left = valueAxisWidth(ticks.map(format));
  const right = Math.max(left + 1, size.width - MARGIN_RIGHT);
  const bottom = Math.max(MARGIN_TOP + 1, size.height - AXIS_HEIGHT);
  const spacing = data.length > 1 ? (right - left) / (data.length - 1) : right - left;
  const xs = data.map((_, index) => (data.length > 1 ? left + index * spacing : (left + right) / 2));
  const points = values.map((value, index) => ({ x: xs[index], y: scaleValue(value, max, MARGIN_TOP, bottom) }));
  const every = labelInterval(
    data.map((row) => row.name),
    spacing,
  );
  const describe = (value: number) => `${format(value)}${unit}`;
  const current = active !== null && active < data.length ? active : null;

  const pointAt = (event: ScreenPoint) => {
    const at = pointerIn(svg.current, event);
    return at && nearestPoint(at.x, xs);
  };

  return (
    <div
      {...rootProps}
      role="group"
      aria-label={chartLabel('Gráfica de línea', data.length, ['punto', 'puntos'])}
      className={`${CHART_ROOT} h-full w-full`}
    >
      <div ref={box} className="absolute inset-0">
        {size.width > 0 && (
          <svg ref={svg} width={size.width} height={size.height} aria-hidden className="block overflow-visible">
            <ValueAxis ticks={ticks} left={left} right={right} top={MARGIN_TOP} bottom={bottom} format={format} />
            {current !== null && (
              <line
                className="text-muted-foreground"
                stroke="currentColor"
                strokeOpacity={0.35}
                x1={xs[current]}
                x2={xs[current]}
                y1={MARGIN_TOP}
                y2={bottom}
              />
            )}
            <path
              d={monotonePath(points)}
              fill="none"
              stroke={COLOR.activity}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((spot, index) => (
              <circle
                key={index}
                cx={spot.x}
                cy={spot.y}
                r={index === current ? 7 : 5}
                fill={COLOR.activity}
                stroke="hsl(var(--card))"
                strokeWidth={2}
              />
            ))}
            <g className="text-foreground" fill="currentColor" fontSize={12} textAnchor="middle">
              {data.map(
                (row, index) =>
                  index % every === 0 && (
                    <text key={index} x={xs[index]} y={bottom + 22}>
                      {row.name}
                    </text>
                  ),
              )}
            </g>
            <rect
              x={0}
              y={0}
              width={size.width}
              height={size.height}
              fill="transparent"
              onPointerMove={(event) => point(pointAt(event))}
              onPointerDown={(event) => point(pointAt(event))}
            />
          </svg>
        )}
        {current !== null && (
          <ChartTooltip
            key={current}
            anchor={{ x: points[current].x, y: points[current].y - 6 }}
            title={data[current].name}
            rows={[{ color: COLOR.activity, value: describe(values[current]), label }]}
            width={size.width}
          />
        )}
      </div>
      <ChartTable
        caption="Datos de la gráfica"
        headers={['Momento', label]}
        rows={data.map((row, index) => [row.name, describe(values[index])])}
      />
      <Announcement
        text={byKeyboard && current !== null ? `${data[current].name}: ${label}, ${describe(values[current])}` : null}
      />
    </div>
  );
}
