// ─── Prueba de ESTRÉS: flujo de compra completo (k6) ─────────────────────────
// Escala usuarios autenticados que hacen checkout hasta encontrar el punto de
// quiebre del sistema distribuido (Saga: catálogo → órdenes → pagos → RabbitMQ).
import http from 'k6/http'
import { check, sleep } from 'k6'
import { Counter, Trend } from 'k6/metrics'

const BASE = __ENV.TARGET || 'http://api-gateway:8000'
const PRODUCTO = 'phone-grip'
const checkoutOk = new Counter('checkout_ok')
const checkoutRechazado = new Counter('checkout_pago_rechazado')
const checkoutError = new Counter('checkout_error')
const tCheckout = new Trend('checkout_duracion', true)

export const options = {
  scenarios: {
    estres: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 },
        { duration: '30s', target: 25 },
        { duration: '30s', target: 50 },
        { duration: '30s', target: 100 },
        { duration: '20s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_failed{endpoint:checkout}': ['rate<0.10'], // 402 (rechazo simulado ~5 %) cuenta como fallo HTTP
    checkout_duracion: ['p(95)<3000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

const json = { 'Content-Type': 'application/json' }

export function setup() {
  const login = (correo) => http.post(`${BASE}/api/auth/login`, JSON.stringify({ correo, password: 'password123' }), { headers: json }).json('token')
  const admin = login('admin@nexo.com')
  // Stock alto para que el límite sea el sistema y no el inventario
  http.put(`${BASE}/api/catalog/products/${PRODUCTO}`, JSON.stringify({ stock_disponible: 1000000 }), { headers: { ...json, Authorization: `Bearer ${admin}` } })
  return { tokens: [login('jd@nexo.com'), login('maria.lopez@example.com')] }
}

export default function ({ tokens }) {
  const token = tokens[__VU % tokens.length]
  const headers = { ...json, Authorization: `Bearer ${token}` }

  http.get(`${BASE}/api/catalog/products/${PRODUCTO}`, { tags: { endpoint: 'detalle' } })

  const body = JSON.stringify({
    items: [{ id_producto: PRODUCTO, cantidad: 1 }],
    direccion_envio: { direccion: 'Calle 100 # 10-10', ciudad: 'Bogotá' },
    metodo_pago: 'TARJETA_CREDITO',
  })
  const r = http.post(`${BASE}/api/orders/checkout`, body, { headers, tags: { endpoint: 'checkout' }, timeout: '30s' })
  tCheckout.add(r.timings.duration)
  if (r.status === 201) checkoutOk.add(1)
  else if (r.status === 402) checkoutRechazado.add(1)
  else checkoutError.add(1)
  check(r, { 'checkout 201/402': (x) => x.status === 201 || x.status === 402 })

  sleep(1)
}
