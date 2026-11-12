-- =============================================================================
-- 7. ESQUEMA: chatbot (Servicio de Asistente Virtual NEXI — Fase 3)
-- Responsabilidad: sesiones de conversación, mensajes con la intención y
-- confianza que asignó el modelo de IA, y base de conocimiento (FAQ) editable.
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS chatbot;

CREATE TABLE IF NOT EXISTS chatbot.sesiones (
    id_sesion UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario UUID NOT NULL,                 -- vínculo lógico con auth.usuarios
    motor VARCHAR(30) NOT NULL,               -- 'local' | 'gemini'
    ultimo_producto VARCHAR(100),             -- memoria de contexto entre turnos
    ultima_intencion VARCHAR(50),
    total_turnos INT NOT NULL DEFAULT 0,
    iniciada_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    actualizada_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chatbot.mensajes (
    id_mensaje BIGSERIAL PRIMARY KEY,
    id_sesion UUID NOT NULL REFERENCES chatbot.sesiones(id_sesion) ON DELETE CASCADE,
    rol VARCHAR(10) NOT NULL CHECK (rol IN ('usuario', 'bot')),
    texto TEXT NOT NULL,
    intencion VARCHAR(50),
    confianza REAL,
    producto VARCHAR(100),
    latencia_ms INT,
    creado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Respuestas de políticas de la tienda. El motor de reglas las lee de aquí,
-- de modo que el negocio puede cambiarlas sin desplegar código.
CREATE TABLE IF NOT EXISTS chatbot.respuestas_faq (
    intencion VARCHAR(50) PRIMARY KEY,
    respuesta TEXT NOT NULL,
    actualizado_en TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_chat_sesiones_usuario ON chatbot.sesiones(id_usuario);
CREATE INDEX IF NOT EXISTS idx_chat_mensajes_sesion ON chatbot.mensajes(id_sesion);
CREATE INDEX IF NOT EXISTS idx_chat_mensajes_intencion ON chatbot.mensajes(intencion);

INSERT INTO chatbot.respuestas_faq (intencion, respuesta) VALUES
    ('envio', 'Hacemos envíos a toda Colombia. El envío es GRATIS en compras superiores a $100 USD; por debajo cuesta $9.99. La entrega tarda de 3 a 5 días hábiles y puedes seguirla en "Mis pedidos".'),
    ('devolucion', 'Tienes 30 días desde la entrega para devolver un producto sin uso y en su empaque original. Escríbenos con tu número de pedido (ej. NX-2048) y te enviamos la guía de devolución sin costo. El reembolso se hace al mismo medio de pago en 5 a 10 días hábiles.'),
    ('pago', 'Aceptamos tarjeta de crédito, tarjeta de débito, PSE y pago en efectivo. Todos los pagos se procesan de forma segura y recibes la confirmación por correo apenas se aprueban.'),
    ('garantia', 'Todos nuestros productos tienen 12 meses de garantía por defectos de fábrica. Si tu producto falla, cuéntame tu número de pedido y el problema, o escribe "asesor" para que una persona revise tu caso.'),
    ('cuenta', 'Puedes crear tu cuenta desde la pantalla de inicio con tu correo y una contraseña de al menos 8 caracteres con letras y números. Si tienes problemas para ingresar, escribe "asesor" y te ayudamos.'),
    ('asesor', 'Te comunicaré con un asesor humano. Nuestro horario es de lunes a sábado de 8:00 a. m. a 6:00 p. m. Escríbenos a soporte@nexo.market o al WhatsApp +57 300 000 0000 indicando tu número de pedido.')
ON CONFLICT (intencion) DO NOTHING;
