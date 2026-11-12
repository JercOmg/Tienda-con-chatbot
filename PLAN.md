# Plan — Trabajo Final Ingeniería de Software II (NEXO MARKET + Asistente NEXI)

Decisiones: carpeta nueva `proyecto-final/` (originales intactos), ORM **Sequelize**, entregables en **Word + PowerPoint**.

## ✅ Hecho
- [x] Fase 2: 6 servicios migrados a Sequelize, Swagger (`/api-docs`), JWT validado en cada servicio, RabbitMQ (`orden.pagada`), correo SMTP (Mailpit), pasarela con patrón Adapter, Saga corregida (402 y stock reservado)
- [x] Fase 3: `chatbot-service` (FastAPI) con modelo TF-IDF+softmax (CV 79 %), reglas, Gemini opcional, esquema `chatbot`, widget React NEXI
- [x] Docker Compose: 12 contenedores, red interna, healthchecks
- [x] Pruebas: 34 integración (`backend/tests`), 33 unitarias NLP (`chatbot-service/tests`), 9 E2E Playwright (`e2e/`)
- [x] Fase 4: k6 (carga, estrés, comparativa antes/después) → `perf/resultados`; gráficas → `docs/graficas`; OWASP ZAP → `docs/seguridad`; npm audit 0 vulnerabilidades en producción; correcciones de usabilidad (registro, móvil, recuperar clave)
- [x] Fase 1: diagramas C4/secuencia/despliegue/ER → `docs/diagramas`
- [x] `docs/01_Especificacion_Arquitectura.docx` generado (falta revisión visual)

## ⏳ Pendiente
- [ ] Revisar visualmente 01 (script `docs/generador/verificar.ps1`; Word COM ya no muestra diálogos)
- [ ] `02_Informe_Pruebas_Calidad.docx` (métricas en `perf/resultados/*.json`, ZAP, heurística Nielsen + SUS)
- [ ] `03_Manual_Tecnico.docx`
- [ ] `04_Manual_Usuario.docx` (capturas en `docs/capturas`)
- [ ] `05_Presentacion_Final.pptx`
- [ ] README raíz + commit final

## Cómo retomar
```bash
docker compose up -d                       # levantar la plataforma (http://localhost:8080)
cd backend && node --test tests/api.test.js
cd e2e && set BROWSER_CHANNEL=msedge && npx playwright test
cd docs/generador && node 01_arquitectura.js
```
Usuarios: jd@nexo.com / admin@nexo.com — clave `password123`.
