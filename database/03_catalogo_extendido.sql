-- =============================================================================
-- NEXO MARKET — Catálogo extendido (Fase 4: datos representativos para carga)
-- 2 categorías nuevas + 54 productos  →  60 productos en total
-- =============================================================================

INSERT INTO catalog.categorias (id_categoria, slug, nombre, descripcion) VALUES
    (5, 'gaming', 'Gaming', 'Periféricos y accesorios para jugadores.'),
    (6, 'bienestar', 'Bienestar', 'Productos para el descanso, el deporte y el cuidado personal.')
ON CONFLICT (id_categoria) DO NOTHING;

SELECT setval(pg_get_serial_sequence('catalog.categorias', 'id_categoria'), (SELECT MAX(id_categoria) FROM catalog.categorias));

INSERT INTO catalog.productos (id_producto, sku, id_categoria, nombre, descripcion, precio, badge, accent, stock_disponible) VALUES
-- Audio (1)
('echo-buds', 'SKU-ECH-007', 1, 'Echo Buds Pro', 'Audífonos in-ear con cancelación de ruido híbrida, estuche de carga inalámbrica y resistencia al agua IPX5.', 89.90, 'Nuevo', 'blue', 60),
('bass-cube', 'SKU-BAS-008', 1, 'Bass Cube Speaker', 'Parlante Bluetooth portátil de 20 W con graves profundos, 18 horas de batería y emparejamiento estéreo.', 74.50, 'Popular', 'coral', 40),
('vinyl-one', 'SKU-VIN-009', 1, 'Vinyl One Turntable', 'Tornamesa con preamplificador integrado, salida Bluetooth y plato de aluminio antivibración.', 219.00, NULL, 'cream', 12),
('studio-mic', 'SKU-MIC-010', 1, 'Studio Mic USB', 'Micrófono de condensador USB con patrón cardioide, ideal para podcasts, clases y streaming.', 99.00, 'Selección', 'purple', 25),
('soundbar-lite', 'SKU-SBL-011', 1, 'Soundbar Lite 2.1', 'Barra de sonido con subwoofer inalámbrico, modo diálogo y conexión HDMI ARC.', 189.90, NULL, 'sage', 18),
('kids-headset', 'SKU-KID-012', 1, 'Kids Safe Headset', 'Diadema para niños con limitador de volumen a 85 dB, materiales suaves y cable trenzado.', 29.90, 'Familiar', 'gold', 70),
('aurora-mini', 'SKU-AUM-013', 1, 'Aurora Mini', 'Versión compacta de los Aurora con plegado plano, 24 horas de batería y carga rápida USB-C.', 79.00, NULL, 'coral', 35),
('radio-retro', 'SKU-RAD-014', 1, 'Radio Retro FM', 'Radio de diseño clásico con FM, Bluetooth y batería recargable para la cocina o el estudio.', 45.00, 'Clásico', 'cream', 30),
('dj-pad', 'SKU-DJP-015', 1, 'DJ Pad Starter', 'Controlador DJ de dos canales con jog wheels sensibles y software de mezcla incluido.', 159.00, NULL, 'purple', 10),
-- Tecnología (2)
('orbit-watch-lite', 'SKU-OWL-016', 2, 'Orbit Watch Lite', 'Smartwatch de entrada con monitor de ritmo cardíaco, oxímetro y 10 días de autonomía.', 129.00, 'Oferta', 'blue', 40),
('nova-tablet', 'SKU-NOV-017', 2, 'Nova Tablet 11', 'Tablet de 11 pulgadas con pantalla 2K, 128 GB y lápiz óptico compatible para tomar apuntes.', 349.00, 'Nuevo', 'purple', 15),
('glide-mouse', 'SKU-GLM-018', 2, 'Glide Mouse', 'Mouse ergonómico inalámbrico con sensor de 4000 DPI, botones silenciosos y batería de 70 días.', 39.90, NULL, 'sage', 90),
('hub-seven', 'SKU-HUB-019', 2, 'Hub Seven USB-C', 'Adaptador 7 en 1 con HDMI 4K, lector SD, tres USB 3.0 y carga Power Delivery de 100 W.', 49.90, 'Esencial', 'cream', 75),
('power-bank-20', 'SKU-PB2-020', 2, 'Power Bank 20K', 'Batería externa de 20 000 mAh con carga rápida de 22,5 W y dos puertos USB-C.', 44.00, 'Más vendido', 'gold', 100),
('webcam-fhd', 'SKU-WEB-021', 2, 'Webcam Full HD', 'Cámara web 1080p con enfoque automático, doble micrófono y tapa de privacidad.', 59.00, NULL, 'blue', 50),
('smart-plug', 'SKU-SPL-022', 2, 'Smart Plug Duo', 'Pack de dos enchufes inteligentes Wi-Fi con medición de consumo y control por voz.', 34.90, 'Pack x2', 'sage', 80),
('e-reader', 'SKU-ERE-023', 2, 'Paper E-Reader', 'Lector de libros electrónicos con pantalla de tinta de 6", luz cálida y resistencia al agua.', 139.00, NULL, 'cream', 22),
('ssd-1tb', 'SKU-SSD-024', 2, 'Portable SSD 1TB', 'Disco de estado sólido portátil de 1 TB, 1050 MB/s y carcasa resistente a caídas.', 109.00, 'Selección', 'purple', 30),
('monitor-27', 'SKU-MON-025', 2, 'Vista Monitor 27"', 'Monitor IPS de 27 pulgadas QHD, 75 Hz y soporte ajustable en altura.', 279.00, NULL, 'blue', 9),
('drone-air', 'SKU-DRO-026', 2, 'Drone Air Mini', 'Dron plegable de 249 g con cámara 2.7K, estabilización y 30 minutos de vuelo.', 399.00, 'Premium', 'coral', 6),
-- Accesorios (3)
('terra-sling', 'SKU-TES-027', 3, 'Terra Sling Bag', 'Bolso cruzado de tela reciclada con bolsillo antirrobo y correa ajustable.', 39.90, 'Eco', 'sage', 55),
('urban-wallet', 'SKU-URW-028', 3, 'Urban Wallet RFID', 'Billetera delgada de cuero vegano con bloqueo RFID y espacio para 8 tarjetas.', 29.00, NULL, 'cream', 65),
('travel-case', 'SKU-TRC-029', 3, 'Travel Tech Case', 'Organizador de cables y cargadores con compartimentos elásticos y cierre impermeable.', 24.50, 'Esencial', 'blue', 70),
('laptop-sleeve', 'SKU-LSL-030', 3, 'Laptop Sleeve 14"', 'Funda acolchada para portátil de 14" con bolsillo frontal y tela repelente al agua.', 32.00, NULL, 'purple', 45),
('cabin-trolley', 'SKU-CAB-031', 3, 'Cabin Trolley 20"', 'Maleta de cabina rígida con ruedas 360°, candado TSA y puerto USB externo.', 149.00, 'Viajero', 'coral', 14),
('sun-glasses', 'SKU-SUN-032', 3, 'Polar Sunglasses', 'Gafas de sol polarizadas con montura ligera y protección UV400.', 54.90, NULL, 'gold', 38),
('key-finder', 'SKU-KEY-033', 3, 'Key Finder Tag', 'Localizador Bluetooth para llaves y maletas con alarma y alcance de 60 m.', 19.90, 'Popular', 'sage', 120),
('phone-grip', 'SKU-PHG-034', 3, 'MagGrip Stand', 'Soporte magnético para celular que funciona como agarre y base para videos.', 14.90, NULL, 'coral', 150),
('rain-umbrella', 'SKU-UMB-035', 3, 'Storm Umbrella', 'Paraguas compacto antiviento con apertura automática y tela de secado rápido.', 22.00, NULL, 'blue', 60),
-- Hogar (4)
('aroma-diffuser', 'SKU-ARO-036', 4, 'Aroma Diffuser', 'Difusor ultrasónico de aceites esenciales con luz ambiental y apagado automático.', 36.00, 'Relax', 'purple', 48),
('desk-organizer', 'SKU-DSK-037', 4, 'Bamboo Desk Organizer', 'Organizador de escritorio en bambú con base de carga inalámbrica integrada.', 42.00, 'Eco', 'sage', 33),
('wall-clock', 'SKU-WCL-038', 4, 'Minimal Wall Clock', 'Reloj de pared silencioso de 30 cm con marco de madera y números grabados.', 27.50, NULL, 'cream', 26),
('led-strip', 'SKU-LED-039', 4, 'LED Strip 5m', 'Tira LED RGB de 5 metros controlable por app, con modos musicales y temporizador.', 25.90, 'Oferta', 'coral', 85),
('pour-over', 'SKU-POU-040', 4, 'Pour Over Coffee Kit', 'Kit de café filtrado con jarra de vidrio, cono de cerámica y 100 filtros.', 38.00, 'Artesanal', 'gold', 29),
('throw-blanket', 'SKU-THB-041', 4, 'Knit Throw Blanket', 'Manta tejida de algodón orgánico, 130 × 170 cm, ideal para el sofá.', 49.00, NULL, 'cream', 31),
('plant-pot', 'SKU-PLP-042', 4, 'Self-Watering Pot', 'Matera con riego automático e indicador de nivel de agua para plantas de interior.', 18.90, 'Verde', 'sage', 64),
('cloud-mug-set', 'SKU-CMS-043', 4, 'Cloud Mug Set x4', 'Juego de cuatro tazas Cloud esmaltadas a mano en colores pastel.', 84.00, 'Pack x4', 'cream', 20),
('smart-bulb', 'SKU-SMB-044', 4, 'Smart Bulb Color', 'Bombillo LED inteligente de 9 W, 16 millones de colores y control por voz.', 16.50, NULL, 'gold', 140),
-- Gaming (5)
('pulse-pad', 'SKU-PPD-045', 5, 'Pulse Gamepad', 'Control inalámbrico compatible con PC y móvil, gatillos analógicos y vibración dual.', 54.00, 'Popular', 'purple', 42),
('arena-headset', 'SKU-ARH-046', 5, 'Arena Gaming Headset', 'Diadema gamer con sonido envolvente 7.1 virtual y micrófono con cancelación de ruido.', 69.90, NULL, 'coral', 37),
('rgb-mousepad', 'SKU-RGB-047', 5, 'RGB Desk Mat XL', 'Tapete extragrande con iluminación RGB perimetral y superficie de microtextura.', 29.90, NULL, 'blue', 58),
('swift-mouse', 'SKU-SWM-048', 5, 'Swift Gaming Mouse', 'Mouse gamer de 59 g con sensor de 26 000 DPI y switches ópticos.', 64.00, 'Selección', 'purple', 34),
('stream-light', 'SKU-STL-049', 5, 'Stream Ring Light', 'Aro de luz de 12" con trípode, tres temperaturas de color y soporte para celular.', 34.00, NULL, 'gold', 46),
('pulse-keyboard-tkl', 'SKU-PKT-050', 5, 'Pulse Keyboard TKL', 'Teclado mecánico sin pad numérico, switches intercambiables en caliente y RGB.', 94.00, 'Nuevo', 'blue', 21),
('gaming-chair', 'SKU-GCH-051', 5, 'Arena Chair', 'Silla ergonómica con soporte lumbar, reposabrazos 4D y reclinación de 155°.', 259.00, 'Premium', 'coral', 7),
('capture-card', 'SKU-CAP-052', 5, 'Capture Card 4K', 'Capturadora USB para transmitir consolas en 1080p60 con passthrough 4K.', 119.00, NULL, 'purple', 13),
-- Bienestar (6)
('yoga-mat', 'SKU-YOG-053', 6, 'Grip Yoga Mat', 'Tapete de yoga de 6 mm antideslizante, libre de PVC y con correa de transporte.', 44.90, 'Eco', 'sage', 52),
('smart-bottle', 'SKU-SBT-054', 6, 'Smart Bottle', 'Termo de acero de 750 ml que recuerda beber agua y mantiene la temperatura 24 h.', 32.90, NULL, 'blue', 66),
('massage-gun', 'SKU-MSG-055', 6, 'Recovery Massage Gun', 'Pistola de masaje de percusión con 5 cabezales y 6 niveles de intensidad.', 119.00, 'Más vendido', 'coral', 19),
('sleep-mask', 'SKU-SLM-056', 6, 'Sleep Mask 3D', 'Antifaz ergonómico de bloqueo total de luz con espuma con memoria.', 15.90, NULL, 'purple', 95),
('fit-band', 'SKU-FTB-057', 6, 'Fit Band Set', 'Juego de cinco bandas elásticas de resistencia con manijas y guía de ejercicios.', 26.00, 'Pack x5', 'gold', 73),
('sunrise-alarm', 'SKU-SRA-058', 6, 'Sunrise Alarm Clock', 'Despertador que simula el amanecer, con sonidos naturales y radio FM.', 58.00, 'Relax', 'gold', 24),
('posture-cushion', 'SKU-POS-059', 6, 'Posture Seat Cushion', 'Cojín ortopédico de espuma viscoelástica para mejorar la postura al sentarse.', 39.00, NULL, 'cream', 41),
('jump-rope', 'SKU-JRP-060', 6, 'Smart Jump Rope', 'Cuerda para saltar con contador digital de saltos y calorías, cable ajustable.', 21.90, NULL, 'sage', 88)
ON CONFLICT (id_producto) DO NOTHING;
