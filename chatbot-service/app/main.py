"""chatbot-service — Asistente virtual NEXI de NEXO MARKET (Fase 3).

Endpoints (detrás del API Gateway, siempre con JWT):
  POST /api/chatbot/message   → procesa un mensaje y devuelve la respuesta
  GET  /api/chatbot/history   → historial de una sesión del usuario
  GET  /api/chatbot/stats     → métricas de intenciones (solo ADMIN)
  GET  /api/chatbot/model     → evaluación del modelo de IA (solo ADMIN)
  GET  /health
"""
import logging
import threading
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from . import config, db, motor_gemini
from .auth import Usuario, usuario_actual
from .motor_reglas import MotorLocal
from .nlp import clasificador

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(message)s")
log = logging.getLogger("chatbot")

motor_local = MotorLocal()
motor_ia = None
_metricas: dict = {}  # evaluación del modelo, calculada una vez en segundo plano


def _calcular_metricas():
    try:
        _metricas.update({**clasificador.evaluar(), "validacion_cruzada": clasificador.validacion_cruzada()})
        log.info("Métricas del modelo listas: accuracy CV %.3f", _metricas["validacion_cruzada"]["accuracy_media"])
    except Exception as e:  # noqa: BLE001
        log.error("No se pudieron calcular las métricas del modelo: %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    global motor_ia
    inicio = time.perf_counter()
    clasificador.modelo()  # entrena el modelo al arrancar
    log.info("Modelo de intenciones entrenado en %.2f s", time.perf_counter() - inicio)
    motor_ia = motor_gemini.crear()
    # La evaluación (80/20 + validación cruzada = 6 entrenamientos) no bloquea el arranque
    threading.Thread(target=_calcular_metricas, daemon=True).start()
    log.info("Motor conversacional: %s", "Gemini + respaldo local" if motor_ia else "local (TF-IDF + reglas)")
    yield


app = FastAPI(title="NEXO MARKET — chatbot-service", version="2.0.0", lifespan=lifespan, docs_url="/api/chatbot/docs", openapi_url="/api/chatbot/openapi.json")


@app.middleware("http")
async def cabeceras_seguridad(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    return response


@app.exception_handler(HTTPException)
async def http_error(_, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"error": exc.detail})


class MensajeEntrada(BaseModel):
    mensaje: str = Field(min_length=1, max_length=config.MAX_LONGITUD_MENSAJE)
    sesion_id: uuid.UUID | None = None

    @field_validator("mensaje")
    @classmethod
    def limpiar(cls, v: str) -> str:
        v = "".join(c for c in v if c.isprintable() or c in "\n").strip()
        if not v:
            raise ValueError("El mensaje está vacío")
        return v


@app.get("/health")
def health():
    return {"service": "chatbot-service", "status": "ok", "motor": "gemini" if motor_ia else "local"}


@app.post("/api/chatbot/message")
def mensaje(entrada: MensajeEntrada, usuario: Usuario = Depends(usuario_actual)):
    inicio = time.perf_counter()
    with db.SessionLocal() as dbs, dbs.begin():
        sesion = db.obtener_o_crear_sesion(dbs, usuario.id_usuario, entrada.sesion_id, "gemini" if motor_ia else "local")
        motor_usado = motor_local.nombre
        try:
            if motor_ia:
                try:
                    r = motor_ia.responder(entrada.mensaje, usuario, sesion, dbs)
                    motor_usado = motor_ia.nombre
                except Exception as e:  # noqa: BLE001 — degradación elegante
                    log.warning("Gemini falló, se responde con el motor local: %s", str(e)[:120])
                    r = motor_local.responder(entrada.mensaje, usuario, sesion, dbs)
            else:
                r = motor_local.responder(entrada.mensaje, usuario, sesion, dbs)
        except Exception as e:  # noqa: BLE001 — p. ej. catálogo caído
            log.error("Error resolviendo el mensaje: %s", e)
            raise HTTPException(status_code=503, detail="El asistente no está disponible en este momento. Intenta de nuevo en unos segundos.")

        latencia = int((time.perf_counter() - inicio) * 1000)
        db.guardar_turno(dbs, sesion, entrada.mensaje, r.texto, r.intencion, r.confianza, r.producto, latencia)
        if r.producto:
            sesion.ultimo_producto = r.producto
        sesion.ultima_intencion = r.intencion

        return {
            "sesion_id": str(sesion.id_sesion),
            "respuesta": r.texto,
            "intencion": r.intencion,
            "confianza": r.confianza,
            "motor": motor_usado,
            "productos": r.productos,
            "pedidos": r.pedidos,
            "sugerencias": r.sugerencias,
            "latencia_ms": latencia,
        }


@app.get("/api/chatbot/history")
def history(sesion_id: uuid.UUID, usuario: Usuario = Depends(usuario_actual)):
    with db.SessionLocal() as dbs:
        return {"sesion_id": str(sesion_id), "mensajes": db.historial(dbs, usuario.id_usuario, sesion_id)}


def _solo_admin(usuario: Usuario = Depends(usuario_actual)) -> Usuario:
    if usuario.rol != "ADMIN":
        raise HTTPException(status_code=403, detail="Acceso denegado. Se requiere rol de Administrador.")
    return usuario


@app.get("/api/chatbot/stats")
def stats(_: Usuario = Depends(_solo_admin)):
    with db.SessionLocal() as dbs:
        return db.estadisticas(dbs)


@app.get("/api/chatbot/model")
def modelo(_: Usuario = Depends(_solo_admin)):
    if not _metricas:
        raise HTTPException(status_code=503, detail="Las métricas del modelo se están calculando; intenta en unos segundos.")
    return _metricas
