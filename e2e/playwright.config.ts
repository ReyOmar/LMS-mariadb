import { defineConfig, devices } from '@playwright/test';
import { CLIENT_URL, ROOT } from './environment';

/**
 * Pruebas del campus en el navegador: `npm run e2e`, con la API y la web ya compiladas
 * (`npm run build`) y MariaDB en marcha (`docker compose up -d`). La base de pruebas y la API las
 * prepara `global-setup.ts`; la web la arranca Playwright. Ver README.
 */
export default defineConfig({
  testDir: '.',
  outputDir: 'test-results',
  globalSetup: './global-setup.ts',
  // Una cuenta sólo tiene una sesión: las pruebas van de una en una para no quitársela entre ellas.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: CLIENT_URL,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    // Sin animaciones (la aplicación respeta la preferencia): se comprueba siempre el estado final.
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run start --prefix apps/client',
    cwd: ROOT,
    url: CLIENT_URL,
    env: { PORT: '3100', HOSTNAME: '127.0.0.1' },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
