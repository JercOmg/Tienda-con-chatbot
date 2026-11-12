const express = require('express')
const rateLimit = require('express-rate-limit')
const { asyncHandler, signToken, requireUser, validate } = require('@nexo/shared')
const hash = require('@nexo/shared/hash')
const { Usuario } = require('../models')

const router = express.Router()

// S7: límite por IP + cuenta. Solo cuentan los intentos fallidos.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: parseInt(process.env.LOGIN_MAX_ATTEMPTS, 10) || 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.ip}|${String(req.body?.correo || '').toLowerCase()}`,
  message: { error: 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.' },
})

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: parseInt(process.env.REGISTER_MAX_PER_HOUR, 10) || 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Demasiados registros desde esta red. Intenta más tarde.' },
})

const publicUser = (u) => ({ id_usuario: u.id_usuario, correo: u.correo, rol: u.rol })

// ─── POST /api/auth/register ───────────────────────────────────────────────────
router.post(
  '/register',
  registerLimiter,
  asyncHandler(async (req, res) => {
    const correo = String(req.body?.correo || '').trim().toLowerCase()
    const { password } = req.body || {}
    if (!validate.isEmail(correo)) return res.status(400).json({ error: 'Correo electrónico inválido.' })
    if (!validate.isStrongPassword(password)) {
      return res
        .status(400)
        .json({ error: 'La contraseña debe tener al menos 8 caracteres, con letras y números.' })
    }

    const existe = await Usuario.findOne({ where: { correo }, attributes: ['id_usuario'] })
    if (existe) {
      // S12: mensaje genérico (no confirma explícitamente que la cuenta exista)
      return res.status(409).json({ error: 'No fue posible completar el registro con esos datos.' })
    }

    // SEGURIDAD (S1): el rol nunca se toma del cliente
    const usuario = await Usuario.create({ correo, password_hash: await hash.hash(password), rol: 'CLIENTE' })
    res.status(201).json({ message: 'Usuario registrado exitosamente.', token: signToken(usuario), usuario: publicUser(usuario) })
  })
)

// ─── POST /api/auth/login ──────────────────────────────────────────────────────
router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const correo = String(req.body?.correo || '').trim().toLowerCase()
    const { password } = req.body || {}
    if (!correo || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Correo y contraseña son requeridos.' })
    }

    const usuario = await Usuario.findOne({ where: { correo } })
    // Mismo mensaje si el usuario no existe o la clave es incorrecta (anti-enumeración)
    if (!usuario || !(await hash.compare(password, usuario.password_hash))) {
      return res.status(401).json({ error: 'Credenciales incorrectas.' })
    }
    if (!usuario.activo) return res.status(403).json({ error: 'Cuenta desactivada. Contacta al soporte.' })

    res.json({ message: 'Login exitoso.', token: signToken(usuario), usuario: publicUser(usuario) })
  })
)

// ─── GET /api/auth/verify ──────────────────────────────────────────────────────
router.get('/verify', requireUser, (req, res) => res.json({ valid: true, usuario: req.user }))

module.exports = router
