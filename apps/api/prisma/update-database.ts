import { spawn, spawnSync, type SpawnSyncReturns } from 'child_process';
import { createWriteStream, mkdirSync, rmSync, writeFileSync } from 'fs';
import * as os from 'os';
import * as path from 'path';
import { pipeline } from 'stream/promises';
import { createGzip } from 'zlib';
import { Prisma, type PrismaClient } from '@prisma/client';
import { connectionOptions, createPrismaClient, type ConnectionOptions } from './database';

/**
 * Actualiza la estructura de la base en el servidor sin perder datos.
 *
 *   npm run db:plan     sólo lee: los cambios de estructura que faltan, en SQL, y las filas de cada tabla
 *   npm run db:update   copia la base, aplica esos cambios, completa los datos iniciales y comprueba
 *                       que ninguna tabla ha perdido filas
 *
 * Los cambios se aplican con `prisma db push` sin `--accept-data-loss`: si alguno borrara datos
 * —retirar una columna o una tabla, añadir una columna obligatoria a una tabla con filas—, Prisma
 * se niega y aquí no se sigue. Esas actualizaciones, raras, se hacen a mano siguiendo la guía
 * (docs/DESPLIEGUE-CPANEL.md).
 *
 * Con la API detenida: así las cifras de antes y después son comparables.
 */

/** La herramienta de Prisma, que se ejecuta con el mismo Node: `npx` no se puede lanzar igual en Windows. */
const PRISMA_CLI = require.resolve('prisma/build/index.js');
const SCHEMA = path.join('prisma', 'schema.prisma');

/** Fuera del proyecto, para que sustituir el código al desplegar no se lleve las copias. */
const BACKUP_ROOT = process.env.BACKUP_DIR || path.join(os.homedir(), 'lms-respaldos');

type RowCounts = Map<string, number>;

export interface LostRows {
  table: string;
  before: number;
  after: number;
}

/** Las tablas que tienen menos filas que antes, incluidas las que ya no existen. */
export function lostRows(before: RowCounts, after: RowCounts): LostRows[] {
  return [...before].flatMap(([table, rows]) => {
    const now = after.get(table) ?? 0;
    return now < rows ? [{ table, before: rows, after: now }] : [];
  });
}

/** Prisma escribe en la misma salida que el SQL qué configuración cargó: eso no se ejecuta. */
export function sqlFrom(output: string): string {
  return output
    .split('\n')
    .filter((line) => !line.startsWith('Loaded Prisma config'))
    .join('\n')
    .trim();
}

/** Archivo de opciones de `mysqldump`. Entre comillas, la contraseña puede llevar `#`, espacios o comillas. */
export function mysqlOptionsFile({ host, port, user, password }: ConnectionOptions): string {
  const quote = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  return [
    '[client]',
    `host=${quote(host)}`,
    `port=${port}`,
    `user=${quote(user)}`,
    `password=${quote(password)}`,
    '',
  ].join('\n');
}

/** `2026-12-02_153005`: las copias se ordenan solas por fecha y no chocan dos en el mismo minuto. */
export function backupFolderName(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function quoteIdentifier(name: string): string {
  return `\`${name.replace(/`/g, '``')}\``;
}

function prisma(args: string[], capture = false): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [PRISMA_CLI, ...args], { encoding: 'utf8', stdio: capture ? 'pipe' : 'inherit' });
}

/** El SQL que falta para que la base tenga la estructura del esquema, o `null` si ya la tiene. */
function pendingChanges(): string | null {
  const diff = prisma(
    ['migrate', 'diff', '--from-config-datasource', '--to-schema', SCHEMA, '--script', '--exit-code'],
    true,
  );
  if (diff.status === 0) return null;
  if (diff.status === 2) return sqlFrom(diff.stdout);
  throw new Error(`Prisma no pudo comparar la base con el esquema:\n${diff.stderr || diff.stdout}`);
}

async function countRows(client: PrismaClient): Promise<RowCounts> {
  const tables = await client.$queryRaw<{ name: string }[]>`
    SELECT TABLE_NAME AS name FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME`;
  const counts: RowCounts = new Map();
  for (const { name } of tables) {
    const [{ total }] = await client.$queryRaw<{ total: bigint | number }[]>(
      Prisma.sql`SELECT COUNT(*) AS total FROM ${Prisma.raw(quoteIdentifier(name))}`,
    );
    counts.set(name, Number(total));
  }
  return counts;
}

/**
 * Copia comprimida de la base. La contraseña va en un archivo de opciones privado y no en la línea
 * de órdenes, donde la vería cualquier proceso de la cuenta.
 */
async function backupDatabase(options: ConnectionOptions, folder: string): Promise<string> {
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const target = path.join(folder, 'base.sql.gz');
  const credentials = path.join(folder, '.conexion.cnf');
  writeFileSync(credentials, mysqlOptionsFile(options), { mode: 0o600 });
  try {
    // `--defaults-extra-file` tiene que ser la primera opción.
    const dump = spawn(
      'mysqldump',
      [`--defaults-extra-file=${credentials}`, '--single-transaction', '--routines', options.database],
      { stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let errors = '';
    dump.stderr.on('data', (chunk: Buffer) => (errors += chunk.toString()));
    const exit = new Promise<number | null>((resolve, reject) => {
      dump.on('error', reject);
      dump.on('close', resolve);
    });
    await pipeline(dump.stdout, createGzip(), createWriteStream(target, { mode: 0o600 }));
    if ((await exit) !== 0) throw new Error(`mysqldump terminó con error: ${errors.trim()}`);
  } finally {
    rmSync(credentials, { force: true });
  }
  return target;
}

function printCounts(counts: RowCounts): void {
  const width = Math.max(...[...counts.keys()].map((table) => table.length));
  for (const [table, rows] of counts) console.log(`  ${table.padEnd(width)}  ${rows}`);
}

async function update(client: PrismaClient, options: ConnectionOptions, changes: string | null): Promise<number> {
  const before = await countRows(client);
  const folder = path.join(BACKUP_ROOT, backupFolderName(new Date()));

  console.log('Copiando la base…');
  const backup = await backupDatabase(options, folder);
  console.log(`  ${backup}`);
  const restore = `gunzip < "${backup}" | mysql -u ${options.user} -p ${options.database}`;

  if (changes) {
    writeFileSync(path.join(folder, 'cambios.sql'), `${changes}\n`);
    console.log('\nAplicando los cambios de estructura…');
    if (prisma(['db', 'push']).status !== 0) {
      console.error(
        '\nNo se aplicó ningún cambio. Si Prisma avisa de que se perderían datos, no se ha borrado ' +
          'nada: es una actualización que se hace a mano, siguiendo la guía de despliegue.',
      );
      return 1;
    }
  }

  console.log('\nCompletando los datos iniciales (administradores y correos que falten)…');
  if (prisma(['db', 'seed']).status !== 0) {
    console.error('\nLa siembra falló. No se ha borrado nada: corrige el error y repite `npm run db:update`.');
    return 1;
  }

  const lost = lostRows(before, await countRows(client));
  if (lost.length > 0) {
    console.error('\n¡Hay tablas con menos filas que antes!');
    for (const { table, before: was, after: now } of lost) console.error(`  ${table}: ${was} → ${now}`);
    console.error(`\nPara volver a como estaba:\n  ${restore}`);
    return 1;
  }

  console.log(`\nNinguna tabla tiene menos filas que antes. La copia queda en ${folder}.`);
  console.log(`Para volver a como estaba, con la API detenida:\n  ${restore}`);
  return 0;
}

async function main(command: string | undefined): Promise<number> {
  if (command !== 'plan' && command !== 'update') {
    console.error('Uso: npm run db:plan | npm run db:update');
    return 1;
  }

  const options = connectionOptions(process.env.DATABASE_URL);
  console.log(`Base ${options.database} en ${options.host}:${options.port}\n`);
  const changes = pendingChanges();
  console.log(changes ? `Cambios de estructura pendientes:\n\n${changes}\n` : 'La estructura ya está al día.\n');

  const client = createPrismaClient();
  try {
    if (command === 'update') return await update(client, options, changes);
    console.log('Filas por tabla:');
    printCounts(await countRows(client));
    return 0;
  } finally {
    await client.$disconnect();
  }
}

if (require.main === module) {
  main(process.argv[2]).then(
    (code) => (process.exitCode = code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    },
  );
}
