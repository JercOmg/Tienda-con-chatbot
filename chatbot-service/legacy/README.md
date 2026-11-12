# Chatbot3 — Atención al cliente con IA (Gemini opcional + modelo local) y base de datos real

Evolución del `chatbot2.ipynb` (chatbot de reglas con diccionarios simulados).
Este proyecto agrega las mejoras que le faltaban:

1. **IA externa opcional (Google Gemini por API key)**: entiende cualquier frase en lenguaje natural y consulta la base de datos con *function calling*.
2. **Modelo de IA local** (TF-IDF + regresión logística) como respaldo automático si no hay API key, sin internet o si Gemini falla.
3. **Base de datos PostgreSQL** en Docker (inventario, pedidos y el historial de conversaciones).

```
                 ┌────────────────────────┐
   Cliente  ───► │  chatbot3.py (consola) │
   (consola)     └───────────┬────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         ▼ (si hay GEMINI_API_KEY)               ▼ (respaldo automático)
   ┌─────────────────────┐             ┌─────────────────────┐
   │   ia_externa.py     │             │   modelo_ia.py      │
   │  Gemini (API key)   │             │  TF-IDF + softmax   │
   │  function calling ──┼──┐          │  (motor numpy o     │
   └─────────────────────┘  │          │   scikit-learn)     │
                             ▼          └─────────────────────┘
                  ┌─────────────────────┐
                  │   base_datos.py     │
                  └──────────┬──────────┘
                             ▼
                  ┌─────────────────────┐
                  │ PostgreSQL (Docker) │
                  │ productos / pedidos │
                  │ sesiones / mensajes │
                  └─────────────────────┘
```

## Cómo ejecutarlo

```bash
# 1. Levantar la base de datos (dentro de la carpeta chatbot3)
docker compose up -d

# 2. Instalar dependencias
pip install -r requirements.txt

# 3. (Opcional pero recomendado) Activar el modo Gemini:
#    consigue tu API key GRATIS en https://aistudio.google.com/apikey
#    ("Get API key" → "Create API key") y pégala en el archivo .env:
#    GEMINI_API_KEY=AIzaSy...

# 4. Conversar
python chatbot3.py
```

Al arrancar, el chatbot muestra qué modo usa:

- `Modo IA: Google Gemini (externa, con API key)` → el LLM entiende cualquier frase y consulta la BD por su cuenta.
- `Modo IA: modelo local (numpy puro | scikit-learn)` → el clasificador TF-IDF entrenado localmente (funciona sin internet y sin key).

## IA externa: Google Gemini (function calling)

El patrón es el mismo que usan los asistentes comerciales:

```
Cliente: "¿cuánto vale esa cosa de hacer jugos?"
      │
      ▼
Gemini (API key) ── pide datos ──► consultar_producto("licuadora")
      ▲                                     │
      │                                     ▼
Gemini redacta la respuesta ◄──── resultado real ◄──── PostgreSQL
"¡La licuadora X200 cuesta $180.000 y hay 15 unidades!"
```

- Las **herramientas** están en [ia_externa.py](ia_externa.py): `consultar_producto`, `listar_productos_disponibles` y `consultar_pedido`. Cada función consulta PostgreSQL y devuelve datos reales — **el LLM nunca inventa precios ni stock**, solo redacta.
- El **prompt de sistema** fija el rol (tienda de productos del hogar, español, reglas de garantía y pagos).
- **Cadena de respaldo de modelos**: la capa gratuita de Gemini limita a ~5 peticiones por minuto por modelo y a veces hay picos de demanda (error 503). `AsistenteGemini` empieza con el modelo de `.env` (gemini-3.8-flash) y si está sin cuota u ocupado salta solo al siguiente (3.7 → 3.6 → flash-latest). Puedes cambiar el modelo principal en `.env` con `GEMINI_MODELO`.
- Gemini mantiene el **historial de la conversación** (memoria entre turnos) dentro del objeto `chat`.
- Cada turno sigue quedando registrado en la BD con `intencion = 'gemini'`.

Si la API key es inválida, hay cuota agotada o no hay internet, el chatbot imprime un aviso y **sigue funcionando con el modelo local** sin reiniciar.

Conversación de ejemplo:

```
Cliente: bueno, y esa cosa que sirve para hacer jugos, a como anda?
Chatbot: Te refieres a la licuadora X200: cuesta $180.000 y tenemos
         15 unidades disponibles. Quieres que te muestre otras opciones?
```

## Archivos del proyecto

| Archivo | Qué hace |
|---|---|
| `chatbot3.py` | Bucle principal: consola, elige modo (Gemini o local), contexto, persistencia |
| `ia_externa.py` | **IA externa**: conexión a Gemini por API key, prompt de sistema y herramientas (function calling) |
| `modelo_ia.py` | **Fachada del modelo local**: elige motor automáticamente y expone `clasificar(texto) -> (intención, confianza)` |
| `modelo_ia_numpy.py` | Motor local **implementado desde cero** con numpy (TF-IDF + softmax + descenso de gradiente) |
| `modelo_ia_sklearn.py` | Motor local con scikit-learn (mismo dataset, misma API) |
| `texto_utils.py` | Preprocesamiento de texto y carga del dataset (compartido por ambos motores) |
| `datos_entrenamiento.json` | Frases de ejemplo por intención (~190). **Agregar frases aquí mejora el modelo local** |
| `base_datos.py` | Consultas SQL: catálogo, pedidos y guardado de la conversación |
| `.env` | Configuración local: `GEMINI_API_KEY` y `GEMINI_MODELO` (vacío = modo local) |
| `init.sql` | Esquema + datos iniciales (se ejecuta solo la primera vez que se crea el volumen) |
| `docker-compose.yml` | Contenedor PostgreSQL 17 con volumen persistente |

## El modelo de IA

Flujo: `texto → preprocesado → TF-IDF (unigramas+bigramas) → softmax → intención + confianza`.

- **Dataset**: `datos_entrenamiento.json`, 10 intenciones (saludo, precio, stock, pedido, pago, garantía, asesor, recomendación, agradecimiento, despedida).
- **Evaluación honesta**: divide 80/20 estratificado, entrena con el 80% y mide con el 20% nunca visto (accuracy actual ≈ **75-80%** con ~190 frases; más frases = más precisión). Luego reentrena con el 100% para el modelo final.
- **Calibración**: el softmax se aplica con temperatura (1.2) y el entrenamiento usa 2000 épocas con regularización L2 (hiperparámetros elegidos experimentalmente para separar frases válidas de frases sin sentido). Si la confianza queda bajo `CONFIANZA_MINIMA` (0.35), el chatbot no adivina: responde con el resumen del producto detectado o pide reformular. En las pruebas, las frases válidas nuevas quedan entre 0.59 y 0.90 y las sin sentido bajo 0.30.
- **Entidades**: los productos se detectan por nombre (`licuadora`/`licuadoras`) o por código de modelo (`C100`) contra el catálogo **leído de la base de datos**, no contra listas fijas en el código.

## La base de datos

| Tabla | Contenido |
|---|---|
| `productos` | Catálogo: nombre, modelo, precio, stock |
| `pedidos` | Guías: número, estado, cliente, fecha |
| `sesiones` | Una fila por cada conversación (inicio, fin, turnos) |
| `mensajes` | Cada turno con la **intención, confianza y producto** que detectó el modelo |

Consultas útiles:

```bash
# Ver el historial completo de conversaciones
docker exec -it chatbot3-db psql -U chatbot -d tienda_db \
  -c "SELECT sesion_id, turno, rol, intencion, texto FROM mensajes ORDER BY id;"

# Precisión media de confianza del modelo sobre lo conversado
docker exec -it chatbot3-db psql -U chatbot -d tienda_db \
  -c "SELECT intencion, COUNT(*), round(avg(confianza)::numeric,2) AS conf_media
      FROM mensajes WHERE rol='cliente' GROUP BY intencion ORDER BY 2 DESC;"
```

Para **borrar todos los datos** y empezar de cero (recrea tablas y datos iniciales):
`docker compose down -v && docker compose up -d`

## Comparación chatbot2 → chatbot3

| Elemento | chatbot2 | chatbot3 |
|---|---|---|
| Lenguaje | Python | Python |
| Tipo de chatbot | Basado en reglas (palabras clave en sets) | Híbrido: **IA (ML)** para intenciones + reglas para entidades |
| Procesamiento | Tokenización e intersección de conjuntos | TF-IDF (unigramas + bigramas) + regresión logística softmax |
| **Inteligencia artificial** | **No utiliza** | **Sí**: modelo ML local entrenado + **Gemini por API key (opcional)** con function calling |
| Intenciones reconocidas | 8 fijas por vocabulario | 10 aprendidas por ejemplo; Gemini entiende intenciones nuevas sin reentrenar |
| Frases no vistas | No las entiende (falla la palabra clave) | El modelo local generaliza por similitud; Gemini entiende cualquier frase |
| Manejo de incertidumbre | No existe | Si la confianza < 0.35: resumen del producto o pide aclaración |
| **Base de datos** | Simulada en memoria (diccionarios) | **PostgreSQL real en Docker** (4 tablas, SQL con parámetros) |
| Entidades | Contra diccionario fijo en código | Contra el catálogo leído de la BD (nombre o código de modelo) |
| Contexto entre turnos | Sí (último producto/intención) | Sí (mismo mecanismo, mejorado) |
| Persistencia | Archivo JSON suelto por sesión | Todo en la BD: sesiones y mensajes con métricas del modelo |
| Consulta de datos | Diccionarios en RAM | SQL: `WHERE`, `ORDER BY`, filtros (ej. recomendaciones = stock > 0 por precio) |
| Interfaz | Terminal/consola | Terminal/consola |
| Complejidad | Intermedia | Intermedia-alta |
| Propósito | Prototipo mejorado | Prototipo con IA y persistencia real |

## Nota técnica: Smart App Control (Windows)

Este equipo tiene **Smart App Control** activado, que bloquea binarios sin firma digital.
Por eso el proyecto tiene dos motores de IA y un driver especial:

- `scikit-learn` y `psycopg` funcionan **normalmente** en la mayoría de computadores; aquí Windows bloquea sus DLL (scipy, libpq) de forma intermitente.
- `modelo_ia.py` **prueba scikit-learn con una prueba funcional** y, si el sistema lo bloquea, cambia solo al motor `modelo_ia_numpy.py` (misma matemática, implementada a mano).
- Para PostgreSQL se usa `pg8000` (driver 100% Python, sin DLLs), inmune a ese bloqueo.
- Si algún día apagas Smart App Control o corres esto en otro equipo, el chatbot usará scikit-learn sin cambiar una línea de código.
