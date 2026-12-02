import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';
import { API_URL } from '../environment';
import { ACCOUNTS, PASSWORD, type AccountName } from '../fixtures/data';

interface Session {
  token: string;
  user: unknown;
}

/**
 * Una sesión por cuenta en toda la ejecución: entrar otra vez cerraría la anterior (una sesión
 * por cuenta) y el acceso tiene un límite por minuto.
 */
const sessions = new Map<AccountName, Session>();

async function openSession(request: APIRequestContext, account: AccountName): Promise<Session> {
  const open = sessions.get(account);
  if (open) return open;

  const login = await request.post(`${API_URL}/auth/login`, {
    data: { email: ACCOUNTS[account].email, password: PASSWORD, country: ACCOUNTS[account].country },
  });
  expect(login.ok(), await login.text()).toBe(true);
  const { token } = (await login.json()) as { token: string };
  const headers = { Authorization: `Bearer ${token}` };
  // La política de datos vigente se acepta como lo haría la persona al entrar la primera vez.
  expect((await request.post(`${API_URL}/auth/me/data-consent`, { headers })).ok()).toBe(true);
  const session = { token, user: await (await request.get(`${API_URL}/auth/me`, { headers })).json() };
  sessions.set(account, session);
  return session;
}

/** Sin el aviso de almacenamiento, que tapa el pie de la página; salvo si se pide verlo. */
async function hideStorageNotice(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('lms_storage_notice', '1'));
}

interface SignInOptions {
  /** Deja a la vista el aviso de almacenamiento, como en la primera visita. */
  storageNotice?: boolean;
}

/** `signIn('student')`: la página abre con la sesión de esa cuenta, como después de entrar. */
export const test = base.extend<{ signIn: (account: AccountName, options?: SignInOptions) => Promise<void> }>({
  signIn: async ({ page, request }, use) => {
    await use(async (account, { storageNotice = false } = {}) => {
      const { token, user } = await openSession(request, account);
      if (!storageNotice) await hideStorageNotice(page);
      await page.addInitScript(
        ([token, user]) => {
          sessionStorage.setItem('lms_token', token);
          sessionStorage.setItem('lms_user', JSON.stringify(user));
        },
        [token, user] as const,
      );
    });
  },
});

export { expect, hideStorageNotice };

/**
 * Los avisos de error de la aplicación. Se distinguen por su botón de cerrar: Next.js deja en la
 * página un `role="alert"` vacío propio, que anuncia los cambios de página a los lectores de pantalla.
 */
export function errorToasts(page: Page) {
  return page.getByRole('alert').filter({ has: page.getByRole('button', { name: 'Cerrar aviso' }) });
}

/** Espera a que termine de cargar la pantalla: el indicador de carga ya no está. */
export async function loaded(page: Page): Promise<void> {
  await expect(page.locator('[data-loader-card]')).toHaveCount(0, { timeout: 15_000 });
}
