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

test('el alumno abre su curso por donde se quedó', async ({ page, signIn }) => {
  await signIn('student');
  await page.goto('/dashboard/student/courses');
  await page.getByText(COURSE.title).first().click();
  // Completó el primer recurso: el curso se abre en el siguiente.
  await expect(page.locator('main').getByText(`${COURSE.resources[1]}: contenido de prueba.`)).toBeVisible();
});
