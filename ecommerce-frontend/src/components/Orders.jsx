import { useState, useEffect } from 'react'
import { ordersAPI } from '../api'
import { useAuth } from '../AuthContext'

const STATUS_MAP = {
  PAGADA: { label: 'Pagada', key: 'delivered' },
  PENDIENTE: { label: 'Pendiente', key: 'pending' },
  ENVIADA: { label: 'En camino', key: 'shipping' },
  ENTREGADA: { label: 'Entregada', key: 'delivered' },
  CANCELADA: { label: 'Cancelada', key: 'cancelled' },
}

const FILTERS = [
  { key: 'all', label: 'Todas' },
  { key: 'delivered', label: 'Pagadas' },
  { key: 'shipping', label: 'En camino' },
  { key: 'pending', label: 'Pendientes' },
]

export default function Orders({ onNavigate, onLogout }) {
  const { user, cartCount } = useAuth()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    setLoading(true)
    ordersAPI
      .getOrders()
      .then((data) => setOrders(data.ordenes || []))
      .catch((err) => {
        if (err.status === 404) {
          setOrders([])
        } else {
          setError('No se pudieron cargar los pedidos.')
        }
      })
      .finally(() => setLoading(false))
  }, [])

  const visibleOrders = filter === 'all'
    ? orders
    : orders.filter((o) => {
      const mapped = STATUS_MAP[o.estado]?.key || 'pending'
      return mapped === filter
    })

  const initials = user?.correo?.slice(0, 2).toUpperCase() || 'NX'

  const formatDate = (dateStr) => {
    if (!dateStr) return '—'
    return new Date(dateStr).toLocaleDateString('es-CO', {
      day: '2-digit', month: 'short', year: 'numeric'
    })
  }

  return (
    <div className="app-shell">
      {/* ─── Topbar ──────────────────────────────────────────────────────── */}
      <header className="topbar">
        <button className="wordmark" onClick={() => onNavigate('/catalog')}>
          <span className="brand-mark tiny">N</span> NEXO <strong>MARKET</strong>
        </button>
        <nav className="main-nav" aria-label="Navegación principal">
          <button className="nav-link" onClick={() => onNavigate('/catalog')}>Descubrir</button>
          <button className="nav-link active">Pedidos</button>
          {user?.rol === 'ADMIN' && (
            <button className="nav-link admin-nav-link" onClick={() => onNavigate('/admin')}>
              ⚙️ Admin
            </button>
          )}
        </nav>
        <div className="top-actions">
          <button
            className="icon-button cart-button"
            aria-label="Carrito"
            onClick={() => onNavigate('/catalog')}
          >
            🛒{cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          <button className="avatar" aria-label="Cerrar sesión" onClick={onLogout} title={user?.correo}>
            {initials}
          </button>
        </div>
      </header>

      <main className="orders-main">
        {/* Encabezado */}
        <section className="orders-heading">
          <div>
            <p className="eyebrow">CUENTA / HISTORIAL</p>
            <h1>Mis pedidos<span>.</span></h1>
            <p>Consulta el estado de tus compras, procesadas por nuestro orquestador Saga distribuido.</p>
          </div>
          {!loading && (
            <div className="orders-summary">
              <strong>{orders.length}</strong>
              <span>pedidos<br />realizados</span>
            </div>
          )}
        </section>

        {/* Estado de carga */}
        {loading && (
          <div className="catalog-loading">
            <div className="loading-spinner" />
            <p>Consultando historial en PostgreSQL…</p>
          </div>
        )}

        {error && (
          <div className="catalog-error">
            <span>⚠</span>
            <p>{error}</p>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Filtros */}
            <section className="orders-toolbar">
              <div className="order-filters" role="group" aria-label="Filtrar pedidos">
                {FILTERS.map((f) => {
                  const count = f.key === 'all'
                    ? orders.length
                    : orders.filter((o) => (STATUS_MAP[o.estado]?.key || 'pending') === f.key).length
                  return (
                    <button
                      key={f.key}
                      className={`order-filter ${filter === f.key ? 'active' : ''}`}
                      onClick={() => setFilter(f.key)}
                    >
                      {f.label}<span>{count}</span>
                    </button>
                  )
                })}
              </div>
            </section>

            {/* Lista de pedidos */}
            <section className="orders-list" aria-label="Lista de pedidos">
              {visibleOrders.length === 0 ? (
                <div className="empty-orders">
                  <span>○</span>
                  <h2>{orders.length === 0 ? 'Aún no tienes pedidos' : 'Sin pedidos en esta categoría'}</h2>
                  <p>{orders.length === 0
                    ? 'Cuando realices una compra aparecerá aquí.'
                    : 'Prueba con otro filtro.'
                  }</p>
                  {orders.length === 0 && (
                    <button className="primary-button" onClick={() => onNavigate('/catalog')} style={{ marginTop: 16 }}>
                      Explorar catálogo <span>→</span>
                    </button>
                  )}
                </div>
              ) : (
                visibleOrders.map((order) => {
                  const status = STATUS_MAP[order.estado] || { label: order.estado, key: 'pending' }
                  const detalles = order.detalles || []

                  return (
                    <article className="order-card" key={order.id_orden}>
                      <div className="order-card-head">
                        <div>
                          <p className="order-number">PEDIDO #{order.id_orden}</p>
                          <p className="order-date">Realizado el {formatDate(order.fecha_creacion)}</p>
                        </div>
                        <span className={`order-status ${status.key}`}>
                          <i />{status.label}
                        </span>
                      </div>

                      <div className="order-card-body">
                        {/* Items de la orden */}
                        <div className="order-items">
                          {detalles.length > 0 ? (
                            detalles.map((item) => (
                              <div className="order-item" key={item.id_producto || item.nombre_producto}>
                                <div className={`order-thumb ${item.accent || 'sage'}`}>
                                  <span className="mini-shape" />
                                </div>
                                <div>
                                  <strong>{item.nombre_producto}</strong>
                                  <p>{item.categoria || 'Producto'} · Cantidad {item.cantidad}</p>
                                </div>
                              </div>
                            ))
                          ) : (
                            <div className="order-item">
                              <div className="order-thumb sage"><span className="mini-shape" /></div>
                              <div>
                                <strong>Pedido {order.id_orden}</strong>
                                <p>Método: {order.metodo_pago}</p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Estado de entrega */}
                        <div className="order-delivery">
                          <p className="order-label">ESTADO DE ENTREGA</p>
                          <strong>{order.fecha_estimada_entrega || 'En proceso'}</strong>
                          <div className="delivery-track">
                            <span
                              className="track-fill"
                              style={{
                                width: order.estado === 'ENTREGADA' ? '100%'
                                  : order.estado === 'ENVIADA' ? '70%'
                                    : order.estado === 'PAGADA' ? '40%'
                                      : '15%'
                              }}
                            />
                          </div>
                        </div>

                        {/* Total */}
                        <div className="order-total">
                          <p className="order-label">TOTAL</p>
                          <strong>${parseFloat(order.total || 0).toFixed(2)}</strong>
                          <button onClick={() => onNavigate('/catalog')}>
                            Comprar de nuevo ↗
                          </button>
                        </div>
                      </div>
                    </article>
                  )
                })
              )}
            </section>
          </>
        )}
      </main>

      <footer className="catalog-footer">
        <span>Historial sincronizado con order-service en tiempo real</span>
        <span>● Backend real en <b>localhost:8000</b></span>
      </footer>
    </div>
  )
}
