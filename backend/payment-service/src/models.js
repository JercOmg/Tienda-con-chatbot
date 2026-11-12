const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('payments')

const Transaccion = sequelize.define('transacciones', {
  id_transaccion: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  id_orden: { type: DataTypes.STRING(50), allowNull: false },
  id_cliente: { type: DataTypes.UUID, allowNull: false },
  monto: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
  moneda: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
  metodo_pago: { type: DataTypes.STRING(50), allowNull: false },
  estado: { type: DataTypes.STRING(50), allowNull: false },
  referencia_pasarela: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  codigo_autorizacion: DataTypes.STRING(50),
  mensaje_respuesta: DataTypes.TEXT,
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

module.exports = { sequelize, Transaccion }
