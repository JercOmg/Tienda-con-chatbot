// Fábrica de conexiones Sequelize (ORM). Cada microservicio trabaja solo
// sobre su propio esquema de PostgreSQL (patrón Database per Service).
const { Sequelize } = require('sequelize')
const config = require('./config')

function createSequelize(schema) {
  return new Sequelize(config.db.name, config.db.user, config.db.password, {
    host: config.db.host,
    port: config.db.port,
    dialect: 'postgres',
    logging: false,
    pool: { max: parseInt(process.env.DB_POOL_MAX, 10) || 10, min: 0, idle: 10000 },
    define: {
      schema,
      freezeTableName: true,
      // Las tablas usan creado_en / actualizado_en (scripts SQL del proyecto)
      timestamps: false,
      underscored: true,
    },
  })
}

// Reintenta la conexión: en Docker la BD puede tardar en aceptar conexiones
async function connectWithRetry(sequelize, name, retries = 15, delayMs = 2000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await sequelize.authenticate()
      console.log(`✅ [${name}] Conectado a PostgreSQL vía Sequelize`)
      return
    } catch (err) {
      console.warn(`⏳ [${name}] BD no disponible (intento ${i}/${retries}): ${err.message}`)
      await new Promise((r) => setTimeout(r, delayMs))
    }
  }
  throw new Error(`[${name}] No fue posible conectar a la base de datos`)
}

module.exports = { createSequelize, connectWithRetry }
