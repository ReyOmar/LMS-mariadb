import { backupFolderName, lostRows, mysqlOptionsFile, quoteIdentifier, sqlFrom } from './update-database';

describe('lostRows', () => {
  const counts = (entries: Record<string, number>) => new Map(Object.entries(entries));

  it('no señala nada si ninguna tabla tiene menos filas', () => {
    // La siembra puede añadir filas y una tabla nueva empieza vacía: nada de eso es una pérdida.
    expect(
      lostRows(counts({ usuarios: 15, lms_cursos: 5 }), counts({ usuarios: 17, lms_cursos: 5, nueva: 0 })),
    ).toEqual([]);
  });

  it('señala las tablas con menos filas y las que desaparecieron', () => {
    expect(lostRows(counts({ usuarios: 15, lms_lecciones: 40 }), counts({ usuarios: 14 }))).toEqual([
      { table: 'usuarios', before: 15, after: 14 },
      { table: 'lms_lecciones', before: 40, after: 0 },
    ]);
  });
});

describe('sqlFrom', () => {
  it('quita el aviso de configuración que Prisma mezcla con el SQL', () => {
    const output = 'Loaded Prisma config from prisma.config.ts.\n\n-- CreateIndex\nCREATE INDEX `i` ON `t`(`c`);\n';
    expect(sqlFrom(output)).toBe('-- CreateIndex\nCREATE INDEX `i` ON `t`(`c`);');
  });
});

describe('mysqlOptionsFile', () => {
  it('escribe la conexión para mysqldump, con los valores entre comillas', () => {
    const file = mysqlOptionsFile({
      host: 'localhost',
      port: 3306,
      user: 'lms',
      password: 'clave',
      database: 'lms_db',
    });
    expect(file).toBe('[client]\nhost="localhost"\nport=3306\nuser="lms"\npassword="clave"\n');
  });

  it('admite contraseñas con #, espacios, comillas y barras', () => {
    const file = mysqlOptionsFile({ host: 'h', port: 1, user: 'u', password: 'a#b c"d\\e', database: 'd' });
    expect(file).toContain('password="a#b c\\"d\\\\e"');
  });
});

describe('backupFolderName', () => {
  it('ordena por fecha y distingue segundos', () => {
    expect(backupFolderName(new Date(2026, 11, 2, 9, 5, 7))).toBe('2026-12-02_090507');
  });
});

describe('quoteIdentifier', () => {
  it('protege el nombre de la tabla en la consulta', () => {
    expect(quoteIdentifier('usuarios')).toBe('`usuarios`');
    expect(quoteIdentifier('raro`nombre')).toBe('`raro``nombre`');
  });
});
