import { createContext, useContext, useState, useEffect, useCallback } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)          // { id_usuario, correo, rol }
  const [token, setToken] = useState(null)
  const [cart, setCart] = useState([])            // [{ producto, cantidad }]
  const [isLoading, setIsLoading] = useState(true)

  // Restaurar sesión desde localStorage al montar
  useEffect(() => {
    const savedToken = localStorage.getItem('nexo_token')
    const savedUser = localStorage.getItem('nexo_user')
    if (savedToken && savedUser) {
      try {
        setToken(savedToken)
        setUser(JSON.parse(savedUser))
      } catch {
        localStorage.removeItem('nexo_token')
        localStorage.removeItem('nexo_user')
      }
    }
    const savedCart = localStorage.getItem('nexo_cart')
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)) } catch { /* ignore */ }
    }
    setIsLoading(false)
  }, [])

  // Persistir carrito en localStorage
  useEffect(() => {
    localStorage.setItem('nexo_cart', JSON.stringify(cart))
  }, [cart])

  const login = useCallback((tokenValue, userValue) => {
    setToken(tokenValue)
    setUser(userValue)
    localStorage.setItem('nexo_token', tokenValue)
    localStorage.setItem('nexo_user', JSON.stringify(userValue))
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setCart([])
    localStorage.removeItem('nexo_token')
    localStorage.removeItem('nexo_user')
    localStorage.removeItem('nexo_cart')
    try { sessionStorage.removeItem('nexi_chat') } catch { /* ignorar */ }
  }, [])

  // El api.js avisa cuando el backend responde 401 con un token guardado
  useEffect(() => {
    const onExpired = () => logout()
    window.addEventListener('nexo:session-expired', onExpired)
    return () => window.removeEventListener('nexo:session-expired', onExpired)
  }, [logout])

  // ─── Carrito ────────────────────────────────────────────────────────────────
  const addToCart = useCallback((producto, cantidad = 1) => {
    setCart((prev) => {
      const exists = prev.find((item) => item.producto.id_producto === producto.id_producto)
      if (exists) {
        return prev.map((item) =>
          item.producto.id_producto === producto.id_producto
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item
        )
      }
      return [...prev, { producto, cantidad }]
    })
  }, [])

  const removeFromCart = useCallback((id_producto) => {
    setCart((prev) => prev.filter((item) => item.producto.id_producto !== id_producto))
  }, [])

  const updateQuantity = useCallback((id_producto, cantidad) => {
    if (cantidad <= 0) {
      setCart((prev) => prev.filter((item) => item.producto.id_producto !== id_producto))
    } else {
      setCart((prev) =>
        prev.map((item) =>
          item.producto.id_producto === id_producto ? { ...item, cantidad } : item
        )
      )
    }
  }, [])

  const clearCart = useCallback(() => setCart([]), [])

  const cartCount = cart.reduce((sum, item) => sum + item.cantidad, 0)
  const cartTotal = cart.reduce((sum, item) => sum + item.producto.precio * item.cantidad, 0)

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        isLoading,
        login,
        logout,
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        cartCount,
        cartTotal,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
