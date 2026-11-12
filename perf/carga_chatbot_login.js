// ─── Prueba de CARGA: login (bcrypt) y asistente virtual (k6) ────────────────
import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE = __ENV.TARGET || 'http://api-gateway:8000'
const json = { 'Content-Type': 'application/json' }
const PREGUNTAS = [
  'cuanto cuesta el orbit watch',
  'hay stock de audifonos',
  'donde esta mi pedido NX-2048',
  'recomiendame algo para gaming',
  'cuanto cuesta el envio',
  'como hago una devolucion',
  'mis pedidos',
  'aceptan pse',
]

export const options = {
  scenarios: {
    login: {
      executor: 'constant-arrival-rate',
      exec: 'login',
      rate: 20, // 20 inicios de sesión por segundo
      timeUnit: '1s',
      duration: '60s',
      preAllocatedVUs: 30,
      maxVUs: 80,
    },
    chatbot: {
      executor: 'ramping-vus',
      exec: 'chatbot',
      stages: [
        { duration: '20s', target: 20 },
        { duration: '40s', target: 20 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    'http_req_duration{endpoint:login}': ['p(95)<800'],
    'http_req_duration{endpoint:chatbot}': ['p(95)<800'],
    'http_req_failed{endpoint:chatbot}': ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

export function setup() {
  return { token: http.post(`${BASE}/api/auth/login`, JSON.stringify({ correo: 'jd@nexo.com', password: 'password123' }), { headers: json }).json('token') }
}

export function login() {
  const r = http.post(`${BASE}/api/auth/login`, JSON.stringify({ correo: 'maria.lopez@example.com', password: 'password123' }), { headers: json, tags: { endpoint: 'login' } })
  check(r, { 'login 200': (x) => x.status === 200 })
}

export function chatbot({ token }) {
  const headers = { ...json, Authorization: `Bearer ${token}` }
  const mensaje = PREGUNTAS[Math.floor(Math.random() * PREGUNTAS.length)]
  const r = http.post(`${BASE}/api/chatbot/message`, JSON.stringify({ mensaje }), { headers, tags: { endpoint: 'chatbot' } })
  check(r, { 'chatbot 200': (x) => x.status === 200, 'chatbot responde': (x) => (x.json('respuesta') || '').length > 0 })
  sleep(1 + Math.random() * 2) // el usuario lee y escribe
}
