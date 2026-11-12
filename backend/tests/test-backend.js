const http = require('http')

function makeRequest(options, postData) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data)
          resolve({ status: res.statusCode, data: parsed })
        } catch {
          resolve({ status: res.statusCode, data: data })
        }
      })
    })

    req.on('error', (err) => reject(err))

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData))
    }
    req.end()
  })
}

async function runTests() {
  console.log('🧪 ====================================================')
  console.log('🧪   SUITE DE PRUEBAS DEL BACKEND - NEXO MARKET')
  console.log('🧪 ====================================================\n')

  let token = null
  let testProductId = null
  let testProductPrice = 129.90

  // 1. Health Checks
  console.log('1️⃣  Probando Health Checks de los Microservicios:')
  const services = [
    { name: 'API Gateway', port: 8000 },
    { name: 'Auth Service', port: 8001 },
    { name: 'Customer Service', port: 8002 },
    { name: 'Catalog Service', port: 8003 },
    { name: 'Order Service', port: 8004 },
    { name: 'Payment Service', port: 8005 },
    { name: 'Notification Service', port: 8006 },
  ]

  for (const s of services) {
    try {
      const res = await makeRequest({
        hostname: 'localhost',
        port: s.port,
        path: '/health',
        method: 'GET',
      })
      console.log(`  ✅ [${s.name} - Port ${s.port}]: ${res.status === 200 ? 'OK' : 'FAIL'}`)
    } catch (err) {
      console.log(`  ❌ [${s.name} - Port ${s.port}]: NO RESPONDE (${err.message})`)
    }
  }

  // 2. Consulta de Catálogo a través del Gateway
  console.log('\n2️⃣  Probando GET /api/catalog/products vía Gateway (8000):')
  try {
    const res = await makeRequest({
      hostname: 'localhost',
      port: 8000,
      path: '/api/catalog/products',
      method: 'GET',
    })
    console.log(`  Status: ${res.status}`)
    if (res.data.productos && res.data.productos.length > 0) {
      testProduct = res.data.productos[0]
      testProductPrice = parseFloat(testProduct.precio)
      console.log(`  ✅ ÉXITO: ${res.data.productos.length} productos obtenidos de PostgreSQL!`)
      console.log(`     Producto Seleccionado para Checkout: [${testProduct.sku}] ${testProduct.nombre} ($${testProductPrice})`)
    } else {
      console.log('  ❌ Error o respuesta inesperada:', res.data)
    }
  } catch (err) {
    console.log('  ❌ Error:', err.message)
  }

  // 3. Autenticación: Registro y Login
  console.log('\n3️⃣  Probando Autenticación (Registro + Login) vía Gateway (8000):')
  const testEmail = `test_${Date.now()}@nexo.com`
  const testPass = 'password123'

  try {
    const regRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 8000,
        path: '/api/auth/register',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      { correo: testEmail, password: testPass, rol: 'CLIENTE' }
    )
    console.log(`  [Registro]: Status ${regRes.status}`)
    if (regRes.data.token) {
      token = regRes.data.token
      console.log(`  ✅ ÉXITO REGISTRO: Usuario ${regRes.data.usuario.correo} registrado!`)
    }

    const loginRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 8000,
        path: '/api/auth/login',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      { correo: testEmail, password: testPass }
    )
    console.log(`  [Login]: Status ${loginRes.status}`)
    if (loginRes.data.token) {
      token = loginRes.data.token
      console.log(`  ✅ ÉXITO LOGIN: JWT Token obtenido correctamente!`)
      console.log(`     ID Usuario: ${loginRes.data.usuario.id_usuario}`)
    }
  } catch (err) {
    console.log('  ❌ Error en autenticación:', err.message)
  }

  // 4. Perfil del Cliente (Crear y Consultar)
  if (token) {
    console.log('\n4️⃣  Probando POST y GET /api/customers/profile (Servicio de Clientes con JWT):')
    try {
      // Crear perfil
      const createRes = await makeRequest(
        {
          hostname: 'localhost',
          port: 8000,
          path: '/api/customers/profile',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        },
        { nombres: 'Juan', apellidos: 'Pérez', correo: testEmail, telefono: '+57 300 123 4567' }
      )
      console.log(`  [POST Profile]: Status ${createRes.status} (${createRes.data.message})`)

      // Consultar perfil
      const profileRes = await makeRequest({
        hostname: 'localhost',
        port: 8000,
        path: '/api/customers/profile',
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      })
      console.log(`  [GET Profile]: Status ${profileRes.status}`)
      if (profileRes.data.cliente) {
        console.log(`  ✅ ÉXITO CLIENTE: Perfil verificado desde PostgreSQL!`)
        console.log(`     Nombre Completo: ${profileRes.data.cliente.nombres} ${profileRes.data.cliente.apellidos}`)
        console.log(`     Teléfono: ${profileRes.data.cliente.telefono}`)
      }
    } catch (err) {
      console.log('  ❌ Error en perfil:', err.message)
    }

    // 5. Checkout Completo con Orquestador Saga
    console.log('\n5️⃣  Probando POST /api/orders/checkout (Orquestador Saga Transaccional):')
    try {
      const checkoutPayload = {
        items: [
          {
            id_producto: testProduct.id_producto,
            nombre: testProduct.nombre,
            categoria: testProduct.categoria,
            accent: testProduct.accent,
            cantidad: 2,
            precio_unitario: testProductPrice,
          },
        ],
        metodo_pago: 'TARJETA_CREDITO',
        datos_pago: { numero_tarjeta: '4532123456789012', expiracion: '12/28' },
        direccion_envio: {
          direccion: 'Carrera 7 # 72-41',
          ciudad: 'Bogotá',
          codigo_postal: '110221',
          pais: 'Colombia',
        },
      }

      const res = await makeRequest(
        {
          hostname: 'localhost',
          port: 8000,
          path: '/api/orders/checkout',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
        },
        checkoutPayload
      )
      console.log(`  Status: ${res.status}`)
      if (res.data.orden) {
        console.log(`  🎉 ¡ÉXITO SAGA TRANSACCIONAL DE PRINCIPIO A FIN!`)
        console.log(`     Orden ID: ${res.data.orden.id_orden}`)
        console.log(`     Estado Orden: ${res.data.orden.estado}`)
        console.log(`     Monto Total: $${res.data.orden.total}`)
        console.log(`     ID Transacción Pago: ${res.data.transaccion?.id_transaccion || 'PROCESADO'}`)
      } else {
        console.log('  ⚠️ Resultado checkout:', res.data)
      }
    } catch (err) {
      console.log('  ❌ Error en checkout:', err.message)
    }
  }

  console.log('\n🧪 ====================================================')
  console.log('🧪   FIN DE LAS PRUEBAS DEL BACKEND')
  console.log('🧪 ====================================================\n')
}

runTests()
