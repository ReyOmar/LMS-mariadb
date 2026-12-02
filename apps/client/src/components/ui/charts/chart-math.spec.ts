import {
  angleAt,
  arcCentroid,
  bandAt,
  bands,
  barSlots,
  columnPath,
  donutArcs,
  labelInterval,
  monotonePath,
  nearestPoint,
  niceStep,
  ringPath,
  scaleValue,
  tooltipPosition,
  valueAxisWidth,
  valueTicks,
  wrapLabel,
  type Arc,
} from './chart-math';

describe('eje de valores', () => {
  it('usa pasos redondos y enteros', () => {
    expect([0.3, 1, 1.75, 3, 5.75, 19.5, 25, 308].map(niceStep)).toEqual([1, 1, 2, 5, 10, 20, 25, 500]);
  });

  it('con valores pequeños enseña la escala de 0 a 4, para que un 1 no llene la gráfica', () => {
    for (const max of [0, 1, 3, 4]) expect(valueTicks(max)).toEqual([0, 1, 2, 3, 4]);
  });

  it('con valores mayores llega justo al primer máximo redondo que los cubre', () => {
    expect(valueTicks(5)).toEqual([0, 2, 4, 6]);
    expect(valueTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(valueTicks(23)).toEqual([0, 10, 20, 30]);
    expect(valueTicks(78)).toEqual([0, 20, 40, 60, 80]);
    expect(valueTicks(100)).toEqual([0, 25, 50, 75, 100]);
    expect(valueTicks(1234)).toEqual([0, 500, 1000, 1500]);
  });

  it('pasa un valor a su altura, sin bajar del cero', () => {
    expect(scaleValue(1, 4, 0, 200)).toBe(150);
    expect(scaleValue(4, 4, 0, 200)).toBe(0);
    expect(scaleValue(-3, 4, 0, 200)).toBe(200);
    expect(scaleValue(2, 0, 0, 200)).toBe(200);
  });

  it('reserva el ancho de su cifra más larga', () => {
    expect(valueAxisWidth(['0', '1.000'])).toBe(5 * 7 + 12);
  });
});

describe('columnas', () => {
  it('reparte el ancho a partes iguales entre las categorías', () => {
    expect(bands(4, 0, 400).map((band) => band.center)).toEqual([50, 150, 250, 350]);
  });

  it('una barra sola no pasa de 24 px y queda centrada en su categoría', () => {
    const [bar] = barSlots({ start: 0, width: 400, center: 200 }, 1);
    expect(bar.width).toBe(24);
    expect(bar.x + bar.width / 2).toBeCloseTo(200);
  });

  it('las barras de una categoría van juntas, separadas 2 px y centradas como grupo', () => {
    const slots = barSlots({ start: 0, width: 400, center: 200 }, 2);
    expect(slots.map((slot) => slot.width)).toEqual([24, 24]);
    expect(slots[1].x - (slots[0].x + slots[0].width)).toBeCloseTo(2);
    expect((slots[0].x + slots[1].x + slots[1].width) / 2).toBeCloseTo(200);
  });

  it('si no caben, se estrechan sin salirse del ancho útil ni montarse', () => {
    const slots = barSlots({ start: 0, width: 50, center: 25 }, 3);
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].x).toBeGreaterThanOrEqual(slots[i - 1].x + slots[i - 1].width + 2 - 1e-9);
    }
    expect(slots[0].x).toBeGreaterThanOrEqual(5 - 1e-9);
    expect(slots[2].x + slots[2].width).toBeLessThanOrEqual(45 + 1e-9);
    expect(barSlots({ start: 0, width: 50, center: 25 }, 0)).toEqual([]);
  });

  it('una columna sin altura no se dibuja y una muy baja no se sale con el redondeo', () => {
    expect(columnPath(0, 24, 100, 100)).toBe('');
    expect(columnPath(0, 24, 98, 100)).toContain('Q0,98 2,98');
  });

  it('sabe qué categoría hay bajo el puntero y cuál es el punto más cercano', () => {
    expect(bandAt(150, 0, 400, 4)).toBe(1);
    expect(bandAt(400, 0, 400, 4)).toBe(3);
    expect(bandAt(-1, 0, 400, 4)).toBeNull();
    expect(nearestPoint(130, [0, 100, 200])).toBe(1);
    expect(nearestPoint(5, [])).toBeNull();
  });
});

describe('anillo', () => {
  it('reparte la vuelta entre las porciones con un hueco entre ellas', () => {
    expect(donutArcs([1, 1], 4)).toEqual([
      { start: 0, end: 176 },
      { start: 180, end: 356 },
    ]);
  });

  it('una porción sola da la vuelta entera, sin hueco; las que valen cero no ocupan nada', () => {
    expect(donutArcs([0, 3], 4)).toEqual([null, { start: 0, end: 360 }]);
    expect(donutArcs([0, 0], 4)).toEqual([null, null]);
  });

  it('una vuelta entera se dibuja en dos mitades, que un arco solo no sabe cerrar', () => {
    const full = ringPath(100, 100, 55, 80, { start: 0, end: 360 });
    expect(full.match(/A80,80/g)).toHaveLength(2);
  });

  it('sabe hacia qué ángulo apunta el puntero', () => {
    expect(angleAt(0, 0, 10, 0)).toBe(0);
    expect(angleAt(0, 0, 0, -10)).toBe(90);
    expect(angleAt(0, 0, -10, 0)).toBe(180);
    expect(angleAt(0, 0, 0, 10)).toBe(270);
  });

  it('el centro de una porción: casi en su borde si es estrecha y en el del anillo si es la vuelta entera', () => {
    const at = (arc: Arc) => {
      const { x, y } = arcCentroid(100, 100, 80, arc);
      return [Math.round(x * 100) / 100, Math.round(y * 100) / 100];
    };
    expect(at({ start: 0, end: 360 })).toEqual([100, 100]);
    // Media vuelta, la de arriba: a 2/π del radio, 160/π ≈ 50,93 px por encima del centro.
    expect(at({ start: 0, end: 180 })).toEqual([100, 49.07]);
    expect(at({ start: 89.9, end: 90.1 })).toEqual([100, 20]);
  });
});

describe('línea', () => {
  /** Los puntos de control de cada tramo, que es lo que decide si la curva se pasa. */
  function controlHeights(path: string): number[][] {
    return [...path.matchAll(/C([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)].map((match) => [
      Number(match[2]),
      Number(match[4]),
    ]);
  }

  it('entre dos valores iguales queda plana y un máximo no se dibuja por encima de lo que vale', () => {
    // Alturas en pantalla (el eje baja): 200 es cero y 50 es el máximo, en el tercer día.
    const ys = [200, 200, 50, 200, 200];
    const path = monotonePath(ys.map((y, i) => ({ x: i * 100, y })));
    const controls = controlHeights(path);
    expect(controls).toHaveLength(4);
    controls.forEach(([a, b], segment) => {
      const low = Math.min(ys[segment], ys[segment + 1]);
      const high = Math.max(ys[segment], ys[segment + 1]);
      for (const y of [a, b]) {
        expect(y).toBeGreaterThanOrEqual(low - 1e-9);
        expect(y).toBeLessThanOrEqual(high + 1e-9);
      }
    });
    expect(controls[0]).toEqual([200, 200]);
  });

  it('con uno o dos puntos no hay curva que calcular', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 0, y: 1 }])).toBe('M0,1');
    expect(
      monotonePath([
        { x: 0, y: 1 },
        { x: 5, y: 2 },
      ]),
    ).toBe('M0,1 L5,2');
  });
});

describe('rótulos', () => {
  it('parte un rótulo por palabras para que quepa bajo su barra', () => {
    expect(wrapLabel('Por debajo de 60', 70)).toEqual(['Por debajo', 'de 60']);
    expect(wrapLabel('70 o más (aprobado)', 500)).toEqual(['70 o más (aprobado)']);
  });

  it('sólo corta una palabra si ella sola no cabe', () => {
    expect(wrapLabel('Supercalifragilístico', 35)).toEqual(['Super', 'calif', 'ragil', 'ístic', 'o']);
  });

  it('salta rótulos cuando no caben todos, y los pone todos cuando sí', () => {
    expect(labelInterval(['Dom', 'Lun', 'Mar'], 80)).toBe(1);
    expect(
      labelInterval(
        Array.from({ length: 20 }, () => 'Curso con nombre larg…'),
        30,
      ),
    ).toBe(6);
  });
});

describe('globo', () => {
  const box = { width: 120, height: 50 };

  it('va centrado encima de la marca, a 10 px', () => {
    expect(tooltipPosition({ x: 200, y: 100 }, box, 400)).toEqual({ left: 140, top: 40 });
  });

  it('con la marca arriba del todo sube por encima del dibujo: nunca baja a taparla', () => {
    expect(tooltipPosition({ x: 200, y: 4 }, box, 400)).toEqual({ left: 140, top: -56 });
  });

  it('va debajo sólo si se pide, para las porciones de la mitad de abajo del anillo', () => {
    expect(tooltipPosition({ x: 200, y: 150 }, box, 400, true)).toEqual({ left: 140, top: 160 });
  });

  it('no se sale por los lados, y si es más ancho que la gráfica empieza en su borde', () => {
    expect(tooltipPosition({ x: 10, y: 100 }, box, 400).left).toBe(0);
    expect(tooltipPosition({ x: 395, y: 100 }, box, 400).left).toBe(280);
    expect(tooltipPosition({ x: 50, y: 100 }, box, 100).left).toBe(0);
  });
});
