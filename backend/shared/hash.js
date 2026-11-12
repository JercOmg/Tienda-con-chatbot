// bcrypt nativo (C++) es ~2,5x más rápido que bcryptjs (hallazgo P1).
// Si el binario nativo no carga (p. ej. Smart App Control en Windows),
// se usa bcryptjs: misma API y hashes compatibles ($2a$/$2b$).
let impl
try {
  impl = require('bcrypt')
  impl.hashSync('x', 4)
} catch {
  impl = require('bcryptjs')
  console.warn('[hash] bcrypt nativo no disponible; usando bcryptjs')
}

const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 10

module.exports = {
  hash: (plain) => impl.hash(plain, ROUNDS),
  compare: (plain, hashed) => impl.compare(plain, hashed),
}
