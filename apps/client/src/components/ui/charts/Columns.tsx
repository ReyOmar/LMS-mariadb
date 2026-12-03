'use client';

import { useRef, type ReactNode } from 'react';
import {
  bandAt,
  bands,
  barSlots,
  columnPath,
  labelInterval,
  scaleValue,
  valueAxisWidth,
  valueTicks,
  wrapLabel,
} from './chart-math';
import {
  Announcement,
  CHART_ROOT,
  ChartLegend,
  ChartTable,
  ChartTooltip,
  NoData,
  ValueAxis,
  chartLabel,
  pointerIn,
  useActiveMark,
  useNumberFormat,
  type LegendItem,
  type ScreenPoint,
} from './ChartFrame';
import { useElementSize } from '@/hooks/useElementSize';
import { colorByThreshold } from './palette';
import type { ChartSeries, GroupedSeries, RangeBucket } from './types';

/** Una categoría del eje: su nombre y, por cada serie, su valor y su color. */
interface Column {
  name: string;
  guid?: string;
  values: number[];
  colors: string[];
}

const MARGIN_TOP = 10;
const MARGIN_RIGHT = 20;
const LINE_HEIGHT = 15;

/**
 * Columnas que crecen desde un mismo cero, una o varias por categoría: la base de las tres gráficas
 * de barras. Pasar por una categoría la resalta y abre su globo con todas sus series.
 */
function ColumnChart({
  columns,
  series,
  describe,
  category,
  wrapLabels = false,
  legend,
  onPick,
}: {
  columns: Column[];
  /** Nombre de cada serie, en el globo y en la tabla. */
  series: string[];
  /** Cómo se dice un valor en el globo y en la tabla. */
  describe: (value: number) => string;
  /** Qué son las categorías, para la tabla. */
  category: string;
  /** Los rótulos se parten en líneas para verse todos, en vez de saltarse los que no caben. */
  wrapLabels?: boolean;
  legend?: LegendItem[];
  onPick?: (guid: string) => void;
}) {
  const format = useNumberFormat();
  const [box, size] = useElementSize<HTMLDivElement>();
  const svg = useRef<SVGSVGElement>(null);
  const pick = onPick
    ? (index: number) => {
        const guid = columns[index]?.guid;
        if (guid) onPick(guid);
      }
    : undefined;
  const { active, byKeyboard, point, rootProps } = useActiveMark(columns.length, pick);

  const ticks = valueTicks(Math.max(0, ...columns.flatMap((column) => column.values)));
  const max = ticks[ticks.length - 1];
  const left = valueAxisWidth(ticks.map(format));
  const right = Math.max(left + 1, size.width - MARGIN_RIGHT);
  const slots = bands(columns.length, left, right);
  const spacing = slots[0]?.width ?? 0;
  const labels = columns.map((column) => (wrapLabels ? wrapLabel(column.name, spacing - 6) : [column.name]));
  const every = wrapLabels
    ? 1
    : labelInterval(
        columns.map((column) => column.name),
        spacing,
      );
  const axisHeight = 12 + Math.max(...labels.map((lines) => lines.length)) * LINE_HEIGHT;
  const bottom = Math.max(MARGIN_TOP + 1, size.height - axisHeight);
  const y = (value: number) => scaleValue(value, max, MARGIN_TOP, bottom);

  const current = active !== null && active < columns.length ? columns[active] : null;
  const rowsOf = (column: Column) =>
    column.values.map((value, index) => ({
      color: column.colors[index],
      value: describe(value),
      label: series[index],
    }));
  const columnAt = (event: ScreenPoint) => {
    const at = pointerIn(svg.current, event);
    return at && bandAt(at.x, left, right, columns.length);
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div
        {...rootProps}
        role="group"
        aria-label={chartLabel('Gráfica de barras', columns.length, ['categoría', 'categorías'])}
        className={`${CHART_ROOT} min-h-0 w-full flex-1`}
      >
        <div ref={box} className="absolute inset-0">
          {size.width > 0 && (
            <svg ref={svg} width={size.width} height={size.height} aria-hidden className="block overflow-visible">
              <ValueAxis ticks={ticks} left={left} right={right} top={MARGIN_TOP} bottom={bottom} format={format} />
              {current && active !== null && (
                <rect
                  className="text-foreground"
                  fill="currentColor"
                  opacity={0.05}
                  x={slots[active].start}
                  y={MARGIN_TOP}
                  width={slots[active].width}
                  height={bottom - MARGIN_TOP}
                />
              )}
              {columns.map((column, index) =>
                barSlots(slots[index], column.values.length).map((bar, serie) => (
                  <path
                    key={`${index}-${serie}`}
                    d={columnPath(bar.x, bar.width, y(column.values[serie]), bottom)}
                    fill={column.colors[serie]}
                  />
                )),
              )}
              <g className="text-foreground" fill="currentColor" fontSize={12} fontWeight={600} textAnchor="middle">
                {labels.map(
                  (lines, index) =>
                    index % every === 0 && (
                      <text key={index} x={slots[index].center} y={bottom + 20}>
                        {lines.map((line, number) => (
                          <tspan key={number} x={slots[index].center} dy={number === 0 ? 0 : LINE_HEIGHT}>
                            {line}
                          </tspan>
                        ))}
                      </text>
                    ),
                )}
              </g>
              <rect
                x={left}
                y={MARGIN_TOP}
                width={right - left}
                height={bottom - MARGIN_TOP}
                fill="transparent"
                className={pick ? 'cursor-pointer' : undefined}
                onPointerMove={(event) => point(columnAt(event))}
                onPointerDown={(event) => point(columnAt(event))}
                onClick={(event) => {
                  const index = columnAt(event);
                  if (index !== null) pick?.(index);
                }}
              />
            </svg>
          )}
          {current && active !== null && (
            <ChartTooltip
              key={active}
              anchor={{ x: slots[active].center, y: Math.min(...current.values.map(y)) }}
              title={current.name}
              rows={rowsOf(current)}
              width={size.width}
            />
          )}
        </div>
        <ChartTable
          caption="Datos de la gráfica"
          headers={[category, ...series]}
          rows={columns.map((column) => [column.name, ...column.values.map(describe)])}
        />
        <Announcement
          text={
            byKeyboard && current
              ? `${current.name}: ${rowsOf(current)
                  .map((row) => `${row.label}, ${row.value}`)
                  .join('; ')}`
              : null
          }
        />
      </div>
      {legend && (
        <ChartLegend
          items={legend}
          shape="bar"
          className="flex flex-wrap justify-center gap-x-4 gap-y-1 pt-2.5 text-xs"
        />
      )}
    </div>
  );
}

/** Barras con un color propio por tramo. Se usa para repartos de notas o de avance. */
export function BarsByRange({
  ranges,
  units = ['estudiante', 'estudiantes'],
  empty,
  icon,
}: {
  ranges: RangeBucket[];
  /** Cómo se llama lo que se cuenta, en singular y en plural. */
  units?: readonly [one: string, many: string];
  empty?: string;
  icon?: ReactNode;
}) {
  const format = useNumberFormat();
  if (ranges.length === 0) return <NoData message={empty ?? 'Aún no hay datos para mostrar.'} icon={icon} />;

  return (
    <ColumnChart
      columns={ranges.map((range) => ({ name: range.name, values: [range.count], colors: [range.fill] }))}
      series={['Cantidad']}
      describe={(value) => `${format(value)} ${value === 1 ? units[0] : units[1]}`}
      category="Tramo"
      wrapLabels
    />
  );
}

/**
 * Varias series agrupadas por fila. Pulsar una fila avisa con su `guid`, que es como se
 * entra al detalle desde la gráfica.
 */
export function GroupedBars({
  data,
  series,
  onPick,
  empty,
}: {
  data: GroupedSeries[];
  series: ChartSeries[];
  onPick?: (guid: string) => void;
  empty?: string;
}) {
  const format = useNumberFormat();
  if (data.length === 0) return <NoData message={empty ?? 'Todavía no hay datos.'} />;

  return (
    <ColumnChart
      columns={data.map((row) => ({
        name: row.name,
        guid: row.guid,
        values: series.map((item) => Number(row[item.dataKey] ?? 0)),
        colors: series.map((item) => item.color),
      }))}
      series={series.map((item) => item.label)}
      describe={format}
      category="Categoría"
      legend={series.map((item) => ({ label: item.label, color: item.color }))}
      onPick={onPick}
    />
  );
}

/** Una fila con el umbral que debe alcanzar: cada curso puede exigir una nota distinta. */
interface ThresholdRow extends GroupedSeries {
  threshold: number;
}

/** Barras cuyo color depende de si el valor llega al umbral de su propia fila. */
export function BarsByThreshold({
  data,
  dataKey,
  label,
  unit = 'puntos',
  empty,
}: {
  data: ThresholdRow[];
  dataKey: string;
  /** Nombre del dato en el globo. */
  label: string;
  unit?: string;
  empty?: string;
}) {
  const format = useNumberFormat();
  if (data.length === 0) return <NoData message={empty ?? 'Todavía no hay datos.'} />;

  return (
    <ColumnChart
      columns={data.map((row) => {
        const value = Number(row[dataKey] ?? 0);
        return { name: row.name, guid: row.guid, values: [value], colors: [colorByThreshold(value, row.threshold)] };
      })}
      series={[label]}
      describe={(value) => `${format(value)} ${unit}`}
      category="Categoría"
    />
  );
}
