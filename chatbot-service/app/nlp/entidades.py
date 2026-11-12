"""Reconocimiento de entidades por reglas: productos, categorías y números de pedido.

Los productos se buscan contra el catálogo REAL (leído de catalog-service).
Como los nombres comerciales están en inglés ("Aurora Headphones") y los
clientes escriben en español ("audífonos aurora"), se usa un diccionario de
sinónimos español → términos del catálogo.
"""
import re

from .texto import preprocesar, singular

SINONIMOS = {
    "audifono": ["headphones", "buds", "headset"], "diadema": ["headset", "headphones"], "auricular": ["headphones", "buds"],
    "reloj": ["watch", "clock"], "smartwatch": ["watch"], "mochila": ["pack"], "bolso": ["bag", "sling"], "morral": ["pack"],
    "lampara": ["lamp", "light"], "luz": ["light", "lamp", "led"], "teclado": ["keyboard"], "taza": ["mug"], "pocillo": ["mug"],
    "parlante": ["speaker", "cube"], "bafle": ["speaker"], "bocina": ["speaker"], "microfono": ["mic"], "tableta": ["tablet"],
    "raton": ["mouse"], "pantalla": ["monitor"], "dron": ["drone"], "maleta": ["trolley", "case"], "billetera": ["wallet"],
    "cartera": ["wallet"], "gafa": ["sunglasses"], "lente": ["sunglasses"], "silla": ["chair"], "control": ["gamepad"],
    "mando": ["gamepad"], "tapete": ["mat"], "botella": ["bottle"], "termo": ["bottle"], "masajeador": ["massage"],
    "pistola": ["massage", "gun"], "cuerda": ["rope"], "lazo": ["rope"], "manta": ["blanket"], "cobija": ["blanket"],
    "bombillo": ["bulb"], "foco": ["bulb"], "cafe": ["coffee", "pour"], "cafetera": ["coffee", "pour"], "matera": ["pot"],
    "maceta": ["pot"], "despertador": ["alarm", "sunrise"], "difusor": ["diffuser"], "camara": ["webcam", "capture"],
    "bateria": ["power", "bank"], "cargador": ["power", "bank"], "disco": ["ssd"], "lector": ["reader"], "libro": ["reader"],
    "enchufe": ["plug"], "tornamesa": ["turntable", "vinyl"], "tocadisco": ["turntable", "vinyl"], "radio": ["radio"],
    "barra": ["soundbar"], "organizador": ["organizer", "case"], "paraguas": ["umbrella"], "sombrilla": ["umbrella"],
    "llavero": ["key", "finder"], "localizador": ["finder"], "soporte": ["grip", "stand"], "funda": ["sleeve"],
    "cojin": ["cushion"], "antifaz": ["mask"], "banda": ["band"], "aro": ["ring"], "capturadora": ["capture"],
    "adaptador": ["hub"], "tira": ["strip"], "cinta": ["strip"],
}

# Palabras de los nombres que no identifican un producto por sí solas
GENERICAS = {"pro", "mini", "lite", "set", "one", "the", "x2", "x4", "usb", "c", "s2", "2", "1", "11", "20", "27", "4k", "5m", "1tb", "fm", "air", "smart", "self", "3d"}

CATEGORIAS = {
    "audio": ["audio", "sonido", "musica"],
    "tecnologia": ["tecnologia", "tech", "gadget", "electronica", "computador", "oficina"],
    "accesorios": ["accesorio", "viaje", "viajar", "viajero"],
    "hogar": ["hogar", "casa", "cocina", "decoracion", "escritorio"],
    "gaming": ["gaming", "gamer", "videojuego", "juego", "jugar", "stream"],
    "bienestar": ["bienestar", "ejercicio", "deporte", "gym", "gimnasio", "yoga", "salud", "descanso", "dormir", "entrenar"],
}

PATRON_PEDIDO = re.compile(r"\bnx[\s-]?(\d{4})(?:[\s-]?(\d{4}))?\b", re.IGNORECASE)


def _tokens_usuario(texto: str) -> set[str]:
    tokens = set()
    for t in preprocesar(texto).split():
        s = singular(t)
        tokens.update({t, s})
        tokens.update(SINONIMOS.get(s, []))
        tokens.update(SINONIMOS.get(t, []))
    return tokens


def _tokens_producto(p: dict) -> tuple[set[str], set[str]]:
    """(tokens distintivos de marca/modelo, tokens descriptivos)."""
    nombre = {t for t in preprocesar(p["nombre"]).split() if t not in GENERICAS}
    slug = {t for t in p["id_producto"].split("-") if t not in GENERICAS}
    todos = nombre | slug
    # La primera palabra suele ser la marca/línea (Aurora, Orbit, Terra...)
    marca = {preprocesar(p["nombre"]).split()[0]}
    return marca, todos


def buscar_productos(texto: str, catalogo: list[dict], limite: int = 5) -> list[dict]:
    """Devuelve los productos mencionados, ordenados por relevancia."""
    usuario = _tokens_usuario(texto)
    puntajes = []
    for p in catalogo:
        marca, todos = _tokens_producto(p)
        coincidencias = usuario & todos
        if not coincidencias:
            continue
        puntaje = len(coincidencias) + 2 * len(usuario & marca)
        puntajes.append((puntaje, p.get("stock_disponible", 0), p))
    if not puntajes:
        return []
    # Desempate: primero el modelo base (id más corto: orbit-watch antes que
    # orbit-watch-lite) y luego el de mayor stock
    puntajes.sort(key=lambda x: (-x[0], len(x[2]["id_producto"]), -x[1]))
    mejor = puntajes[0][0]
    # Solo los de mayor puntaje: "orbit watch" no debe traer todos los relojes
    return [p for s, _, p in puntajes if s == mejor][:limite]


def detectar_categoria(texto: str) -> str | None:
    tokens = {singular(t) for t in preprocesar(texto).split()} | set(preprocesar(texto).split())
    for slug, palabras in CATEGORIAS.items():
        if tokens & set(palabras):
            return slug
    return None


def detectar_pedido(texto: str) -> str | None:
    m = PATRON_PEDIDO.search(texto)
    if not m:
        return None
    return f"NX-{m.group(1)}" + (f"-{m.group(2)}" if m.group(2) else "")
