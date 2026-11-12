const { createService, start } = require('@nexo/shared')
const { sequelize } = require('./models')
const routes = require('./routes/catalog')

const NAME = 'catalog-service'
const app = createService(NAME)
app.use('/api/catalog', routes)

start(app, { name: NAME, port: process.env.PORT || process.env.PORT_CATALOG || 8003, sequelize }).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
