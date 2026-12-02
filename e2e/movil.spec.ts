import { COURSE } from './fixtures/data';
import { expect, loaded, test } from './support/session';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/**
 * En el teléfono lo fijo abajo —la navegación y, en la primera visita, el aviso de almacenamiento—
 * no puede tapar los botones flotantes. `click({ trial: true })` comprueba que se pueden pulsar
 * (nada encima) sin pulsarlos.
 */
test('«Guardar» queda a la vista y se puede pulsar, también con el aviso de almacenamiento', async ({
  page,
  signIn,
}) => {
  await signIn('admin', { storageNotice: true });
  await page.goto('/dashboard/admin/theme');
  await loaded(page);
  await page
    .getByRole('button', { name: /Océano/ })
    .first()
    .click();

  const save = page.getByRole('button', { name: 'Guardar' });
  await expect(save).toBeVisible();
  await save.click({ trial: true });
});

test('el botón del temario del constructor se puede pulsar', async ({ page, signIn }) => {
  await signIn('admin', { storageNotice: true });
  await page.goto('/dashboard/course-builder');
  await page.getByText(COURSE.title).first().click();

  const syllabus = page.getByRole('button', { name: 'Temario del curso' });
  await expect(syllabus).toBeVisible();
  await syllabus.click({ trial: true });
});
