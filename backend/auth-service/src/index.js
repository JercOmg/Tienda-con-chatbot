const { createService, start } = require('@nexo/shared')
const { sequelize } = require('./models')
const authRoutes = require('./routes/auth')

const NAME = 'auth-service'
const app = createService(NAME)
app.use('/api/auth', authRoutes)

start(app, { name: NAME, port: process.env.PORT || process.env.PORT_AUTH || 8001, sequelize }).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
