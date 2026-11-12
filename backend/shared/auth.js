// Middlewares de autenticación y autorización compartidos.
// SEGURIDAD (S4): cada microservicio valida el JWT por sí mismo; ya no confía
// en cabeceras x-user-* que cualquiera podría enviar si llega directo al puerto.
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const config = require('./config')

function extractToken(req) {
  const header = req.headers.authorization
  if (header && header.startsWith('Bearer ')) return header.slice(7)
  return null
}

function verifyJwt(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] })
}

function requireUser(req, res, next) {
  const token = extractToken(req)
  if (!token) return res.status(401).json({ error: 'Token requerido. Acceso denegado.' })
  try {
    const decoded = verifyJwt(token)
    req.user = { id_usuario: decoded.id_usuario, correo: decoded.correo, rol: decoded.rol }
    next()
  } catch {
    res.status(401).json({ error: 'Token inválido o expirado.' })
  }
}

function requireAdmin(req, res, next) {
  requireUser(req, res, () => {
    if (req.user.rol !== 'ADMIN') {
      return res.status(403).json({ error: 'Acceso denegado. Se requiere rol de Administrador.' })
    }
    next()
  })
}

// Rutas internas (servicio → servicio): exigen un secreto compartido.
function requireInternal(req, res, next) {
  const given = Buffer.from(String(req.headers['x-internal-token'] || ''))
  const expected = Buffer.from(config.internalToken)
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    return res.status(403).json({ error: 'Ruta interna. Acceso denegado.' })
  }
  next()
}

function signToken(usuario) {
  return jwt.sign(
    { id_usuario: usuario.id_usuario, correo: usuario.correo, rol: usuario.rol },
    config.jwtSecret,
    { algorithm: 'HS256', expiresIn: config.jwtExpiresIn }
  )
}

const internalHeaders = () => ({ 'x-internal-token': config.internalToken })

module.exports = { requireUser, requireAdmin, requireInternal, signToken, verifyJwt, internalHeaders }
