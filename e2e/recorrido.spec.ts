import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { ACCOUNTS, JOURNEY } from './fixtures/data';
import { accessibilityViolations } from './support/accessibility';
import { errorToasts, expect, loaded, test } from './support/session';

/**
 * El negocio de principio a fin, como lo vive cada persona: la alumna lee, aprueba el cuestionario
 * y entrega su tarea; el examinador la califica; el campus emite el certificado y cualquiera puede
 * comprobar que es auténtico. Cada paso parte de donde dejó el anterior, así que van en serie: si
 * uno falla, los siguientes no se ejecutan.
 */
test.describe.configure({ mode: 'serial' });

/** Un PDF mínimo pero válido: el campus mira la firma del archivo, no sólo su extensión. */
const PLAN_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);

async function openJourney(page: Page): Promise<void> {
  await page.goto('/dashboard/student/courses');
  await loaded(page);
  await page.getByText(JOURNEY.title).first().click();
  await expect(page.getByRole('navigation', { name: 'Temario del curso' })).toBeVisible();
}

test('la alumna lee la lección y aprueba el cuestionario', async ({ page, signIn }) => {
  await signIn('learner');
  await openJourney(page);

  // El orden es obligatorio: empieza por la lectura.
  await expect(page.getByText(`${JOURNEY.reading}: contenido de prueba.`)).toBeVisible();
  await page.getByRole('button', { name: 'Marcar como completado' }).click();

  await page.getByRole('button', { name: JOURNEY.quiz.title }).click();
  await page.getByRole('button', { name: 'Comenzar intento' }).click();
  await expect(page.getByText(JOURNEY.quiz.question)).toBeVisible();
  await page.getByText(JOURNEY.quiz.right, { exact: true }).click();
  await page.getByRole('button', { name: 'Finalizar y enviar' }).click();
  await page.getByRole('button', { name: 'Confirmar envío' }).click();

  const result = page.getByRole('dialog', { name: 'Resultado del cuestionario' });
  await expect(result.getByText('Aprobado', { exact: true })).toBeVisible();
  await result.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Cuestionario aprobado' })).toBeVisible();
  await expect(errorToasts(page)).toHaveCount(0);
});

test('entrega su tarea en PDF', async ({ page, signIn }) => {
  await signIn('learner');
  await openJourney(page);

  await page.getByRole('button', { name: JOURNEY.assignment }).click();
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'plan-de-viaje.pdf', mimeType: 'application/pdf', buffer: PLAN_PDF });
  await expect(page.getByText('Entrega realizada con éxito')).toBeVisible();
  await expect(errorToasts(page)).toHaveCount(0);
});

test('el examinador la califica con nota de aprobado', async ({ page, signIn }) => {
  await signIn('examiner');
  await page.goto('/dashboard/examiner/grading');
  await loaded(page);
  await page.getByText(JOURNEY.title).first().click();

  await page.getByRole('button', { name: new RegExp(JOURNEY.module) }).click();
  await page.getByRole('button', { name: new RegExp(JOURNEY.assignment) }).click();
  await page.getByRole('button', { name: 'Calificar' }).click();
  await page.getByLabel(/^Calificación/).fill('95');
  await page.getByRole('button', { name: 'Guardar calificación' }).click();

  await expect(page.getByRole('button', { name: 'Editar calificación' })).toBeVisible();
  await expect(errorToasts(page)).toHaveCount(0);
  // Con la entrega calificada salen las marcas verdes de «al día» y «calificada», que también
  // tienen que leerse bien: las revisiones de cada pantalla las ven antes de que haya ninguna.
  await expect(page.getByText('Al día').first()).toBeVisible();
  expect(await accessibilityViolations(page)).toEqual([]);
});

test('recibe su certificado en PDF, y cualquiera comprueba que es auténtico', async ({ page, signIn, browser }) => {
  await signIn('learner');
  await page.goto('/dashboard/student/certificates');
  await loaded(page);
  // La calificación cerró el curso: el certificado se emite solo, sin que nadie lo pida.
  const verify = page.getByRole('link', { name: 'Comprobar' });
  await expect(verify).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByText(JOURNEY.title).first()).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Descargar PDF' }).click(),
  ]);
  const pdf = await readFile(await download.path());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');

  // La verificación es pública: se abre sin sesión, como lo haría una empresa que lo recibe.
  const address = await verify.getAttribute('href');
  const visitor = await browser.newContext();
  const outsider = await visitor.newPage();
  await outsider.goto(new URL(address!, page.url()).toString());
  await expect(outsider.getByText('Certificado auténtico')).toBeVisible();
  await expect(outsider.getByText(`${ACCOUNTS.learner.firstName} ${ACCOUNTS.learner.lastName}`)).toBeVisible();

  // Y un código que no es de nadie no pasa por auténtico.
  await outsider.goto('/verify?code=NOEXISTE-0000');
  await expect(outsider.getByText('Certificado no encontrado')).toBeVisible();
  await visitor.close();
});
