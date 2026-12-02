/**
 * @jest-environment jsdom
 */
import { sanitizeHTML } from './sanitize';

/** El HTML limpio como fragmento del documento: se comprueba qué quedó sin depender del orden de los atributos. */
function clean(html: string, options?: { linksInNewTab?: boolean }): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = sanitizeHTML(html, options).__html;
  return container;
}

/** Lo que un autor malintencionado podría escribir en un recurso o una plantilla. */
describe('sanitizeHTML', () => {
  it('quita los scripts y cualquier atributo de evento', () => {
    const result = clean(
      '<p onclick="alert(1)">Hola<script>alert(2)</script></p><img src="foto.png" onerror="alert(3)">',
    );
    expect(result.querySelector('script')).toBeNull();
    expect(result.innerHTML).not.toMatch(/\bon\w+=|alert/);
    expect(result.querySelector('p')?.textContent).toBe('Hola');
    expect(result.querySelector('img')?.getAttribute('src')).toBe('foto.png');
  });

  it('quita las direcciones javascript: y data: de enlaces e imágenes', () => {
    const result = clean(
      '<a href="javascript:alert(1)">a</a><a href="data:text/html,<script>alert(1)</script>">b</a>' +
        '<img src="javascript:alert(1)">',
    );
    for (const link of result.querySelectorAll('a')) expect(link.hasAttribute('href')).toBe(false);
    expect(result.querySelector('img')?.hasAttribute('src')).toBe(false);
  });

  it('quita marcos, formularios, estilos, objetos incrustados y SVG', () => {
    const result = clean(
      '<iframe src="https://example.com"></iframe><form><input name="clave"><button>Enviar</button></form>' +
        '<style>body{display:none}</style><object data="x"></object><embed src="x"><svg><script>alert(1)</script></svg>',
    );
    expect(result.querySelector('iframe, form, input, button, style, object, embed, svg, script')).toBeNull();
  });

  it('conserva el formato que producen los editores', () => {
    const html =
      '<h2>Título</h2><p><strong>negrita</strong> y <em>cursiva</em></p><ul><li>uno</li></ul>' +
      '<table><tbody><tr><td colspan="2">celda</td></tr></tbody></table>';
    expect(clean(html).innerHTML).toBe(html);
  });

  it('abre los enlaces en otra pestaña sin darle acceso a esta, salvo en el editor de plantillas', () => {
    const link = clean('<a href="https://example.com">x</a>').querySelector('a');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');

    const asWritten = clean('<a href="https://example.com">x</a>', { linksInNewTab: false }).querySelector('a');
    expect(asWritten?.hasAttribute('target')).toBe(false);
    expect(asWritten?.hasAttribute('rel')).toBe(false);
  });

  it('del estilo deja lo que da formato y nada que saque el elemento de su sitio', () => {
    const span = clean('<span style="color: red; position: fixed; z-index: 9999; margin-top: -500px">x</span>');
    expect(span.querySelector('span')?.getAttribute('style')).toBe('color: red');
    // Si no queda nada que admitir, el atributo no se conserva.
    expect(clean('<span style="position: fixed">x</span>').querySelector('span')?.hasAttribute('style')).toBe(false);
  });

  it('deja sólo las clases del editor y ningún atributo data-', () => {
    const paragraph = clean('<p class="ql-align-center fixed inset-0" data-track="1">x</p>').querySelector('p');
    expect(paragraph?.getAttribute('class')).toBe('ql-align-center');
    expect(paragraph?.hasAttribute('data-track')).toBe(false);
  });

  it('acepta un contenido que todavía no existe', () => {
    expect(sanitizeHTML(null).__html).toBe('');
    expect(sanitizeHTML(undefined).__html).toBe('');
  });
});
