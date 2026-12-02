import { connectionOptions } from './database';

describe('connectionOptions', () => {
  it('lee la conexión de DATABASE_URL, con usuario, contraseña y base codificados', () => {
    expect(connectionOptions('mysql://lms%5Fuser:cl%5Dave%40@db.example:3307/lms%5Fdb')).toEqual({
      host: 'db.example',
      port: 3307,
      user: 'lms_user',
      password: 'cl]ave@',
      database: 'lms_db',
    });
  });

  it('completa el puerto y la base por defecto', () => {
    expect(connectionOptions('mysql://root@localhost')).toEqual({
      host: 'localhost',
      port: 3306,
      user: 'root',
      password: '',
      database: 'lms_db',
    });
  });

  it('se niega sin dirección', () => {
    expect(() => connectionOptions(undefined)).toThrow('Falta DATABASE_URL.');
  });
});
