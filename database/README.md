# Persistencia de Datos - Plataforma NEXO Market (PostgreSQL Local)

Este directorio contiene los scripts SQL para inicializar tu base de datos local en **PostgreSQL**, aplicando el patrón arquitectónico **Database per Service** mediante aislamiento de esquemas (`schemas`).

---

## Esquemas del Sistema

| Microservicio | Esquema | Tablas Principales |
|---|---|---|
| **Servicio de Autenticación** | `auth` | `usuarios`, `refresh_tokens` |
| **Servicio de Clientes** | `customers` | `clientes`, `direcciones` |
| **Servicio de Catálogo / Stock** | `catalog` | `categorias`, `productos` |
| **Servicio de Pedidos** | `orders` | `ordenes`, `orden_detalles` |
| **Servicio de Pagos** | `payments` | `transacciones` |
| **Servicio de Notificaciones** | `notifications` | `notificaciones` |

---

## Cómo Ejecutar los Scripts en tu PostgreSQL Local

### Opción 1: Desde pgAdmin (Recomendada)
1. Abre **pgAdmin 4**.
2. Conéctate a tu servidor local.
3. En el panel izquierdo, haz clic derecho en **Databases** -> **Create** -> **Database...**
4. Nómbrala: `nexo_ecommerce` y haz clic en **Save**.
5. Haz clic derecho sobre la base de datos `nexo_ecommerce` y selecciona **Query Tool**.
6. Abre y ejecuta los archivos en este orden:
   - Primero ejecuta todo el contenido de: [01_init_schemas_and_tables.sql](file:///c:/Users/juan1/OneDrive/Escritorio/Nueva%20carpeta/database/01_init_schemas_and_tables.sql) (crea los esquemas y tablas).
   - Luego ejecuta todo el contenido de: [02_seed_data.sql](file:///c:/Users/juan1/OneDrive/Escritorio/Nueva%20carpeta/database/02_seed_data.sql) (inserta los datos iniciales).

---

### Opción 2: Desde la Terminal (psql)
Abre tu consola (PowerShell o CMD) y ejecuta:

```powershell
# 1. Crear la base de datos
psql -U postgres -c "CREATE DATABASE nexo_ecommerce;"

# 2. Ejecutar los scripts dentro de nexo_ecommerce
psql -U postgres -d nexo_ecommerce -f "c:\Users\juan1\OneDrive\Escritorio\Nueva carpeta\database\01_init_schemas_and_tables.sql"
psql -U postgres -d nexo_ecommerce -f "c:\Users\juan1\OneDrive\Escritorio\Nueva carpeta\database\02_seed_data.sql"
```

---

## Usuarios de Prueba Disponibles

Contraseña para todos: `password123`

- **Administrador:** `admin@nexo.com` (Rol: `ADMIN`)
- **Cliente Demo (JD en la App):** `jd@nexo.com` (Rol: `CLIENTE`)
- **Cliente 2:** `maria.lopez@example.com` (Rol: `CLIENTE`)
