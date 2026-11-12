-- =============================================================================
-- PROYECTO: Plataforma de Comercio Electrónico Distribuida (NEXO MARKET)
-- MATERIA: Arquitectura de Software y Sistemas Distribuidos
-- PATRÓN: Database per Service (Aislamiento Lógico mediante Schemas en PostgreSQL)
-- =============================================================================

-- gen_random_uuid() es nativo desde PostgreSQL 13 (no requiere pgcrypto)

-- =============================================================================
-- 1. ESQUEMA: auth (Servicio de Autenticación)
-- Responsabilidad: Credenciales de usuarios, roles, JWT y tokens de refresco
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.usuarios (
    id_usuario UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    correo VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(50) NOT NULL DEFAULT 'CLIENTE' CHECK (rol IN ('CLIENTE', 'ADMIN', 'VENDEDOR')),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS auth.refresh_tokens (
    id_token UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL REFERENCES auth.usuarios(id_usuario) ON DELETE CASCADE,
    token VARCHAR(500) NOT NULL UNIQUE,
    expira_en TIMESTAMP WITH TIME ZONE NOT NULL,
    revocado BOOLEAN NOT NULL DEFAULT FALSE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_usuarios_correo ON auth.usuarios(correo);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_usuario ON auth.refresh_tokens(id_usuario);

-- =============================================================================
-- 2. ESQUEMA: customers (Servicio de Clientes)
-- Responsabilidad: Perfil personal de clientes y direcciones de facturación/envío
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS customers;

CREATE TABLE IF NOT EXISTS customers.clientes (
    id_cliente UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID UNIQUE NOT NULL, -- Vínculo lógico con auth.usuarios
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    correo VARCHAR(150) UNIQUE NOT NULL,
    telefono VARCHAR(30),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS customers.direcciones (
    id_direccion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_cliente UUID NOT NULL REFERENCES customers.clientes(id_cliente) ON DELETE CASCADE,
    tipo VARCHAR(30) NOT NULL DEFAULT 'ENVIO' CHECK (tipo IN ('ENVIO', 'FACTURACION')),
    direccion_linea1 VARCHAR(255) NOT NULL,
    direccion_linea2 VARCHAR(255),
    ciudad VARCHAR(100) NOT NULL,
    departamento_estado VARCHAR(100) NOT NULL,
    codigo_postal VARCHAR(20),
    pais VARCHAR(100) NOT NULL DEFAULT 'Colombia',
    es_principal BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_clientes_id_usuario ON customers.clientes(id_usuario);
CREATE INDEX IF NOT EXISTS idx_direcciones_cliente ON customers.direcciones(id_cliente);

-- =============================================================================
-- 3. ESQUEMA: catalog (Servicio de Catálogo e Inventario)
-- Responsabilidad: Productos, categorías, precios y control concurrente de stock
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS catalog;

CREATE TABLE IF NOT EXISTS catalog.categorias (
    id_categoria SERIAL PRIMARY KEY,
    slug VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS catalog.productos (
    id_producto VARCHAR(100) PRIMARY KEY, -- Slug identificador: 'aurora-headphones', etc.
    sku VARCHAR(50) UNIQUE NOT NULL,
    id_categoria INT NOT NULL REFERENCES catalog.categorias(id_categoria),
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT NOT NULL,
    precio NUMERIC(12, 2) NOT NULL CHECK (precio >= 0),
    badge VARCHAR(50),
    accent VARCHAR(50) DEFAULT 'coral',
    stock_disponible INT NOT NULL DEFAULT 0 CHECK (stock_disponible >= 0),
    stock_reservado INT NOT NULL DEFAULT 0 CHECK (stock_reservado >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_productos_categoria ON catalog.productos(id_categoria);
CREATE INDEX IF NOT EXISTS idx_productos_sku ON catalog.productos(sku);

-- =============================================================================
-- 4. ESQUEMA: orders (Servicio de Pedidos / Órdenes)
-- Responsabilidad: Orquestación del checkout, estados de orden y detalles de compra
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS orders;

CREATE TABLE IF NOT EXISTS orders.ordenes (
    id_orden VARCHAR(50) PRIMARY KEY, -- Formato legible: 'NX-2048' o UUID
    id_cliente UUID NOT NULL,          -- Vínculo lógico con customers.clientes
    correo_cliente VARCHAR(150) NOT NULL,
    estado VARCHAR(50) NOT NULL DEFAULT 'PENDIENTE' 
        CHECK (estado IN ('PENDIENTE', 'PAGADA', 'EN_CAMINO', 'ENTREGADA', 'CANCELADA')),
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0),
    costo_envio NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (costo_envio >= 0),
    total NUMERIC(12, 2) NOT NULL CHECK (total >= 0),
    direccion_envio TEXT NOT NULL,
    metodo_pago VARCHAR(50) NOT NULL DEFAULT 'TARJETA_CREDITO',
    fecha_estimada_entrega VARCHAR(100),
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders.orden_detalles (
    id_detalle SERIAL PRIMARY KEY,
    id_orden VARCHAR(50) NOT NULL REFERENCES orders.ordenes(id_orden) ON DELETE CASCADE,
    id_producto VARCHAR(100) NOT NULL,
    nombre_producto VARCHAR(150) NOT NULL,
    categoria VARCHAR(100),
    accent VARCHAR(50),
    precio_unitario NUMERIC(12, 2) NOT NULL CHECK (precio_unitario >= 0),
    cantidad INT NOT NULL CHECK (cantidad > 0),
    subtotal NUMERIC(12, 2) NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_ordenes_cliente ON orders.ordenes(id_cliente);
CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON orders.ordenes(estado);
CREATE INDEX IF NOT EXISTS idx_detalles_orden ON orders.orden_detalles(id_orden);

-- =============================================================================
-- 5. ESQUEMA: payments (Servicio de Pagos)
-- Responsabilidad: Registro y confirmación de cobros con pasarelas externas
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS payments;

CREATE TABLE IF NOT EXISTS payments.transacciones (
    id_transaccion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_orden VARCHAR(50) NOT NULL,
    id_cliente UUID NOT NULL,
    monto NUMERIC(12, 2) NOT NULL CHECK (monto >= 0),
    moneda VARCHAR(10) NOT NULL DEFAULT 'USD',
    metodo_pago VARCHAR(50) NOT NULL,
    estado VARCHAR(50) NOT NULL CHECK (estado IN ('APROBADO', 'RECHAZADO', 'PENDIENTE')),
    referencia_pasarela VARCHAR(100) NOT NULL UNIQUE,
    codigo_autorizacion VARCHAR(50),
    mensaje_respuesta TEXT,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_transacciones_orden ON payments.transacciones(id_orden);
CREATE INDEX IF NOT EXISTS idx_transacciones_cliente ON payments.transacciones(id_cliente);

-- =============================================================================
-- 6. ESQUEMA: notifications (Servicio de Notificaciones Asíncronas)
-- Responsabilidad: Bitácora de correos y alertas enviados tras eventos de compra
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS notifications;

CREATE TABLE IF NOT EXISTS notifications.notificaciones (
    id_notificacion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_orden VARCHAR(50) NOT NULL,
    id_cliente UUID NOT NULL,
    canal VARCHAR(20) NOT NULL DEFAULT 'EMAIL' CHECK (canal IN ('EMAIL', 'SMS', 'PUSH')),
    destinatario VARCHAR(150) NOT NULL,
    asunto VARCHAR(255) NOT NULL,
    cuerpo_mensaje TEXT NOT NULL,
    estado VARCHAR(50) NOT NULL DEFAULT 'ENVIADO' CHECK (estado IN ('PENDIENTE', 'ENVIADO', 'FALLIDO')),
    evento_origen VARCHAR(100) NOT NULL DEFAULT 'ORDER_CREATED',
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notificaciones_orden ON notifications.notificaciones(id_orden);
CREATE INDEX IF NOT EXISTS idx_notificaciones_cliente ON notifications.notificaciones(id_cliente);
