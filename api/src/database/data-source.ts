import 'dotenv/config';
import { DataSource } from 'typeorm';

// Configuración de la CLI de migraciones; ejecutar desde api para resolver las rutas relativas.
// El esquema cambia mediante migraciones, sin sincronización automática ni borrado de tablas.
export default new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  entities: ['src/**/*.entity{.ts,.js}'],
  migrations: ['src/database/migrations/*{.ts,.js}'],
  synchronize: false,
  dropSchema: false,
});
