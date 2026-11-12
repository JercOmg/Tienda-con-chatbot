-- ============================================================
-- Esquema inicial de la base de datos del chatbot3 (tienda_db)
-- Este script corre automaticamente SOLO la primera vez que se
-- crea el volumen de Docker.
-- ============================================================

-- 1. Catalogo de productos (antes era el diccionario INVENTARIO en chatbot2)
CREATE TABLE IF NOT EXISTS productos (
    id      SERIAL PRIMARY KEY,
    nombre  TEXT NOT NULL,          -- 'licuadora', 'cafetera', ...
    modelo  TEXT NOT NULL,          -- 'X200', 'C100', ...
    precio  INTEGER NOT NULL,       -- precio en COP
    stock   INTEGER NOT NULL DEFAULT 0,
    UNIQUE (nombre, modelo)         -- un mismo modelo no se repite por producto
);

-- 2. Pedidos de clientes (antes era el diccionario PEDIDOS en chatbot2)
CREATE TABLE IF NOT EXISTS pedidos (
    numero  TEXT PRIMARY KEY,       -- numero de guia / factura (ej. '1001')
    estado  TEXT NOT NULL,
    cliente TEXT,
    fecha   DATE NOT NULL DEFAULT CURRENT_DATE
);

-- 3. Sesiones de chat: una fila por cada conversacion iniciada
--    (en chatbot2 la conversacion se guardaba en archivos JSON)
CREATE TABLE IF NOT EXISTS sesiones (
    id            SERIAL PRIMARY KEY,
    inicio        TIMESTAMP NOT NULL DEFAULT NOW(),
    fin           TIMESTAMP,
    total_turnos  INTEGER NOT NULL DEFAULT 0
);

-- 4. Mensajes: cada turno de cada conversacion, con la intencion y la
--    confianza que el modelo de IA asigno (trazabilidad completa)
CREATE TABLE IF NOT EXISTS mensajes (
    id         SERIAL PRIMARY KEY,
    sesion_id  INTEGER NOT NULL REFERENCES sesiones(id) ON DELETE CASCADE,
    turno      INTEGER NOT NULL,
    rol        TEXT NOT NULL CHECK (rol IN ('cliente', 'chatbot')),
    texto      TEXT NOT NULL,
    intencion  TEXT,                -- detectada por el modelo (solo en mensajes del cliente)
    confianza  REAL,                -- probabilidad del modelo (0 a 1)
    producto   TEXT,                -- entidad detectada, si la hay
    creado     TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================================
-- Datos iniciales (mismo inventario del chatbot2 para comparar)
-- ============================================================
INSERT INTO productos (nombre, modelo, precio, stock) VALUES
    -- Licuadora (5 modelos)
    ('licuadora',  'X200',  180000, 15),
    ('licuadora',  'X300',  210000, 10),
    ('licuadora',  'X400',  250000,  7),
    ('licuadora',  'X500',  290000,  4),
    ('licuadora',  'XPro',  350000,  2),
    -- Cafetera (5 modelos)
    ('cafetera',   'C100',  120000,  5),
    ('cafetera',   'C200',  155000,  8),
    ('cafetera',   'C300',  195000,  6),
    ('cafetera',   'C400',  230000,  3),
    ('cafetera',   'CPro',  280000,  1),
    -- Aspiradora (5 modelos)
    ('aspiradora', 'A500',  350000,  0),
    ('aspiradora', 'A600',  420000,  3),
    ('aspiradora', 'A700',  490000,  2),
    ('aspiradora', 'A800',  560000,  1),
    ('aspiradora', 'APro',  650000,  0),
    -- Plancha (5 modelos)
    ('plancha',    'P200',   95000, 12),
    ('plancha',    'P300',  115000,  9),
    ('plancha',    'P400',  140000,  7),
    ('plancha',    'P500',  170000,  5),
    ('plancha',    'PPro',  200000,  3),
    -- Ventilador (5 modelos)
    ('ventilador', 'V300',  210000,  8),
    ('ventilador', 'V400',  255000,  6),
    ('ventilador', 'V500',  300000,  4),
    ('ventilador', 'V600',  360000,  2),
    ('ventilador', 'VPro',  420000,  1)
ON CONFLICT (nombre, modelo) DO NOTHING;

INSERT INTO pedidos (numero, estado, cliente) VALUES
    ('1001', 'En camino, llega manana.',        'Ana Gomez'),
    ('1002', 'Entregado exitosamente.',         'Juan Perez'),
    ('1003', 'En preparacion en bodega.',       'Maria Lopez'),
    ('1004', 'En ruta hacia la ciudad.',        'Carlos Ruiz'),
    ('1005', 'Entregado en punto de recogida.', 'Laura Martinez')
ON CONFLICT (numero) DO NOTHING;
