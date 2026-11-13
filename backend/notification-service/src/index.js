const { createService, start, events } = require('@nexo/shared')
const { sequelize } = require('./models')
const { router, procesarOrdenPagada, reintentarFallidas } = require('./routes/notifications')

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
    const cada = parseInt(process.env.MAIL_RESWEEP_MS, 10) || 60000
    setInterval(() => reintentarFallidas().catch((e) => console.warn('[notification-service] barrido:', e.message)), cada).unref()
  },
}).catch((err) => {
  console.error(err.message)
  process.exit(1)
})
