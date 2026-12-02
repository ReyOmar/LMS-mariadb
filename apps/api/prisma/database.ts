import { PrismaClient } from '@prisma/client';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';

/**
 * Conexión de los scripts de `prisma/` (la siembra y la actualización de la base).
 *
 * No importa nada de `src/`: en el servidor sólo se suben `dist/` y `prisma/`, y estos scripts
 * se ejecutan desde ahí con `ts-node`.
 */

/** Los datos de `DATABASE_URL`, como los piden el adaptador de MariaDB y `mysqldump`. */
export interface ConnectionOptions {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
}

/** @throws si falta la dirección: sin ella no hay a qué conectarse. */
export function connectionOptions(databaseUrl: string | undefined): ConnectionOptions {
  if (!databaseUrl) throw new Error('Falta DATABASE_URL.');
  const url = new URL(databaseUrl);
  return {
    host: url.hostname || '127.0.0.1',
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username) || 'root',
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')) || 'lms_db',
  };
}

export function createPrismaClient(databaseUrl = process.env.DATABASE_URL): PrismaClient {
  return new PrismaClient({ adapter: new PrismaMariaDb(connectionOptions(databaseUrl)) });
}
