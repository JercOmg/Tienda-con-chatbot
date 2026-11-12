// ─── Capa de Servicios API - NEXO MARKET ───────────────────────────────────────
// Las rutas son relativas: en desarrollo Vite las redirige al gateway (vite.config.js)
// y en Docker lo hace Nginx. Así la SPA y la API comparten origen (sin CORS).

const BASE_URL = import.meta.env.VITE_API_URL ?? ''

// Helper: obtiene el token del localStorage
const getToken = () => localStorage.getItem('nexo_token')

// Helper: fetch con token JWT
async function apiFetch(path, options = {}) {
  const token = getToken()
  const headers = { 'Content-Type': 'application/json', ...options.headers }
  if (token) headers['Authorization'] = `Bearer ${token}`

  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  } catch {
    throw { status: 0, message: 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.' }
  }
  const data = await res.json().catch(() => ({}))

  // Sesión expirada: limpiar credenciales y volver al login
  if (res.status === 401 && token) {
    localStorage.removeItem('nexo_token')
    localStorage.removeItem('nexo_user')
    window.dispatchEvent(new Event('nexo:session-expired'))
  }

  if (!res.ok) {
    const message = data.error || (res.status === 429 ? 'Demasiadas peticiones. Espera un momento.' : 'Ocurrió un error inesperado.')
    throw { status: res.status, message, data }
  }
  return data
}

// ─── AUTH ──────────────────────────────────────────────────────────────────────
export const authAPI = {
  login: (correo, password) =>
    apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    }),

  register: (correo, password) =>
    apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ correo, password }),
    }),
}

// ─── CATÁLOGO ─────────────────────────────────────────────────────────────────
export const catalogAPI = {
  getProducts: (params = {}) => {
    const query = new URLSearchParams(params).toString()
    return apiFetch(`/api/catalog/products${query ? `?${query}` : ''}`)
  },

  getProduct: (id) => apiFetch(`/api/catalog/products/${id}`),

  getCategories: () => apiFetch('/api/catalog/categories'),

  getAdminProducts: () => apiFetch('/api/catalog/admin/products'),

  createProduct: (data) =>
    apiFetch('/api/catalog/products', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateProduct: (id, data) =>
    apiFetch(`/api/catalog/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteProduct: (id) =>
    apiFetch(`/api/catalog/products/${id}`, {
      method: 'DELETE',
    }),
}

// ─── CLIENTES ─────────────────────────────────────────────────────────────────
export const customerAPI = {
  getProfile: () => apiFetch('/api/customers/profile'),

  saveProfile: (data) =>
    apiFetch('/api/customers/profile', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
}

// ─── PEDIDOS ──────────────────────────────────────────────────────────────────
export const ordersAPI = {
  getOrders: () => apiFetch('/api/orders'),

  checkout: (payload) =>
    apiFetch('/api/orders/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
}

// ─── ASISTENTE VIRTUAL (chatbot-service) ──────────────────────────────────────
export const chatbotAPI = {
  send: (mensaje, sesion_id) =>
    apiFetch('/api/chatbot/message', {
      method: 'POST',
      body: JSON.stringify(sesion_id ? { mensaje, sesion_id } : { mensaje }),
    }),

  history: (sesion_id) => apiFetch(`/api/chatbot/history?sesion_id=${encodeURIComponent(sesion_id)}`),
}
