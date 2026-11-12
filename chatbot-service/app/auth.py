"""Validación del JWT emitido por auth-service (mismo secreto HS256)."""
import uuid
from dataclasses import dataclass

import jwt
from fastapi import Header, HTTPException

from . import config


@dataclass
class Usuario:
    id_usuario: uuid.UUID
    correo: str
    rol: str
    token: str  # se reenvía a order-service para consultar SOLO los pedidos del usuario


def usuario_actual(authorization: str = Header(default="")) -> Usuario:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token requerido. Acceso denegado.")
    token = authorization[7:]
    try:
        datos = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"])
        return Usuario(uuid.UUID(datos["id_usuario"]), datos["correo"], datos["rol"], token)
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Token inválido o expirado.")
