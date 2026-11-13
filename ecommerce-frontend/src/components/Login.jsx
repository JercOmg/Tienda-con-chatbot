import { useState } from 'react'
import { authAPI } from '../api'
import { useAuth } from '../AuthContext'

export default function Login({ onLogin }) {
  const { login } = useAuth()
  const [mode, setMode] = useState('login')   // 'login' | 'register'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [showRecovery, setShowRecovery] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      let data
      if (mode === 'login') {
        data = await authAPI.login(email, password)
      } else {
        data = await authAPI.register(email, password)
      }

      // Guardar sesión y navegar
      login(data.token, data.usuario)
      onLogin()
    } catch (err) {
      setError(err.message || 'Error al autenticar. Verifica tus datos.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-visual">
        <div className="brand-mark">N</div>
        <p className="eyebrow">PLATAFORMA DISTRIBUIDA</p>
        <h1>Compra con una red que nunca pierde el ritmo.</h1>
        <p className="auth-copy">
          Un escaparate conectado para descubrir productos, gestionar pedidos y seguir cada entrega.
        </p>
        <div className="network-art" aria-hidden="true">
          <span className="network-node node-one" />
          <span className="network-node node-two" />
          <span className="network-node node-three" />
          <span className="network-line line-one" />
          <span className="network-line line-two" />
          <span className="network-line line-three" />
        </div>
        <p className="visual-footer">Catálogo · Inventario · Pagos · Notificaciones</p>
      </section>

      <section className="auth-panel">
        <div className="mobile-brand"><span className="brand-mark small">N</span> NEXO MARKET</div>

        <div className="auth-heading">
          <p className="eyebrow">{mode === 'login' ? 'BIENVENIDO DE VUELTA' : 'CREAR CUENTA'}</p>
          <h2>{mode === 'login' ? 'Entra a tu cuenta' : 'Únete a NEXO'}</h2>
          <p>{mode === 'login'
            ? 'Explora una experiencia de compra pensada para moverse contigo.'
            : 'Crea tu cuenta y empieza a descubrir productos curados.'
          }</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            type="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={loading}
          />
          <div className="label-row">
            <label htmlFor="password">Contraseña</label>
            {mode === 'login' && (
              <button type="button" className="text-button" aria-expanded={showRecovery} onClick={() => setShowRecovery((v) => !v)}>
                ¿La olvidaste?
              </button>
            )}
          </div>
          <input
            id="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
            minLength={mode === 'register' ? 8 : undefined}
            aria-describedby={mode === 'register' ? 'password-hint' : undefined}
          />
          {mode === 'login' && showRecovery && (
            <p className="password-hint" role="status">
              Escríbenos a <strong>soporte@nexo.market</strong> desde el correo de tu cuenta y te enviaremos un enlace para restablecerla.
            </p>
          )}
          {mode === 'register' && (
            <p id="password-hint" className="password-hint">Mínimo 8 caracteres, con letras y números.</p>
          )}

          {error && (
            <div className="auth-error" role="alert">
              <span>⚠</span> {error}
            </div>
          )}

          <button className="primary-button" type="submit" disabled={loading}>
            {loading
              ? (mode === 'login' ? 'Entrando…' : 'Registrando…')
              : (mode === 'login' ? 'Entrar a la plataforma' : 'Crear mi cuenta')}
            <span>{loading ? '…' : '→'}</span>
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'login' ? '¿No tienes cuenta? ' : '¿Ya tienes cuenta? '}
          <button
            type="button"
            className="text-button"
            onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}
          >
            {mode === 'login' ? 'Regístrate aquí' : 'Inicia sesión'}
          </button>
        </p>

        <p className="demo-note">
          <span className="status-dot" />
          Plataforma segura · asistente NEXI disponible
        </p>
      </section>
    </main>
  )
}
