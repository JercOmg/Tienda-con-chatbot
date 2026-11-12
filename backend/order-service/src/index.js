const { createService, start } = require('@nexo/shared')
const { sequelize } = require('./models')
const routes = require('./routes/orders')

const NAME = 'order-service'
const app = createService(NAME)
app.use('/api/orders', routes)

start(app, { name: NAME, port: process.env.PORT || process.env.PORT_ORDERS || 8004, sequelize }).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
