// ─── API Gateway — NEXO MARKET ────────────────────────────────────────────────
// Punto de entrada único: CORS, cabeceras de seguridad, rate limiting,
// validación temprana de JWT, bloqueo de rutas internas, documentación OpenAPI
// y proxy inverso hacia los microservicios.
const fs = require('fs')
const path = require('path')
const http = require('http')
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const morgan = require('morgan')
const rateLimit = require('express-rate-limit')
const swaggerUi = require('swagger-ui-express')
const YAML = require('yaml')
const { createProxyMiddleware } = require('http-proxy-middleware')
const { config, requireUser } = require('@nexo/shared')

const app = express()
const PORT = process.env.PORT || process.env.PORT_GATEWAY || 8000

app.disable('x-powered-by')
app.set('trust proxy', 1)

// ─── Seguridad HTTP (S13) ─────────────────────────────────────────────────────
app.use(
  helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
  })
)

const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:8080').split(',').map((s) => s.trim())
app.use(cors({ origin: allowedOrigins, credentials: true }))

// P2: morgan "dev" (coloreado, síncrono a consola) solo en desarrollo
if (!config.isProduction) app.use(morgan('dev'))

// ─── Rate limiting global, configurable por entorno (P3) ──────────────────────
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: parseInt(process.env.RATE_LIMIT_MAX, 10) || 1000,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Demasiadas peticiones. Intenta nuevamente en 15 minutos.' },
  })
)

// El cliente nunca puede inyectar identidad ni credenciales internas
app.use((req, res, next) => {
  for (const h of Object.keys(req.headers)) {
    if (h.startsWith('x-user-') || h === 'x-internal-token') delete req.headers[h]
  }
  next()
})

// ─── Health y documentación ───────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ service: 'api-gateway', status: 'ok', timestamp: new Date().toISOString() }))

const openapi = YAML.parse(fs.readFileSync(path.join(__dirname, '..', 'openapi.yaml'), 'utf8'))
app.get('/api-docs.json', (req, res) => res.json(openapi))
app.use(
  '/api-docs',
  helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'] } } }),
  swaggerUi.serve,
  swaggerUi.setup(openapi, { customSiteTitle: 'NEXO MARKET API' })
)

// ─── Rutas internas: nunca accesibles desde el exterior (S2, S3) ─────────────
app.use(
  ['/api/catalog/reserve-stock', '/api/catalog/release-stock', '/api/catalog/confirm-stock', '/api/payments/process', '/api/notifications/send'],
  (req, res) => res.status(403).json({ error: 'Ruta interna. No disponible desde el exterior.' })
)

// ─── Proxy con conexiones keep-alive reutilizables (P2) ──────────────────────
const agent = new http.Agent({ keepAlive: true, maxSockets: 256, keepAliveMsecs: 10000 })

function proxy(prefix, target) {
  return createProxyMiddleware({
    target,
    pathFilter: prefix,
    changeOrigin: true,
    agent,
    proxyTimeout: 15000,
    timeout: 15000,
    on: {
      error: (err, req, res) => {
        console.error(`[gateway] ${prefix} → ${target}: ${err.code || err.message}`)
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Servicio no disponible temporalmente.' }))
        }
      },
    },
  })
}

// Públicas
app.use(proxy('/api/auth', config.urls.auth))
app.use(proxy('/api/catalog', config.urls.catalog))

// Protegidas: el gateway rechaza temprano sin JWT válido (defensa en profundidad;
// cada servicio vuelve a validar el token)
const protegidas = {
  '/api/customers': config.urls.customers,
  '/api/orders': config.urls.orders,
  '/api/payments': config.urls.payments,
  '/api/notifications': config.urls.notifications,
  '/api/chatbot': config.urls.chatbot,
}
for (const [prefix, target] of Object.entries(protegidas)) {
  app.use(prefix, requireUser)
  app.use(proxy(prefix, target))
}

app.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada en el gateway.' }))

app.listen(PORT, () => {
  console.log(`🚀 API Gateway en http://localhost:${PORT}  ·  Swagger: http://localhost:${PORT}/api-docs`)
})
