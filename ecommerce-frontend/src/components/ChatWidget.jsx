import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../AuthContext'
import { chatbotAPI } from '../api'

// ─── Asistente virtual NEXI (Fase 3) ──────────────────────────────────────────
// Ventana de chat flotante conectada a chatbot-service a través del gateway.
// La conversación se conserva por pestaña (sessionStorage) y en el servidor.

const STORAGE_KEY = 'nexi_chat'
const SALUDO = {
  rol: 'bot',
  texto: '¡Hola! Soy NEXI, tu asistente de compras. Pregúntame por precios, disponibilidad, tus pedidos, envíos o devoluciones.',
  sugerencias: ['¿Dónde está mi pedido?', 'Recomiéndame algo', '¿Cuánto cuesta el envío?'],
}

const ESTADO_LABEL = {
  PENDIENTE: 'Pendiente',
  PAGADA: 'Pagada',
  EN_CAMINO: 'En camino',
  ENTREGADA: 'Entregada',
  CANCELADA: 'Cancelada',
}

function loadState() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY))
    if (saved?.mensajes?.length) return saved
  } catch {
    /* almacenamiento no disponible */
  }
  return { sesionId: null, mensajes: [SALUDO] }
}

export default function ChatWidget({ onNavigate }) {
  const { addToCart } = useAuth()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState(loadState)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, mensajes: state.mensajes.slice(-60) }))
    } catch {
      /* ignorar */
    }
  }, [state])

  useEffect(() => {
    if (open) {
      inputRef.current?.focus()
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
    }
  }, [open])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [state.mensajes, sending])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const send = async (texto) => {
    const mensaje = texto.trim()
    if (!mensaje || sending) return
    setInput('')
    setState((s) => ({ ...s, mensajes: [...s.mensajes, { rol: 'usuario', texto: mensaje }] }))
    setSending(true)
    try {
      const r = await chatbotAPI.send(mensaje, state.sesionId)
      setState((s) => ({
        sesionId: r.sesion_id,
        mensajes: [
          ...s.mensajes,
          { rol: 'bot', texto: r.respuesta, productos: r.productos, pedidos: r.pedidos, sugerencias: r.sugerencias, intencion: r.intencion, motor: r.motor },
        ],
      }))
    } catch (err) {
      setState((s) => ({
        ...s,
        mensajes: [...s.mensajes, { rol: 'bot', error: true, texto: err.message || 'No pude responder. Intenta de nuevo.', reintento: mensaje }],
      }))
    } finally {
      setSending(false)
      inputRef.current?.focus()
    }
  }

  const reset = () => setState({ sesionId: null, mensajes: [SALUDO] })
  const last = state.mensajes[state.mensajes.length - 1]

  return (
    <>
      <button
        className={`nexi-launcher ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="nexi-panel"
        aria-label={open ? 'Cerrar asistente virtual' : 'Abrir asistente virtual NEXI'}
      >
        <span className="nexi-launcher-mark" aria-hidden="true">{open ? '×' : 'N'}</span>
        {!open && <span className="nexi-launcher-label">¿Te ayudo?</span>}
      </button>

      {open && (
        <section id="nexi-panel" className="nexi-panel" role="dialog" aria-label="Asistente virtual NEXI">
          <header className="nexi-header">
            <div className="nexi-identity">
              <span className="brand-mark tiny nexi-mark" aria-hidden="true">N</span>
              <div>
                <strong>NEXI</strong>
                <p>
                  <i className="status-dot" aria-hidden="true" /> Asistente virtual · en línea
                </p>
              </div>
            </div>
            <div className="nexi-header-actions">
              <button onClick={reset} title="Nueva conversación" aria-label="Nueva conversación">↺</button>
              <button onClick={() => setOpen(false)} title="Cerrar" aria-label="Cerrar asistente">×</button>
            </div>
          </header>

          <div className="nexi-messages" ref={listRef} aria-live="polite">
            {state.mensajes.map((m, i) => (
              <div key={i} className={`nexi-msg ${m.rol} ${m.error ? 'error' : ''}`}>
                <p>{m.texto}</p>

                {m.productos?.length > 0 && (
                  <div className="nexi-cards">
                    {m.productos.map((p) => (
                      <article key={p.id_producto} className="nexi-card">
                        <span className={`nexi-thumb ${p.accent || 'sage'}`} aria-hidden="true" />
                        <div className="nexi-card-info">
                          <button className="nexi-card-name" onClick={() => { onNavigate(`/product/${p.id_producto}`); setOpen(false) }}>
                            {p.nombre}
                          </button>
                          <span className="nexi-card-meta">
                            ${Number(p.precio).toFixed(2)} · {p.stock_disponible > 0 ? `${p.stock_disponible} disp.` : 'Agotado'}
                          </span>
                        </div>
                        <button
                          className="nexi-card-add"
                          disabled={!(p.stock_disponible > 0)}
                          onClick={() => addToCart(p)}
                          aria-label={`Agregar ${p.nombre} al carrito`}
                        >
                          +
                        </button>
                      </article>
                    ))}
                  </div>
                )}

                {m.pedidos?.length > 0 && (
                  <div className="nexi-cards">
                    {m.pedidos.map((o) => (
                      <button key={o.id_orden} className="nexi-order" onClick={() => { onNavigate('/orders'); setOpen(false) }}>
                        <span>{o.id_orden}</span>
                        <span className={`nexi-order-status s-${o.estado?.toLowerCase()}`}>{ESTADO_LABEL[o.estado] || o.estado}</span>
                        <span>${Number(o.total).toFixed(2)}</span>
                      </button>
                    ))}
                  </div>
                )}

                {m.error && m.reintento && (
                  <button className="nexi-retry" onClick={() => send(m.reintento)}>Reintentar</button>
                )}
              </div>
            ))}
            {sending && (
              <div className="nexi-msg bot nexi-typing" aria-label="NEXI está escribiendo">
                <span /><span /><span />
              </div>
            )}
          </div>

          {last?.rol === 'bot' && last.sugerencias?.length > 0 && !sending && (
            <div className="nexi-suggestions" aria-label="Sugerencias">
              {last.sugerencias.map((s) => (
                <button key={s} onClick={() => send(s)}>{s}</button>
              ))}
            </div>
          )}

          <form className="nexi-input" onSubmit={(e) => { e.preventDefault(); send(input) }}>
            <label htmlFor="nexi-text" className="sr-only">Escribe tu mensaje</label>
            <input
              id="nexi-text"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu pregunta…"
              maxLength={500}
              autoComplete="off"
              disabled={sending}
            />
            <button type="submit" disabled={sending || !input.trim()} aria-label="Enviar mensaje">→</button>
          </form>
        </section>
      )}
    </>
  )
}
