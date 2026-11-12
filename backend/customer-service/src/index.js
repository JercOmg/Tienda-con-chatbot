const { createService, start } = require('@nexo/shared')
const { sequelize } = require('./models')
const routes = require('./routes/customers')

const NAME = 'customer-service'
const app = createService(NAME)
app.use('/api/customers', routes)

start(app, { name: NAME, port: process.env.PORT || process.env.PORT_CUSTOMERS || 8002, sequelize }).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
