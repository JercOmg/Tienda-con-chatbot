"""Motor conversacional local: modelo de IA (intención) + reglas deterministas (respuesta).

Flujo por turno:
  1. El clasificador TF-IDF/softmax decide la intención y su confianza.
  2. Las reglas extraen entidades (producto, categoría, número de pedido).
  3. Un árbol de decisión por intención construye la respuesta con datos
     REALES (catalog-service, order-service y la tabla chatbot.respuestas_faq).
  4. Si la confianza es baja, el bot no adivina: usa las entidades
     detectadas o pide reformular con sugerencias.
"""
from dataclasses import dataclass, field

from . import config, db, nexo_client
from .nlp import clasificador, entidades

ESTADOS = {
    "PENDIENTE": "está pendiente de pago",
    "PAGADA": "fue pagado y lo estamos preparando para el envío",
    "EN_CAMINO": "va en camino 🚚",
    "ENTREGADA": "ya fue entregado ✅",
    "CANCELADA": "fue cancelado",
}
SUGERENCIAS_BASE = ["¿Dónde está mi pedido?", "Recomiéndame algo", "¿Cuánto cuesta el envío?", "Medios de pago"]


@dataclass
class Respuesta:
    texto: str
    intencion: str
    confianza: float | None = None
    producto: str | None = None
    productos: list = field(default_factory=list)
    pedidos: list = field(default_factory=list)
    sugerencias: list = field(default_factory=list)


def _money(n) -> str:
    return f"${float(n):,.2f}"


def _tarjeta(p: dict) -> dict:
    return {k: p.get(k) for k in ("id_producto", "nombre", "precio", "stock_disponible", "accent", "categoria", "badge")}


def _tarjeta_pedido(o: dict) -> dict:
    return {"id_orden": o["id_orden"], "estado": o["estado"], "total": o["total"], "fecha": o.get("fecha_creacion")}


def _disponibilidad(p: dict) -> str:
    s = int(p.get("stock_disponible", 0))
    if s == 0:
        return "agotado por ahora"
    if s <= 5:
        return f"¡quedan solo {s} unidades!"
    return f"{s} unidades disponibles"


class MotorLocal:
    nombre = "local"

    def responder(self, texto: str, usuario, sesion, dbs) -> Respuesta:
        intencion, confianza = clasificador.modelo().clasificar(texto)
        catalogo = nexo_client.productos()
        productos = entidades.buscar_productos(texto, catalogo)
        categoria = entidades.detectar_categoria(texto)
        id_pedido = entidades.detectar_pedido(texto)

        # ─── Atajos de robustez sobre la decisión del modelo ──────────────────
        if id_pedido and intencion not in ("estado_pedido", "devolucion", "garantia"):
            intencion = "estado_pedido"  # un número NX-#### casi siempre es seguimiento
        elif confianza < config.CONFIANZA_MINIMA:
            intencion = "producto_detectado" if productos else "desconocida"

        # Memoria de contexto: "¿y hay stock?" se refiere al último producto
        if not productos and intencion in ("precio", "stock") and sesion.ultimo_producto:
            anterior = next((p for p in catalogo if p["id_producto"] == sesion.ultimo_producto), None)
            productos = [anterior] if anterior else []

        manejador = getattr(self, f"_r_{intencion}", self._r_desconocida)
        r = manejador(texto=texto, usuario=usuario, sesion=sesion, dbs=dbs, productos=productos, categoria=categoria, id_pedido=id_pedido, catalogo=catalogo)
        r.intencion, r.confianza = intencion, round(confianza, 4)
        if productos and not r.producto:
            r.producto = productos[0]["id_producto"]
        return r

    # ─── Conversación social ──────────────────────────────────────────────────
    def _r_saludo(self, sesion, **_):
        if sesion.total_turnos > 0:
            return Respuesta("¡Hola de nuevo! ¿En qué más te ayudo?", "saludo", sugerencias=SUGERENCIAS_BASE)
        return Respuesta(
            "¡Hola! Soy NEXI 🤖, el asistente virtual de NEXO MARKET. Puedo darte precios y disponibilidad, "
            "recomendarte productos, contarte el estado de tus pedidos y resolver dudas de envíos, pagos, garantías y devoluciones.",
            "saludo",
            sugerencias=SUGERENCIAS_BASE,
        )

    def _r_despedida(self, **_):
        return Respuesta("¡Gracias por escribirnos! Que tengas un excelente día. 👋", "despedida")

    def _r_agradecimiento(self, **_):
        return Respuesta("¡Con mucho gusto! ¿Hay algo más en lo que te pueda ayudar?", "agradecimiento", sugerencias=SUGERENCIAS_BASE)

    # ─── Catálogo ─────────────────────────────────────────────────────────────
    def _r_precio(self, productos, **_):
        if not productos:
            return Respuesta("¿De qué producto quieres saber el precio? Puedes decirme, por ejemplo, «audífonos», «Orbit Watch» o «mochila».", "precio",
                             sugerencias=["Precio de los audífonos", "Precio del Orbit Watch", "Recomiéndame algo"])
        lineas = [f"• {p['nombre']}: {_money(p['precio'])} ({_disponibilidad(p)})" for p in productos]
        intro = "Este es el precio:" if len(productos) == 1 else "Encontré estas opciones:"
        nota = "\n\nEl envío es gratis en compras superiores a $100." if any(float(p["precio"]) < 100 for p in productos) else ""
        return Respuesta(f"{intro}\n" + "\n".join(lineas) + nota, "precio", productos=[_tarjeta(p) for p in productos],
                         sugerencias=["¿Hay stock?", "Medios de pago", "¿Cuánto cuesta el envío?"])

    def _r_stock(self, productos, **_):
        if not productos:
            return Respuesta("¿De qué producto quieres saber la disponibilidad?", "stock", sugerencias=["Recomiéndame algo", "¿Qué categorías tienen?"])
        lineas = [f"• {p['nombre']}: {_disponibilidad(p)}" for p in productos]
        return Respuesta("Disponibilidad en bodega:\n" + "\n".join(lineas), "stock", productos=[_tarjeta(p) for p in productos],
                         sugerencias=["¿Cuánto cuesta?", "¿Cuánto tarda el envío?"])

    def _r_producto_detectado(self, productos, **_):
        p = productos[0]
        return Respuesta(f"{p['nombre']} cuesta {_money(p['precio'])} y está {_disponibilidad(p)}. {p.get('descripcion', '')}".strip(),
                         "producto_detectado", productos=[_tarjeta(x) for x in productos], sugerencias=["Medios de pago", "¿Cuánto cuesta el envío?"])

    def _r_recomendacion(self, categoria, productos, catalogo, **_):
        disponibles = [p for p in catalogo if int(p.get("stock_disponible", 0)) > 0]
        if productos:
            candidatos = [p for p in productos if int(p.get("stock_disponible", 0)) > 0] or productos
            titulo = "Te recomiendo estas opciones:"
        elif categoria:
            candidatos = [p for p in disponibles if p.get("categoria_slug") == categoria]
            titulo = f"Lo más destacado en {candidatos[0]['categoria'] if candidatos else categoria}:"
        else:
            destacados = {"Más vendido", "Popular", "Selección", "Nuevo"}
            candidatos = [p for p in disponibles if p.get("badge") in destacados]
            titulo = "Estos son nuestros productos más populares:"
        candidatos = sorted(candidatos, key=lambda p: (p.get("badge") not in ("Más vendido", "Popular"), -int(p.get("stock_disponible", 0))))[:3]
        if not candidatos:
            return Respuesta("Por ahora no tengo productos disponibles con esa descripción. ¿Quieres ver nuestras categorías?", "recomendacion",
                             sugerencias=["¿Qué categorías tienen?"])
        lineas = [f"• {p['nombre']} — {_money(p['precio'])}" for p in candidatos]
        return Respuesta(f"{titulo}\n" + "\n".join(lineas) + "\n\nToca una tarjeta para ver el detalle.", "recomendacion",
                         productos=[_tarjeta(p) for p in candidatos], sugerencias=["Algo para gaming", "Algo de bienestar", "Algo para el hogar"])

    def _r_categorias(self, **_):
        cats = nexo_client.categorias()
        lista = ", ".join(c["nombre"] for c in cats)
        return Respuesta(f"Manejamos estas categorías: {lista}. ¿Cuál te interesa?", "categorias",
                         sugerencias=[f"Recomiéndame algo de {c['nombre'].lower()}" for c in cats[:4]])

    # ─── Pedidos (datos del usuario autenticado vía order-service) ────────────
    def _r_estado_pedido(self, usuario, id_pedido, **_):
        if id_pedido:
            o = nexo_client.pedido(usuario.token, id_pedido)
            if not o:
                return Respuesta(f"No encuentro el pedido {id_pedido} en tu cuenta. Revisa el número (formato NX-1234) o escribe «mis pedidos» para ver tu historial.",
                                 "estado_pedido", sugerencias=["Mis pedidos"])
            return self._detalle_pedido(o)
        ordenes = nexo_client.mis_pedidos(usuario.token)
        if not ordenes:
            return Respuesta("Aún no tienes pedidos registrados. ¿Te ayudo a encontrar algo?", "estado_pedido", sugerencias=["Recomiéndame algo"])
        r = self._detalle_pedido(ordenes[0])
        r.texto = "Tu pedido más reciente: " + r.texto
        r.sugerencias = [f"Estado de {o['id_orden']}" for o in ordenes[1:4]]
        return r

    def _detalle_pedido(self, o: dict) -> Respuesta:
        items = o.get("detalles") or o.get("items") or []
        productos = ", ".join(f"{d['nombre_producto']} x{d['cantidad']}" for d in items)
        texto = f"el pedido {o['id_orden']} {ESTADOS.get(o['estado'], o['estado'].lower())}. Total: {_money(o['total'])}."
        if productos:
            texto += f" Productos: {productos}."
        if o.get("fecha_estimada_entrega") and o["estado"] in ("PAGADA", "EN_CAMINO"):
            texto += f" {o['fecha_estimada_entrega']}."
        return Respuesta(texto[0].upper() + texto[1:], "estado_pedido", pedidos=[_tarjeta_pedido(o)], sugerencias=["Mis pedidos", "Política de devoluciones"])

    def _r_mis_pedidos(self, usuario, **_):
        ordenes = nexo_client.mis_pedidos(usuario.token)
        if not ordenes:
            return Respuesta("Aún no tienes pedidos. ¡Cuando compres algo podrás seguirlo desde aquí!", "mis_pedidos", sugerencias=["Recomiéndame algo"])
        lineas = [f"• {o['id_orden']}: {o['estado'].replace('_', ' ').lower()} — {_money(o['total'])}" for o in ordenes[:5]]
        extra = f"\n(y {len(ordenes) - 5} más en «Mis pedidos»)" if len(ordenes) > 5 else ""
        return Respuesta(f"Tienes {len(ordenes)} pedido(s):\n" + "\n".join(lineas) + extra, "mis_pedidos",
                         pedidos=[_tarjeta_pedido(o) for o in ordenes[:5]], sugerencias=[f"Estado de {ordenes[0]['id_orden']}"])

    # ─── Políticas (base de conocimiento en BD) ───────────────────────────────
    def _faq(self, intencion, dbs, sugerencias):
        texto = db.respuesta_faq(dbs, intencion) or "Puedo ayudarte con eso a través de un asesor. Escribe «asesor»."
        return Respuesta(texto, intencion, sugerencias=sugerencias)

    def _r_envio(self, dbs, **_):
        return self._faq("envio", dbs, ["¿Dónde está mi pedido?", "Medios de pago"])

    def _r_devolucion(self, dbs, **_):
        return self._faq("devolucion", dbs, ["Mis pedidos", "Hablar con un asesor"])

    def _r_pago(self, dbs, **_):
        return self._faq("pago", dbs, ["¿Cuánto cuesta el envío?", "Recomiéndame algo"])

    def _r_garantia(self, dbs, **_):
        return self._faq("garantia", dbs, ["Mis pedidos", "Hablar con un asesor"])

    def _r_cuenta(self, dbs, **_):
        return self._faq("cuenta", dbs, ["Hablar con un asesor"])

    def _r_asesor(self, dbs, **_):
        return self._faq("asesor", dbs, [])

    def _r_desconocida(self, **_):
        return Respuesta(
            "Disculpa, no logré entender tu consulta. Puedo ayudarte con precios, disponibilidad, recomendaciones, "
            "el estado de tus pedidos, envíos, pagos, garantías y devoluciones. ¿Puedes reformularla?",
            "desconocida",
            sugerencias=SUGERENCIAS_BASE,
        )
