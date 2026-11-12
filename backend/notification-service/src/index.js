const { createService, start, events } = require('@nexo/shared')
const { sequelize } = require('./models')
const { router, procesarOrdenPagada } = require('./routes/notifications')

const NAME = 'notification-service'
const app = createService(NAME)
app.use('/api/notifications', router)

start(app, {
  name: NAME,
  port: process.env.PORT || process.env.PORT_NOTIFICATIONS || 8006,
  sequelize,
  // Consumidor asíncrono: cola durable ligada al evento de dominio orden.pagada
  onReady: () => {
    events.subscribe('notifications.orden-pagada', 'orden.pagada', procesarOrdenPagada)
  },
}).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
