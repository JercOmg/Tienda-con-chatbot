# Backend - Plataforma NEXO MARKET (Microservicios Node.js)

Este directorio contiene la capa de backend distribuida de la plataforma de comercio electrónico, compuesta por **6 microservicios independientes** y un **API Gateway** central.

---

## Arquitectura de Microservicios

| Servicio | Puerto | Responsabilidad |
|---|---|---|
| `api-gateway` | **8000** | Proxy inverso, validación de JWT, rate limiting y CORS |
| `auth-service` | **8001** | Registro, login y emisión de tokens JWT con bcrypt |
| `customer-service` | **8002** | Perfiles de cliente y direcciones de envío |
| `catalog-service` | **8003** | Catálogo de productos, categorías y control de stock |
| `order-service` | **8004** | Orquestador del Checkout (Patrón Saga) |
| `payment-service` | **8005** | Simulación de pasarela de pago |
| `notification-service` | **8006** | Notificaciones asíncronas de confirmación de compra |

---

## Instalación y Ejecución

### Paso 1: Configurar la Base de Datos
Editar el archivo [`.env`](file:///c:/Users/juan1/OneDrive/Escritorio/Nueva%20carpeta/backend/.env) con tu contraseña de PostgreSQL local:
```
DB_PASSWORD=TU_CONTRASEÑA_AQUI
```

### Paso 2: Instalar dependencias de todos los microservicios (una sola vez)
Abre una terminal en la carpeta `backend/` y ejecuta:
```powershell
npm install
npm run install:all
```

### Paso 3: Levantar TODOS los microservicios con un solo comando
```powershell
npm run dev
```

Esto levanta los 7 servicios simultáneamente con `concurrently`.

---

## Flujo del Checkout (Patrón Saga)

```
Cliente → API Gateway (8000)
  → [1] catalog-service: Reservar stock atómico (FOR UPDATE)
  → [2] order-service: Crear orden en estado PENDIENTE
  → [3] payment-service: Procesar cobro (síncrono)
      ✅ Aprobado → Actualizar orden a PAGADA
      ❌ Rechazado → Rollback: liberar stock + cancelar orden (compensación)
  → [4] notification-service: Enviar email de confirmación (asíncrono, no bloqueante)
```

---

## Endpoints Principales (via API Gateway :8000)

### Auth
- `POST /api/auth/register` — Registro de usuario
- `POST /api/auth/login` — Login (devuelve JWT)
- `GET /api/auth/verify` — Verificar token

### Catálogo
- `GET /api/catalog/products` — Listar todos los productos
- `GET /api/catalog/products/:id` — Detalle de un producto
- `GET /api/catalog/categories` — Listar categorías

### Pedidos (requiere JWT)
- `POST /api/orders/checkout` — Realizar compra completa
- `GET /api/orders` — Historial de pedidos del cliente
- `GET /api/orders/:id` — Detalle de un pedido

### Clientes (requiere JWT)
- `GET /api/customers/profile` — Ver perfil
- `POST /api/customers/profile` — Crear/actualizar perfil
- `GET /api/customers/addresses` — Ver direcciones
- `POST /api/customers/addresses` — Agregar dirección
