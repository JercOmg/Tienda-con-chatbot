const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('catalog')

const Categoria = sequelize.define('categorias', {
  id_categoria: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  slug: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  nombre: { type: DataTypes.STRING(100), allowNull: false },
  descripcion: DataTypes.TEXT,
})

const Producto = sequelize.define('productos', {
  id_producto: { type: DataTypes.STRING(100), primaryKey: true },
  sku: { type: DataTypes.STRING(50), allowNull: false, unique: true },
  id_categoria: { type: DataTypes.INTEGER, allowNull: false },
  nombre: { type: DataTypes.STRING(150), allowNull: false },
  descripcion: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
  precio: { type: DataTypes.DECIMAL(12, 2), allowNull: false, validate: { min: 0 } },
  badge: DataTypes.STRING(50),
  accent: { type: DataTypes.STRING(50), defaultValue: 'coral' },
  stock_disponible: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0 } },
  stock_reservado: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0 } },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  actualizado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

Producto.belongsTo(Categoria, { foreignKey: 'id_categoria', as: 'categoriaRef' })
Categoria.hasMany(Producto, { foreignKey: 'id_categoria' })

// Aplana la categoría para mantener el contrato de la API v1
function toDTO(p) {
  const { categoriaRef, ...rest } = p.get({ plain: true })
  return { ...rest, categoria: categoriaRef?.nombre, categoria_slug: categoriaRef?.slug }
}

module.exports = { sequelize, Categoria, Producto, toDTO }
