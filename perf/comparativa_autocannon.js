// ─── Réplica de las condiciones de la práctica anterior (autocannon) ─────────
// Conexiones constantes SIN pausas durante 15 s, para comparar antes/después
// en igualdad de condiciones:
//   ESCENARIO=catalogo → 50 conexiones a GET /api/catalog/products
//   ESCENARIO=login    → 10 conexiones a POST /api/auth/login
import http from 'k6/http'
import { check } from 'k6'

const BASE = __ENV.TARGET || 'http://api-gateway:8000'
const ESC = __ENV.ESCENARIO || 'catalogo'

export const options = {
  vus: ESC === 'login' ? 10 : 50,
  duration: '15s',
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

export default function () {
  const r = ESC === 'login'
    ? http.post(`${BASE}/api/auth/login`, JSON.stringify({ correo: 'maria.lopez@example.com', password: 'password123' }), { headers: { 'Content-Type': 'application/json' } })
    : http.get(`${BASE}/api/catalog/products`)
  check(r, { 'status 200': (x) => x.status === 200 })
}
