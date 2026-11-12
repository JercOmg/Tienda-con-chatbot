const express = require('express')
const { asyncHandler, requireUser, validate } = require('@nexo/shared')
const { Cliente, Direccion } = require('../models')

const router = express.Router()
router.use(requireUser) // todas las rutas requieren JWT válido (S4)

const PERFIL_ATTRS = ['id_cliente', 'id_usuario', 'nombres', 'apellidos', 'correo', 'telefono', 'creado_en']

// ─── GET /api/customers/profile ────────────────────────────────────────────────
router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const cliente = await Cliente.findOne({ where: { id_usuario: req.user.id_usuario }, attributes: PERFIL_ATTRS })
    if (!cliente) return res.status(404).json({ error: 'Perfil de cliente no encontrado.' })
    res.json({ cliente })
  })
)

// ─── POST /api/customers/profile (crear o actualizar) ─────────────────────────
router.post(
  '/profile',
  asyncHandler(async (req, res) => {
    const { nombres, apellidos, telefono } = req.body || {}
    if (!validate.isNonEmptyString(nombres, 100) || !validate.isNonEmptyString(apellidos, 100)) {
      return res.status(400).json({ error: 'Nombres y apellidos son requeridos (máx. 100 caracteres).' })
    }
    if (telefono && !/^[+\d\s()-]{7,30}$/.test(telefono)) {
      return res.status(400).json({ error: 'Teléfono inválido.' })
    }
    // El correo siempre es el de la cuenta autenticada (no se acepta del cuerpo)
    const datos = {
      id_usuario: req.user.id_usuario,
      nombres: nombres.trim(),
      apellidos: apellidos.trim(),
      correo: req.user.correo,
      telefono: telefono || null,
      actualizado_en: new Date(),
    }
    const [cliente] = await Cliente.upsert(datos, { conflictFields: ['id_usuario'], returning: true })
    res.status(201).json({ message: 'Perfil guardado.', cliente })
  })
)

// ─── GET /api/customers/addresses ─────────────────────────────────────────────
router.get(
  '/addresses',
  asyncHandler(async (req, res) => {
    const cliente = await Cliente.findOne({ where: { id_usuario: req.user.id_usuario } })
    if (!cliente) return res.json({ direcciones: [] })
    const direcciones = await Direccion.findAll({
      where: { id_cliente: cliente.id_cliente },
      order: [
        ['es_principal', 'DESC'],
        ['creado_en', 'DESC'],
      ],
    })
    res.json({ direcciones })
  })
)

// ─── POST /api/customers/addresses ────────────────────────────────────────────
router.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const { tipo = 'ENVIO', direccion_linea1, direccion_linea2, ciudad, departamento_estado, codigo_postal, pais = 'Colombia' } =
      req.body || {}
    if (![direccion_linea1, ciudad, departamento_estado].every((v) => validate.isNonEmptyString(v))) {
      return res.status(400).json({ error: 'Dirección, ciudad y departamento son requeridos.' })
    }
    if (!['ENVIO', 'FACTURACION'].includes(tipo)) return res.status(400).json({ error: 'Tipo de dirección inválido.' })

    const cliente = await Cliente.findOne({ where: { id_usuario: req.user.id_usuario } })
    if (!cliente) return res.status(404).json({ error: 'Crea tu perfil antes de agregar una dirección.' })

    const direccion = await Direccion.create({
      id_cliente: cliente.id_cliente,
      tipo,
      direccion_linea1,
      direccion_linea2,
      ciudad,
      departamento_estado,
      codigo_postal,
      pais,
    })
    res.status(201).json({ message: 'Dirección guardada.', direccion })
  })
)

module.exports = router
