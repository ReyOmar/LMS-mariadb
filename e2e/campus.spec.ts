import { ACCOUNTS, COURSE, PASSWORD } from './fixtures/data';
import { errorToasts, expect, hideStorageNotice, loaded, test } from './support/session';

const FAILURE = /No se pudo cargar|Algo salió mal/;

for (const account of ['admin', 'examiner', 'student'] as const) {
  test(`«Hoy» saluda y carga sin errores (${ACCOUNTS[account].role})`, async ({ page, signIn }) => {
    await signIn(account);
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { level: 1, name: new RegExp(`${ACCOUNTS[account].firstName}\\.$`) }),
    ).toBeVisible();
    await loaded(page);
    await expect(page.locator('main')).not.toContainText(FAILURE);
    await expect(errorToasts(page)).toHaveCount(0);
  });
}

test('se entra con la contraseña y se acepta la política de datos', async ({ page }) => {
  await hideStorageNotice(page);
  await page.goto('/login');
  await page.getByLabel('Correo electrónico').fill(ACCOUNTS.signIn.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.getByRole('button', { name: 'Autorizo', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole('heading', { level: 1, name: /Iván\.$/ })).toBeVisible();
});

test('quien publica textos legales nuevos los acepta al momento y los ve en el historial', async ({ page, signIn }) => {
  await signIn('publisher');
  await page.goto('/dashboard/admin/landing-settings');
  await page.getByRole('tab', { name: 'Textos legales' }).click();
  await page.getByLabel('Razón social del responsable').fill('Transportes Publica S.A. de C.V.');
  await page.getByRole('button', { name: 'Guardar' }).click();

  // Hasta aceptar la versión nueva la API rechaza casi todo, también a quien la publica: el aviso
  // aparece sin recargar.
  await page.getByRole('button', { name: 'He leído y acepto' }).click();
  await page.getByRole('tab', { name: 'Textos legales' }).click();
  const history = page.locator('div', { has: page.getByRole('heading', { name: 'Versiones publicadas' }) }).last();
  await expect(history.locator('li')).toHaveCount(2);
  await expect(history.getByText('Vigente', { exact: true })).toHaveCount(1);
  await expect(errorToasts(page)).toHaveCount(0);
});

test('el alumno abre su curso por donde se quedó', async ({ page, signIn }) => {
  await signIn('student');
  await page.goto('/dashboard/student/courses');
  await page.getByText(COURSE.title).first().click();
  // Completó el primer recurso: el curso se abre en el siguiente.
  await expect(page.locator('main').getByText(`${COURSE.resources[1]}: contenido de prueba.`)).toBeVisible();
});
