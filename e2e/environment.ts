import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * Dónde corre el campus durante las pruebas de navegador. La API y la web usan los puertos de
 * desarrollo porque la web compilada llama a `http://localhost:3200/api`.
 */
export const ROOT = path.join(__dirname, '..');
export const API_URL = 'http://localhost:3200/api';
export const CLIENT_URL = 'http://localhost:3100';

/**
 * La base de pruebas, que se vacía en cada ejecución. Por defecto, la de `docker compose` con su
 * usuario root; su nombre tiene que acabar en `_e2e` para no vaciar nunca otra por error.
 */
export const E2E_DATABASE_URL = process.env.E2E_DATABASE_URL ?? 'mysql://root:root@127.0.0.1:3306/lms_e2e';

const database = decodeURIComponent(new URL(E2E_DATABASE_URL).pathname.slice(1));
if (!database.endsWith('_e2e')) {
  throw new Error(
    `E2E_DATABASE_URL apunta a «${database}»: tiene que ser una base que acabe en _e2e, porque se vacía.`,
  );
}

/** Lo que necesita la API para arrancar contra la base de pruebas, como en producción. */
export const API_ENV = {
  NODE_ENV: 'production',
  APP_PORT: '3200',
  DATABASE_URL: E2E_DATABASE_URL,
  JWT_SECRET: randomBytes(48).toString('hex'),
  CORS_ORIGIN: CLIENT_URL,
  APP_URL: CLIENT_URL,
  API_PUBLIC_URL: 'http://localhost:3200',
  STORAGE_DIR: path.join(tmpdir(), 'lms-e2e-archivos'),
  // El correo, apagado aunque la máquina lo tenga configurado: las pruebas no le escriben a nadie,
  // y lo que depende de él (reenviar una contraseña) tiene que avisar de que no salió.
  MAIL_FROM: '',
};
