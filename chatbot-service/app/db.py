"""Persistencia del chatbot con SQLAlchemy (ORM) sobre el esquema `chatbot`."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import BigInteger, DateTime, Float, ForeignKey, Integer, String, Text, Uuid, create_engine, func, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from . import config

engine = create_engine(config.DB_URL, pool_size=5, max_overflow=5, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def _now():
    return datetime.now(timezone.utc)


class Sesion(Base):
    __tablename__ = "sesiones"
    __table_args__ = {"schema": "chatbot"}

    id_sesion: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    id_usuario: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    motor: Mapped[str] = mapped_column(String(30), nullable=False)
    ultimo_producto: Mapped[str | None] = mapped_column(String(100))
    ultima_intencion: Mapped[str | None] = mapped_column(String(50))
    total_turnos: Mapped[int] = mapped_column(Integer, default=0)
    iniciada_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    actualizada_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Mensaje(Base):
    __tablename__ = "mensajes"
    __table_args__ = {"schema": "chatbot"}

    id_mensaje: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    id_sesion: Mapped[uuid.UUID] = mapped_column(ForeignKey("chatbot.sesiones.id_sesion", ondelete="CASCADE"))
    rol: Mapped[str] = mapped_column(String(10))
    texto: Mapped[str] = mapped_column(Text)
    intencion: Mapped[str | None] = mapped_column(String(50))
    confianza: Mapped[float | None] = mapped_column(Float)
    producto: Mapped[str | None] = mapped_column(String(100))
    latencia_ms: Mapped[int | None] = mapped_column(Integer)
    creado_en: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RespuestaFAQ(Base):
    __tablename__ = "respuestas_faq"
    __table_args__ = {"schema": "chatbot"}

    intencion: Mapped[str] = mapped_column(String(50), primary_key=True)
    respuesta: Mapped[str] = mapped_column(Text)


# ─── Repositorio ──────────────────────────────────────────────────────────────
def obtener_o_crear_sesion(db, id_usuario: uuid.UUID, id_sesion: uuid.UUID | None, motor: str) -> Sesion:
    if id_sesion:
        sesion = db.get(Sesion, id_sesion)
        # Una sesión solo puede continuarla su dueño
        if sesion and sesion.id_usuario == id_usuario:
            return sesion
    sesion = Sesion(id_usuario=id_usuario, motor=motor)
    db.add(sesion)
    db.flush()
    return sesion


def guardar_turno(db, sesion: Sesion, texto_usuario, respuesta, intencion, confianza, producto, latencia_ms):
    db.add(Mensaje(id_sesion=sesion.id_sesion, rol="usuario", texto=texto_usuario, intencion=intencion, confianza=confianza, producto=producto))
    db.add(Mensaje(id_sesion=sesion.id_sesion, rol="bot", texto=respuesta, latencia_ms=latencia_ms))
    sesion.total_turnos += 1
    sesion.actualizada_en = _now()


def historial(db, id_usuario: uuid.UUID, id_sesion: uuid.UUID, limite=50):
    sesion = db.get(Sesion, id_sesion)
    if not sesion or sesion.id_usuario != id_usuario:
        return []
    filas = db.scalars(select(Mensaje).where(Mensaje.id_sesion == id_sesion).order_by(Mensaje.id_mensaje).limit(limite))
    return [{"rol": m.rol, "texto": m.texto, "creado_en": m.creado_en.isoformat()} for m in filas]


def respuesta_faq(db, intencion: str) -> str | None:
    faq = db.get(RespuestaFAQ, intencion)
    return faq.respuesta if faq else None


def estadisticas(db):
    filas = db.execute(
        select(Mensaje.intencion, func.count(), func.avg(Mensaje.confianza))
        .where(Mensaje.rol == "usuario")
        .group_by(Mensaje.intencion)
        .order_by(func.count().desc())
    ).all()
    total_sesiones = db.scalar(select(func.count()).select_from(Sesion))
    return {
        "sesiones": total_sesiones,
        "intenciones": [{"intencion": i, "mensajes": n, "confianza_media": round(c, 3) if c is not None else None} for i, n, c in filas],
    }
