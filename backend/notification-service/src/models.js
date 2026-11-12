const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('notifications')

const Notificacion = sequelize.define('notificaciones', {
  id_notificacion: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  id_orden: { type: DataTypes.STRING(50), allowNull: false },
  id_cliente: { type: DataTypes.UUID, allowNull: false },
  canal: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'EMAIL' },
  destinatario: { type: DataTypes.STRING(150), allowNull: false },
  asunto: { type: DataTypes.STRING(255), allowNull: false },
  cuerpo_mensaje: { type: DataTypes.TEXT, allowNull: false },
  estado: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'PENDIENTE' },
  evento_origen: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'ORDER_CREATED' },
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

module.exports = { sequelize, Notificacion }
