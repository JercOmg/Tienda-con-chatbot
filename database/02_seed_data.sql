-- =============================================================================
-- PROYECTO: Plataforma de Comercio Electrónico Distribuida (NEXO MARKET)
-- SCRIPT: Inserción de Datos Iniciales (Seed Data)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ESQUEMA: auth
-- Contraseñas hasheadas con bcrypt (cost 10)
-- Contraseña para todos los usuarios de prueba: "password123"
-- Hash: $2b$10$9UGbYmoyn4OAvB1jNpZ4OeJqopM6pbeXc9bHXqVsiA2vjQML2lM6i
-- -----------------------------------------------------------------------------
INSERT INTO auth.usuarios (id_usuario, correo, password_hash, rol, activo)
VALUES 
    ('a0000000-0000-0000-0000-000000000001', 'admin@nexo.com', '$2b$10$9UGbYmoyn4OAvB1jNpZ4OeJqopM6pbeXc9bHXqVsiA2vjQML2lM6i', 'ADMIN', true),
    ('a0000000-0000-0000-0000-000000000002', 'jd@nexo.com', '$2b$10$9UGbYmoyn4OAvB1jNpZ4OeJqopM6pbeXc9bHXqVsiA2vjQML2lM6i', 'CLIENTE', true),
    ('a0000000-0000-0000-0000-000000000003', 'maria.lopez@example.com', '$2b$10$9UGbYmoyn4OAvB1jNpZ4OeJqopM6pbeXc9bHXqVsiA2vjQML2lM6i', 'CLIENTE', true)
ON CONFLICT (id_usuario) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- -----------------------------------------------------------------------------
-- 2. ESQUEMA: customers
-- -----------------------------------------------------------------------------
INSERT INTO customers.clientes (id_cliente, id_usuario, nombres, apellidos, correo, telefono)
VALUES 
    ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002', 'John', 'Doe', 'jd@nexo.com', '+57 300 987 6543'),
    ('c0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000003', 'María', 'López', 'maria.lopez@example.com', '+57 312 456 7890')
ON CONFLICT (id_cliente) DO NOTHING;

INSERT INTO customers.direcciones (id_direccion, id_cliente, tipo, direccion_linea1, direccion_linea2, ciudad, departamento_estado, codigo_postal, pais, es_principal)
VALUES 
    ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', 'ENVIO', 'Carrera 15 # 85-30', 'Apto 402', 'Bogotá D.C.', 'Cundinamarca', '110221', 'Colombia', true),
    ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000003', 'ENVIO', 'Calle 10 # 43E-12', 'Torre 2 Int 301', 'Medellín', 'Antioquia', '050021', 'Colombia', true)
ON CONFLICT (id_direccion) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. ESQUEMA: catalog
-- -----------------------------------------------------------------------------
INSERT INTO catalog.categorias (id_categoria, slug, nombre, descripcion)
VALUES 
    (1, 'audio', 'Audio', 'Equipos acústicos de alta fidelidad y portátiles.'),
    (2, 'tecnologia', 'Tecnología', 'Dispositivos inteligentes y periféricos de última generación.'),
    (3, 'accesorios', 'Accesorios', 'Complementos de uso diario y transporte.'),
    (4, 'hogar', 'Hogar', 'Iluminación y objetos para espacios de trabajo y vida.')
ON CONFLICT (id_categoria) DO NOTHING;

INSERT INTO catalog.productos (id_producto, sku, id_categoria, nombre, descripcion, precio, badge, accent, stock_disponible, stock_reservado, activo)
VALUES 
    ('aurora-headphones', 'SKU-AUR-001', 1, 'Aurora Headphones', 'Audífonos inalámbricos con cancelación activa de ruido, autonomía de 32 horas y un perfil de sonido cálido para trabajar o viajar.', 129.90, 'Más vendido', 'coral', 45, 0, true),
    ('orbit-watch', 'SKU-ORB-002', 2, 'Orbit Watch S2', 'Smartwatch ligero con seguimiento de actividad, notificaciones inteligentes y batería de larga duración para acompañarte todo el día.', 249.00, 'Nuevo', 'blue', 20, 0, true),
    ('terra-pack', 'SKU-TER-003', 3, 'Terra Everyday Pack', 'Mochila modular fabricada con materiales reciclados, compartimento acolchado para portátil y espacio para tu rutina diaria.', 84.50, 'Eco', 'sage', 35, 0, true),
    ('studio-lamp', 'SKU-STU-004', 4, 'Studio Light Mini', 'Lámpara de escritorio regulable con luz cálida y fría, controles táctiles y un diseño compacto para crear tu espacio ideal.', 68.00, 'Popular', 'gold', 15, 0, true),
    ('pulse-keyboard', 'SKU-PUL-005', 2, 'Pulse Keyboard', 'Teclado mecánico compacto con conexión inalámbrica, teclas silenciosas y una distribución pensada para jornadas largas.', 112.75, 'Selección', 'purple', 28, 0, true),
    ('cloud-mug', 'SKU-CLO-006', 4, 'Cloud Ceramic Mug', 'Taza de cerámica esmaltada a mano, con acabado mate y capacidad de 350 ml para acompañar tus pausas.', 24.90, 'Artesanal', 'cream', 80, 0, true)
ON CONFLICT (id_producto) DO UPDATE SET
    nombre = EXCLUDED.nombre,
    precio = EXCLUDED.precio,
    stock_disponible = EXCLUDED.stock_disponible;

-- -----------------------------------------------------------------------------
-- 4. ESQUEMA: orders
-- -----------------------------------------------------------------------------
INSERT INTO orders.ordenes (id_orden, id_cliente, correo_cliente, estado, subtotal, costo_envio, total, direccion_envio, metodo_pago, fecha_estimada_entrega, creado_en)
VALUES 
    ('NX-2048', 'a0000000-0000-0000-0000-000000000002', 'jd@nexo.com', 'EN_CAMINO', 249.00, 0.00, 249.00, 'Carrera 15 # 85-30, Apto 402, Bogotá D.C.', 'TARJETA_CREDITO', 'Llega mañana, 11 sep', CURRENT_TIMESTAMP - INTERVAL '2 days'),
    ('NX-1975', 'a0000000-0000-0000-0000-000000000002', 'jd@nexo.com', 'ENTREGADA', 109.40, 0.00, 109.40, 'Carrera 15 # 85-30, Apto 402, Bogotá D.C.', 'TARJETA_CREDITO', 'Entregado el 02 sep 2026', CURRENT_TIMESTAMP - INTERVAL '15 days'),
    ('NX-1822', 'a0000000-0000-0000-0000-000000000002', 'jd@nexo.com', 'ENTREGADA', 129.90, 0.00, 129.90, 'Carrera 15 # 85-30, Apto 402, Bogotá D.C.', 'TARJETA_CREDITO', 'Entregado el 18 ago 2026', CURRENT_TIMESTAMP - INTERVAL '30 days')
ON CONFLICT (id_orden) DO NOTHING;

INSERT INTO orders.orden_detalles (id_orden, id_producto, nombre_producto, categoria, accent, precio_unitario, cantidad, subtotal)
VALUES 
    ('NX-2048', 'orbit-watch', 'Orbit Watch S2', 'Tecnología', 'blue', 249.00, 1, 249.00),
    ('NX-1975', 'terra-pack', 'Terra Everyday Pack', 'Accesorios', 'sage', 84.50, 1, 84.50),
    ('NX-1975', 'cloud-mug', 'Cloud Ceramic Mug', 'Hogar', 'cream', 24.90, 1, 24.90),
    ('NX-1822', 'aurora-headphones', 'Aurora Headphones', 'Audio', 'coral', 129.90, 1, 129.90)
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. ESQUEMA: payments
-- -----------------------------------------------------------------------------
INSERT INTO payments.transacciones (id_transaccion, id_orden, id_cliente, monto, moneda, metodo_pago, estado, referencia_pasarela, codigo_autorizacion, mensaje_respuesta, creado_en)
VALUES 
    ('e0000000-0000-0000-0000-000000000001', 'NX-2048', 'a0000000-0000-0000-0000-000000000002', 249.00, 'USD', 'TARJETA_CREDITO', 'APROBADO', 'PAY-STRIPE-NX-2048-991', 'AUTH-849201', 'Pago procesado exitosamente por pasarela externa.', CURRENT_TIMESTAMP - INTERVAL '2 days'),
    ('e0000000-0000-0000-0000-000000000002', 'NX-1975', 'a0000000-0000-0000-0000-000000000002', 109.40, 'USD', 'TARJETA_CREDITO', 'APROBADO', 'PAY-STRIPE-NX-1975-432', 'AUTH-332190', 'Pago procesado exitosamente por pasarela externa.', CURRENT_TIMESTAMP - INTERVAL '15 days'),
    ('e0000000-0000-0000-0000-000000000003', 'NX-1822', 'a0000000-0000-0000-0000-000000000002', 129.90, 'USD', 'TARJETA_CREDITO', 'APROBADO', 'PAY-STRIPE-NX-1822-110', 'AUTH-110582', 'Pago procesado exitosamente por pasarela externa.', CURRENT_TIMESTAMP - INTERVAL '30 days')
ON CONFLICT (id_transaccion) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. ESQUEMA: notifications
-- -----------------------------------------------------------------------------
INSERT INTO notifications.notificaciones (id_notificacion, id_orden, id_cliente, canal, destinatario, asunto, cuerpo_mensaje, estado, evento_origen, creado_en)
VALUES 
    ('f0000000-0000-0000-0000-000000000001', 'NX-2048', 'a0000000-0000-0000-0000-000000000002', 'EMAIL', 'jd@nexo.com', 'Confirmación de Compra: Pedido #NX-2048', '¡Hola John! Tu pago de $249.00 USD fue aprobado. Hemos preparado tu Orbit Watch S2.', 'ENVIADO', 'ORDER_CREATED', CURRENT_TIMESTAMP - INTERVAL '2 days'),
    ('f0000000-0000-0000-0000-000000000002', 'NX-1975', 'a0000000-0000-0000-0000-000000000002', 'EMAIL', 'jd@nexo.com', 'Confirmación de Compra: Pedido #NX-1975', '¡Hola John! Tu compra de Terra Everyday Pack y Cloud Ceramic Mug fue exitosa.', 'ENVIADO', 'ORDER_CREATED', CURRENT_TIMESTAMP - INTERVAL '15 days'),
    ('f0000000-0000-0000-0000-000000000003', 'NX-1822', 'a0000000-0000-0000-0000-000000000002', 'EMAIL', 'jd@nexo.com', 'Confirmación de Compra: Pedido #NX-1822', '¡Hola John! Tu pago de $129.90 USD fue aprobado. Tu Aurora Headphones está listo.', 'ENVIADO', 'ORDER_CREATED', CURRENT_TIMESTAMP - INTERVAL '30 days')
ON CONFLICT (id_notificacion) DO NOTHING;
