import { useState, useEffect } from 'react'
import { catalogAPI } from '../api'
import { useAuth } from '../AuthContext'

const ACCENT_COLORS = [
  { key: 'coral', name: 'Coral', bg: '#e7d4cc' },
  { key: 'blue', name: 'Azul', bg: '#c9d9df' },
  { key: 'sage', name: 'Salvia', bg: '#d5dfd3' },
  { key: 'gold', name: 'Dorado', bg: '#e9dfc5' },
  { key: 'purple', name: 'Púrpura', bg: '#dbd5e0' },
  { key: 'cream', name: 'Crema', bg: '#e9e1d2' },
]

const BADGE_SUGGESTIONS = ['Nuevo', 'Más vendido', 'Eco', 'Popular', 'Selección', 'Artesanal', 'Oferta']

export default function AdminProducts({ onNavigate, onLogout }) {
  const { user } = useAuth()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')

  // Modal de Crear / Editar
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  // Modal de Confirmación de Eliminación
  const [deletingProduct, setDeletingProduct] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Mensaje de éxito / notificación
  const [toastMessage, setToastMessage] = useState('')

  const showToast = (msg) => {
    setToastMessage(msg)
    setTimeout(() => setToastMessage(''), 3500)
  }

  // Cargar productos y categorías
  const loadData = async () => {
    setLoading(true)
    setError('')
    try {
      const [prodRes, catRes] = await Promise.all([
        catalogAPI.getAdminProducts(),
        catalogAPI.getCategories(),
      ])
      setProducts(prodRes.productos || [])
      setCategories(catRes.categorias || [])
    } catch (err) {
      console.error(err)
      setError(err.message || 'Error al cargar el catálogo de administración.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Estado del formulario
  const [formData, setFormData] = useState({
    nombre: '',
    sku: '',
    id_categoria: '',
    precio: '',
    stock_disponible: '',
    badge: '',
    accent: 'coral',
    descripcion: '',
    activo: true,
  })

  const openCreateModal = () => {
    setEditingProduct(null)
    setFormData({
      nombre: '',
      sku: `SKU-${Math.random().toString(36).substring(2, 6).toUpperCase()}-001`,
      id_categoria: categories.length > 0 ? categories[0].id_categoria : 1,
      precio: '',
      stock_disponible: '10',
      badge: 'Nuevo',
      accent: 'coral',
      descripcion: '',
      activo: true,
    })
    setFormError('')
    setIsModalOpen(true)
  }

  const openEditModal = (prod) => {
    setEditingProduct(prod)
    setFormData({
      nombre: prod.nombre,
      sku: prod.sku,
      id_categoria: prod.id_categoria,
      precio: prod.precio,
      stock_disponible: prod.stock_disponible,
      badge: prod.badge || '',
      accent: prod.accent || 'coral',
      descripcion: prod.descripcion || '',
      activo: prod.activo,
    })
    setFormError('')
    setIsModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setFormError('')

    if (!formData.nombre.trim() || !formData.sku.trim() || !formData.precio) {
      setFormError('Nombre, SKU y precio son obligatorios.')
      return
    }

    if (parseFloat(formData.precio) < 0) {
      setFormError('El precio debe ser un número positivo.')
      return
    }

    setSaving(true)
    try {
      if (editingProduct) {
        // Actualizar
        await catalogAPI.updateProduct(editingProduct.id_producto, formData)
        showToast(`✓ Producto "${formData.nombre}" actualizado con éxito.`)
      } else {
        // Crear
        await catalogAPI.createProduct(formData)
        showToast(`✓ Producto "${formData.nombre}" creado con éxito.`)
      }
      setIsModalOpen(false)
      loadData()
    } catch (err) {
      setFormError(err.message || 'Error al guardar el producto.')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deletingProduct) return
    setDeleting(true)
    try {
      await catalogAPI.deleteProduct(deletingProduct.id_producto)
      showToast(`✓ Producto "${deletingProduct.nombre}" procesado correctamente.`)
      setDeletingProduct(null)
      loadData()
    } catch (err) {
      showToast(`⚠️ Error al eliminar: ${err.message}`)
    } finally {
      setDeleting(false)
    }
  }

  // Filtrado de productos en la tabla
  const filteredProducts = products.filter((prod) => {
    const matchCat =
      selectedCategory === 'all' ||
      String(prod.id_categoria) === String(selectedCategory) ||
      prod.categoria_slug === selectedCategory
    const matchSearch =
      prod.nombre.toLowerCase().includes(search.toLowerCase()) ||
      prod.sku.toLowerCase().includes(search.toLowerCase()) ||
      (prod.categoria && prod.categoria.toLowerCase().includes(search.toLowerCase()))
    return matchCat && matchSearch
  })

  // Estadísticas rápidas
  const totalStock = products.reduce((acc, p) => acc + (parseInt(p.stock_disponible) || 0), 0)
  const outOfStockCount = products.filter((p) => p.stock_disponible === 0).length

  return (
    <div className="app-shell admin-shell">
      {/* ─── Topbar ──────────────────────────────────────────────────────── */}
      <header className="topbar">
        <button className="wordmark" onClick={() => onNavigate('/catalog')}>
          <span className="brand-mark tiny">N</span> NEXO <strong>MARKET</strong>
        </button>
        <nav className="main-nav" aria-label="Navegación principal">
          <button className="nav-link" onClick={() => onNavigate('/catalog')}>Catálogo Público</button>
          <button className="nav-link" onClick={() => onNavigate('/orders')}>Pedidos</button>
          <button className="nav-link active">Administración</button>
        </nav>
        <div className="top-actions">
          <span className="admin-badge-top">👑 MODO ADMINISTRADOR</span>
          <button className="avatar" aria-label="Cerrar sesión" onClick={onLogout} title={user?.correo}>
            {user?.correo?.slice(0, 2).toUpperCase() || 'AD'}
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="admin-toast">
          {toastMessage}
        </div>
      )}

      {/* ─── Main Content ────────────────────────────────────────────────── */}
      <main className="admin-main">
        {/* Header de sección */}
        <section className="admin-header-row">
          <div>
            <p className="eyebrow">PANEL DE CONTROL / GESTIÓN DE PRODUCTOS</p>
            <h1>Administración del Catálogo</h1>
            <p className="hero-description">
              Crea, actualiza y gestiona el inventario y catálogo de productos en PostgreSQL en tiempo real.
            </p>
          </div>
          <button className="primary-button create-prod-btn" onClick={openCreateModal}>
            <span>＋</span> Nuevo Producto
          </button>
        </section>

        {/* Tarjetas de Métricas */}
        <section className="admin-kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">PRODUCTOS ACTIVOS</span>
            <strong className="kpi-value">{products.length}</strong>
            <span className="kpi-foot">En base de datos</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">INVENTARIO TOTAL</span>
            <strong className="kpi-value">{totalStock}</strong>
            <span className="kpi-foot">Unidades disponibles</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">CATEGORÍAS</span>
            <strong className="kpi-value">{categories.length}</strong>
            <span className="kpi-foot">Secciones activas</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">SIN STOCK</span>
            <strong className={`kpi-value ${outOfStockCount > 0 ? 'alert' : ''}`}>{outOfStockCount}</strong>
            <span className="kpi-foot">{outOfStockCount === 0 ? 'Inventario saludable' : 'Requiere reabastecimiento'}</span>
          </div>
        </section>

        {/* Barra de Filtros y Búsqueda */}
        <section className="admin-toolbar">
          <div className="admin-search-box">
            <span className="search-icon">⌕</span>
            <input
              type="search"
              placeholder="Buscar por nombre, SKU o categoría..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="admin-filter-group">
            <label htmlFor="cat-filter">Filtrar por categoría:</label>
            <select
              id="cat-filter"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">Todas las categorías ({products.length})</option>
              {categories.map((c) => (
                <option key={c.id_categoria} value={c.id_categoria}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Loading / Error States */}
        {loading && (
          <div className="catalog-loading">
            <div className="loading-spinner" />
            <p>Cargando inventario desde PostgreSQL...</p>
          </div>
        )}

        {error && (
          <div className="catalog-error">
            <span>⚠</span>
            <p>{error}</p>
            <button className="retry-button" onClick={loadData}>Reintentar</button>
          </div>
        )}

        {/* Tabla de Productos */}
        {!loading && !error && (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Visual</th>
                  <th>Producto</th>
                  <th>SKU</th>
                  <th>Categoría</th>
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>Etiqueta</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: 'center', padding: '40px' }}>
                      No se encontraron productos coincidentes con los filtros.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => (
                    <tr key={p.id_producto} className={!p.activo ? 'row-inactive' : ''}>
                      <td>
                        <div className={`admin-thumb ${p.accent || 'coral'}`}>
                          <span className="admin-mini-shape" />
                        </div>
                      </td>
                      <td>
                        <strong>{p.nombre}</strong>
                        <span className="admin-id-sub">{p.id_producto}</span>
                      </td>
                      <td>
                        <span className="admin-sku">{p.sku}</span>
                      </td>
                      <td>
                        <span className="admin-category-tag">{p.categoria || 'Sin categoría'}</span>
                      </td>
                      <td>
                        <span className="admin-price">${parseFloat(p.precio).toFixed(2)}</span>
                      </td>
                      <td>
                        <span className={`admin-stock-badge ${p.stock_disponible <= 5 ? (p.stock_disponible === 0 ? 'zero' : 'low') : 'good'}`}>
                          {p.stock_disponible} un.
                        </span>
                      </td>
                      <td>
                        {p.badge ? (
                          <span className="admin-badge-pill">{p.badge}</span>
                        ) : (
                          <span className="admin-no-badge">—</span>
                        )}
                      </td>
                      <td>
                        <span className={`admin-status-pill ${p.activo ? 'active' : 'inactive'}`}>
                          {p.activo ? '● Activo' : '○ Inactivo'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="admin-row-actions">
                          <button
                            className="admin-action-btn edit"
                            onClick={() => openEditModal(p)}
                            title="Editar producto"
                          >
                            ✏️ Editar
                          </button>
                          <button
                            className="admin-action-btn delete"
                            onClick={() => setDeletingProduct(p)}
                            title="Eliminar o desactivar"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* ─── Modal de Creación / Edición ─────────────────────────────────── */}
      {isModalOpen && (
        <div className="modal-backdrop">
          <div className="admin-modal">
            <div className="modal-header">
              <h2>{editingProduct ? 'Editar Producto' : 'Crear Nuevo Producto'}</h2>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>

            <form onSubmit={handleSave} className="admin-form">
              {formError && (
                <div className="auth-error">
                  <span>⚠</span> {formError}
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label>Nombre del Producto *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Studio Headphones V2"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Código SKU *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. SKU-AUD-009"
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Categoría *</label>
                  <select
                    value={formData.id_categoria}
                    onChange={(e) => setFormData({ ...formData, id_categoria: e.target.value })}
                    required
                  >
                    {categories.map((cat) => (
                      <option key={cat.id_categoria} value={cat.id_categoria}>
                        {cat.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Precio ($ USD) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={formData.precio}
                    onChange={(e) => setFormData({ ...formData, precio: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Stock Disponible *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="0"
                    value={formData.stock_disponible}
                    onChange={(e) => setFormData({ ...formData, stock_disponible: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Etiqueta / Badge (Opcional)</label>
                  <input
                    type="text"
                    list="badge-options"
                    placeholder="Ej. Nuevo, Más vendido, Eco..."
                    value={formData.badge}
                    onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
                  />
                  <datalist id="badge-options">
                    {BADGE_SUGGESTIONS.map((b) => (
                      <option key={b} value={b} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Selector de color de acento visual */}
              <div className="form-group">
                <label>Color de Acento & Arte</label>
                <div className="accent-picker">
                  {ACCENT_COLORS.map((col) => (
                    <button
                      type="button"
                      key={col.key}
                      className={`accent-option ${formData.accent === col.key ? 'selected' : ''}`}
                      style={{ backgroundColor: col.bg }}
                      onClick={() => setFormData({ ...formData, accent: col.key })}
                    >
                      {formData.accent === col.key && '✓'}
                      <span className="accent-name">{col.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group">
                <label>Descripción detallada</label>
                <textarea
                  rows="3"
                  placeholder="Describe los materiales, especificaciones y beneficios clave del producto..."
                  value={formData.descripcion}
                  onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                />
              </div>

              {editingProduct && (
                <div className="form-group-checkbox">
                  <label>
                    <input
                      type="checkbox"
                      checked={formData.activo}
                      onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
                    />
                    <span>Producto Activo en Catálogo Público</span>
                  </label>
                </div>
              )}

              <div className="modal-actions">
                <button type="button" className="secondary-button" onClick={() => setIsModalOpen(false)}>
                  Cancelar
                </button>
                <button type="submit" className="primary-button modal-submit" disabled={saving}>
                  {saving ? 'Guardando...' : editingProduct ? 'Guardar Cambios' : 'Crear Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Modal de Confirmación de Eliminación ─────────────────────────── */}
      {deletingProduct && (
        <div className="modal-backdrop">
          <div className="admin-modal delete-modal">
            <div className="modal-header">
              <h2>¿Eliminar Producto?</h2>
              <button className="modal-close" onClick={() => setDeletingProduct(null)}>✕</button>
            </div>
            <div className="delete-modal-body">
              <p>
                ¿Estás seguro de que deseas eliminar el producto <strong>"{deletingProduct.nombre}"</strong> ({deletingProduct.sku})?
              </p>
              <p className="delete-warning">
                ⚠️ Si el producto ya tiene órdenes asociadas, se desactivará automáticamente para preservar el historial de compras.
              </p>
            </div>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setDeletingProduct(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="primary-button danger-btn"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Eliminando...' : 'Sí, Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
