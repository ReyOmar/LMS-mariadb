import * as bcrypt from '@node-rs/bcrypt';
import { ACCOUNTS, COURSE, PASSWORD } from '../../../../e2e/fixtures/data';
import { connectionOptions, createPrismaClient } from '../database';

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
        data: { ...account, country: 'COLOMBIA', password, usesDefaultPassword: false },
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

    for (const student of [guids.student, guids.signIn]) {
      await prisma.enrollment.create({ data: { userGuid: student, courseGuid: course.guid } });
    }
    await prisma.resourceProgress.create({
      data: { userGuid: guids.student, resourceGuid: course.modules[0].resources[0].guid },
    });
    await prisma.enrollment.update({
      where: { userGuid_courseGuid: { userGuid: guids.student, courseGuid: course.guid } },
      data: { completedResources: 1 },
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
