import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { API_ENV, API_URL, E2E_DATABASE_URL, ROOT } from './environment';

const API_DIR = path.join(ROOT, 'apps', 'api');
const STARTUP_TIMEOUT_MS = 60_000;

/**
 * Antes de las pruebas: la base de pruebas con el esquema actual y sólo los datos de
 * `fixtures/data.ts`, y después la API sobre ella. La API no va en `webServer` porque Playwright
 * arranca esos servidores antes que esto, y vaciaría la base con la API ya en marcha.
 *
 * @returns Lo que se hace al terminar: detener la API.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  if (await responds()) {
    throw new Error(`Ya hay una API en ${API_URL}: detén el servidor de desarrollo antes de las pruebas.`);
  }

  prepareDatabase();
  const api = spawn(process.execPath, ['dist/main.js'], {
    cwd: API_DIR,
    env: { ...process.env, ...API_ENV },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await untilResponding(api);
  return () => stop(api);
}

/** Usa la herramienta de Prisma y `ts-node` de la API, con el mismo Node. */
function prepareDatabase(): void {
  const run = (script: string, args: string[]) =>
    execFileSync(process.execPath, [require.resolve(script, { paths: [API_DIR] }), ...args], {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
      stdio: 'inherit',
    });
  run('prisma/build/index.js', ['db', 'push', '--force-reset']);
  run('ts-node/dist/bin.js', ['prisma/testing/e2e-fixtures.ts']);
}

async function responds(): Promise<boolean> {
  return fetch(`${API_URL}/health`).then(
    (response) => response.ok,
    () => false,
  );
}

async function untilResponding(api: ChildProcess): Promise<void> {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (api.exitCode !== null) throw new Error(`La API se detuvo al arrancar (código ${api.exitCode}).`);
    if (await responds()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  api.kill();
  throw new Error(`La API no respondió en ${STARTUP_TIMEOUT_MS / 1000} s.`);
}

async function stop(api: ChildProcess): Promise<void> {
  if (api.exitCode !== null) return;
  const exited = new Promise((resolve) => api.once('exit', resolve));
  api.kill('SIGTERM');
  await exited;
}
