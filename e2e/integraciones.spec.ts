import { API_URL } from './environment';
import { INTEGRATION } from './fixtures/data';
import { errorToasts, expect, loaded, test } from './support/session';

/**
 * Otro sistema pide matrículas con su clave (la API de `docs/INTEGRACION.md`): el administrador lo
 * conecta, decide qué curso atiende cada infracción y puede desconectarlo cuando quiera.
 */

const REQUESTS = `${API_URL}/integration/v1/enrollment-requests`;

test('un sistema conectado pide una matrícula, que entra cuando la infracción tiene curso; desconectado, ya no puede', async ({
  page,
  signIn,
  request,
}) => {
  const { system, course, infraction, person } = INTEGRATION;
  await signIn('admin');
  await page.goto('/dashboard/admin/integrations');
  await loaded(page);

  // Conectar el sistema da su clave, que sólo se enseña esta vez.
  await page.getByLabel('Nombre del sistema').fill(system);
  await page.getByRole('button', { name: 'Conectar sistema' }).click();
  const issued = page.getByRole('dialog', { name: `Clave de «${system}»` });
  const key = (await issued.locator('code').textContent())?.trim() ?? '';
  expect(key).not.toBe('');
  await issued.getByRole('button', { name: 'Ya la guardé' }).click();

  // Pide la matrícula; la infracción no tiene curso todavía, así que la solicitud espera.
  const headers = { 'X-Api-Key': key };
  const sent = await request.post(REQUESTS, {
    headers,
    data: { ...person, infractionCode: infraction, country: 'CO' },
  });
  expect(sent.status()).toBe(201);
  expect(await sent.json()).toMatchObject({ status: 'WAITING', waitingReason: 'COURSE_NOT_ASSIGNED' });

  // El administrador le asigna un curso, y la persona que esperaba queda matriculada en el acto.
  await page.reload();
  await loaded(page);
  await page.getByLabel(`Curso de la infracción ${infraction}`).selectOption({ label: course });
  await page
    .getByRole('alertdialog', { name: `¿Atender la infracción ${infraction} con «${course}»?` })
    .getByRole('button', { name: 'Elegir este curso' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: `se matricularán en «${course}»` })).toBeVisible();

  const enrolled = await request.get(`${REQUESTS}/${person.externalId}`, { headers });
  expect(await enrolled.json()).toMatchObject({ status: 'ENROLLED', course: { title: course } });

  // Desconectado, su clave deja de valer.
  await page.getByRole('button', { name: `Desconectar ${system}` }).click();
  await page
    .getByRole('alertdialog', { name: `¿Desconectar «${system}»?` })
    .getByRole('button', { name: 'Desconectar' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Sistema desconectado.' })).toBeVisible();
  const refused = await request.get(`${REQUESTS}/${person.externalId}`, { headers });
  expect(refused.status()).toBe(401);
  expect((await refused.json()).message).toContain('no es válida o fue revocada');
  await expect(errorToasts(page)).toHaveCount(0);
});
