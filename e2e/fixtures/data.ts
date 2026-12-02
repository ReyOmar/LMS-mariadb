/**
 * Los datos con que se prueba el campus en el navegador (`npm run e2e`). Los carga en la base de
 * pruebas `apps/api/prisma/testing/e2e-fixtures.ts`; las pruebas los usan para entrar y comprobar.
 */

/** Cumple la política de contraseñas: letras, números y un símbolo. */
export const PASSWORD = 'E2e-Campus-2026!';

/** Una cuenta por rol, y otra sólo para la prueba del formulario de acceso: entrar por él cierra la sesión anterior. */
export const ACCOUNTS = {
  admin: { email: 'admin.e2e@campus.test', firstName: 'Ada', lastName: 'Gestiona', role: 'ADMIN' },
  examiner: { email: 'examinador.e2e@campus.test', firstName: 'Elena', lastName: 'Evalúa', role: 'TEACHER' },
  student: { email: 'alumno.e2e@campus.test', firstName: 'Ana', lastName: 'Aprende', role: 'STUDENT' },
  signIn: { email: 'acceso.e2e@campus.test', firstName: 'Iván', lastName: 'Entra', role: 'STUDENT' },
} as const;

export type AccountName = keyof typeof ACCOUNTS;

/** Un curso publicado del examinador, con el alumno matriculado y el primer recurso completado. */
export const COURSE = {
  title: 'Conducción preventiva',
  module: 'Fundamentos',
  resources: ['Distancia de seguimiento', 'Puntos ciegos'],
} as const;
