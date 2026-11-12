# 🚀 Guía de Inicio Rápido: NEXO MARKET

Esta guía contiene los comandos exactos para iniciar el **Backend** y el **Frontend**, así como los **usuarios registrados** listos para pruebas.

---

## 🔐 1. Usuarios Registrados para Pruebas

Todos los usuarios predeterminados comparten la misma contraseña inicial:

> **Contraseña para todos:** `password123`

| Nombre | Correo Electrónico | Rol | Notas |
|---|---|---|---|
| **Administrador** | `admin@nexo.com` | `ADMIN` | Acceso completo: Catálogo público, Pedidos y **Panel de Administración CRUD** |
| **John Doe** | `jd@nexo.com` | `CLIENTE` | Cuenta con historial de órdenes y dirección en Bogotá |
| **María López** | `maria.lopez@example.com` | `CLIENTE` | Cuenta con dirección en Medellín |

*(Inicia sesión con `admin@nexo.com` para ver la pestaña especial **"⚙️ Admin"** en la barra superior).*

---

## ⚙️ 2. Requisitos Previos
1. Tener el servicio de **PostgreSQL** encendido localmente (puerto `5432`).
2. Verificar que las credenciales en `backend/.env` coincidan con tu base de datos local.

---

## 🖥️ 3. Comandos para Iniciar el Sistema

Abre **dos terminales** independientes (PowerShell o CMD):

### 🟢 Terminal 1: Iniciar el Backend (Microservicios + API Gateway)
Desde la raíz del proyecto:
```bash
cd backend
npm run dev
```
> **¿Qué hace?** Levanta simultáneamente el API Gateway (puerto `8000`) y los 6 microservicios (puertos `8001` al `8006`) mediante `concurrently`.

---

### 🔵 Terminal 2: Iniciar el Frontend (React + Vite)
Desde la raíz del proyecto:
```bash
cd ecommerce-frontend
npm run dev
```
> **¿Qué hace?** Inicia el servidor de desarrollo de Vite en **`http://localhost:5173`**.

---

## 🧪 4. Ejecutar Pruebas Automatizadas del Backend
Si deseas validar que todos los microservicios, la base de datos y la transacción Saga de Checkout están al 100%:
```bash
cd backend
node test-backend.js
```

---

## 🌐 5. Puertos y Servicios Activos

| Componente | URL / Puerto | Descripción |
|---|---|---|
| **Frontend Web** | `http://localhost:5173` | Aplicación interactiva React |
| **API Gateway** | `http://localhost:8000` | Punto de entrada único para la API |
| **Auth Service** | `http://localhost:8001` | Autenticación y JWT |
| **Customer Service** | `http://localhost:8002` | Clientes y direcciones |
| **Catalog Service** | `http://localhost:8003` | Productos, stock y categorías |
| **Order Service** | `http://localhost:8004` | Órdenes y Checkout Saga |
| **Payment Service** | `http://localhost:8005` | Procesamiento de pagos |
| **Notification Service** | `http://localhost:8006` | Registro de notificaciones |
