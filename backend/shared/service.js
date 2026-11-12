// Plantilla común de un microservicio Express: cabeceras de seguridad,
// límites de tamaño, health check y manejo uniforme de errores.
const express = require('express')
const helmet = require('helmet')
const morgan = require('morgan')
const config = require('./config')

function createService(name) {
  const app = express()
  app.disable('x-powered-by') // S13
  app.set('trust proxy', 1) // la IP real llega en X-Forwarded-For desde el gateway
  app.use(helmet()) // S13: CSP, X-Frame-Options, nosniff, etc.
  // S6: los servicios internos NO habilitan CORS; solo el gateway atiende navegadores.
  app.use(express.json({ limit: '100kb' }))
  if (!config.isProduction && process.env.NODE_ENV !== 'test') app.use(morgan('dev'))

  app.get('/health', (req, res) => res.json({ service: name, status: 'ok', timestamp: new Date().toISOString() }))
  return app
}

function finalize(app, name) {
  app.use((req, res) => res.status(404).json({ error: 'Recurso no encontrado.' }))
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON mal formado.' })
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Cuerpo de la petición demasiado grande.' })
    if (err.name === 'SequelizeUniqueConstraintError') return res.status(409).json({ error: 'El registro ya existe (valor duplicado).' })
    if (err.name === 'SequelizeValidationError') return res.status(400).json({ error: err.errors.map((e) => e.message).join('. ') })
    if (err.name === 'SequelizeDatabaseError' && /invalid input syntax/.test(err.message)) {
      return res.status(400).json({ error: 'Identificador con formato inválido.' })
    }
    console.error(`[${name}] Error no controlado:`, err.message)
    res.status(500).json({ error: 'Error interno del servidor.' })
  })
}

async function start(app, { name, port, sequelize, onReady }) {
  finalize(app, name)
  if (sequelize) {
    const { connectWithRetry } = require('./db')
    await connectWithRetry(sequelize, name)
  }
  if (onReady) await onReady()
  return app.listen(port, () => console.log(`🚀 ${name} escuchando en el puerto ${port}`))
}

// Envuelve handlers async para que los errores lleguen al manejador central
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

module.exports = { createService, start, asyncHandler }
