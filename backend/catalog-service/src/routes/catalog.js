const express = require('express')
const { Op } = require('sequelize')
const { asyncHandler, requireAdmin, requireInternal, validate } = require('@nexo/shared')
const { sequelize, Categoria, Producto, toDTO } = require('../models')

const router = express.Router()

const PUBLIC_ATTRS = ['id_producto', 'sku', 'id_categoria', 'nombre', 'descripcion', 'precio', 'badge', 'accent', 'stock_disponible', 'activo', 'creado_en']
const includeCategoria = { model: Categoria, as: 'categoriaRef', attributes: ['nombre', 'slug'] }

// ─── Caché de lectura del listado público (hallazgo P4) ──────────────────────
// El listado es el endpoint más consultado. Se cachea 3 s por combinación de
// filtros; cualquier escritura (CRUD o movimiento de stock) invalida el caché.
// La reserva de stock SIEMPRE consulta la BD con bloqueo, así que el caché no
// afecta la consistencia del checkout.
const CACHE_TTL_MS = parseInt(process.env.CATALOG_CACHE_TTL_MS, 10) || 3000
const cache = new Map()
const invalidar = () => cache.clear()

const escapeLike = (s) => s.replace(/[\\%_]/g, (c) => '\\' + c)

function generateSlug(text) {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

// ─── GET /api/catalog/products ─────────────────────────────────────────────────
router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const categoria = typeof req.query.categoria === 'string' ? req.query.categoria.slice(0, 50) : ''
    const busqueda = typeof req.query.busqueda === 'string' ? req.query.busqueda.slice(0, 100) : ''

    const where = { activo: true }
    if (busqueda) {
      const term = `%${escapeLike(busqueda)}%`
      where[Op.or] = [{ nombre: { [Op.iLike]: term } }, { descripcion: { [Op.iLike]: term } }]
    }
    const include = { ...includeCategoria }
    if (categoria) {
      include.where = { [Op.or]: [{ slug: categoria.toLowerCase() }, { nombre: { [Op.iLike]: categoria } }] }
    }

    const clave = `${categoria.toLowerCase()}|${busqueda.toLowerCase()}`
    const hit = cache.get(clave)
    if (hit && Date.now() - hit.t < CACHE_TTL_MS) {
      res.set('X-Cache', 'HIT')
      return res.type('json').send(hit.body)
    }

    // raw + nest: evita construir una instancia del modelo por fila
    const filas = await Producto.findAll({ where, include: [include], attributes: PUBLIC_ATTRS, order: [['creado_en', 'DESC']], raw: true, nest: true })
    const productos = filas.map(({ categoriaRef, ...p }) => ({ ...p, categoria: categoriaRef?.nombre, categoria_slug: categoriaRef?.slug }))
    const body = JSON.stringify({ productos, total: productos.length })
    if (cache.size > 200) cache.clear()
    cache.set(clave, { t: Date.now(), body })
    res.set('X-Cache', 'MISS').type('json').send(body)
  })
)

// ─── GET /api/catalog/products/:id ────────────────────────────────────────────
router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const producto = await Producto.findByPk(req.params.id, { include: [includeCategoria] })
    if (!producto) return res.status(404).json({ error: 'Producto no encontrado.' })
    res.json({ producto: toDTO(producto) })
  })
)

// ─── GET /api/catalog/categories ──────────────────────────────────────────────
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    res.json({ categorias: await Categoria.findAll({ order: [['nombre', 'ASC']] }) })
  })
)

// ═══ ADMINISTRACIÓN (CRUD, requiere JWT con rol ADMIN) ═══════════════════════
router.get(
  '/admin/products',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const productos = await Producto.findAll({ include: [includeCategoria], order: [['creado_en', 'DESC']] })
    res.json({ productos: productos.map(toDTO), total: productos.length })
  })
)

function validarProducto(body, parcial = false) {
  const errores = []
  const check = (campo, ok, msg) => {
    if (body[campo] === undefined) {
      if (!parcial) errores.push(`${campo} es obligatorio`)
    } else if (!ok(body[campo])) errores.push(msg)
  }
  check('sku', (v) => validate.isNonEmptyString(v, 50), 'SKU inválido')
  check('nombre', (v) => validate.isNonEmptyString(v, 150), 'Nombre inválido')
  check('precio', validate.isPrice, 'Precio inválido')
  check('id_categoria', (v) => Number.isInteger(Number(v)) && Number(v) > 0, 'Categoría inválida')
  if (body.stock_disponible !== undefined && !(Number.isInteger(Number(body.stock_disponible)) && Number(body.stock_disponible) >= 0)) {
    errores.push('Stock inválido')
  }
  if (body.descripcion !== undefined && (typeof body.descripcion !== 'string' || body.descripcion.length > 2000)) {
    errores.push('Descripción inválida')
  }
  return errores
}

router.post(
  '/products',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const errores = validarProducto(body)
    if (errores.length) return res.status(400).json({ error: errores.join('. ') })

    const sku = body.sku.trim()
    if (await Producto.findOne({ where: { sku } })) return res.status(409).json({ error: `El SKU '${sku}' ya está en uso.` })

    let id_producto = generateSlug(body.id_producto || body.nombre) || `prod-${Date.now()}`
    if (await Producto.findByPk(id_producto)) id_producto = `${id_producto}-${Date.now().toString().slice(-4)}`

    const producto = await Producto.create({
      id_producto,
      sku,
      id_categoria: parseInt(body.id_categoria, 10),
      nombre: body.nombre.trim(),
      descripcion: body.descripcion || '',
      precio: Number(body.precio),
      badge: body.badge ? String(body.badge).trim().slice(0, 50) : null,
      accent: body.accent || 'coral',
      stock_disponible: parseInt(body.stock_disponible, 10) || 0,
    })
    invalidar()
    res.status(201).json({ message: 'Producto creado exitosamente.', producto })
  })
)

router.put(
  '/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = req.body || {}
    const errores = validarProducto(body, true)
    if (errores.length) return res.status(400).json({ error: errores.join('. ') })

    const producto = await Producto.findByPk(req.params.id)
    if (!producto) return res.status(404).json({ error: `Producto '${req.params.id}' no encontrado.` })

    const cambios = {}
    if (body.sku !== undefined) cambios.sku = body.sku.trim()
    if (body.id_categoria !== undefined) cambios.id_categoria = parseInt(body.id_categoria, 10)
    if (body.nombre !== undefined) cambios.nombre = body.nombre.trim()
    if (body.descripcion !== undefined) cambios.descripcion = body.descripcion
    if (body.precio !== undefined) cambios.precio = Number(body.precio)
    if (body.badge !== undefined) cambios.badge = body.badge ? String(body.badge).trim().slice(0, 50) : null
    if (body.accent !== undefined) cambios.accent = body.accent
    if (body.stock_disponible !== undefined) cambios.stock_disponible = parseInt(body.stock_disponible, 10)
    if (body.activo !== undefined) cambios.activo = Boolean(body.activo)
    cambios.actualizado_en = new Date()

    await producto.update(cambios)
    invalidar()
    res.json({ message: 'Producto actualizado exitosamente.', producto })
  })
)

router.delete(
  '/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const producto = await Producto.findByPk(req.params.id)
    if (!producto) return res.status(404).json({ error: `Producto '${req.params.id}' no encontrado.` })
    try {
      await producto.destroy()
      invalidar()
      res.json({ message: 'Producto eliminado definitivamente del catálogo.', id_producto: req.params.id })
    } catch {
      // Si existen referencias, se hace borrado lógico
      await producto.update({ activo: false, actualizado_en: new Date() })
      invalidar()
      res.json({ message: 'Producto desactivado del catálogo.', id_producto: req.params.id, desactivado: true })
    }
  })
)

// ═══ RUTAS INTERNAS (solo order-service, con X-Internal-Token) ═══════════════
function validarItems(items) {
  return Array.isArray(items) && items.length > 0 && items.length <= 50 &&
    items.every((i) => validate.isNonEmptyString(i?.id_producto, 100) && validate.isPositiveInt(i?.cantidad))
}

// Reserva atómica: transacción + bloqueo pesimista de filas (SELECT ... FOR UPDATE)
router.post(
  '/reserve-stock',
  requireInternal,
  asyncHandler(async (req, res) => {
    const { items } = req.body || {}
    if (!validarItems(items)) return res.status(400).json({ error: 'Lista de ítems inválida.' })

    try {
      const reservados = await sequelize.transaction(async (t) => {
        const result = []
        // Orden estable de bloqueo para evitar interbloqueos entre checkouts concurrentes
        const ordenados = [...items].sort((a, b) => a.id_producto.localeCompare(b.id_producto))
        for (const { id_producto, cantidad } of ordenados) {
          const p = await Producto.findOne({ where: { id_producto, activo: true }, transaction: t, lock: t.LOCK.UPDATE })
          if (!p) throw Object.assign(new Error(`Producto '${id_producto}' no encontrado.`), { status: 404 })
          if (p.stock_disponible < cantidad) {
            throw Object.assign(
              new Error(`Stock insuficiente para '${p.nombre}'. Disponible: ${p.stock_disponible}, solicitado: ${cantidad}.`),
              { status: 409, extra: { id_producto, stock_disponible: p.stock_disponible } }
            )
          }
          await p.update(
            { stock_disponible: p.stock_disponible - cantidad, stock_reservado: p.stock_reservado + cantidad, actualizado_en: new Date() },
            { transaction: t }
          )
          result.push({ id_producto, nombre: p.nombre, cantidad })
        }
        return result
      })
      invalidar()
      res.json({ message: 'Stock reservado exitosamente.', reservados })
    } catch (err) {
      if (err.status) return res.status(err.status).json({ error: err.message, ...(err.extra || {}) })
      throw err
    }
  })
)

// Compensación de la Saga: devuelve el stock reservado
router.post(
  '/release-stock',
  requireInternal,
  asyncHandler(async (req, res) => {
    const { items } = req.body || {}
    if (!validarItems(items)) return res.status(400).json({ error: 'Lista de ítems inválida.' })
    await sequelize.transaction(async (t) => {
      for (const { id_producto, cantidad } of items) {
        await Producto.update(
          {
            stock_disponible: sequelize.literal(`stock_disponible + ${Number(cantidad)}`),
            stock_reservado: sequelize.literal(`GREATEST(stock_reservado - ${Number(cantidad)}, 0)`),
            actualizado_en: new Date(),
          },
          { where: { id_producto }, transaction: t }
        )
      }
    })
    invalidar()
    res.json({ message: 'Stock liberado (rollback compensatorio).' })
  })
)

// Confirmación de la Saga: el stock reservado pasa a vendido
router.post(
  '/confirm-stock',
  requireInternal,
  asyncHandler(async (req, res) => {
    const { items } = req.body || {}
    if (!validarItems(items)) return res.status(400).json({ error: 'Lista de ítems inválida.' })
    await sequelize.transaction(async (t) => {
      for (const { id_producto, cantidad } of items) {
        await Producto.update(
          { stock_reservado: sequelize.literal(`GREATEST(stock_reservado - ${Number(cantidad)}, 0)`), actualizado_en: new Date() },
          { where: { id_producto }, transaction: t }
        )
      }
    })
    res.json({ message: 'Stock confirmado.' })
  })
)

module.exports = router
