// Validación de entradas mínima y explícita (OWASP A03: Injection / datos no confiables)
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/

const isEmail = (v) => typeof v === 'string' && v.length <= 150 && EMAIL_RE.test(v)
const isNonEmptyString = (v, max = 255) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const isPositiveInt = (v, max = 1000) => Number.isInteger(v) && v > 0 && v <= max
const isPrice = (v) => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1e9
}
// Política de contraseña: 8+ caracteres, al menos una letra y un número
const isStrongPassword = (v) =>
  typeof v === 'string' && v.length >= 8 && v.length <= 128 && /[A-Za-z]/.test(v) && /\d/.test(v)

module.exports = { isEmail, isNonEmptyString, isPositiveInt, isPrice, isStrongPassword }
