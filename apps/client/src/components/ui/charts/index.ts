/**
 * Punto de entrada de las gráficas: SVG propio, sin librería. Pesan poco, así que se cargan con la
 * página que las usa, sin esperar a un paquete aparte.
 */

export { BarsByRange, BarsByThreshold, GroupedBars } from './Columns';
export { Donut } from './Donut';
export { ProgressLine } from './ProgressLine';
export type { ChartSeries, GroupedSeries, RangeBucket, Slice } from './types';
export { COLOR } from './palette';
