import { AxiosError, type AxiosResponse } from 'axios';
import api from '@/lib/api';
import type { RealtimeMessage } from './events';
import { pollEvents, pollInterval, resyncDelay, spread } from './poll';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() } }));

/** Tras un reinicio de la API, cada navegador vuelve en un momento distinto. */
describe('spread', () => {
  it('reparte la espera entre la mitad y el total', () => {
    expect(spread(4_000, () => 0)).toBe(2_000);
    expect(spread(4_000, () => 0.5)).toBe(3_000);
    expect(spread(4_000, () => 0.999)).toBeLessThan(4_000);
  });
});

/** El servidor espacia las consultas cuando hay mucha gente conectada. */
describe('pollInterval', () => {
  it('a la vista pregunta cada 4 s, salvo que el servidor pida esperar más', () => {
    expect(pollInterval(4_000, true)).toBe(4_000);
    expect(pollInterval(10_000, true)).toBe(10_000);
  });

  it('en segundo plano nunca pregunta más a menudo que cada 30 s', () => {
    expect(pollInterval(4_000, false)).toBe(30_000);
    expect(pollInterval(30_000, false)).toBe(30_000);
  });
});

/** Cuándo vuelve cada pantalla a pedir sus datos tras una consulta que respondió. */
describe('resyncDelay', () => {
  it('sin fallos ni avisos perdidos, no hace falta', () => {
    expect(resyncDelay(false, 0)).toBeNull();
  });

  it('con avisos perdidos y sin fallos (la pestaña dormía), recarga ya', () => {
    expect(resyncDelay(true, 0)).toBe(0);
  });

  it('al volver la conexión tras un corte, recarga repartida al azar en 10 s', () => {
    expect(resyncDelay(false, 1, () => 0)).toBe(0);
    expect(resyncDelay(false, 3, () => 0.5)).toBe(5_000);
    expect(resyncDelay(true, 2, () => 0.999)).toBeLessThan(10_000);
  });
});

/** El bucle, con relojes simulados: lo que pide al servidor y cuándo avisa a las pantallas. */
describe('pollEvents', () => {
  const get = api.get as jest.Mock;
  const visible = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const network = new EventTarget();
  const batch = (fields: Partial<{ reset: boolean; events: RealtimeMessage[] }> = {}) => ({
    data: { cursor: 1, reset: false, events: [], next: 0, ...fields },
  });
  const offline = () => Promise.reject(new Error('Network Error'));

  let control: AbortController;
  let polling: Promise<void>;
  const onMessage = jest.fn();
  const onResync = jest.fn();
  const start = () => {
    control = new AbortController();
    polling = pollEvents({ onMessage, onResync, signal: control.signal });
  };

  beforeAll(() => Object.assign(globalThis, { document: visible, window: network }));
  afterAll(() => {
    const scope = globalThis as Record<string, unknown>;
    delete scope.document;
    delete scope.window;
  });
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    get.mockReset().mockImplementation(() => Promise.resolve(batch()));
    onMessage.mockReset();
    onResync.mockReset();
  });
  afterEach(async () => {
    control.abort();
    await jest.runOnlyPendingTimersAsync();
    await polling;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('reparte los avisos en el orden en que llegan', async () => {
    const events = [
      { event: 'course:updated', data: 1 },
      { event: 'message:new', data: 2 },
    ] as RealtimeMessage[];
    get.mockImplementationOnce(() => Promise.resolve(batch({ events })));
    start();
    await jest.advanceTimersByTimeAsync(0);
    expect(onMessage.mock.calls.map(([message]) => message)).toEqual(events);
    expect(onResync).not.toHaveBeenCalled();
  });

  it('con avisos perdidos y sin fallos (la pestaña dormía), pide recargar en el acto', async () => {
    get.mockImplementationOnce(() => Promise.resolve(batch({ reset: true })));
    start();
    await jest.advanceTimersByTimeAsync(0);
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it('al volver tras un corte, pide recargar una sola vez, repartido al azar', async () => {
    // Fallo, vuelta (recarga prevista a los 9,9 s), otro fallo y otra vuelta antes de que llegue.
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    get.mockImplementationOnce(offline).mockImplementationOnce(() => Promise.resolve(batch()));
    get.mockImplementationOnce(offline).mockImplementationOnce(() => Promise.resolve(batch()));
    start();
    await jest.advanceTimersByTimeAsync(1_990); // la primera vuelta
    await jest.advanceTimersByTimeAsync(9_899);
    expect(onResync).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(onResync).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(20_000);
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it('pregunta en cuanto vuelve la red, sin esperar a que pase la pausa', async () => {
    get.mockImplementationOnce(offline);
    start();
    await jest.advanceTimersByTimeAsync(100);
    expect(get).toHaveBeenCalledTimes(1);
    network.dispatchEvent(new Event('online'));
    await jest.advanceTimersByTimeAsync(0);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it('deja de preguntar si la sesión ya no vale', async () => {
    const unauthorized = new AxiosError('401', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 401,
    } as AxiosResponse);
    get.mockImplementationOnce(() => Promise.reject(unauthorized));
    start();
    await polling;
    await jest.advanceTimersByTimeAsync(60_000);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('al cerrarse, no deja ninguna recarga pendiente', async () => {
    get.mockImplementationOnce(offline);
    start();
    await jest.advanceTimersByTimeAsync(1_500); // vuelve: recarga prevista a los 5 s
    control.abort();
    await jest.advanceTimersByTimeAsync(10_000);
    expect(onResync).not.toHaveBeenCalled();
  });
});
