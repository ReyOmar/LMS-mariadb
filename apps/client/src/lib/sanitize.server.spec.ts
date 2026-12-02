import { sanitizeHTML } from './sanitize';

/** Al renderizar en el servidor no hay DOM con el que limpiar: no puede salir ninguna etiqueta. */
describe('sanitizeHTML en el servidor', () => {
  it('entrega sólo el texto', () => {
    const { __html } = sanitizeHTML('<p onclick="x()">Hola <b>mundo</b><img src="x" onerror="alert(1)"></p>');
    expect(__html).toBe('Hola mundo');
    expect(__html).not.toContain('<');
  });
});
