const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('auth')

const Usuario = sequelize.define('usuarios', {
  id_usuario: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  correo: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  rol: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'CLIENTE' },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  actualizado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

module.exports = { sequelize, Usuario }
