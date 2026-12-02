import type { Page } from '@playwright/test';
import { ACCOUNTS } from './fixtures/data';
import { errorToasts, expect, loaded, test } from './support/session';

/**
 * La mensajería entre dos personas, cada una con su navegador abierto: lo que escribe una le llega
 * a la otra sin recargar. Con su examinadora la alumna habla sin más; entre compañeras hace falta
 * que una acepte la solicitud de la otra.
 */

const fullName = (person: { firstName: string; lastName: string }) => `${person.firstName} ${person.lastName}`;

async function openMessages(page: Page): Promise<void> {
  await page.goto('/dashboard/messages');
  await loaded(page);
}

/** Busca a alguien con «Nuevo contacto» y pulsa lo que ofrece su fila: «Escribir» o «Solicitar». */
async function findPerson(page: Page, lastName: string, action: 'Escribir' | 'Solicitar'): Promise<void> {
  await page.getByRole('button', { name: 'Nuevo contacto' }).click();
  const search = page.getByRole('region', { name: 'Nueva conversación' });
  await search.getByRole('searchbox', { name: 'Nombre o correo electrónico' }).fill(lastName);
  await search.getByRole('listitem').filter({ hasText: lastName }).getByRole('button', { name: action }).click();
}

/** La conversación abierta: el texto de un mensaje también sale, recortado, en la lista. */
const openConversation = (page: Page) => page.getByRole('region', { name: 'Conversación' });

async function send(page: Page, text: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Mensaje' }).fill(text);
  await page.getByRole('button', { name: 'Enviar mensaje' }).click();
}

test('la examinadora escribe a su alumna, que lo recibe al momento, y la respuesta vuelve igual', async ({
  page,
  signIn,
  pageOf,
}) => {
  const { student, examiner } = ACCOUNTS;
  await signIn('student');
  await openMessages(page);
  const teacher = await pageOf('examiner');
  await openMessages(teacher);

  await findPerson(teacher, student.lastName, 'Escribir');
  await send(teacher, 'Hola, Ana: ¿cómo vas con el curso?');

  // A la alumna le aparece la conversación, con el mensaje sin leer, sin recargar la página.
  const conversation = page.getByRole('complementary', { name: 'Conversaciones' }).getByRole('button', {
    name: new RegExp(fullName(examiner)),
  });
  await expect(conversation.getByLabel('1 sin leer')).toBeVisible({ timeout: 15_000 });
  await conversation.click();
  await expect(openConversation(page).getByText('Hola, Ana: ¿cómo vas con el curso?')).toBeVisible();

  await send(page, '¡Muy bien, gracias! Ya voy por el segundo recurso.');
  await expect(openConversation(teacher).getByText('¡Muy bien, gracias! Ya voy por el segundo recurso.')).toBeVisible({
    timeout: 15_000,
  });
  await expect(errorToasts(page)).toHaveCount(0);
  await expect(errorToasts(teacher)).toHaveCount(0);
});

test('entre compañeras, una pide conversar, la otra acepta y ya pueden escribirse', async ({
  page,
  signIn,
  pageOf,
}) => {
  const { student, classmate } = ACCOUNTS;
  await signIn('student');
  await openMessages(page);
  const partner = await pageOf('classmate');
  await openMessages(partner);

  await findPerson(page, classmate.lastName, 'Solicitar');
  await expect(
    page.getByRole('region', { name: 'Nueva conversación' }).getByRole('listitem').filter({ hasText: 'Pendiente' }),
  ).toBeVisible();

  // La compañera ve llegar la solicitud y la acepta.
  await partner.getByRole('button', { name: 'Solicitudes pendientes (1)' }).click({ timeout: 15_000 });
  const requests = partner.getByRole('region', { name: 'Solicitudes pendientes' });
  await expect(requests.getByText(fullName(student))).toBeVisible();
  await requests.getByRole('button', { name: 'Aceptar la solicitud' }).click();

  // Ya puede escribirle, y el mensaje le llega a la compañera sin recargar.
  await page.getByRole('button', { name: 'Cerrar la búsqueda' }).click();
  await expect(async () => {
    await findPerson(page, classmate.lastName, 'Escribir');
  }).toPass({ timeout: 15_000 });
  await send(page, '¿Repasamos juntas el módulo de fundamentos?');
  await partner
    .getByRole('complementary', { name: 'Conversaciones' })
    .getByRole('button', { name: new RegExp(fullName(student)) })
    .click({ timeout: 15_000 });
  await expect(openConversation(partner).getByText('¿Repasamos juntas el módulo de fundamentos?')).toBeVisible();
  await expect(errorToasts(page)).toHaveCount(0);
  await expect(errorToasts(partner)).toHaveCount(0);
});
