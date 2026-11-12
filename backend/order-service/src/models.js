const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('orders')

const Orden = sequelize.define('ordenes', {
  id_orden: { type: DataTypes.STRING(50), primaryKey: true },
  id_cliente: { type: DataTypes.UUID, allowNull: false }, // id del usuario autenticado
  correo_cliente: { type: DataTypes.STRING(150), allowNull: false },
  estado: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: 'PENDIENTE',
    validate: { isIn: [['PENDIENTE', 'PAGADA', 'EN_CAMINO', 'ENTREGADA', 'CANCELADA']] },
  },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  costo_envio: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
  total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  direccion_envio: { type: DataTypes.TEXT, allowNull: false },
  metodo_pago: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'TARJETA_CREDITO' },
  fecha_estimada_entrega: DataTypes.STRING(100),
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  actualizado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

const OrdenDetalle = sequelize.define('orden_detalles', {
  id_detalle: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  id_orden: { type: DataTypes.STRING(50), allowNull: false },
  id_producto: { type: DataTypes.STRING(100), allowNull: false },
  nombre_producto: { type: DataTypes.STRING(150), allowNull: false },
  categoria: DataTypes.STRING(100),
  accent: DataTypes.STRING(50),
  precio_unitario: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  cantidad: { type: DataTypes.INTEGER, allowNull: false },
  subtotal: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
})

Orden.hasMany(OrdenDetalle, { foreignKey: 'id_orden', as: 'detalles' })
OrdenDetalle.belongsTo(Orden, { foreignKey: 'id_orden' })

module.exports = { sequelize, Orden, OrdenDetalle }
