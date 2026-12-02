/**
 * Los datos con que se prueba el campus en el navegador (`npm run e2e`). Los carga en la base de
 * pruebas `apps/api/prisma/testing/e2e-fixtures.ts`; las pruebas los usan para entrar y comprobar.
 */

/** Cumple la política de contraseñas: letras, números y un símbolo. */
export const PASSWORD = 'E2e-Campus-2026!';

/**
 * Una cuenta por rol, y tres para pruebas que alteran algo: entrar por el formulario de acceso
 * cierra la sesión anterior; publicar textos legales obliga a toda la sede a volver a aceptarlos
 * (por eso quien publica es de la otra sede, donde no hay nadie más), y la alumna del recorrido
 * termina su curso y se certifica.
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
  learner: {
    email: 'recorrido.e2e@campus.test',
    firstName: 'Lía',
    lastName: 'Recorre',
    role: 'STUDENT',
    country: 'COLOMBIA',
  },
} as const;

export type AccountName = keyof typeof ACCOUNTS;

/** Un curso publicado del examinador, con el alumno matriculado y el primer recurso completado. */
export const COURSE = {
  title: 'Conducción preventiva',
  module: 'Fundamentos',
  resources: ['Distancia de seguimiento', 'Puntos ciegos'],
} as const;

/**
 * El curso del recorrido completo, de la lectura al certificado: una lectura, un cuestionario de
 * una pregunta y una tarea que califica el examinador, en ese orden obligatorio. Sólo lo cursa la
 * alumna del recorrido, para no cambiar lo que ven las demás pruebas.
 */
export const JOURNEY = {
  title: 'Seguridad vial completa',
  module: 'Unidad única',
  reading: 'Señales de tránsito',
  quiz: {
    title: 'Evaluación de señales',
    question: '¿Qué indica una señal de pare?',
    right: 'Detenerse por completo',
    wrong: 'Reducir la velocidad',
  },
  assignment: 'Plan de viaje seguro',
} as const;
