import { ACCESS_REQUESTS } from './fixtures/data';
import { errorToasts, expect, loaded, test } from './support/session';

/**
 * Las cuentas de la sede desde la administración: crear una, saber si su contraseña no pudo salir
 * por correo y eliminarla; y atender las solicitudes de acceso, que al aprobarse son cuentas.
 */

const NEW_ACCOUNT = { firstName: 'Nora', lastName: 'Nueva', email: 'nora.e2e@campus.test' };

const fullName = (person: { firstName: string; lastName: string }) => `${person.firstName} ${person.lastName}`;

test('crea una cuenta, avisa si su contraseña no pudo salir por correo y la elimina', async ({ page, signIn }) => {
  await signIn('admin');
  await page.goto('/dashboard/admin/users');
  await loaded(page);
  await page.getByRole('button', { name: /^Estudiantes \(/ }).click();

  await page.getByRole('button', { name: 'Nuevo usuario' }).click();
  const form = page.getByRole('dialog', { name: 'Nuevo usuario' });
  await form.getByLabel('Nombre', { exact: true }).fill(NEW_ACCOUNT.firstName);
  await form.getByLabel('Apellido', { exact: true }).fill(NEW_ACCOUNT.lastName);
  await form.getByLabel('Correo electrónico').fill(NEW_ACCOUNT.email);
  // El rol de la pestaña abierta viene ya elegido.
  await expect(form.getByLabel('Rol')).toHaveValue('STUDENT');
  await form.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('status').filter({ hasText: `Cuenta de ${fullName(NEW_ACCOUNT)} creada` })).toBeVisible();

  // Aparece en la lista al momento, sin recargar.
  const row = page.getByRole('row', { name: new RegExp(fullName(NEW_ACCOUNT)) });
  await expect(row).toBeVisible();

  // El correo está apagado en las pruebas: el campus lo dice en vez de dar la contraseña por enviada.
  await row.click();
  const details = page.getByRole('dialog', { name: fullName(NEW_ACCOUNT) });
  await details.getByRole('button', { name: 'Enviar otra' }).click();
  await page
    .getByRole('alertdialog', { name: 'Enviar una contraseña temporal nueva' })
    .getByRole('button', { name: 'Enviar' })
    .click();
  const notSent = page.getByRole('alertdialog', { name: 'No se pudo enviar la contraseña' });
  await expect(notSent).toContainText('El correo del campus no está configurado');
  await notSent.getByRole('button', { name: 'Aceptar' }).click();

  await details.getByRole('button', { name: 'Eliminar cuenta' }).click();
  await page
    .getByRole('alertdialog', { name: `¿Eliminar la cuenta de ${fullName(NEW_ACCOUNT)}?` })
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.getByRole('status').filter({ hasText: 'Cuenta eliminada.' })).toBeVisible();
  await expect(row).toHaveCount(0);
  await expect(errorToasts(page)).toHaveCount(0);
});

test('aprueba una solicitud de acceso, que pasa a ser una cuenta, y rechaza otra con su motivo', async ({
  page,
  signIn,
}) => {
  const { approved, rejected } = ACCESS_REQUESTS;
  await signIn('admin');
  await page.goto('/dashboard/admin/access-requests');
  await loaded(page);

  await page.getByRole('button', { name: `Aprobar la solicitud de ${fullName(approved)}` }).click();
  await page
    .getByRole('alertdialog', { name: `¿Aprobar la solicitud de ${fullName(approved)}?` })
    .getByRole('button', { name: 'Aprobar' })
    .click();
  await page.getByRole('alertdialog', { name: 'Solicitud aprobada' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByText(approved.email)).toHaveCount(0);

  await page.getByRole('button', { name: `Rechazar la solicitud de ${fullName(rejected)}` }).click();
  const rejection = page.getByRole('dialog', { name: `Rechazar la solicitud de ${fullName(rejected)}` });
  await rejection.getByLabel('Motivo (opcional)').fill('El correo no es de ninguna empresa con la que trabajemos.');
  await rejection.getByRole('button', { name: 'Rechazar' }).click();
  await page.getByRole('alertdialog', { name: 'Solicitud rechazada' }).getByRole('button', { name: 'Aceptar' }).click();
  await expect(page.getByText('Bandeja limpia')).toBeVisible();

  // La aprobada ya es una cuenta de estudiante, que aún usa la contraseña temporal; la rechazada no.
  await page.goto('/dashboard/admin/users');
  await loaded(page);
  await page.getByRole('button', { name: /^Estudiantes \(/ }).click();
  await expect(page.getByRole('row', { name: new RegExp(fullName(approved)) })).toBeVisible();
  await page.getByRole('button', { name: /^Examinadores \(/ }).click();
  await expect(page.getByRole('row', { name: new RegExp(fullName(rejected)) })).toHaveCount(0);
  await expect(errorToasts(page)).toHaveCount(0);
});
