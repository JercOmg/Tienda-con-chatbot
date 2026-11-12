# Plan — Trabajo Final Ingeniería de Software II (NEXO MARKET + Asistente NEXI)

Decisiones: carpeta nueva `proyecto-final/` (originales intactos), ORM **Sequelize**, entregables en **Word + PowerPoint**.

## 0. Preparación
- [x] Copiar tematica 2 → `proyecto-final/`, chatbot3 → `chatbot-service/legacy/`

## 1. Infraestructura Docker (base para todo lo demás)
- [ ] Dockerfile por microservicio Node, chatbot (Python) y frontend (Nginx)
- [ ] `docker-compose.yml`: postgres, rabbitmq, mailhog, gateway, 6 servicios, chatbot, frontend
- [ ] Red interna: solo gateway + frontend publicados (cierra S4)

## 2. Fase 2 — Núcleo
- [ ] Migrar los 6 servicios de `pg` a **Sequelize** (modelos por esquema)
- [ ] Swagger/OpenAPI en el gateway (`/api-docs`)
- [ ] RabbitMQ: order-service publica `orden.pagada`, notification-service consume
- [ ] Correo real de confirmación (nodemailer → MailHog)
- [ ] Pasarela de pago detrás de patrón Adapter (simulada)

## 3. Fase 3 — Chatbot
- [ ] `chatbot-service` FastAPI (8007) reutilizando el modelo numpy + Gemini opcional
- [ ] Herramientas contra catálogo/pedidos reales de NEXO (REST, JWT del usuario)
- [ ] Dataset reentrenado con dominio NEXO; conversaciones en esquema `chatbot`
- [ ] Widget de chat flotante en React; ruta `/api/chatbot` en gateway

## 4. Fase 4 — Calidad
- [ ] Seed ≥ 50 productos
- [ ] Scripts k6 (carga + estrés) y medición antes/después
- [ ] Corregir P2, S5, S6, S7, S9, S12, S13 (y S8 si alcanza)
- [ ] OWASP ZAP baseline en Docker
- [ ] Evaluación heurística (Nielsen) + formulario SUS
- [ ] Informe de pruebas con gráficos

## 5. Fase 5 — Despliegue y validación
- [ ] Pruebas E2E Playwright (login, compra, chatbot)
- [ ] Manual técnico (.docx), manual de usuario (.docx)
- [ ] Documento de especificación de arquitectura C4 (.docx) — Fase 1
- [ ] Presentación final (.pptx)

## Requisitos del usuario
- Docker Desktop encendido.
- Usabilidad con usuarios reales: aplicar el formulario SUS con personas.
