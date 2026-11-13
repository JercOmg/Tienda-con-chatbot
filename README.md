# NEXO MARKET — Plataforma distribuida inteligente

Proyecto final de **Ingeniería de Software II**: un e-commerce de alta concurrencia construido como sistema distribuido de microservicios, con el asistente virtual **NEXI**, validado con pruebas de rendimiento, seguridad y usabilidad.

| | |
|---|---|
| **Arquitectura** | API Gateway + 7 microservicios (Node.js/Express) + chatbot (Python/FastAPI) |
| **Datos** | PostgreSQL 17, un esquema por servicio, ORM Sequelize / SQLAlchemy |
| **Comunicación** | REST síncrono + eventos en RabbitMQ (`orden.pagada`) |
| **Consistencia** | Saga orquestada con compensación; bloqueo pesimista del stock |
| **Seguridad** | JWT validado en cada servicio, red interna, Helmet/CSP, rate limiting |
| **Despliegue** | Docker Compose (12 contenedores) |
| **Pruebas** | 34 integración · 33 unitarias · 9 E2E · k6 · OWASP ZAP |

## Inicio rápido

```bash
copy .env.example .env        # define tus propios secretos
docker compose up -d --build  # primera vez: 3-5 minutos
docker compose ps             # todo debe aparecer (healthy)
```

| Recurso | URL |
|---|---|
| Tienda | http://localhost:8080 |
| API + Swagger | http://localhost:8000/api-docs |
| Bandeja de correos (Mailpit) | http://localhost:8025 (o `MAILPIT_PORT`) |
| Consola RabbitMQ | http://localhost:15672 |

Usuarios de prueba (contraseña `password123`): `jd@nexo.com` (cliente con pedidos), `maria.lopez@example.com` (cliente), `admin@nexo.com` (administrador).

## Estructura

```
backend/            monorepo Node: shared/, api-gateway/ y 6 servicios; tests/api.test.js
chatbot-service/    asistente NEXI (FastAPI + modelo TF-IDF/softmax en numpy); tests/
ecommerce-frontend/ SPA React + Nginx (widget de chat en components/ChatWidget.jsx)
database/           scripts SQL 01..04 (esquemas y datos semilla)
e2e/                pruebas de aceptación Playwright
perf/               pruebas k6, resultados y graficas.py
docs/               entregables (.docx/.pptx), diagramas, gráficas, capturas, informes ZAP
```

## Pruebas

```bash
cd backend && npm test                                     # integración (34)
cd chatbot-service && pip install -r requirements-dev.txt && pytest -q   # unitarias (33)
cd e2e && npm install && set BROWSER_CHANNEL=msedge && npx playwright test   # E2E (9)
bash perf/run.sh carga_catalogo.js catalogo-gateway        # k6 dentro de la red de Docker
```

Si Mailpit usa otro puerto, exporta `MAILPIT_PORT=<puerto>` antes de `npm test`.

## Entregables (`docs/`)

| Fase | Documento |
|---|---|
| 1 · Análisis y diseño | `01_Especificacion_Arquitectura.docx` (C4, servicios, comunicación, persistencia, ADR) |
| 2 · Núcleo | Este repositorio + Swagger (`/api-docs`) + `database/*.sql` |
| 3 · Chatbot | `chatbot-service/` + widget NEXI en el frontend |
| 4 · Calidad | `02_Informe_Pruebas_Calidad.docx` (k6, ZAP, OWASP Top 10, Nielsen, SUS, caos) |
| 5 · Despliegue | `docker-compose.yml`, `03_Manual_Tecnico.docx`, `04_Manual_Usuario.docx`, `05_Presentacion_Final.pptx` |

Los documentos se regeneran con `docs/generador/` (`node 01_arquitectura.js`, etc.), y los diagramas son código Mermaid en `docs/diagramas/*.mmd`.

## Origen

Integra la **temática 2** (NEXO MARKET) y la **temática 3** (chatbot3, conservado en `chatbot-service/legacy/`). Los proyectos originales no se modificaron.
