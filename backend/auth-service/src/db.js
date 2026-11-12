require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') })
const { Pool } = require('pg')

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'nexo_ecommerce',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgrespassword',
})

pool.on('connect', () => {
  console.log('✅ [auth-service] Conectado a PostgreSQL (schema: auth)')
})

pool.on('error', (err) => {
  console.error('❌ [auth-service] Error en pool de conexiones:', err.message)
})

module.exports = pool
