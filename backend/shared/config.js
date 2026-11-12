// Configuración centralizada. En local lee backend/.env; en Docker las
// variables llegan desde docker-compose y el archivo no existe.
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

function required(name) {
  const value = process.env[name]
  if (!value) {
    // SEGURIDAD (S5): sin contraseñas ni secretos por defecto en el código
    throw new Error(`Variable de entorno obligatoria no definida: ${name}`)
  }
  return value
}

const env = process.env.NODE_ENV || 'development'

module.exports = {
  env,
  isProduction: env === 'production',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT, 10) || 5432,
    name: process.env.DB_NAME || 'nexo_ecommerce',
    user: process.env.DB_USER || 'postgres',
    get password() {
      return required('DB_PASSWORD')
    },
  },
  get jwtSecret() {
    return required('JWT_SECRET')
  },
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  get internalToken() {
    return required('INTERNAL_SERVICE_TOKEN')
  },
  rabbitUrl: process.env.RABBITMQ_URL || '',
  urls: {
    auth: process.env.AUTH_SERVICE_URL || 'http://localhost:8001',
    customers: process.env.CUSTOMER_SERVICE_URL || 'http://localhost:8002',
    catalog: process.env.CATALOG_SERVICE_URL || 'http://localhost:8003',
    orders: process.env.ORDER_SERVICE_URL || 'http://localhost:8004',
    payments: process.env.PAYMENT_SERVICE_URL || 'http://localhost:8005',
    notifications: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:8006',
    chatbot: process.env.CHATBOT_SERVICE_URL || 'http://localhost:8007',
  },
  required,
}
