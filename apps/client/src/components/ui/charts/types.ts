export interface Slice {
  name: string;
  value: number;
  color: string;
}

export interface RangeBucket {
  name: string;
  count: number;
  fill: string;
}

/** Una serie de una gráfica: la clave del dato, el nombre que ve el usuario y su color. */
export interface ChartSeries {
  dataKey: string;
  label: string;
  color: string;
}

export interface GroupedSeries {
  name: string;
  /** Identificador de la fila, para poder navegar al pulsarla. */
  guid?: string;
  [series: string]: string | number | undefined;
}
