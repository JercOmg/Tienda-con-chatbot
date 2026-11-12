const { DataTypes } = require('sequelize')
const { createSequelize } = require('@nexo/shared')

const sequelize = createSequelize('customers')

const Cliente = sequelize.define('clientes', {
  id_cliente: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  id_usuario: { type: DataTypes.UUID, allowNull: false, unique: true },
  nombres: { type: DataTypes.STRING(100), allowNull: false },
  apellidos: { type: DataTypes.STRING(100), allowNull: false },
  correo: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  telefono: DataTypes.STRING(30),
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  actualizado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

const Direccion = sequelize.define('direcciones', {
  id_direccion: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  id_cliente: { type: DataTypes.UUID, allowNull: false },
  tipo: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'ENVIO', validate: { isIn: [['ENVIO', 'FACTURACION']] } },
  direccion_linea1: { type: DataTypes.STRING(255), allowNull: false },
  direccion_linea2: DataTypes.STRING(255),
  ciudad: { type: DataTypes.STRING(100), allowNull: false },
  departamento_estado: { type: DataTypes.STRING(100), allowNull: false },
  codigo_postal: DataTypes.STRING(20),
  pais: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'Colombia' },
  es_principal: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  creado_en: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
})

Cliente.hasMany(Direccion, { foreignKey: 'id_cliente', as: 'direcciones' })
Direccion.belongsTo(Cliente, { foreignKey: 'id_cliente' })

module.exports = { sequelize, Cliente, Direccion }
