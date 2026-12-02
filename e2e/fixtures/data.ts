/**
 * Los datos con que se prueba el campus en el navegador (`npm run e2e`). Los carga en la base de
 * pruebas `apps/api/prisma/testing/e2e-fixtures.ts`; las pruebas los usan para entrar y comprobar.
 */

/** Cumple la política de contraseñas: letras, números y un símbolo. */
export const PASSWORD = 'E2e-Campus-2026!';

/**
 * Una cuenta por rol, y dos para pruebas que alteran algo: entrar por el formulario de acceso
 * cierra la sesión anterior, y publicar textos legales obliga a toda la sede a volver a aceptarlos
 * (por eso quien publica es de la otra sede, donde no hay nadie más).
 */
export const ACCOUNTS = {
  admin: { email: 'admin.e2e@campus.test', firstName: 'Ada', lastName: 'Gestiona', role: 'ADMIN', country: 'COLOMBIA' },
  examiner: {
    email: 'examinador.e2e@campus.test',
    firstName: 'Elena',
    lastName: 'Evalúa',
    role: 'TEACHER',
    country: 'COLOMBIA',
  },
  student: {
    email: 'alumno.e2e@campus.test',
    firstName: 'Ana',
    lastName: 'Aprende',
    role: 'STUDENT',
    country: 'COLOMBIA',
  },
  signIn: {
    email: 'acceso.e2e@campus.test',
    firstName: 'Iván',
    lastName: 'Entra',
    role: 'STUDENT',
    country: 'COLOMBIA',
  },
  publisher: {
    email: 'publica.e2e@campus.test',
    firstName: 'Paula',
    lastName: 'Publica',
    role: 'ADMIN',
    country: 'MEXICO',
  },
} as const;

export type AccountName = keyof typeof ACCOUNTS;

/** Un curso publicado del examinador, con el alumno matriculado y el primer recurso completado. */
export const COURSE = {
  title: 'Conducción preventiva',
  module: 'Fundamentos',
  resources: ['Distancia de seguimiento', 'Puntos ciegos'],
} as const;
