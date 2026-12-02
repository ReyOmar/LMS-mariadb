import type { Page } from '@playwright/test';
import { errorToasts, expect, hideStorageNotice, loaded, test } from './support/session';

/**
 * Lo que el administrador ajusta de su sede: el tema, que le llega al momento a quien tiene el
 * campus abierto; el titular de la portada pública; el certificado y los correos. Lo hace el de
 * México (`publisher`), así que ninguna otra prueba, todas de Colombia, ve estos cambios.
 */

const SEDE_SAVED = 'La configuración de la sede se actualizó correctamente.';

async function openAsPublisher(page: Page, signIn: (account: 'publisher') => Promise<void>, path: string) {
  await signIn('publisher');
  await page.goto(path);
  await loaded(page);
}

async function save(page: Page, notice: string): Promise<void> {
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: notice })).toBeVisible();
}

/** El color principal con que se pinta la página, tal y como lo aplica el campus. */
const primaryColor = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim());

test('el color principal nuevo le llega al momento a quien tiene el campus abierto en la sede', async ({
  page,
  signIn,
  pageOf,
}) => {
  const viewer = await pageOf('viewer');
  await viewer.goto('/dashboard');
  await loaded(viewer);
  const before = await primaryColor(viewer);

  await openAsPublisher(page, signIn, '/dashboard/admin/theme');
  await page.getByLabel('Color primario', { exact: true }).fill('#0f766e');
  await save(page, SEDE_SAVED);
  const saved = await primaryColor(page);
  expect(saved).not.toBe(before);

  // Sin recargar: el campus de la otra persona cambia en cuanto el servidor lo avisa.
  await expect.poll(() => primaryColor(viewer), { timeout: 15_000 }).toBe(saved);
  await expect(errorToasts(page)).toHaveCount(0);
});

test('el titular nuevo sale en la portada pública de la sede', async ({ page, signIn, browser }) => {
  const headline = 'Formación vial para las empresas de México';
  await openAsPublisher(page, signIn, '/dashboard/admin/landing-settings');
  await page.getByLabel('Primera línea del titular').fill(headline);
  await save(page, SEDE_SAVED);

  // Quien visita la portada de México, sin sesión, lo ve.
  const visitor = await browser.newContext();
  const outsider = await visitor.newPage();
  await hideStorageNotice(outsider);
  await outsider.addInitScript(() => localStorage.setItem('lms_country', 'MEXICO'));
  await outsider.goto('/');
  await expect(outsider.getByRole('heading', { level: 1 })).toContainText(headline);
  await visitor.close();
});

test('el título del certificado se guarda', async ({ page, signIn }) => {
  const title = 'Constancia de formación vial';
  await openAsPublisher(page, signIn, '/dashboard/admin/certificate-settings');
  await page.getByLabel('Título principal').fill(title);
  await save(page, 'Configuración de certificados actualizada.');

  await page.reload();
  await loaded(page);
  await expect(page.getByLabel('Título principal')).toHaveValue(title);
});

test('una plantilla de correo editada se guarda', async ({ page, signIn }) => {
  const subject = 'Tu acceso al campus de México';
  await openAsPublisher(page, signIn, '/dashboard/admin/emails');
  const edit = page.getByRole('button', { name: /^Editar plantilla / }).first();
  const name = (await edit.getAttribute('aria-label'))?.replace('Editar plantilla ', '') ?? '';
  await edit.click();
  await page.getByRole('textbox', { name: 'Asunto del correo' }).fill(subject);
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Plantilla guardada correctamente.' })).toBeVisible();

  await page.reload();
  await loaded(page);
  await page.getByRole('button', { name: `Editar plantilla ${name}` }).click();
  await expect(page.getByRole('textbox', { name: 'Asunto del correo' })).toHaveText(subject);
});
