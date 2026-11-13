// ─── Suite de integración NEXO MARKET (a través del API Gateway) ──────────────
// Ejecutar con la plataforma levantada:  node --test tests/
// Variables: GATEWAY_URL (def. http://localhost:8000), MAILPIT_URL (def. http://localhost:8025)
const { test, describe, before } = require('node:test')
const assert = require('node:assert/strict')

const GW = process.env.GATEWAY_URL || 'http://localhost:8000'
const MAILPIT = process.env.MAILPIT_URL || `http://localhost:${process.env.MAILPIT_PORT || 8025}`

async function api(path, { method = 'GET', body, token, headers = {} } = {}) {
  const res = await fetch(`${GW}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data, headers: res.headers }
}

const login = async (correo, password = 'password123') => (await api('/api/auth/login', { method: 'POST', body: { correo, password } })).data.token
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`

let jd, maria, admin

before(async () => {
  ;[jd, maria, admin] = await Promise.all([login('jd@nexo.com'), login('maria.lopez@example.com'), login('admin@nexo.com')])
  assert.ok(jd && maria && admin, 'No se pudo iniciar sesión con los usuarios semilla')
})

describe('Plataforma', () => {
  test('el gateway responde /health con cabeceras de seguridad (S13)', async () => {
    const r = await api('/health')
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('x-powered-by'), null)
    assert.ok(r.headers.get('content-security-policy'))
    assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN')
  })

  test('la documentación OpenAPI está publicada', async () => {
    const r = await api('/api-docs.json')
    assert.equal(r.status, 200)
    assert.equal(r.data.openapi, '3.0.3')
    assert.ok(Object.keys(r.data.paths).length >= 15)
  })

  test('ruta inexistente → 404 JSON', async () => {
    assert.equal((await api('/api/no-existe')).status, 404)
  })
})

describe('Autenticación', () => {
  test('login correcto devuelve JWT y rol', async () => {
    const r = await api('/api/auth/login', { method: 'POST', body: { correo: 'jd@nexo.com', password: 'password123' } })
    assert.equal(r.status, 200)
    assert.equal(r.data.usuario.rol, 'CLIENTE')
    assert.equal(r.data.token.split('.').length, 3)
  })

  test('contraseña incorrecta y usuario inexistente dan el mismo mensaje (anti-enumeración)', async () => {
    const a = await api('/api/auth/login', { method: 'POST', body: { correo: 'jd@nexo.com', password: 'mala12345' } })
    const b = await api('/api/auth/login', { method: 'POST', body: { correo: `nadie${unique()}@x.com`, password: 'mala12345' } })
    assert.equal(a.status, 401)
    assert.equal(b.status, 401)
    assert.equal(a.data.error, b.data.error)
  })

  test('registro valida correo y política de contraseña', async () => {
    assert.equal((await api('/api/auth/register', { method: 'POST', body: { correo: 'no-es-correo', password: 'abc12345' } })).status, 400)
    assert.equal((await api('/api/auth/register', { method: 'POST', body: { correo: `u${unique()}@test.com`, password: '123' } })).status, 400)
  })

  test('S1: el registro ignora un rol ADMIN enviado por el cliente', async () => {
    const r = await api('/api/auth/register', { method: 'POST', body: { correo: `hack${unique()}@test.com`, password: 'clave1234', rol: 'ADMIN' } })
    assert.equal(r.status, 201)
    assert.equal(r.data.usuario.rol, 'CLIENTE')
  })

  test('S12: correo duplicado → mensaje genérico', async () => {
    const r = await api('/api/auth/register', { method: 'POST', body: { correo: 'jd@nexo.com', password: 'clave1234' } })
    assert.equal(r.status, 409)
    assert.doesNotMatch(r.data.error, /ya está registrado/i)
  })

  test('ruta protegida sin token → 401; token alterado → 401', async () => {
    assert.equal((await api('/api/orders')).status, 401)
    assert.equal((await api('/api/orders', { token: jd.slice(0, -3) + 'xxx' })).status, 401)
  })

  test('JWT con alg "none" es rechazado', async () => {
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const forged = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ id_usuario: 'a0000000-0000-0000-0000-000000000001', correo: 'admin@nexo.com', rol: 'ADMIN' })}.`
    assert.equal((await api('/api/catalog/admin/products', { token: forged })).status, 401)
    assert.equal((await api('/api/orders', { token: forged })).status, 401)
  })
})

describe('Catálogo', () => {
  test('lista ≥ 60 productos activos con su categoría', async () => {
    const r = await api('/api/catalog/products')
    assert.equal(r.status, 200)
    assert.ok(r.data.total >= 60, `solo hay ${r.data.total}`)
    assert.ok(r.data.productos.every((p) => p.categoria && p.categoria_slug))
  })

  test('filtra por categoría y por texto', async () => {
    const audio = await api('/api/catalog/products?categoria=audio')
    assert.ok(audio.data.productos.length > 0)
    assert.ok(audio.data.productos.every((p) => p.categoria_slug === 'audio'))
    const busq = await api('/api/catalog/products?busqueda=watch')
    assert.ok(busq.data.productos.some((p) => p.id_producto === 'orbit-watch'))
  })

  test('inyección SQL en la búsqueda no tiene efecto', async () => {
    const r = await api(`/api/catalog/products?busqueda=${encodeURIComponent("' OR '1'='1")}`)
    assert.equal(r.status, 200)
    assert.equal(r.data.total, 0)
  })

  test('S11: cabecera x-user-role: ADMIN no da acceso de administrador', async () => {
    // Anónimo con la cabecera → 401 (no autenticado); cliente autenticado → 403 (sin permiso)
    assert.equal((await api('/api/catalog/admin/products', { headers: { 'x-user-role': 'ADMIN' } })).status, 401)
    assert.equal((await api('/api/catalog/admin/products', { token: jd, headers: { 'x-user-role': 'ADMIN' } })).status, 403)
  })

  test('CRUD de administrador: crear, actualizar y eliminar producto', async () => {
    const sku = `SKU-T-${unique()}`
    const c = await api('/api/catalog/products', { method: 'POST', token: admin, body: { sku, id_categoria: 2, nombre: `Producto Test ${sku}`, precio: 10.5, stock_disponible: 3 } })
    assert.equal(c.status, 201)
    const id = c.data.producto.id_producto
    const dup = await api('/api/catalog/products', { method: 'POST', token: admin, body: { sku, id_categoria: 2, nombre: 'Otro', precio: 1 } })
    assert.equal(dup.status, 409)
    const u = await api(`/api/catalog/products/${id}`, { method: 'PUT', token: admin, body: { precio: 12 } })
    assert.equal(u.status, 200)
    assert.equal(Number(u.data.producto.precio), 12)
    const bad = await api(`/api/catalog/products/${id}`, { method: 'PUT', token: admin, body: { precio: -5 } })
    assert.equal(bad.status, 400)
    assert.equal((await api(`/api/catalog/products/${id}`, { method: 'DELETE', token: admin })).status, 200)
    assert.equal((await api(`/api/catalog/products/${id}`)).status, 404)
  })
})

describe('Checkout (Saga) y eventos', () => {
  test('compra exitosa: orden PAGADA, stock descontado, correo enviado vía RabbitMQ', async () => {
    const antes = (await api('/api/catalog/products/cloud-mug')).data.producto.stock_disponible
    let r
    // La pasarela simulada rechaza ~5 %: se reintenta para validar el camino feliz
    for (let i = 0; i < 5; i++) {
      r = await api('/api/orders/checkout', {
        method: 'POST',
        token: jd,
        body: { items: [{ id_producto: 'cloud-mug', cantidad: 2 }], direccion_envio: { direccion: 'Calle 1 # 2-3', ciudad: 'Bogotá' }, metodo_pago: 'PSE' },
      })
      if (r.status !== 402) break
    }
    assert.equal(r.status, 201, JSON.stringify(r.data))
    const { id_orden, total, estado } = r.data.orden
    assert.equal(estado, 'PAGADA')
    assert.equal(total, 2 * 24.9 + 9.99) // subtotal < $100 → envío $9.99

    const despues = (await api('/api/catalog/products/cloud-mug')).data.producto.stock_disponible
    assert.equal(despues, antes - 2)

    const hist = await api('/api/orders', { token: jd })
    assert.ok(hist.data.ordenes.some((o) => o.id_orden === id_orden))

    // Evento asíncrono → notification-service → SMTP (Mailpit)
    let notif
    for (let i = 0; i < 20 && !notif; i++) {
      await sleep(500)
      notif = (await api('/api/notifications/history', { token: jd })).data.notificaciones?.find((n) => n.id_orden === id_orden && n.estado === 'ENVIADO')
    }
    assert.ok(notif, 'No llegó la notificación asíncrona')
    const mails = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(id_orden)}`).then((x) => x.json()).catch(() => null)
    if (mails) assert.ok(mails.messages_count >= 1, 'El correo no llegó a Mailpit')
  })

  test('S10: el precio enviado por el cliente se ignora', async () => {
    const r = await api('/api/orders/checkout', {
      method: 'POST',
      token: maria,
      body: { items: [{ id_producto: 'orbit-watch', cantidad: 1, precio_unitario: 0.01 }], direccion_envio: 'Calle 10 # 43E-12, Medellín' },
    })
    if (r.status === 402) return // rechazo aleatorio de la pasarela: no invalida el control
    assert.equal(r.status, 201)
    assert.equal(r.data.orden.total, 249)
  })

  test('stock insuficiente → 409 y el stock no cambia', async () => {
    const antes = (await api('/api/catalog/products/drone-air')).data.producto.stock_disponible
    const r = await api('/api/orders/checkout', { method: 'POST', token: jd, body: { items: [{ id_producto: 'drone-air', cantidad: 99 }], direccion_envio: 'X 1, Bogotá' } })
    assert.equal(r.status, 409)
    assert.match(r.data.error, /Stock insuficiente/)
    assert.equal((await api('/api/catalog/products/drone-air')).data.producto.stock_disponible, antes)
  })

  test('validación de entrada del checkout', async () => {
    const casos = [
      { items: [], direccion_envio: 'x' },
      { items: [{ id_producto: 'cloud-mug', cantidad: 0 }], direccion_envio: 'x' },
      { items: [{ id_producto: 'cloud-mug', cantidad: -3 }], direccion_envio: 'x' },
      { items: [{ id_producto: 'cloud-mug', cantidad: 1 }] },
      { items: [{ id_producto: 'cloud-mug', cantidad: 1 }], direccion_envio: 'x', metodo_pago: 'BITCOIN' },
      { items: [{ id_producto: 'no-existe', cantidad: 1 }], direccion_envio: 'x' },
    ]
    for (const body of casos) {
      assert.equal((await api('/api/orders/checkout', { method: 'POST', token: jd, body })).status, 400, JSON.stringify(body))
    }
  })

  test('IDOR: un cliente no puede ver el pedido de otro', async () => {
    assert.equal((await api('/api/orders/NX-2048', { token: jd })).status, 200)
    assert.equal((await api('/api/orders/NX-2048', { token: maria })).status, 404)
  })

  test('S2/S3: rutas internas bloqueadas desde el exterior', async () => {
    for (const p of ['/api/catalog/reserve-stock', '/api/catalog/release-stock', '/api/catalog/confirm-stock', '/api/payments/process', '/api/notifications/send']) {
      assert.equal((await api(p, { method: 'POST', token: jd, body: {} })).status, 403, p)
    }
  })

  test('JSON mal formado → 400 sin filtrar detalles internos', async () => {
    const r = await api('/api/auth/login', { method: 'POST', body: '{"correo": ' })
    assert.equal(r.status, 400)
    assert.doesNotMatch(JSON.stringify(r.data), /at |node_modules|stack/i)
  })
})

describe('Asistente virtual NEXI', () => {
  const chat = (mensaje, sesion_id, token = jd) => api('/api/chatbot/message', { method: 'POST', token, body: { mensaje, sesion_id } })

  test('requiere autenticación', async () => {
    assert.equal((await api('/api/chatbot/message', { method: 'POST', body: { mensaje: 'hola' } })).status, 401)
  })

  test('saludo inicia sesión y ofrece sugerencias', async () => {
    const r = await chat('hola buenas tardes')
    assert.equal(r.status, 200)
    assert.equal(r.data.intencion, 'saludo')
    assert.ok(r.data.sesion_id)
    assert.ok(r.data.sugerencias.length > 0)
  })

  test('precio con datos reales del catálogo y memoria de contexto', async () => {
    const r1 = await chat('cuánto cuesta el orbit watch?')
    assert.equal(r1.data.intencion, 'precio')
    assert.match(r1.data.respuesta, /249\.00/)
    assert.equal(r1.data.productos[0].id_producto, 'orbit-watch')
    const r2 = await chat('y hay stock?', r1.data.sesion_id)
    assert.equal(r2.data.intencion, 'stock')
    assert.match(r2.data.respuesta, /Orbit Watch S2/)
  })

  test('entiende sinónimos en español ("audífonos" → Headphones/Buds)', async () => {
    const r = await chat('precio de los audifonos')
    assert.ok(r.data.productos.length >= 2)
    assert.ok(r.data.productos.some((p) => p.id_producto === 'aurora-headphones'))
    assert.ok(r.data.productos.every((p) => /Headphones|Buds|Headset|Aurora/.test(p.nombre)))
  })

  test('estado de un pedido propio y protección del ajeno', async () => {
    const r = await chat('dónde está mi pedido NX-2048?')
    assert.equal(r.data.intencion, 'estado_pedido')
    assert.match(r.data.respuesta, /NX-2048.*en camino/i)
    const ajeno = await chat('estado del pedido NX-2048', undefined, maria)
    assert.match(ajeno.data.respuesta, /No encuentro/)
  })

  test('mis pedidos lista el historial del usuario', async () => {
    const r = await chat('quiero ver mis compras')
    assert.equal(r.data.intencion, 'mis_pedidos')
    assert.ok(r.data.pedidos.length >= 3)
  })

  test('preguntas frecuentes desde la base de conocimiento', async () => {
    assert.match((await chat('cuanto cuesta el envio a medellin')).data.respuesta, /GRATIS.*\$100/)
    assert.match((await chat('como hago una devolucion')).data.respuesta, /30 días/)
    assert.match((await chat('aceptan pse?')).data.respuesta, /PSE/)
  })

  test('recomendación por categoría', async () => {
    const r = await chat('recomiendame algo para gaming')
    assert.equal(r.data.intencion, 'recomendacion')
    assert.ok(r.data.productos.length > 0 && r.data.productos.every((p) => p.categoria === 'Gaming'))
  })

  test('frase fuera de dominio → no adivina', async () => {
    const r = await chat('cual es la capital de mongolia')
    assert.equal(r.data.intencion, 'desconocida')
  })

  test('valida longitud del mensaje', async () => {
    assert.equal((await chat('a'.repeat(501))).status, 422)
    assert.equal((await chat('')).status, 422)
  })

  test('historial de sesión solo visible para su dueño', async () => {
    const r = await chat('hola')
    const propio = await api(`/api/chatbot/history?sesion_id=${r.data.sesion_id}`, { token: jd })
    assert.ok(propio.data.mensajes.length >= 2)
    const ajeno = await api(`/api/chatbot/history?sesion_id=${r.data.sesion_id}`, { token: maria })
    assert.equal(ajeno.data.mensajes.length, 0)
  })

  test('métricas del modelo solo para ADMIN', async () => {
    assert.equal((await api('/api/chatbot/model', { token: jd })).status, 403)
    let m
    for (let i = 0; i < 30; i++) {
      m = await api('/api/chatbot/model', { token: admin })
      if (m.status !== 503) break // 503 = la evaluación inicial aún se está calculando
      await sleep(1000)
    }
    assert.equal(m.status, 200)
    assert.ok(m.data.accuracy > 0.6, `accuracy ${m.data.accuracy}`)
  })
})
