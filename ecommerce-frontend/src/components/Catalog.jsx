import { useState, useEffect } from 'react'
import { catalogAPI } from '../api'
import { useAuth } from '../AuthContext'
import Cart from './Cart'

const CATEGORY_TABS = [
  { key: 'all', label: 'Todos' },
  { key: 'tecnologia', label: 'Tecnología' },
  { key: 'audio', label: 'Audio' },
  { key: 'hogar', label: 'Hogar' },
  { key: 'accesorios', label: 'Accesorios' },
]

export default function Catalog({ onNavigate, onLogout }) {
  const { user, cart, addToCart, cartCount } = useAuth()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeCategory, setActiveCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [addedId, setAddedId] = useState(null)   // feedback visual al añadir

  // Fetch de productos desde la API real
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    const params = {}
    if (activeCategory !== 'all') params.categoria = activeCategory
    if (search.trim()) params.busqueda = search.trim()

    catalogAPI
      .getProducts(params)
      .then((data) => setProducts(data.productos || []))
      .catch((err) => {
        if (err.name !== 'AbortError') setError('No se pudo cargar el catálogo. Verifica que el backend esté activo.')
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [activeCategory, search])

  const handleAddToCart = (producto) => {
    addToCart(producto)
    setAddedId(producto.id_producto)
    setTimeout(() => setAddedId(null), 1200)
  }

  // Iniciales del usuario para el avatar
  const initials = user?.correo?.slice(0, 2).toUpperCase() || 'NX'

  return (
    <div className="app-shell">
      {/* ─── Topbar ──────────────────────────────────────────────────────── */}
      <header className="topbar">
        <button className="wordmark" onClick={() => onNavigate('/catalog')}>
          <span className="brand-mark tiny">N</span> NEXO <strong>MARKET</strong>
        </button>
        <nav className="main-nav" aria-label="Navegación principal">
          <button className="nav-link active">Descubrir</button>
          <button className="nav-link" onClick={() => onNavigate('/orders')}>Pedidos</button>
          {user?.rol === 'ADMIN' && (
            <button className="nav-link admin-nav-link" onClick={() => onNavigate('/admin')}>
              ⚙️ Admin
            </button>
          )}
        </nav>
        <div className="top-actions">
          <div className="search-wrapper">
            <input
              className="search-input"
              type="search"
              placeholder="Buscar productos…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Buscar"
            />
            <span className="search-icon">⌕</span>
          </div>
          <button
            className="icon-button cart-button"
            aria-label="Carrito de compras"
            onClick={() => setCartOpen(true)}
          >
            🛒
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          <button className="avatar" aria-label="Cerrar sesión" onClick={onLogout} title={user?.correo}>
            {initials}
          </button>
        </div>
      </header>

      {/* ─── Cart Sidebar ────────────────────────────────────────────────── */}
      <Cart open={cartOpen} onClose={() => setCartOpen(false)} onNavigate={onNavigate} />

      {/* ─── Main Content ────────────────────────────────────────────────── */}
      <main className="catalog-main">
        {/* Hero */}
        <section className="catalog-hero">
          <div>
            <p className="eyebrow">SELECCIÓN 2026 <span className="hero-rule" /></p>
            <h1>Objetos con<br /><em>algo que decir.</em></h1>
            <p className="hero-description">
              Diseño funcional, materiales honestos y tecnología que se adapta a tu forma de vivir.
            </p>
          </div>
          <div className="hero-orbit" aria-hidden="true">
            <div className="orbit-ring ring-one" />
            <div className="orbit-ring ring-two" />
            <div className="orbit-core">N</div>
            <span className="orbit-label">CURATED<br />COLLECTION</span>
          </div>
        </section>

        {/* Toolbar / Filtros */}
        <section className="catalog-toolbar">
          <div className="category-tabs">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.key}
                className={`category ${activeCategory === tab.key ? 'active' : ''}`}
                onClick={() => setActiveCategory(tab.key)}
              >
                {tab.label}
                {tab.key === 'all' && (
                  <span>{loading ? '…' : String(products.length).padStart(2, '0')}</span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Estado de carga / error */}
        {loading && (
          <div className="catalog-loading">
            <div className="loading-spinner" />
            <p>Cargando catálogo desde PostgreSQL…</p>
          </div>
        )}

        {error && (
          <div className="catalog-error">
            <span>⚠</span>
            <p>{error}</p>
            <button className="retry-button" onClick={() => setActiveCategory(activeCategory)}>
              Reintentar
            </button>
          </div>
        )}

        {/* Grid de productos */}
        {!loading && !error && (
          <>
            {products.length === 0 ? (
              <div className="empty-state">
                <span>○</span>
                <h2>Sin productos para esta búsqueda</h2>
                <p>Intenta con otra categoría o término.</p>
              </div>
            ) : (
              <section className="product-grid" aria-label="Catálogo de productos">
                {products.map((product, index) => (
                  <article
                    className="product-card"
                    key={product.id_producto}
                    style={{ '--delay': `${index * 70}ms` }}
                  >
                    <button
                      className={`product-art ${product.accent || 'sage'}`}
                      onClick={() => onNavigate(`/product/${product.id_producto}`)}
                      aria-label={`Ver ${product.nombre}`}
                    >
                      <span className="product-shape" />
                      {product.badge && <span className="product-tag">{product.badge}</span>}
                      <span className="quick-view">Ver detalle ↗</span>
                    </button>
                    <div className="product-info">
                      <div>
                        <p className="product-category">{product.categoria}</p>
                        <h2>{product.nombre}</h2>
                        <p className="stock-info">
                          {product.stock_disponible > 0
                            ? <span className="in-stock">✓ {product.stock_disponible} en stock</span>
                            : <span className="out-stock">✗ Agotado</span>
                          }
                        </p>
                      </div>
                      <div className="price-actions">
                        <strong className="price">${parseFloat(product.precio).toFixed(2)}</strong>
                        <button
                          className={`add-to-cart-btn ${addedId === product.id_producto ? 'added' : ''}`}
                          onClick={() => handleAddToCart(product)}
                          disabled={product.stock_disponible === 0}
                          aria-label={`Añadir ${product.nombre} al carrito`}
                        >
                          {addedId === product.id_producto ? '✓' : '+'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="catalog-footer">
        <span>
          {loading ? 'Cargando…' : `Mostrando ${products.length} productos`}
        </span>
        <span>● Backend real en <b>localhost:8000</b></span>
      </footer>
    </div>
  )
}
