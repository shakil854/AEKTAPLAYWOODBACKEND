import { Sequelize } from 'sequelize';
import env from './env.js';

const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: 'mysql',
  logging: env.nodeEnv === 'development' ? (msg) => console.log(`[Sequelize] ${msg}`) : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000,
  },
  define: {
    timestamps: true,
    underscored: true,
  },
});

/**
 * Connects to MySQL and safely syncs models using { alter: true }.
 * NEVER uses { force: true } to prevent data loss in live databases.
 */
export async function connectAndSyncDatabase() {
  await sequelize.authenticate();
  console.log('[DB] MySQL connection established successfully.');

  // Always use alter: true so existing live data is preserved on schema updates.
  await sequelize.sync({ alter: true });
  console.log('[DB] Models synchronized with { alter: true }.');
}

export default sequelize;

