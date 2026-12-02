/**
 * Las cuentas de las gráficas, sin React ni navegador: escala de valores, reparto del ancho,
 * porciones del anillo, la curva de la línea y los rótulos de los ejes. Lo que dibujan los
 * componentes sale de aquí, y aquí se prueba.
 */

/** Ancho aproximado de un carácter de los rótulos (12 px, seminegrita), para repartirlos sin medir. */
export const CHAR_WIDTH = 7;

/** Paso «redondo» igual o mayor que `raw`: 1, 2, 5 o 25 por cada potencia de diez; siempre entero. */
export function niceStep(raw: number): number {
  if (!(raw > 1)) return 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  for (const factor of [1, 2, 2.5, 5]) {
    const step = factor * power;
    if (step >= raw && Number.isInteger(step)) return step;
  }
  return 10 * power;
}

/**
 * Marcas del eje de valores, de cero a un máximo redondo y siempre enteras: se cuentan personas,
 * entregas o puntos. Hasta 4 se ve la escala completa de 0 a 4, para que un valor de 1 no llene la
 * gráfica como si fuera mucho.
 */
export function valueTicks(max: number): number[] {
  const top = Math.max(0, max);
  const step = niceStep(top / 4);
  const intervals = top <= 4 ? 4 : Math.ceil(top / step);
  return Array.from({ length: intervals + 1 }, (_, index) => index * step);
}

export interface Band {
  start: number;
  width: number;
  center: number;
}

/** Reparte el ancho entre las categorías; cada una deja un 10 % a cada lado para separarse de la siguiente. */
export function bands(count: number, from: number, to: number): Band[] {
  const width = count > 0 ? (to - from) / count : 0;
  return Array.from({ length: count }, (_, index) => {
    const start = from + index * width;
    return { start, width, center: start + width / 2 };
  });
}

/** Grosor máximo de una barra: finas, y lo que sobra de la categoría queda de aire. */
export const BAR_MAX_WIDTH = 24;
/** Hueco entre las barras de una misma categoría, que es lo que las separa (sin bordes). */
export const BAR_GAP = 2;

/**
 * Las barras de una categoría, juntas y centradas en ella: se leen como un grupo. Cada una mide
 * `maxWidth` como mucho y, si no caben, se estrechan para no salirse del ancho útil (el 80 %).
 */
export function barSlots(
  band: Band,
  count: number,
  maxWidth = BAR_MAX_WIDTH,
  gap = BAR_GAP,
): { x: number; width: number }[] {
  if (count <= 0) return [];
  const usable = band.width * 0.8;
  const width = Math.max(1, Math.min(maxWidth, (usable - gap * (count - 1)) / count));
  const first = band.center - (count * width + (count - 1) * gap) / 2;
  return Array.from({ length: count }, (_, index) => ({ x: first + index * (width + gap), width }));
}

/** De un valor a su altura en la gráfica: `top` es el máximo del eje y `bottom` el cero. */
export function scaleValue(value: number, max: number, top: number, bottom: number): number {
  if (max <= 0) return bottom;
  return bottom - (Math.max(0, value) / max) * (bottom - top);
}

/**
 * Columna con las dos esquinas de arriba redondeadas y la base recta, apoyada en `bottom`. Si es
 * más baja que el radio, el redondeo se reduce para no salirse de ella.
 */
export function columnPath(x: number, width: number, top: number, bottom: number, radius = 4): string {
  const height = bottom - top;
  if (height <= 0) return '';
  const r = Math.min(radius, width / 2, height);
  return [
    `M${x},${bottom}`,
    `V${top + r}`,
    `Q${x},${top} ${x + r},${top}`,
    `H${x + width - r}`,
    `Q${x + width},${top} ${x + width},${top + r}`,
    `V${bottom}`,
    'Z',
  ].join(' ');
}

export interface Arc {
  /** Grados desde las tres en punto, en sentido antihorario. */
  start: number;
  end: number;
}

/**
 * Ángulos de cada porción del anillo: la primera empieza a las tres en punto y sigue en sentido
 * antihorario. Entre porciones con valor queda `padding` grados de hueco; las que valen cero no
 * ocupan nada.
 */
export function donutArcs(values: number[], padding: number): (Arc | null)[] {
  const total = values.reduce((sum, value) => sum + Math.max(0, value), 0);
  const visible = values.filter((value) => value > 0).length;
  if (total <= 0) return values.map(() => null);
  const gap = visible > 1 ? padding : 0;
  const available = 360 - gap * visible;
  let angle = 0;
  return values.map((value) => {
    if (!(value > 0)) return null;
    const arc = { start: angle, end: angle + (value / total) * available };
    angle = arc.end + gap;
    return arc;
  });
}

/** Punto a `radius` del centro con un ángulo en grados (antihorario desde las tres; el eje y de la pantalla baja). */
export function polar(cx: number, cy: number, radius: number, degrees: number): { x: number; y: number } {
  const radians = (degrees * Math.PI) / 180;
  return { x: cx + radius * Math.cos(radians), y: cy - radius * Math.sin(radians) };
}

/** Trazo de una porción del anillo entre dos ángulos. Una vuelta entera se dibuja en dos mitades. */
export function ringPath(cx: number, cy: number, inner: number, outer: number, { start, end }: Arc): string {
  if (end - start >= 359.99) {
    return [
      ringPath(cx, cy, inner, outer, { start, end: start + 180 }),
      ringPath(cx, cy, inner, outer, { start: start + 180, end }),
    ].join(' ');
  }
  const large = end - start > 180 ? 1 : 0;
  const a = polar(cx, cy, outer, start);
  const b = polar(cx, cy, outer, end);
  const c = polar(cx, cy, inner, end);
  const d = polar(cx, cy, inner, start);
  return [
    `M${a.x},${a.y}`,
    `A${outer},${outer} 0 ${large} 0 ${b.x},${b.y}`,
    `L${c.x},${c.y}`,
    `A${inner},${inner} 0 ${large} 1 ${d.x},${d.y}`,
    'Z',
  ].join(' ');
}

/**
 * Centro de una porción, vista como un arco de radio `radius`: casi en su borde si es estrecha, a
 * 2/π del radio si es media vuelta y en el centro del anillo si es la vuelta entera. Ahí se centra
 * su globo, que así sigue a la porción sin irse a un lado cuando sólo hay una.
 */
export function arcCentroid(cx: number, cy: number, radius: number, { start, end }: Arc): Point {
  const half = ((end - start) * Math.PI) / 360;
  const distance = half > 0 ? (radius * Math.sin(half)) / half : radius;
  return polar(cx, cy, distance, (start + end) / 2);
}

/** Ángulo que se apunta desde el centro, en los mismos grados que las porciones (0 a 360). */
export function angleAt(cx: number, cy: number, x: number, y: number): number {
  const degrees = (Math.atan2(cy - y, x - cx) * 180) / Math.PI;
  return degrees < 0 ? degrees + 360 : degrees;
}

export interface Point {
  x: number;
  y: number;
}

/** Pendiente en un punto interior que no deja a la curva pasarse de los valores vecinos. */
function innerSlope(previous: Point, point: Point, next: Point): number {
  const h0 = point.x - previous.x;
  const h1 = next.x - point.x;
  const s0 = (point.y - previous.y) / h0;
  const s1 = (next.y - point.y) / h1;
  const p = (s0 * h1 + s1 * h0) / (h0 + h1);
  return (Math.sign(s0) + Math.sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
}

/** Pendiente en un extremo, a partir de la de su vecino. */
function endSlope(from: Point, to: Point, neighbour: number): number {
  const h = to.x - from.x;
  return h ? ((3 * (to.y - from.y)) / h - neighbour) / 2 : neighbour;
}

/**
 * Curva suave que pasa por todos los puntos sin pasarse nunca de sus valores: entre dos ceros queda
 * plana y un máximo no se dibuja por encima de lo que vale (interpolación monótona por tramos).
 */
export function monotonePath(points: Point[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${points[0].x},${points[0].y}`;
  if (n === 2) return `M${points[0].x},${points[0].y} L${points[1].x},${points[1].y}`;

  const slopes = new Array<number>(n);
  for (let i = 1; i < n - 1; i++) slopes[i] = innerSlope(points[i - 1], points[i], points[i + 1]);
  slopes[0] = endSlope(points[0], points[1], slopes[1]);
  slopes[n - 1] = endSlope(points[n - 2], points[n - 1], slopes[n - 2]);

  let path = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const from = points[i];
    const to = points[i + 1];
    const dx = (to.x - from.x) / 3;
    path += ` C${from.x + dx},${from.y + dx * slopes[i]} ${to.x - dx},${to.y - dx * slopes[i + 1]} ${to.x},${to.y}`;
  }
  return path;
}

/** Parte un rótulo en líneas que quepan en `width` px; sólo corta una palabra si ella sola no cabe. */
export function wrapLabel(text: string, width: number, charWidth = CHAR_WIDTH): string[] {
  const perLine = Math.max(3, Math.floor(width / charWidth));
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= perLine) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    while (line.length > perLine) {
      lines.push(line.slice(0, perLine));
      line = line.slice(perLine);
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Cada cuántas categorías se escribe su rótulo para que no se monten unos sobre otros: 1 es todas.
 * Se cuenta con el rótulo más largo, más un margen entre vecinos.
 */
export function labelInterval(labels: string[], spacing: number, charWidth = CHAR_WIDTH): number {
  if (spacing <= 0 || labels.length === 0) return 1;
  const widest = Math.max(...labels.map((label) => label.length)) * charWidth + 8;
  return Math.max(1, Math.ceil(widest / spacing));
}

/** Ancho del eje de valores para que quepa su cifra más larga. */
export function valueAxisWidth(labels: string[], charWidth = CHAR_WIDTH): number {
  return Math.max(...labels.map((label) => label.length), 1) * charWidth + 12;
}

/** Distancia entre el globo y lo que señala. */
export const TOOLTIP_GAP = 10;

/**
 * Dónde va el globo de la marca activa: centrado sobre ella sin salirse de la gráfica por los lados,
 * y encima aunque así suba por encima del dibujo; debajo sólo si se pide. Nunca baja para hacerse
 * sitio: con la marca arriba del todo, debajo taparía la marca o la línea que llega a ella.
 */
export function tooltipPosition(
  anchor: Point,
  box: { width: number; height: number },
  chartWidth: number,
  below = false,
): { left: number; top: number } {
  return {
    left: Math.min(Math.max(anchor.x - box.width / 2, 0), Math.max(0, chartWidth - box.width)),
    top: below ? anchor.y + TOOLTIP_GAP : anchor.y - box.height - TOOLTIP_GAP,
  };
}

/** Índice de la categoría bajo `x`, o `null` si queda fuera. */
export function bandAt(x: number, from: number, to: number, count: number): number | null {
  if (count <= 0 || x < from || x > to) return null;
  return Math.min(count - 1, Math.floor(((x - from) / (to - from)) * count));
}

/** Índice del punto más cercano a `x` en una serie de puntos ordenados. */
export function nearestPoint(x: number, xs: number[]): number | null {
  if (xs.length === 0) return null;
  let best = 0;
  for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - x) < Math.abs(xs[best] - x)) best = i;
  return best;
}
