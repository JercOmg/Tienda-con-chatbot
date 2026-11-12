// ─── Suite de aceptación End-to-End — NEXO MARKET ─────────────────────────────
// Recorre los flujos del usuario sobre la plataforma desplegada con Docker.
// Las capturas `docs/capturas/*.png` alimentan el manual de usuario.
const { test, expect } = require('@playwright/test')
const path = require('path')

const CAPTURAS = path.join(__dirname, '..', '..', 'docs', 'capturas')
const shot = (page, nombre) => page.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`) })

async function login(page, correo = 'jd@nexo.com', password = 'password123') {
  await page.goto('/login')
  await page.getByLabel('Correo electrónico').fill(correo)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: /Entrar a la plataforma/ }).click()
  await expect(page.getByRole('region', { name: 'Catálogo de productos' })).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/login')
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
})

test.describe('CA-01 Autenticación', () => {
  test('credenciales inválidas muestran un error claro', async ({ page }) => {
    await page.goto('/login')
    await shot(page, '01-login')
    await page.getByLabel('Correo electrónico').fill('jd@nexo.com')
    await page.getByLabel('Contraseña').fill('incorrecta1')
    await page.getByRole('button', { name: /Entrar a la plataforma/ }).click()
    await expect(page.getByRole('alert')).toContainText('Credenciales incorrectas')
  })

  test('inicio de sesión exitoso lleva al catálogo y cierre de sesión vuelve al login', async ({ page }) => {
    await login(page)
    await expect(page.locator('.product-card').first()).toBeVisible()
    await shot(page, '02-catalogo')
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page.getByRole('heading', { name: 'Entra a tu cuenta' })).toBeVisible()
  })
})

test.describe('CA-02 Catálogo', () => {
  test('busca un producto y abre su detalle', async ({ page }) => {
    await login(page)
    await page.getByLabel('Buscar').fill('watch')
    await expect(page.getByRole('button', { name: 'Ver Orbit Watch S2' })).toBeVisible()
    await page.getByRole('button', { name: 'Ver Orbit Watch S2' }).click()
    await expect(page.getByRole('heading', { name: 'Orbit Watch S2' })).toBeVisible()
    await expect(page.getByText('$249.00').first()).toBeVisible()
    await shot(page, '03-detalle-producto')
  })
})

test.describe('CA-03 Compra completa (Saga)', () => {
  test('agrega al carrito, paga y ve el pedido en el historial', async ({ page }) => {
    await login(page)
    await page.getByRole('button', { name: 'Añadir Aurora Headphones al carrito' }).click()
    await page.getByRole('button', { name: 'Carrito de compras' }).click()
    await expect(page.getByText('Aurora Headphones').last()).toBeVisible()
    await shot(page, '04-carrito')
    await page.getByRole('button', { name: /Proceder al pago/ }).click()
    await page.getByLabel('Dirección').fill('Carrera 15 # 85-30, Apto 402')
    await page.getByLabel('Ciudad').fill('Bogotá')
    await page.getByLabel('Código postal').fill('110221')
    await page.getByLabel('Método de pago').selectOption('TARJETA_DEBITO')
    await shot(page, '05-checkout')
    await page.getByRole('button', { name: /Confirmar pedido/ }).click()
    await expect(page.getByRole('heading', { name: '¡Gracias por tu compra!' })).toBeVisible({ timeout: 15_000 })
    const idOrden = await page.locator('.success-order-card strong').first().innerText()
    expect(idOrden).toMatch(/^NX-\d{4}-\d{4}$/)
    await shot(page, '06-compra-exitosa')
    await page.getByRole('button', { name: /Ver mis pedidos/ }).click()
    await expect(page.getByRole('heading', { name: /Mis pedidos/ })).toBeVisible()
    await expect(page.getByText(idOrden).first()).toBeVisible()
    await shot(page, '07-mis-pedidos')
  })
})

test.describe('CA-04 Asistente virtual NEXI', () => {
  test('responde precios con tarjetas accionables y consulta pedidos', async ({ page }) => {
    await login(page)
    await page.getByRole('button', { name: 'Abrir asistente virtual NEXI' }).click()
    const panel = page.getByRole('dialog', { name: 'Asistente virtual NEXI' })
    await expect(panel).toBeVisible()
    await panel.getByLabel('Escribe tu mensaje').fill('cuánto cuesta el orbit watch?')
    await panel.getByLabel('Enviar mensaje').click()
    await expect(panel.locator('.nexi-msg.bot').last()).toContainText('$249.00')
    await panel.getByRole('button', { name: 'Agregar Orbit Watch S2 al carrito' }).click()
    await expect(page.locator('.cart-count')).toHaveText('1')

    await panel.getByLabel('Escribe tu mensaje').fill('dónde está mi pedido NX-2048')
    await panel.getByLabel('Enviar mensaje').click()
    await expect(panel.locator('.nexi-msg.bot').last()).toContainText(/en camino/i)
    await shot(page, '08-chatbot')

    // Sugerencia rápida (quick reply)
    await panel.getByRole('button', { name: 'Política de devoluciones' }).click()
    await expect(panel.locator('.nexi-msg.bot').last()).toContainText('30 días')
  })

  test('la conversación sobrevive a la navegación entre páginas', async ({ page }) => {
    await login(page)
    await page.getByRole('button', { name: 'Abrir asistente virtual NEXI' }).click()
    const panel = page.getByRole('dialog', { name: 'Asistente virtual NEXI' })
    await panel.getByLabel('Escribe tu mensaje').fill('hola')
    await panel.getByLabel('Enviar mensaje').click()
    await expect(panel.locator('.nexi-msg.bot')).toHaveCount(2)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Pedidos' }).click()
    await page.getByRole('button', { name: 'Abrir asistente virtual NEXI' }).click()
    await expect(page.getByRole('dialog', { name: 'Asistente virtual NEXI' }).locator('.nexi-msg.usuario')).toContainText('hola')
  })

  test('@mobile el chat ocupa la pantalla completa en celulares', async ({ page }) => {
    await login(page)
    await page.getByRole('button', { name: 'Abrir asistente virtual NEXI' }).click()
    const box = await page.getByRole('dialog', { name: 'Asistente virtual NEXI' }).boundingBox()
    const vp = page.viewportSize()
    expect(Math.round(box.width)).toBe(vp.width)
    await shot(page, '09-chatbot-movil')
  })
})

test.describe('CA-05 Control de acceso por rol', () => {
  test('el cliente no ve el panel de administración', async ({ page }) => {
    await login(page)
    await expect(page.getByRole('button', { name: /Admin/ })).toHaveCount(0)
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Administración del Catálogo' })).toHaveCount(0)
  })

  test('el administrador gestiona el catálogo', async ({ page }) => {
    await login(page, 'admin@nexo.com')
    await page.getByRole('button', { name: /Admin/ }).click()
    await expect(page.getByRole('heading', { name: 'Administración del Catálogo' })).toBeVisible()
    await expect(page.getByText('Aurora Headphones').first()).toBeVisible()
    await shot(page, '10-admin')
  })
})
