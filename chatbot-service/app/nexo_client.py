"""Cliente REST hacia los microservicios de NEXO MARKET.

El chatbot NO tiene acceso a las tablas de otros servicios: consulta el
catálogo y los pedidos por sus APIs (respeta Database per Service). Para los
pedidos reenvía el JWT del usuario, así order-service solo devuelve lo suyo.
"""
import time
from urllib.parse import quote

import httpx

from . import config

_cliente = httpx.Client(timeout=5.0)
_cache: dict[str, tuple[float, object]] = {}
TTL_CATALOGO = 60  # segundos


def _cacheado(clave, cargar):
    ahora = time.monotonic()
    if clave in _cache and ahora - _cache[clave][0] < TTL_CATALOGO:
        return _cache[clave][1]
    valor = cargar()
    _cache[clave] = (ahora, valor)
    return valor


def productos() -> list[dict]:
    def cargar():
        r = _cliente.get(f"{config.CATALOG_URL}/api/catalog/products")
        r.raise_for_status()
        return r.json()["productos"]

    return _cacheado("productos", cargar)


def categorias() -> list[dict]:
    def cargar():
        r = _cliente.get(f"{config.CATALOG_URL}/api/catalog/categories")
        r.raise_for_status()
        return r.json()["categorias"]

    return _cacheado("categorias", cargar)


def producto(id_producto: str) -> dict | None:
    r = _cliente.get(f"{config.CATALOG_URL}/api/catalog/products/{quote(id_producto, safe='')}")
    return r.json()["producto"] if r.status_code == 200 else None


def mis_pedidos(token: str) -> list[dict]:
    r = _cliente.get(f"{config.ORDER_URL}/api/orders", headers={"Authorization": f"Bearer {token}"})
    r.raise_for_status()
    return r.json()["ordenes"]


def pedido(token: str, id_orden: str) -> dict | None:
    r = _cliente.get(f"{config.ORDER_URL}/api/orders/{quote(id_orden, safe='')}", headers={"Authorization": f"Bearer {token}"})
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()["orden"]
