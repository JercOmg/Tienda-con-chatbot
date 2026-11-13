// Presentación final (defensa) — NEXO MARKET. Uso: node 05_presentacion.js
const path = require('path')
const pptxgen = require('pptxgenjs')
const { applyTheme } = require(path.join(process.env.PPTX_SKILL_DIR || '', 'scripts', 'apply_theme.js'))

const ROOT = path.join(__dirname, '..', '..')
const img = (rel) => path.join(ROOT, rel)
const OUT = path.join(__dirname, '..', '05_Presentacion_Final.pptx')

const THEME = {
  name: 'NEXO MARKET',
  headFontFace: 'Calibri',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '1E2B33', lt1: 'FFFFFF', dk2: '12344A', lt2: 'EEF2F3',
    accent1: 'D0873F', accent2: '4D8066', accent3: '2F6F8F', accent4: '7A5AA6', accent5: 'C9D9DF', accent6: 'B97131',
    hlink: '2F6F8F', folHlink: '7A5AA6',
  },
}
const HEX = { navy: '12344A', orange: 'D0873F', sage: '4D8066', teal: '2F6F8F', muted: '5F6B70', grid: 'E3E6E4', light: 'EEF2F3' }

const pres = new pptxgen()
pres.layout = 'LAYOUT_WIDE' // 13.33 x 7.5 in
pres.title = 'NEXO MARKET — Presentación final'
pres.author = 'Equipo NEXO MARKET'
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace }
const C = pres.SchemeColor

// ─── Layouts ──────────────────────────────────────────────────────────────────
pres.defineSlideMaster({
  title: 'PORTADA',
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 2.3, w: 8.6, h: 1.8, fontSize: 48, bold: true, color: C.background1, valign: 'top', align: 'left' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.8, y: 4.15, w: 8.2, h: 1.2, fontSize: 20, color: C.accent5, valign: 'top', align: 'left' }, text: '' } },
  ],
})
pres.defineSlideMaster({
  title: 'CONTENIDO',
  background: { color: C.background1 },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 12.1, h: 0.85, fontSize: 34, bold: true, color: C.text2, valign: 'middle' }, text: '' } },
    { text: { text: 'NEXO MARKET · Ingeniería de Software II', options: { x: 0.6, y: 7.0, w: 6, h: 0.3, fontSize: 10, color: C.text1, transparency: 40 } } },
  ],
  slideNumber: { x: 12.2, y: 7.0, w: 0.6, h: 0.3, fontSize: 10, color: '5F6B70', align: 'right' },
})

const notes = (s, t) => s.addNotes(t)
const circle = (s, x, y, d, label, fill = C.accent1, fs = 18, name = 'circulo') => {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: name })
  s.addText(label, { x, y, w: d, h: d, align: 'center', valign: 'middle', fontSize: fs, bold: true, color: C.background1, margin: 0, isTextBox: true })
}
const card = (s, x, y, w, h, title, body, color = C.background2, name = 'tarjeta') => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color }, line: { type: 'none' }, objectName: name })
  s.addText([
    { text: title, options: { bold: true, fontSize: 17, color: C.text2, breakLine: true } },
    { text: body, options: { fontSize: 14, color: C.text1 } },
  ], { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: h - 0.4, valign: 'top', paraSpaceAfter: 6, isTextBox: true, margin: 0 })
}
const stat = (s, x, y, w, big, small, color = C.accent1) => {
  s.addText([
    { text: big, options: { fontSize: 50, bold: true, color, breakLine: true } },
    { text: small, options: { fontSize: 14, color: C.text1 } },
  ], { x, y, w, h: 1.6, valign: 'top', isTextBox: true, margin: 0 })
}
const content = (title, section) => {
  const s = pres.addSlide({ masterName: 'CONTENIDO', sectionTitle: section })
  s.addText(title, { placeholder: 'title' })
  return s
}

// ═══ 1. Portada ════════════════════════════════════════════════════════════════
pres.addSection({ title: 'Inicio' })
let s = pres.addSlide({ masterName: 'PORTADA', sectionTitle: 'Inicio' })
s.addText('NEXO MARKET', { x: 0.8, y: 1.55, w: 6, h: 0.5, fontSize: 16, bold: true, color: C.accent1, charSpacing: 4, isTextBox: true, margin: 0 })
s.addText('Plataforma distribuida inteligente', { placeholder: 'title' })
s.addText('E-commerce de alta concurrencia con microservicios, Saga, mensajería asíncrona y el asistente virtual NEXI', { placeholder: 'body' })
s.addText('Proyecto final · Ingeniería de Software II · Noviembre 2026', { x: 0.8, y: 6.4, w: 8, h: 0.4, fontSize: 14, color: C.accent5, isTextBox: true, margin: 0 })
// motivo: órbita de círculos (como el logo de la tienda)
s.addShape(pres.shapes.OVAL, { x: 9.4, y: 1.6, w: 3.4, h: 3.4, fill: { color: C.text2 }, line: { color: C.accent5, width: 1 }, objectName: 'orbita' })
circle(s, 10.55, 2.75, 1.1, 'N', C.accent1, 30, 'nucleo')
circle(s, 9.3, 1.9, 0.45, '', C.accent2, 10, 'satelite1')
circle(s, 12.3, 4.1, 0.35, '', C.accent5, 10, 'satelite2')
notes(s, 'Presentamos NEXO MARKET: una tienda en línea construida como sistema distribuido de 8 servicios, con un asistente virtual inteligente, desplegada con Docker y validada con pruebas de rendimiento, seguridad y usabilidad.')

// ═══ 2. Escenario y objetivo ══════════════════════════════════════════════════
pres.addSection({ title: 'Contexto' })
s = content('Un e-commerce que no puede fallar', 'Contexto')
card(s, 0.6, 1.5, 3.85, 1.9, 'Alta concurrencia', 'Picos de compradores simultáneos en campañas; el catálogo es lo más consultado.')
card(s, 4.74, 1.5, 3.85, 1.9, 'Consistencia', 'Nunca vender inventario que no existe ni cobrar un precio distinto al del catálogo.')
card(s, 8.88, 1.5, 3.85, 1.9, 'Atención 24/7', 'Responder precios, envíos y estado de pedidos sin esperar a un asesor.')
s.addText([
  { text: 'Objetivo: ', options: { bold: true, color: C.text2 } },
  { text: 'diseñar, construir, integrar y validar un sistema distribuido de alta disponibilidad con un componente conversacional inteligente, sometido a pruebas de rendimiento, seguridad y usabilidad.', options: { color: C.text1 } },
], { x: 0.6, y: 3.9, w: 12.1, h: 1.2, fontSize: 18, isTextBox: true, margin: 0 })
notes(s, 'Escogimos el escenario de e-commerce de alta concurrencia propuesto en la guía. Tres fuerzas guían la arquitectura: concurrencia, consistencia del inventario y el dinero, y atención automatizada.')

// ═══ 3. Fases ═════════════════════════════════════════════════════════════════
s = content('Cinco fases, cinco entregables', 'Contexto')
const fases = [
  ['1', 'Arquitectura', 'Modelo C4, servicios, REST + colas, persistencia'],
  ['2', 'Núcleo', 'Microservicios, ORM, JWT, Swagger, pagos y correo'],
  ['3', 'Chatbot', 'NEXI: IA de intenciones + reglas + LLM opcional'],
  ['4', 'Calidad', 'k6, OWASP ZAP, heurística de Nielsen'],
  ['5', 'Despliegue', 'Docker Compose, pruebas E2E, manuales'],
]
fases.forEach(([n, t, d], i) => {
  const x = 0.75 + i * 2.5
  if (i < 4) s.addShape(pres.shapes.LINE, { x: x + 1.0, y: 2.25, w: 1.5, h: 0, line: { color: C.accent5, width: 2 }, objectName: `conector${i}` })
  circle(s, x, 1.75, 1.0, n, i % 2 ? C.text2 : C.accent1, 26, `fase${n}`)
  s.addText([{ text: t, options: { bold: true, fontSize: 18, color: C.text2, breakLine: true } }, { text: d, options: { fontSize: 14, color: C.text1 } }], { x: x - 0.45, y: 3.0, w: 1.95, h: 1.9, align: 'center', valign: 'top', isTextBox: true, margin: 0 })
})
s.addText('Resultado: 76 pruebas automatizadas en verde · 12 contenedores · 4 documentos técnicos', { x: 0.6, y: 5.7, w: 12.1, h: 0.6, fontSize: 18, bold: true, color: C.accent2, align: 'center', isTextBox: true })
notes(s, 'El trabajo sigue las cinco fases del enunciado. Cada fase produjo su entregable: especificación de arquitectura, repositorio con API documentada, módulo de chat, informe de pruebas y el despliegue con manuales.')

// ═══ 4. Arquitectura ══════════════════════════════════════════════════════════
pres.addSection({ title: 'Arquitectura' })
s = content('Arquitectura: 8 servicios detrás de un único gateway', 'Arquitectura')
s.addImage({ path: img('docs/diagramas/c4-2-contenedores.png'), x: 0.3, y: 1.2, w: 7.9, h: 5.75, sizing: { type: 'contain', w: 7.9, h: 5.75 }, altText: 'Diagrama C4 de contenedores de NEXO MARKET', objectName: 'diagramaC4' })
const puntos = [
  ['Gateway', 'JWT, rate limit, CORS, Helmet y Swagger en un solo punto de entrada'],
  ['Database per Service', '7 esquemas PostgreSQL; ningún servicio lee tablas ajenas'],
  ['Red interna', 'Los servicios no publican puertos: llamarlos directo es imposible'],
  ['Políglota', '7 servicios Node.js + chatbot en Python (FastAPI)'],
]
puntos.forEach(([t, d], i) => {
  circle(s, 8.4, 1.55 + i * 1.3, 0.55, String(i + 1), C.accent1, 16, `punto${i}`)
  s.addText([{ text: t, options: { bold: true, fontSize: 17, color: C.text2, breakLine: true } }, { text: d, options: { fontSize: 14, color: C.text1 } }], { x: 9.1, y: 1.45 + i * 1.3, w: 3.7, h: 1.2, valign: 'top', isTextBox: true, margin: 0 })
})
notes(s, 'Nivel 2 del modelo C4. La SPA habla solo con el gateway. Cada microservicio es dueño de su esquema de base de datos. Solo el frontend y el gateway exponen puertos; el resto vive en una red interna de Docker.')

// ═══ 5. Comunicación ══════════════════════════════════════════════════════════
s = content('Síncrono cuando hay que esperar, asíncrono cuando no', 'Arquitectura')
card(s, 0.6, 1.45, 5.9, 1.9, 'REST síncrono', 'Precio real, reserva de stock y cobro: sin respuesta no hay venta. Protegido con X-Internal-Token y timeouts.', C.background2, 'sincrono')
card(s, 6.83, 1.45, 5.9, 1.9, 'RabbitMQ asíncrono', 'Evento orden.pagada → correo de confirmación. Si el correo falla, la compra igual se completa.', C.background2, 'asincrono')
s.addText('Saga orquestada del checkout', { x: 0.6, y: 4.15, w: 12, h: 0.45, fontSize: 20, bold: true, color: C.text2, isTextBox: true, margin: 0 })
const pasos = ['Cotizar', 'Reservar stock', 'Orden PENDIENTE', 'Cobrar', 'PAGADA + evento']
pasos.forEach((p, i) => {
  const x = 0.6 + i * 2.48
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.75, w: 2.2, h: 0.8, rectRadius: 0.4, fill: { color: i === 4 ? C.accent2 : C.text2 }, line: { type: 'none' }, objectName: `paso${i}` })
  s.addText(p, { x, y: 4.75, w: 2.2, h: 0.8, align: 'center', valign: 'middle', fontSize: 15, bold: true, color: C.background1, isTextBox: true, margin: 0 })
})
s.addText('Si el pago se rechaza → compensación: se libera el stock y la orden queda CANCELADA (sin 2PC).', { x: 0.6, y: 5.85, w: 12.1, h: 0.5, fontSize: 15, italic: true, color: C.accent6, isTextBox: true, margin: 0 })
notes(s, 'Usamos REST cuando el usuario necesita la respuesta y la consistencia es crítica, y RabbitMQ para tareas secundarias. La compra es una Saga: cada paso tiene una acción compensatoria. En la prueba de estrés, 3253 pedidos produjeron exactamente 3253 correos.')

// ═══ 6. Núcleo ════════════════════════════════════════════════════════════════
pres.addSection({ title: 'Implementación' })
s = content('Fase 2: un núcleo limpio y seguro', 'Implementación')
const nucleo = [
  ['ORM', 'Sequelize en Node y SQLAlchemy en Python; transacciones y bloqueo FOR UPDATE'],
  ['JWT', 'HS256, 2 h; validado en el gateway y otra vez en cada servicio'],
  ['Swagger', 'OpenAPI 3 en /api-docs con los 25 endpoints y ejemplos'],
  ['Pagos', 'Patrón Adapter: la pasarela se cambia con una variable de entorno'],
  ['Correo', 'Nodemailer → SMTP, con plantilla HTML de confirmación'],
  ['Shared', 'Módulo común: seguridad, errores, eventos y validación'],
]
nucleo.forEach(([t, d], i) => {
  const col = i % 3, row = Math.floor(i / 3)
  card(s, 0.6 + col * 4.14, 1.6 + row * 2.2, 3.85, 1.9, t, d, C.background2, `nucleo${i}`)
})
notes(s, 'Migramos los seis servicios de SQL directo a Sequelize, documentamos la API con OpenAPI, integramos pago y correo, y concentramos la seguridad en un módulo compartido.')

// ═══ 7. Chatbot ═══════════════════════════════════════════════════════════════
s = content('Fase 3: NEXI, el asistente que conoce tu pedido', 'Implementación')
s.addImage({ path: img('docs/capturas/08-chatbot.png'), x: 0.6, y: 1.35, w: 7.2, h: 4.32, altText: 'Captura del asistente NEXI respondiendo un precio y el estado de un pedido', objectName: 'capturaNexi' })
const flujo = [
  ['Entiende', 'TF-IDF + regresión softmax (numpy) clasifica 15 intenciones'],
  ['Extrae', 'Producto (con sinónimos en español), categoría y número NX-####'],
  ['Consulta', 'Catálogo y pedidos reales, con el JWT del usuario'],
  ['Responde', 'Texto + tarjetas accionables + sugerencias rápidas'],
]
flujo.forEach(([t, d], i) => {
  circle(s, 8.2, 1.4 + i * 1.2, 0.55, String(i + 1), C.accent4, 16, `flujo${i}`)
  s.addText([{ text: t, options: { bold: true, fontSize: 16, color: C.text2, breakLine: true } }, { text: d, options: { fontSize: 14, color: C.text1 } }], { x: 8.95, y: 1.3 + i * 1.2, w: 3.8, h: 1.1, valign: 'top', isTextBox: true, margin: 0 })
})
s.addText('Gemini opcional (function calling): si falla, responde el motor local en el mismo turno', { x: 0.6, y: 6.0, w: 12.1, h: 0.5, fontSize: 15, italic: true, color: C.accent6, isTextBox: true, margin: 0 })
notes(s, 'Reutilizamos el modelo de la temática 3, pero ahora vive como microservicio integrado: consulta el catálogo real y solo los pedidos del usuario autenticado. Las tarjetas permiten agregar al carrito desde el chat.')

// ═══ 8. Métricas del modelo ═══════════════════════════════════════════════════
s = content('El modelo acierta 8 de cada 10 intenciones nunca vistas', 'Implementación')
stat(s, 0.6, 1.5, 3.6, '79 %', 'exactitud media en validación cruzada k = 5 (± 3,1 %)')
stat(s, 0.6, 3.3, 3.6, '370', 'frases de entrenamiento · 15 intenciones', C.text2)
stat(s, 0.6, 5.0, 3.6, '102 ms', 'p95 del chatbot con 20 usuarios', C.accent2)
s.addChart(pres.charts.BAR, [{ name: 'Exactitud', labels: ['Pliegue 1', 'Pliegue 2', 'Pliegue 3', 'Pliegue 4', 'Pliegue 5', 'Azar'], values: [80.0, 84.6, 76.7, 77.5, 76.5, 6.7] }], {
  x: 4.6, y: 1.4, w: 8.1, h: 5.3, barDir: 'col', chartColors: [THEME.colors.dk2], invertedColors: [THEME.colors.dk2],
  showTitle: true, title: 'Exactitud por pliegue (%)', titleFontSize: 14, titleColor: THEME.colors.dk2, titleFontFace: '+mn-lt',
  showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 12, dataLabelColor: THEME.colors.dk1, dataLabelFormatCode: '0.0', dataLabelFontFace: '+mn-lt',
  valAxisMaxVal: 100, valAxisMinVal: 0, valAxisLabelFontSize: 11, catAxisLabelFontSize: 12, catAxisLabelColor: '5F6B70', valAxisLabelColor: '5F6B70',
  catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', valGridLine: { color: 'E3E6E4', size: 0.75 }, catGridLine: { style: 'none' }, showLegend: false, barGapWidthPct: 60,
  objectName: 'graficaCV',
})
notes(s, 'Evaluamos con validación cruzada para no engañarnos con una sola partición. 79 por ciento frente a 6,7 por ciento del azar. Las confusiones típicas, como envío con precio, se corrigen con reglas sobre entidades.')

// ═══ 9. Rendimiento ═══════════════════════════════════════════════════════════
pres.addSection({ title: 'Calidad' })
s = content('Rendimiento: de segundos a milisegundos', 'Calidad')
stat(s, 0.6, 1.45, 3.9, '×115', 'más rápido el catálogo vía gateway (p50 3466 → 30 ms)')
stat(s, 0.6, 3.2, 3.9, '×5', 'logins por segundo (14,6 → 73)', C.text2)
stat(s, 0.6, 4.95, 3.9, '0', 'errores del sistema con 100 compradores simultáneos', C.accent2)
s.addChart(pres.charts.BAR, [
  { name: 'Antes', labels: ['Catálogo vía gateway', 'Catálogo directo', 'Login vía gateway'], values: [3466, 16, 4056] },
  { name: 'Después', labels: ['Catálogo vía gateway', 'Catálogo directo', 'Login vía gateway'], values: [30, 15, 137] },
], {
  x: 4.9, y: 1.4, w: 7.8, h: 5.3, barDir: 'bar', chartColors: [THEME.colors.accent1, THEME.colors.dk2],
  showTitle: true, title: 'Latencia mediana (ms, escala logarítmica) — misma carga', titleFontSize: 14, titleColor: THEME.colors.dk2, titleFontFace: '+mn-lt',
  showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 12, dataLabelColor: THEME.colors.dk1, dataLabelFontFace: '+mn-lt', dataLabelFormatCode: '#,##0',
  valAxisLogScaleBase: 10, valAxisMinVal: 1, valAxisMaxVal: 100000, valAxisLabelFontSize: 11, catAxisLabelFontSize: 13, catAxisLabelColor: '5F6B70', valAxisLabelColor: '5F6B70',
  catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', valGridLine: { color: 'E3E6E4', size: 0.75 }, catGridLine: { style: 'none' },
  showLegend: true, legendPos: 't', legendFontSize: 12, legendFontFace: '+mn-lt', legendColor: '5F6B70', catAxisOrientation: 'maxMin', barGapWidthPct: 50,
  objectName: 'graficaRendimiento',
})
notes(s, 'Medimos con k6 en las mismas condiciones que la práctica anterior. Las causas eran bcrypt en JavaScript puro y un proxy sin keep-alive. En la prueba de estrés, el throughput creció linealmente hasta 63 compras por segundo con p95 estable de unos 600 milisegundos, limitado por la pasarela simulada.')

// ═══ 10. Seguridad ════════════════════════════════════════════════════════════
s = content('Seguridad: los 6 hallazgos críticos y altos, cerrados', 'Calidad')
const seg = [
  ['6/6', 'críticos y altos corregidos\n(precio manipulado, auto-admin, bypass de rol…)', C.accent1],
  ['0', 'fallos en OWASP ZAP\n(120 reglas activas sobre la API)', C.text2],
  ['0', 'vulnerabilidades en dependencias\nde producción (antes 3)', C.accent2],
]
seg.forEach(([b, t, c], i) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6 + i * 4.14, y: 1.45, w: 3.85, h: 2.4, rectRadius: 0.12, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `seg${i}` })
  s.addText([{ text: b, options: { fontSize: 54, bold: true, color: c, breakLine: true } }, { text: t, options: { fontSize: 14, color: C.text1 } }], { x: 0.85 + i * 4.14, y: 1.6, w: 3.35, h: 2.1, valign: 'top', isTextBox: true, margin: 0 })
})
s.addTable([
  [{ text: 'Control', options: { bold: true, color: 'FFFFFF', fill: { color: THEME.colors.dk2 } } }, { text: 'OWASP', options: { bold: true, color: 'FFFFFF', fill: { color: THEME.colors.dk2 } } }, { text: 'Evidencia', options: { bold: true, color: 'FFFFFF', fill: { color: THEME.colors.dk2 } } }],
  ['JWT validado en cada servicio + red interna', 'A01', 'Llamar directo a un servicio → 401'],
  ['Precios solo desde el catálogo', 'A04', 'Precio $0,01 enviado → se cobra $249'],
  ['ORM parametrizado + validación de entradas', 'A03', "' OR '1'='1 sin efecto; ZAP limpio"],
  ['Límite de 10 intentos por IP + cuenta', 'A07', 'Fuerza bruta bloqueada con 429'],
], { x: 0.6, y: 4.2, w: 12.1, colW: [5.2, 1.3, 5.6], fontSize: 14, color: THEME.colors.dk1, border: { type: 'solid', color: 'D5D9D5', pt: 0.75 }, rowH: 0.42, objectName: 'tablaSeguridad' })
notes(s, 'Todos los hallazgos críticos y altos de la auditoría anterior están corregidos y tienen una prueba automática que impide que vuelvan. Riesgo residual documentado: el token en localStorage, mitigado con una CSP estricta.')

// ═══ 11. Usabilidad ═══════════════════════════════════════════════════════════
s = content('Usabilidad: lo que encontramos y corregimos', 'Calidad')
s.addImage({ path: img('docs/capturas/09-chatbot-movil.png'), x: 0.7, y: 1.35, w: 2.55, h: 5.2, altText: 'NEXI a pantalla completa en un celular', objectName: 'capturaMovil' })
const usab = [
  ['4', 'En el celular la barra superior desbordaba y el chat no respondía', 'Barra responsive (detectado por la prueba E2E)'],
  ['3', 'El registro pedía 6 caracteres y el backend exige 8', 'Regla visible y validada en el formulario'],
  ['3', '«¿La olvidaste?» no hacía nada', 'Indica cómo recuperar la contraseña'],
  ['3', 'Sesión expirada dejaba la app inconsistente', 'Cierre de sesión automático'],
]
s.addText('Severidad (escala de Nielsen 0–4)', { x: 3.75, y: 1.3, w: 8, h: 0.4, fontSize: 14, color: '5F6B70', isTextBox: true, margin: 0 })
usab.forEach(([sev, p, f], i) => {
  const y = 1.8 + i * 1.15
  circle(s, 3.75, y, 0.6, sev, sev === '4' ? C.accent6 : C.accent1, 18, `sev${i}`)
  s.addText([{ text: p, options: { bold: true, fontSize: 15, color: C.text2, breakLine: true } }, { text: '✓ ' + f, options: { fontSize: 14, color: C.accent2 } }], { x: 4.55, y: y - 0.05, w: 8.2, h: 1.0, valign: 'top', isTextBox: true, margin: 0 })
})
s.addText('Siguiente paso: prueba con 5 usuarios reales y cuestionario SUS (protocolo listo en el informe)', { x: 3.75, y: 6.45, w: 9, h: 0.45, fontSize: 14, italic: true, color: C.accent6, isTextBox: true, margin: 0 })
notes(s, 'La evaluación heurística y las pruebas E2E encontraron problemas reales. El más grave, de severidad 4, solo se veía en celulares. Dejamos listo el protocolo de prueba con usuarios y el cuestionario SUS.')

// ═══ 12. Despliegue y pruebas ═════════════════════════════════════════════════
pres.addSection({ title: 'Despliegue' })
s = content('Fase 5: un comando y 76 pruebas', 'Despliegue')
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 1.45, w: 5.6, h: 1.1, rectRadius: 0.1, fill: { color: C.text2 }, line: { type: 'none' }, objectName: 'comando' })
s.addText('docker compose up -d --build', { x: 0.85, y: 1.45, w: 5.2, h: 1.1, fontFace: 'Courier New', fontSize: 22, bold: true, color: C.background1, valign: 'middle', isTextBox: true, margin: 0 })
s.addText([
  { text: '12 contenedores con healthchecks', options: { bullet: true, breakLine: true } },
  { text: 'Solo la tienda (8080) y el gateway (8000) expuestos', options: { bullet: true, breakLine: true } },
  { text: 'Escalado horizontal: --scale catalog-service=3', options: { bullet: true, breakLine: true } },
  { text: 'Datos persistentes en volúmenes', options: { bullet: true } },
], { x: 0.6, y: 2.85, w: 5.6, h: 2.6, fontSize: 16, color: C.text1, paraSpaceAfter: 8, isTextBox: true })
const piramide = [['9', 'E2E (Playwright)', 3.2, C.accent1], ['34', 'Integración (API)', 4.8, C.text2], ['33', 'Unitarias (NLP)', 6.4, C.accent2]]
piramide.forEach(([n, t, w, c], i) => {
  const x = 9.7 - w / 2
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.45 + i * 1.35, w, h: 1.15, rectRadius: 0.1, fill: { color: c }, line: { type: 'none' }, objectName: `nivel${i}` })
  s.addText([{ text: n + '  ', options: { fontSize: 30, bold: true } }, { text: t, options: { fontSize: 16 } }], { x, y: 1.45 + i * 1.35, w, h: 1.15, align: 'center', valign: 'middle', color: C.background1, isTextBox: true, margin: 0 })
})
s.addText('+ pruebas no funcionales: 6 escenarios k6 y 2 escaneos OWASP ZAP', { x: 6.5, y: 5.6, w: 6.3, h: 0.5, fontSize: 14, italic: true, color: '5F6B70', align: 'center', isTextBox: true, margin: 0 })
notes(s, 'Toda la solución se levanta con un solo comando. La suite de aceptación recorre los flujos del usuario en escritorio y celular, y las pruebas de integración incluyen regresiones de seguridad.')

// ═══ 13. Demo ═════════════════════════════════════════════════════════════════
s = content('Demostración en vivo', 'Despliegue')
const demo = [
  'Iniciar sesión como jd@nexo.com y buscar «watch»',
  'Preguntarle a NEXI «¿cuánto cuesta el orbit watch?» y agregarlo desde el chat',
  'Pagar con PSE y mostrar el correo en la bandeja de Mailpit',
  'Preguntar «¿dónde está mi pedido?» y ver el pedido nuevo',
  'Mostrar Swagger (:8000/api-docs) y la cola en RabbitMQ (:15672)',
  'Entrar como admin y cambiar un precio en vivo',
]
demo.forEach((d, i) => {
  const col = i < 3 ? 0 : 1, row = i % 3
  circle(s, 0.6 + col * 6.2, 1.6 + row * 1.6, 0.75, String(i + 1), col ? C.text2 : C.accent1, 22, `demo${i}`)
  s.addText(d, { x: 1.55 + col * 6.2, y: 1.55 + row * 1.6, w: 4.95, h: 0.85, fontSize: 17, color: C.text1, valign: 'middle', isTextBox: true, margin: 0 })
})
notes(s, 'Guion de 5 minutos. Antes de la defensa: docker compose up -d y verificar con docker compose ps que todo esté healthy. Usuarios: jd@nexo.com y admin@nexo.com, contraseña password123.')

// ═══ 14. Conclusiones ═════════════════════════════════════════════════════════
pres.addSection({ title: 'Cierre' })
s = pres.addSlide({ masterName: 'PORTADA', sectionTitle: 'Cierre' })
s.addText('Conclusiones', { placeholder: 'title' })
s.addText([
  { text: 'Un sistema distribuido real: 8 servicios, Saga y eventos, sin perder consistencia', options: { bullet: true, breakLine: true } },
  { text: 'Calidad medida, no supuesta: ×115 en latencia, ZAP limpio, 76 pruebas en verde', options: { bullet: true, breakLine: true } },
  { text: 'IA útil y honesta: NEXI consulta datos reales y no adivina cuando duda', options: { bullet: true, breakLine: true } },
  { text: 'Próximos pasos: cookie HttpOnly, TLS, Redis compartido y prueba SUS con usuarios', options: { bullet: true } },
], { x: 0.8, y: 3.4, w: 11.5, h: 2.8, fontSize: 20, color: C.background1, paraSpaceAfter: 10, isTextBox: true })
s.addText('¿Preguntas?', { x: 0.8, y: 6.5, w: 6, h: 0.6, fontSize: 26, bold: true, color: C.accent1, isTextBox: true, margin: 0 })
notes(s, 'Cerramos con lo aprendido: la arquitectura distribuida exige diseñar la consistencia y la seguridad desde el principio, y la calidad solo se demuestra midiendo.')

pres.writeFile({ fileName: OUT }).then(async () => {
  await applyTheme(OUT, THEME)
  console.log('✓', path.basename(OUT))
})
