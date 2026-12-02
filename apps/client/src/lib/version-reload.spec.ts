import { claimReload, isStaleCodeError } from './version-reload';

/** Almacenamiento en memoria; `persists: false` imita uno bloqueado, que no guarda nada. */
function memoryStorage(persists = true) {
  const values = new Map<string, string>();
  return {
    read: (key: string) => values.get(key) ?? null,
    write: (key: string, value: string) => {
      if (persists) values.set(key, value);
    },
  };
}

/** Lo que lanza el navegador cuando falta un trozo del código de una versión anterior. */
describe('isStaleCodeError', () => {
  it('reconoce los trozos de código y de estilos que ya no existen', () => {
    const chunk = Object.assign(new Error('Loading chunk 4567 failed.'), { name: 'ChunkLoadError' });
    expect(isStaleCodeError(chunk)).toBe(true);
    expect(isStaleCodeError(new Error('Loading chunk app/dashboard/page failed. (error: /_next/x.js)'))).toBe(true);
    expect(isStaleCodeError(new Error('Loading CSS chunk 12 failed.'))).toBe(true);
  });

  it('no confunde otros fallos con una versión nueva', () => {
    expect(isStaleCodeError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isStaleCodeError(new Error('Network Error'))).toBe(false);
    expect(isStaleCodeError('Loading chunk 1 failed')).toBe(false);
    expect(isStaleCodeError(null)).toBe(false);
  });
});

/** La recarga automática nunca entra en bucle. */
describe('claimReload', () => {
  it('recarga la primera vez y lo apunta', () => {
    const storage = memoryStorage();
    expect(claimReload(storage, 1_000_000)).toBe(true);
    expect(storage.read('lms:recarga-por-version')).toBe('1000000');
  });

  it('no vuelve a recargar si lo acaba de hacer, y sí pasados 30 s', () => {
    const storage = memoryStorage();
    claimReload(storage, 1_000_000);
    expect(claimReload(storage, 1_029_999)).toBe(false);
    expect(claimReload(storage, 1_030_000)).toBe(true);
  });

  it('una marca dañada no impide recargar', () => {
    const storage = memoryStorage();
    storage.write('lms:recarga-por-version', 'basura');
    expect(claimReload(storage, 1_000_000)).toBe(true);
  });

  it('sin poder apuntarlo no recarga: podría repetirse sin fin', () => {
    expect(claimReload(memoryStorage(false), 1_000_000)).toBe(false);
  });
});
