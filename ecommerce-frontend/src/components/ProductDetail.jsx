import { useState, useEffect } from 'react'
import { catalogAPI } from '../api'
import { useAuth } from '../AuthContext'

export default function ProductDetail({ productId, onNavigate }) {
  const { addToCart, cartCount } = useAuth()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError('')
    catalogAPI
      .getProduct(productId)
      .then((data) => setProduct(data.producto))
      .catch(() => setError('Producto no encontrado o no disponible.'))
      .finally(() => setLoading(false))
  }, [productId])

  const handleAddToCart = () => {
    if (!product) return
    addToCart(product, quantity)
    setAdded(true)
    setTimeout(() => setAdded(false), 1800)
  }

  if (loading) {
    return (
      <div className="app-shell">
        <header className="topbar">
          <button className="wordmark" onClick={() => onNavigate('/catalog')}>
            <span className="brand-mark tiny">N</span> NEXO <strong>MARKET</strong>
          </button>
        </header>
        <div className="catalog-loading">
          <div className="loading-spinner" />
          <p>Cargando producto…</p>
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <main className="not-found">
        <h1>Producto no encontrado</h1>
        <p>{error}</p>
        <button className="primary-button" onClick={() => onNavigate('/catalog')}>
          Volver al catálogo
        </button>
      </main>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="wordmark" onClick={() => onNavigate('/catalog')}>
          <span className="brand-mark tiny">N</span> NEXO <strong>MARKET</strong>
        </button>
        <div className="top-actions">
          <button
            className="icon-button cart-button"
            aria-label="Carrito"
            onClick={() => onNavigate('/catalog')}
          >
            🛒{cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
        </div>
      </header>

      <main className="detail-main">
        <button className="back-button" onClick={() => onNavigate('/catalog')}>
          ← Volver a descubrir
        </button>

        <div className="detail-layout">
          {/* Arte del producto */}
          <div className={`detail-art product-art ${product.accent || 'sage'}`}>
            <span className="product-shape" />
            {product.badge && <span className="product-tag">{product.badge}</span>}
          </div>

          {/* Información del producto */}
          <section className="detail-copy">
            <p className="eyebrow">{product.categoria} / EDICIÓN 2026</p>
            <h1>{product.nombre}</h1>
            <p className="detail-price">${parseFloat(product.precio).toFixed(2)}</p>
            <p className="detail-description">{product.descripcion}</p>

            <div className="detail-meta">
              {product.stock_disponible > 0 ? (
                <span className="in-stock">✓ {product.stock_disponible} unidades disponibles</span>
              ) : (
                <span className="out-stock">✗ Agotado temporalmente</span>
              )}
              <span>◷ Entrega en 3-5 días hábiles</span>
            </div>

            {/* Selector de cantidad */}
            {product.stock_disponible > 0 && (
              <div className="quantity-selector">
                <label className="qty-label">Cantidad:</label>
                <div className="qty-controls">
                  <button
                    className="qty-btn"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Reducir cantidad"
                  >
                    −
                  </button>
                  <span className="qty-value">{quantity}</span>
                  <button
                    className="qty-btn"
                    onClick={() => setQuantity((q) => Math.min(product.stock_disponible, q + 1))}
                    aria-label="Aumentar cantidad"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <button
              className={`primary-button add-button ${added ? 'added-success' : ''}`}
              onClick={handleAddToCart}
              disabled={product.stock_disponible === 0 || added}
            >
              {added
                ? '✓ Añadido al carrito'
                : product.stock_disponible === 0
                  ? 'No disponible'
                  : 'Añadir al carrito'}
              <span>{added ? '' : '+'}</span>
            </button>

            <div className="detail-info-grid">
              <div className="detail-info-item">
                <span className="info-label">SKU</span>
                <span className="info-value">{product.sku}</span>
              </div>
              <div className="detail-info-item">
                <span className="info-label">Categoría</span>
                <span className="info-value">{product.categoria}</span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
