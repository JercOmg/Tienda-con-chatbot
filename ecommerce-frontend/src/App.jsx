import { useCallback, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './AuthContext'
import Login from './components/Login'
import Catalog from './components/Catalog'
import ProductDetail from './components/ProductDetail'
import Orders from './components/Orders'
import AdminProducts from './components/AdminProducts'
import ChatWidget from './components/ChatWidget'

// ─── Router simple basado en pathname ─────────────────────────────────────────
function getRoute() {
  const path = window.location.pathname.replace(/\/$/, '') || '/catalog'
  const productMatch = path.match(/^\/product\/([^/]+)$/)
  return productMatch
    ? { name: 'product', id: productMatch[1] }
    : { name: path.slice(1) || 'catalog' }
}

// ─── Componente interno que usa el contexto ────────────────────────────────────
function AppContent({ onNavigatorReady }) {
  const { user, isAuthenticated, isLoading, logout } = useAuth()
  const [route, setRoute] = useState(getRoute)

  useEffect(() => {
    const handlePopState = () => setRoute(getRoute())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = useCallback((path) => {
    window.history.pushState({}, '', path)
    setRoute(getRoute())
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  useEffect(() => onNavigatorReady?.(() => navigate), [navigate, onNavigatorReady])

  const handleLogin = () => navigate('/catalog')

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // Splash de carga mientras se restaura la sesión
  if (isLoading) {
    return (
      <div className="splash-loading">
        <div className="brand-mark">N</div>
        <p className="eyebrow">NEXO MARKET</p>
        <div className="loading-spinner" style={{ marginTop: 24 }} />
      </div>
    )
  }

  // Redirigir a login si no está autenticado y trata de acceder a rutas protegidas
  if (!isAuthenticated && route.name !== 'login') {
    return <Login onLogin={handleLogin} />
  }

  if (route.name === 'login') {
    if (isAuthenticated) {
      navigate('/catalog')
      return null
    }
    return <Login onLogin={handleLogin} />
  }

  if (route.name === 'admin') {
    // Si no es admin, redirigir al catálogo
    if (user?.rol !== 'ADMIN') {
      navigate('/catalog')
      return null
    }
    return <AdminProducts onNavigate={navigate} onLogout={handleLogout} />
  }

  if (route.name === 'catalog') {
    return <Catalog onNavigate={navigate} onLogout={handleLogout} />
  }

  if (route.name === 'product') {
    return <ProductDetail productId={route.id} onNavigate={navigate} />
  }

  if (route.name === 'orders') {
    return <Orders onNavigate={navigate} onLogout={handleLogout} />
  }

  // Fallback
  return <Catalog onNavigate={navigate} onLogout={handleLogout} />
}

// ─── Vista autenticada + asistente virtual disponible en todas las pantallas ──
function Shell() {
  const { isAuthenticated } = useAuth()
  const [nav, setNav] = useState(null)
  return (
    <>
      <AppContent onNavigatorReady={setNav} />
      {isAuthenticated && nav && <ChatWidget onNavigate={nav} />}
    </>
  )
}

// ─── App raíz con Provider ────────────────────────────────────────────────────
export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  )
}
