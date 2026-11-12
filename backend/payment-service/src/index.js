const { createService, start } = require('@nexo/shared')
const { sequelize } = require('./models')
const routes = require('./routes/payments')

const NAME = 'payment-service'
const app = createService(NAME)
app.use('/api/payments', routes)

start(app, { name: NAME, port: process.env.PORT || process.env.PORT_PAYMENTS || 8005, sequelize }).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
