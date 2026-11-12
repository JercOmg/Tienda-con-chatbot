# Práctica: Estrategias de validación y pruebas — NEXO MARKET

**Aplicación evaluada ("X"):** NEXO MARKET (microservicios: Gateway, Auth, Clientes, Catálogo, Pedidos, Pagos, Notificaciones; frontend React + Vite).
**Entorno de ejecución:** Ubuntu 22.04 (VM del equipo), Node 22, PostgreSQL 16 embebido (vía `pgserver`, sin privilegios de root), autocannon como sustituto de k6 (k6 no estaba instalado y no hay root para instalarlo), pruebas de seguridad dirigidas con scripts (OWASP ZAP no se pudo ejecutar, ver sección 2.3).
**Copia de trabajo:** los servicios se ejecutaron sobre una copia en `~/nexo-tools/app` para no generar archivos en la carpeta del proyecto. Los cambios de código sí se aplicaron en la carpeta original.

---

## Resumen ejecutivo

| Dimensión | Resultado |
|---|---|
| Funcional (suite del proyecto `test-backend.js`) | ✅ 7/7 health checks, catálogo, registro, login, perfil y checkout Saga pasan. |
| Rendimiento | ⚠️ Catálogo: 2 945 req/s directo, pero solo 970 req/s y p50 de 3,5 s por el gateway. Login: 14,6 req/s; con bcrypt nativo, 35,7 req/s. |
| Usabilidad | ⏳ No ejecutada: requiere evaluadores humanos y sesiones con la interfaz. Plan y tareas listos. |
| Seguridad | ❌ 3 críticos y 4 altos confirmados con pruebas. 4 críticos/altos corregidos en el código. 3 abiertos (ver tabla). |

---

## Fase 1: Preparación

### Paso 1.1: Despliegue local (ejecutado)
1. PostgreSQL local con las credenciales de `backend/.env`.
2. Scripts `database/01_init_schemas_and_tables.sql` y `02_seed_data.sql`. La extensión `pgcrypto` no estaba disponible en la instalación embebida; el esquema solo la usa para `gen_random_uuid()`, que PostgreSQL trae integrado, así que no afectó nada.
3. Servicios levantados: Gateway `8000`, Auth `8001`, Clientes `8002`, Catálogo `8003`, Pedidos `8004`, Pagos `8005`, Notificaciones `8006`.
4. Datos: el seed trae 6 productos y 3 usuarios. **La práctica pide al menos 50 productos para que la carga tenga sentido; no se cumplió.** Se recomienda ampliarlo antes de la siguiente medición.

### Paso 1.2: Inventario de rutas y flujos

**Flujo principal:** Login → Catálogo → Detalle → Carrito → Checkout (Saga) → Pago → Notificación → Historial de pedidos.

| Endpoint | Servicio | Acceso por el Gateway | Criticidad |
|---|---|---|---|
| `POST /api/auth/login` | Auth | Público | Credenciales; bcrypt es costoso en CPU |
| `POST /api/auth/register` | Auth | Público | Creación de cuentas |
| `GET /api/catalog/products` | Catálogo | Público | Endpoint más consultado |
| `POST /api/catalog/reserve-stock` / `release-stock` | Catálogo | Público (**corregido**, ver S2) | Modifica inventario |
| `POST /api/orders/checkout` | Pedidos | JWT | Saga: reserva → orden → pago |
| `POST /api/payments/process` | Pagos | JWT (**corregido**, ver S3) | Procesa el cobro |
| `GET /api/orders` | Pedidos | JWT | Historial del cliente |

---

## Fase 2: Pruebas no funcionales

### Módulo 1: Rendimiento (ejecutado)

**Condiciones:** 50 conexiones (catálogo) o 10 conexiones (login), 15 s por prueba. Para medir sin el límite de 200 peticiones por IP del gateway, **en la copia de prueba se subió ese límite a 100 000**. El límite original se verificó aparte (ver S7).

| Escenario | Req/s | Latencia p50 | Latencia p99 | Errores |
|---|---|---|---|---|
| Catálogo **vía gateway** | 970 | **3 466 ms** | 6 716 ms | 0 |
| Catálogo **directo** (servicio 8003) | 2 945 | **16 ms** | 28 ms | 0 |
| Login vía gateway, bcryptjs (antes) | 14,6 | 4 056 ms | 7 729 ms | 0 |
| Login vía gateway, bcrypt nativo (después) | 35,7 | 3 798 ms | — | 0 |
| Login **directo** a Auth 8001, bcrypt nativo | 37,4 | **263 ms** | 314 ms (p97,5) | 0 |

**Hallazgos de rendimiento:**
- **P1 (Crítico para login): bcryptjs es JavaScript puro** y bloquea el hilo principal de Node durante cada hash. Es el cuello de botella del login: ~15 req/s. Con el paquete nativo `bcrypt` (que usa C++) sube a ~37 req/s, y la latencia directa baja a 263 ms. **Corregido** en `auth-service` (ver Fase 3).
- **P2 (Alto, abierto): el gateway degrada la latencia.** El catálogo directo responde en 16 ms, pero por el gateway, con la misma carga, el p50 sube a 3,5 s y el throughput cae a un tercio. Aún no se identificó la causa exacta; la sospecha es el costo del proxy bajo concurrencia (agentes HTTP sin *keep-alive* y el logging de `morgan` en modo `dev`). **Pendiente de diagnóstico.**
- **P3 (Medio): límite global del gateway** de 200 peticiones / 15 min por IP. Una prueba de carga real y una campaña de compras de un mismo cliente detrás de una red NAT se bloquean con `429`. Es una protección válida, pero debe configurarse por entorno.
- **Nota de ingeniería:** el catálogo sin índice sobre `nombre`/`descripcion` con `ILIKE` no se midió a fondo; con 6 productos no es representativo. Con 50 o más productos hay que volver a medir.

### Módulo 2: Usabilidad (no ejecutado)

No se puede ejecutar sin evaluadores humanos. El plan queda listo:

**Tareas para los evaluadores** (cronometrar y anotar si completan sin ayuda):
1. Iniciar sesión con `jd@nexo.com` / `password123`.
2. Buscar un producto por nombre y abrir su detalle.
3. Agregar dos productos al carrito y cambiar la cantidad de uno.
4. Completar el checkout con una dirección.
5. Consultar el pedido recién creado en "Mis pedidos".
6. (Solo `admin@nexo.com`) Crear, editar y eliminar un producto.

**Puntos a verificar en pantalla** (inspección heurística a partir del código):
- *Visibilidad del estado:* el checkout debe mostrar progreso y errores de stock (el backend devuelve "Stock insuficiente…").
- *Control del usuario:* la pestaña "⚙️ Admin" solo se muestra si `user.rol === 'ADMIN'` (`App.jsx`). Ojo: esto es solo visual; la protección real está en el backend (ver S10 corregido).
- *Consistencia:* el carrito vive en `localStorage` (`AuthContext.jsx`); verificar que sobrevive a recargas.

**Escala SUS:** 10 ítems, escala 1–5, a cada evaluador al terminar. Promedio de referencia: 68.

### Módulo 3: Seguridad (ejecutado con pruebas dirigidas)

#### 2.3.1 Mapeo
Se mapearon los endpoints de la tabla del Paso 1.2 con el gateway y con los puertos directos de cada microservicio.

#### 2.3.2 Pruebas ejecutadas
Scripts: `security-tests.js` y `checks.js`, en `~/nexo-tools`. Resultados **antes** y **después** de las correcciones:

| ID | Severidad | Hallazgo | Prueba | Antes | Después |
|---|---|---|---|---|---|
| **S1** | Crítico | Auto-registro como `ADMIN` enviando `rol` en el cuerpo | `POST /api/auth/register` con `"rol":"ADMIN"` | Se aceptaba (el código tomaba `rol` de `req.body`) | ✅ Se asigna `CLIENTE` |
| **S10** | **Crítico** | **Manipulación de precio en el checkout**: el total se calcula con `precio_unitario` enviado por el cliente | Comprar `orbit-watch` (precio real $249,00) enviando `precio_unitario: 0.01` | Orden creada con total **$10,00** | ✅ Total **$249,00** (precio tomado del catálogo) |
| **S11** | **Crítico** | **Bypass de rol admin por cabecera**: `requireAdmin` aceptaba `x-user-role: ADMIN` sin validar el token | `GET /api/catalog/admin/products` anónimo con esa cabecera | **200**, 6 filas expuestas (vía gateway y directo) | ✅ **403** |
| **S2** | Alto | Inventario modificable sin autenticación (`reserve-stock`, `release-stock`) | Reservar 5 unidades sin token; luego inflar el stock con `release-stock` | 200. Stock 43 → 38; release de 1000 → **1043** | ✅ **403** por el gateway. El puerto directo 8003 sigue abierto (ver S4). |
| **S3** | Alto | `/api/payments/process` acepta `monto` del cuerpo | Pago de `0.01` para una orden inexistente con token válido | 200 y el monto quedó registrado en `payments.transacciones` | ✅ **403** por el gateway. El puerto directo 8005 sigue abierto (ver S4). |
| **S4** | Alto | Los microservicios confían en la cabecera `x-user-id` del gateway y no validan JWT | `GET http://localhost:8004/api/orders` sin token, con `x-user-id` de un cliente | **200**, devuelve la orden completa de jd (dirección, total, productos). Por el gateway sin token: 401. | ❌ **Abierto** (ver Fase 3) |
| **S7** | Medio | Sin protección específica contra fuerza bruta | 215 intentos de login con clave incorrecta | 174 × 401 y 41 × 429. El límite de 200 se activa, pero es por IP y no por cuenta | ⚠️ Parcial |
| **S12** | Medio | Enumeración de usuarios por el registro | Registrar un correo ya existente | `409 "El correo ya está registrado."` (el login no revela existencia: ✅) | ❌ Abierto |
| **S6** | Medio | CORS abierto en los servicios internos | `Origin: https://evil.example` a `:8003` | `Access-Control-Allow-Origin: *` (el gateway sí restringe a `localhost:5173` ✅) | ❌ Abierto |
| **S13** | Medio | Sin cabeceras de seguridad | Revisar respuesta del gateway | Sin CSP, HSTS ni `X-Frame-Options`; `X-Powered-By: Express` expuesto | ❌ Abierto |
| **S5** | Medio | Contraseña de BD por defecto en código | Revisión de `*/src/db.js` | `'postgrespassword'` como valor de respaldo | ❌ Abierto |
| **S8** | Medio | JWT en `localStorage` | Revisión de `api.js` | Un XSS puede robar el token | ❌ Abierto (revisión de código, no probado con XSS real) |
| **S9** | Bajo | `fix-passwords.js` con la contraseña de prueba en la raíz del repositorio | Revisión de archivos | Presente | ❌ Abierto |

**Controles que funcionan (pruebas negativas):**
- Forja de JWT con `alg: none` y rol `ADMIN`: **rechazada** (401).
- Inyección SQL en `busqueda` y `categoria` (`' OR '1'='1`): **sin efecto** (las consultas están parametrizadas).
- Login con usuario inexistente o clave incorrecta: **mismo mensaje** ("Credenciales incorrectas.").
- Sin token en ruta protegida: **401**.
- Error de JSON mal formado: **400**, sin pila de llamadas expuesta en el mensaje.

#### 2.3.3 Clasificación final
- **Críticos:** S1 ✅, S10 ✅, S11 ✅.
- **Altos:** S2 ✅ (en gateway), S3 ✅ (en gateway), S4 ❌.
- **Medios:** S5 ❌, S6 ❌, S7 ⚠️, S8 ❌, S12 ❌, S13 ❌.
- **Bajo:** S9 ❌.

**Herramienta de escaneo automatizado (OWASP ZAP): no ejecutada.** ZAP necesita Docker o una instalación con permisos de administrador, y un escaneo activo largo que no sobrevive entre las llamadas del entorno. Las pruebas anteriores cubren los vectores más importantes, pero **un escaneo con ZAP sigue pendiente** y es recomendable antes de entregar.

---

## Fase 3: Consolidación y corrección

### Paso 3.1: Matriz de calidad unificada

| Dimensión | Métrica | Resultado | Estado |
|---|---|---|---|
| Funcional | Suite `test-backend.js` | Todo pasa tras las correcciones | ✅ |
| Rendimiento | Login directo p50 | 263 ms con bcrypt nativo (antes 14,6 req/s) | ✅ mejorado |
| Rendimiento | Catálogo vía gateway | p50 3,5 s vs 16 ms directo | ❌ |
| Rendimiento | Límite del gateway | 200/15 min por IP | ⚠️ |
| Usabilidad | Finalización de tareas, SUS | No ejecutada | ⏳ |
| Seguridad | Críticos | 3 encontrados, 3 corregidos | ✅ |
| Seguridad | Altos | 3 encontrados, 2 mitigados en gateway, 1 abierto (S4) | ❌ |
| Seguridad | Medios / bajos | 6 abiertos, 1 parcial | ⚠️ |

**Diagnóstico cruzado:** la arquitectura de microservicios está bien separada, y el checkout con Saga y compensación de stock funciona de punta a punta. El problema de fondo es que **las reglas de negocio críticas (precio, rol, monto) se decidían con datos del cliente**, y la frontera de seguridad en el gateway dejó rutas internas expuestas. Los servicios internos aún confían en el gateway para autenticar, lo que se resuelve con aislamiento de red.

### Paso 3.2: Plan de acciones correctivas

| Prioridad | ID | Acción | Estado |
|---|---|---|---|
| 1 | S10 | Precio, nombre y categoría del checkout se toman del catálogo | ✅ Hecho |
| 2 | S11 | `requireAdmin` ya no acepta la cabecera `x-user-role` | ✅ Hecho |
| 3 | S1 | El registro fuerza `CLIENTE` | ✅ Hecho |
| 4 | S2, S3 | Gateway bloquea `reserve-stock`, `release-stock` y `payments/process` (order-service los llama directo, así que el checkout sigue funcionando) | ✅ Hecho |
| 5 | P1 | Login con `bcrypt` nativo en lugar de `bcryptjs` | ✅ Hecho (requiere `npm install` en `auth-service`) |
| 6 | S4 | Aislar los microservicios en red interna (que no sean accesibles desde el host) y validar un token interno entre servicios | ❌ Pendiente |
| 7 | P2 | Diagnosticar la latencia del gateway (agente con keep-alive, quitar `morgan` en producción) y volver a medir | ❌ Pendiente |
| 8 | S7 | Límite específico para `/api/auth/login` por cuenta + IP | ❌ Pendiente |
| 9 | S6, S13 | Restringir CORS en servicios internos; agregar `helmet` al gateway | ❌ Pendiente |
| 10 | S5, S9 | Quitar el valor por defecto de la contraseña y eliminar `fix-passwords.js` | ❌ Pendiente |
| 11 | S12 | Respuesta genérica en el registro (p. ej. "Si el correo es válido, recibirás instrucciones") | ❌ Pendiente |
| 12 | S8 | Mover el JWT a cookie `HttpOnly` | ❌ Pendiente |
| 13 | Usabilidad | Ejecutar las sesiones con evaluadores y corregir los 3 problemas más severos | ⏳ |

### Cambios aplicados al código

**`backend/order-service/src/routes/orders.js`** (S10): antes del cálculo del subtotal, se consulta el precio real de cada producto en el catálogo y se rechaza la compra si alguno no existe.

**`backend/catalog-service/src/routes/catalog.js`** (S11): se eliminó la línea `if (req.headers['x-user-role'] === 'ADMIN') return next()`, de modo que solo se valida el JWT.

**`backend/auth-service/src/routes/auth.js`** (S1, P1): el registro fuerza `'CLIENTE'`, y el módulo de hash cambió de `bcryptjs` a `bcrypt`.

**`backend/auth-service/package.json` y `package-lock.json`** (P1): dependencia `bcrypt@^6.0.0` en lugar de `bcryptjs`. Hay que ejecutar `npm install` dentro de `auth-service` en tu equipo.

**`backend/api-gateway/src/index.js`** (S2, S3): bloque previo a las rutas públicas que responde `403` a `reserve-stock`, `release-stock` y `payments/process` desde el exterior.

**Límite del gateway:** se conserva en 200 peticiones / 15 min en el proyecto. Solo se subió en la copia de prueba para medir rendimiento.

### Verificación posterior a las correcciones
- `test-backend.js`: todos los pasos ✅ (incluido el checkout Saga, con estado `PAGADA`).
- S1, S2, S3, S10, S11: confirmados corregidos con pruebas (ver tabla de seguridad).
- Login con contraseña existente: ✅ valida hashes previos (`$2a$`, compatibles entre `bcryptjs` y `bcrypt`).

### Cómo reproducir
```bash
cd backend && npm install          # y luego en auth-service: npm install
cd backend && npm run dev          # levantar servicios
cd backend && node test-backend.js # suite funcional
```
Los scripts de seguridad (`security-tests.js`, `checks.js`) están en la carpeta del proyecto. Requieren los servicios levantados en `localhost:8000`–`8006`.
