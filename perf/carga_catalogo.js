// ─── Prueba de CARGA: navegación del catálogo (k6) ───────────────────────────
// Simula usuarios anónimos que listan, filtran y abren productos.
// TARGET=http://api-gateway:8000 (vía gateway) o http://catalog-service:8003 (directo)
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.TARGET || 'http://api-gateway:8000'
const IDS = ['aurora-headphones', 'orbit-watch', 'terra-pack', 'studio-lamp', 'pulse-keyboard', 'cloud-mug', 'nova-tablet', 'glide-mouse', 'yoga-mat', 'gaming-chair']
const CATS = ['audio', 'tecnologia', 'hogar', 'gaming', 'bienestar', 'accesorios']

export const options = {
  stages: [
    { duration: '20s', target: 25 },
    { duration: '40s', target: 50 },
    { duration: '60s', target: 50 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    checks: ['rate>0.99'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

export default function () {
  const r1 = http.get(`${BASE}/api/catalog/products`, { tags: { endpoint: 'listar' } })
  check(r1, { 'listar 200': (r) => r.status === 200, 'listar ≥60': (r) => r.json('total') >= 60 })

  const cat = CATS[Math.floor(Math.random() * CATS.length)]
  const r2 = http.get(`${BASE}/api/catalog/products?categoria=${cat}`, { tags: { endpoint: 'filtrar' } })
  check(r2, { 'filtrar 200': (r) => r.status === 200 })

  const id = IDS[Math.floor(Math.random() * IDS.length)]
  const r3 = http.get(`${BASE}/api/catalog/products/${id}`, { tags: { endpoint: 'detalle' } })
  check(r3, { 'detalle 200': (r) => r.status === 200 })

  sleep(Math.random() * 1 + 0.5) // tiempo de "lectura" del usuario
}
