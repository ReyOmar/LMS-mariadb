import { Country } from '@prisma/client';
import * as bcrypt from '@node-rs/bcrypt';
import { ACCESS_REQUESTS, ACCOUNTS, COURSE, INTEGRATION, JOURNEY, PASSWORD } from '../../../../e2e/fixtures/data';
import { connectionOptions, createPrismaClient } from '../database';
import { EMAIL_TEMPLATES } from '../email-templates';

/**
 * Carga los datos de `e2e/fixtures/data.ts` en la base de las pruebas de navegador, que
 * `e2e/global-setup.ts` acaba de vaciar. Se niega con cualquier base que no acabe en `_e2e`.
 */
async function main(): Promise<void> {
  const { database } = connectionOptions(process.env.DATABASE_URL);
  if (!database.endsWith('_e2e')) throw new Error(`La base «${database}» no es de pruebas: tiene que acabar en _e2e.`);

  const prisma = createPrismaClient();
  try {
    const password = await bcrypt.hash(PASSWORD, 10);
    const guids: Record<string, string> = {};
    for (const [name, account] of Object.entries(ACCOUNTS)) {
      const user = await prisma.user.create({
        data: { ...account, password, usesDefaultPassword: false },
        select: { guid: true },
      });
      guids[name] = user.guid;
    }

    const course = await prisma.course.create({
      data: {
        title: COURSE.title,
        country: 'COLOMBIA',
        status: 'PUBLISHED',
        firstPublishedAt: new Date(),
        teacherGuid: guids.examiner,
        modules: {
          create: {
            title: COURSE.module,
            position: 0,
            resources: {
              create: COURSE.resources.map((title, position) => ({
                title,
                type: 'TEXT',
                position,
                contentHtml: `<p>${title}: contenido de prueba.</p>`,
              })),
            },
          },
        },
      },
      select: {
        guid: true,
        modules: { select: { resources: { select: { guid: true }, orderBy: { position: 'asc' } } } },
      },
    });

    for (const student of [guids.student, guids.signIn, guids.classmate]) {
      await prisma.enrollment.create({ data: { userGuid: student, courseGuid: course.guid } });
    }
    await prisma.resourceProgress.create({
      data: { userGuid: guids.student, resourceGuid: course.modules[0].resources[0].guid },
    });
    await prisma.enrollment.update({
      where: { userGuid_courseGuid: { userGuid: guids.student, courseGuid: course.guid } },
      data: { completedResources: 1 },
    });

    // El recorrido completo: lectura, cuestionario y tarea, en ese orden, con su alumna matriculada.
    const journey = await prisma.course.create({
      data: {
        title: JOURNEY.title,
        country: 'COLOMBIA',
        status: 'PUBLISHED',
        firstPublishedAt: new Date(),
        durationHours: 2,
        teacherGuid: guids.examiner,
        modules: {
          create: {
            title: JOURNEY.module,
            position: 0,
            resources: {
              create: [
                {
                  title: JOURNEY.reading,
                  type: 'TEXT',
                  position: 0,
                  contentHtml: `<p>${JOURNEY.reading}: contenido de prueba.</p>`,
                },
                // Un cuestionario es una tarea con preguntas. El constructor de cursos, además, guarda
                // su título con la marca `[QUIZ]`, que en pantalla no se ve.
                { title: `[QUIZ] ${JOURNEY.quiz.title}`, type: 'ASSIGNMENT', position: 1, quizConfig: storedQuiz() },
                {
                  title: JOURNEY.assignment,
                  type: 'ASSIGNMENT',
                  position: 2,
                  contentHtml: '<p>Sube tu plan de viaje en PDF.</p>',
                },
              ],
            },
          },
        },
      },
      select: { guid: true },
    });
    await prisma.enrollment.create({ data: { userGuid: guids.learner, courseGuid: journey.guid } });

    await prisma.accessRequest.createMany({
      data: Object.values(ACCESS_REQUESTS).map((request) => ({
        ...request,
        country: 'COLOMBIA' as const,
        consentAt: new Date(),
      })),
    });

    // Las plantillas de correo de cada sede, las mismas que crea la semilla al instalar.
    for (const { key, template, ...event } of EMAIL_TEMPLATES) {
      await prisma.emailEvent.create({
        data: {
          key,
          ...event,
          templates: { create: Object.values(Country).map((country) => ({ ...template, country })) },
        },
      });
    }

    // El curso al que el administrador manda la infracción de la integración.
    await prisma.course.create({
      data: {
        title: INTEGRATION.course,
        country: 'COLOMBIA',
        status: 'PUBLISHED',
        firstPublishedAt: new Date(),
        teacherGuid: guids.examiner,
        modules: {
          create: {
            title: 'Normas básicas',
            position: 0,
            resources: {
              create: {
                title: 'Qué dice la norma',
                type: 'TEXT',
                position: 0,
                contentHtml: '<p>Contenido de prueba.</p>',
              },
            },
          },
        },
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}

/**
 * El cuestionario del recorrido tal como lo guarda la base (claves en español, ver
 * `src/courses/quiz-config.ts`): una pregunta con su respuesta correcta marcada.
 */
function storedQuiz(): string {
  const { question, right, wrong } = JOURNEY.quiz;
  return JSON.stringify({
    intentos_permitidos: 0,
    tiempo_minutos: 0,
    preguntas: [
      {
        id: 'senal-pare',
        enunciado: question,
        opciones: [
          { id: 'detenerse', texto: right, es_correcta: true },
          { id: 'reducir', texto: wrong, es_correcta: false },
        ],
      },
    ],
  });
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
