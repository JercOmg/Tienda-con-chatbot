import { useState } from 'react'
import { useAuth } from '../AuthContext'
import { ordersAPI } from '../api'

export default function Cart({ open, onClose, onNavigate }) {
  const { cart, removeFromCart, updateQuantity, clearCart, cartTotal, cartCount } = useAuth()
  const [step, setStep] = useState('cart')     // 'cart' | 'checkout' | 'success'
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastOrder, setLastOrder] = useState(null)
  const [form, setForm] = useState({
    direccion: '',
    ciudad: '',
    codigo_postal: '',
    pais: 'Colombia',
    metodo_pago: 'TARJETA_CREDITO',
  })

  const shippingCost = cartTotal > 100 ? 0 : 9.99
  const finalTotal = cartTotal + shippingCost

  const handleCheckout = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const payload = {
        items: cart.map((item) => ({
          id_producto: item.producto.id_producto,
          nombre: item.producto.nombre,
          categoria: item.producto.categoria,
          accent: item.producto.accent,
          cantidad: item.cantidad,
          precio_unitario: parseFloat(item.producto.precio),
        })),
        metodo_pago: form.metodo_pago,
        direccion_envio: {
          direccion: form.direccion,
          ciudad: form.ciudad,
          codigo_postal: form.codigo_postal,
          pais: form.pais,
        },
      }

      const data = await ordersAPI.checkout(payload)
      setLastOrder(data.orden)
      clearCart()
      setStep('success')
    } catch (err) {
      setError(err.message || 'Error al procesar tu pedido. Inténtalo de nuevo.')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    onClose()
    if (step === 'success') {
      setStep('cart')
      setLastOrder(null)
    }
  }

  if (!open) return null

  return (
    <>
      {/* Overlay */}
      <div className="cart-overlay" onClick={handleClose} aria-hidden="true" />

      {/* Panel lateral */}
      <aside className="cart-panel" role="dialog" aria-label="Carrito de compras">
        {/* ── PASO 1: Carrito ─────────────────────────────────────────────── */}
        {step === 'cart' && (
          <>
            <div className="cart-header">
              <h2>Tu carrito <span className="cart-badge">{cartCount}</span></h2>
              <button className="cart-close" onClick={handleClose} aria-label="Cerrar carrito">✕</button>
            </div>

            {cart.length === 0 ? (
              <div className="cart-empty">
                <span>🛒</span>
                <p>Tu carrito está vacío</p>
                <button className="primary-button" onClick={handleClose}>
                  Explorar productos <span>→</span>
                </button>
              </div>
            ) : (
              <>
                <div className="cart-items">
                  {cart.map(({ producto, cantidad }) => (
                    <div className="cart-item" key={producto.id_producto}>
                      <div className={`cart-thumb ${producto.accent || 'sage'}`}>
                        <span className="mini-shape" />
                      </div>
                      <div className="cart-item-info">
                        <strong>{producto.nombre}</strong>
                        <p className="cart-item-cat">{producto.categoria}</p>
                        <p className="cart-item-price">${parseFloat(producto.precio).toFixed(2)} c/u</p>
                      </div>
                      <div className="cart-item-controls">
                        <div className="qty-controls small">
                          <button
                            className="qty-btn"
                            onClick={() => updateQuantity(producto.id_producto, cantidad - 1)}
                          >−</button>
                          <span className="qty-value">{cantidad}</span>
                          <button
                            className="qty-btn"
                            onClick={() => updateQuantity(producto.id_producto, cantidad + 1)}
                          >+</button>
                        </div>
                        <button
                          className="remove-btn"
                          onClick={() => removeFromCart(producto.id_producto)}
                          aria-label={`Eliminar ${producto.nombre}`}
                        >✕</button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cart-summary">
                  <div className="summary-row">
                    <span>Subtotal</span>
                    <span>${cartTotal.toFixed(2)}</span>
                  </div>
                  <div className="summary-row">
                    <span>Envío</span>
                    <span>{shippingCost === 0 ? <span className="free-shipping">GRATIS</span> : `$${shippingCost.toFixed(2)}`}</span>
                  </div>
                  {shippingCost === 0 && (
                    <p className="free-ship-note">🎉 ¡Envío gratis por comprar más de $100!</p>
                  )}
                  <div className="summary-row total-row">
                    <strong>Total</strong>
                    <strong>${finalTotal.toFixed(2)}</strong>
                  </div>
                  <button
                    className="primary-button checkout-btn"
                    onClick={() => setStep('checkout')}
                  >
                    Proceder al pago <span>→</span>
                  </button>
                  <button className="text-button clear-btn" onClick={clearCart}>
                    Vaciar carrito
                  </button>
                </div>
              </>
            )}
          </>
        )}

        {/* ── PASO 2: Checkout / Formulario de envío ──────────────────────── */}
        {step === 'checkout' && (
          <>
            <div className="cart-header">
              <button className="back-link" onClick={() => setStep('cart')}>← Volver</button>
              <h2>Datos de envío</h2>
              <button className="cart-close" onClick={handleClose} aria-label="Cerrar">✕</button>
            </div>

            <form className="checkout-form" onSubmit={handleCheckout}>
              <div className="order-mini-summary">
                <p className="eyebrow">TU PEDIDO</p>
                {cart.map(({ producto, cantidad }) => (
                  <div key={producto.id_producto} className="mini-order-item">
                    <span>{producto.nombre} ×{cantidad}</span>
                    <span>${(parseFloat(producto.precio) * cantidad).toFixed(2)}</span>
                  </div>
                ))}
                <div className="mini-total">
                  <strong>Total a pagar</strong>
                  <strong>${finalTotal.toFixed(2)}</strong>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="direccion">Dirección</label>
                <input
                  id="direccion"
                  type="text"
                  placeholder="Calle 100 # 15-23, Apto 502"
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="ciudad">Ciudad</label>
                  <input
                    id="ciudad"
                    type="text"
                    placeholder="Bogotá"
                    value={form.ciudad}
                    onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="codigo_postal">Código postal</label>
                  <input
                    id="codigo_postal"
                    type="text"
                    placeholder="110111"
                    value={form.codigo_postal}
                    onChange={(e) => setForm({ ...form, codigo_postal: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="metodo_pago">Método de pago</label>
                <select
                  id="metodo_pago"
                  value={form.metodo_pago}
                  onChange={(e) => setForm({ ...form, metodo_pago: e.target.value })}
                >
                  <option value="TARJETA_CREDITO">💳 Tarjeta de crédito</option>
                  <option value="TARJETA_DEBITO">💳 Tarjeta de débito</option>
                  <option value="PSE">🏦 PSE</option>
                  <option value="EFECTIVO">💵 Efectivo</option>
                </select>
              </div>

              <p className="payment-note">
                🔒 Pago simulado seguro — transacción procesada por payment-service
              </p>

              {error && (
                <div className="auth-error" role="alert">
                  <span>⚠</span> {error}
                </div>
              )}

              <button
                className="primary-button checkout-btn"
                type="submit"
                disabled={loading}
              >
                {loading ? 'Procesando Saga…' : `Confirmar pedido · $${finalTotal.toFixed(2)}`}
                <span>{loading ? '…' : '✓'}</span>
              </button>
            </form>
          </>
        )}

        {/* ── PASO 3: Éxito ───────────────────────────────────────────────── */}
        {step === 'success' && lastOrder && (
          <div className="order-success">
            <div className="success-icon">🎉</div>
            <p className="eyebrow">PEDIDO CONFIRMADO</p>
            <h2>¡Gracias por tu compra!</h2>
            <div className="success-order-card">
              <div className="success-row">
                <span>Número de orden</span>
                <strong>{lastOrder.id_orden}</strong>
              </div>
              <div className="success-row">
                <span>Estado</span>
                <span className="order-status delivered">
                  <i /> {lastOrder.estado}
                </span>
              </div>
              <div className="success-row">
                <span>Total cobrado</span>
                <strong>${parseFloat(lastOrder.total).toFixed(2)}</strong>
              </div>
              <div className="success-row">
                <span>Entrega estimada</span>
                <span>{lastOrder.fecha_estimada_entrega || '3-5 días hábiles'}</span>
              </div>
            </div>

            <p className="success-note">
              ✅ Saga completada: stock reservado → orden creada → pago aprobado → notificación enviada
            </p>

            <button
              className="primary-button"
              onClick={() => { handleClose(); onNavigate('/orders') }}
            >
              Ver mis pedidos <span>→</span>
            </button>
            <button className="text-button" onClick={handleClose} style={{ marginTop: 12 }}>
              Seguir comprando
            </button>
          </div>
        )}
      </aside>
    </>
  )
}
