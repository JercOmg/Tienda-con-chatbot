module.exports = {
  config: require('./config'),
  ...require('./db'),
  ...require('./auth'),
  ...require('./service'),
  events: require('./events'),
  validate: require('./validate'),
}
