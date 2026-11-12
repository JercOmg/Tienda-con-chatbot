# -*- coding: utf-8 -*-
"""
ia_externa.py
============================================================================
INTEGRACION CON IA EXTERNA: GOOGLE GEMINI (VIA API KEY)
============================================================================
Este modulo agrega un "cerebro" de lenguaje natural al chatbot:

  - Modo IA EXTERNA (hay GEMINI_API_KEY en .env):
    Gemini entiende CUALQUIER frase ("esa cosa de hacer jugos", "a como
    anda la de licuar") y decide solo cuando consultar la base de datos
    usando FUNCTION CALLING: el LLM pide datos, las funciones de este
    modulo los buscan en PostgreSQL y Gemini redacta la respuesta final.
    El LLM NUNCA inventa precios ni stock: solo redacta datos reales.

  - Modo LOCAL (sin key, sin internet o si Gemini falla):
    chatbot3.py usa el clasificador TF-IDF + softmax de modelo_ia.py.
    El modelo local queda como respaldo automatico.

Flujo del function calling:

    Cliente: "cuanto vale esa cosa de hacer jugos?"
        |
        v
    Gemini (necesita datos) -> llama a: consultar_producto("licuadora")
        |
        v
    La funcion consulta PostgreSQL y devuelve {precio: 180000, stock: 15, ...}
        |
        v
    Gemini redacta: "La licuadora X200 cuesta $180.000 y hay 15 unidades..."

Para usar: consigue tu API key gratis en https://aistudio.google.com/apikey
y pegala en el archivo .env (GEMINI_API_KEY=...).
============================================================================
"""

import os
import re

import base_datos
from texto_utils import preprocesar

# ---------------------------------------------------------------------------
# Instrucciones del sistema: el "rol" y las reglas del asistente.
# Esto es lo que el LLM lee antes de cada conversacion.
# ---------------------------------------------------------------------------
INSTRUCCIONES_SISTEMA = """
Eres el asistente virtual de una tienda de productos del hogar
(licuadoras, cafeteras, aspiradoras, planchas, ventiladores).
Respondes SIEMPRE en espanol, de forma breve, amable y natural.

Reglas obligatorias:
- Para cualquier dato de producto (precio, stock, modelos) o de pedidos,
  usa SIEMPRE las herramientas disponibles. NUNCA inventes precios,
  stocks ni estados de pedidos.
- Si no encuentras un producto o un pedido, dilo con claridad.
- Garantias: todos los productos tienen 12 meses por defectos de fabrica.
- Medios de pago: tarjetas de credito/debito, transferencias y pago
  contra entrega.
- Si piden hablar con un asesor humano, indica que uno se comunicara
  pronto y sugiere dejar su numero de contacto.
- Si la consulta no tiene relacion con la tienda, responde amablemente
  que solo puedes ayudar con temas de la tienda.
- Despidete con amabilidad cuando el usuario termine la conversacion.
"""


# ---------------------------------------------------------------------------
# HERRAMIENTAS (tools) que Gemini puede invocar.
# El docstring de cada funcion es la descripcion que el LLM ve para decidir
# cuando usarla. El retorno son SIEMPRE datos reales de la base de datos.
# ---------------------------------------------------------------------------
def _resolver_producto(consulta):
    """
    Convierte lo que escribio el usuario ('cafetera C100', 'licuadoras',
    'la de licuar') en el nombre exacto del catalogo, o None si no hay
    coincidencia.
    """
    texto = preprocesar(consulta)
    catalogo = base_datos.obtener_nombres_productos()  # [(nombre, modelo), ...]
    for token in texto.split():
        for nombre, modelo in catalogo:
            if token in (nombre, modelo.lower()) or (
                    token.endswith("s") and token[:-1] == nombre):
                return nombre
    for nombre, modelo in catalogo:
        if nombre in texto:
            return nombre
    return None


def consultar_producto(consulta: str) -> dict:
    """Consulta el precio, modelo y stock de un producto de la tienda.

    Args:
        consulta: nombre del producto tal como lo menciono el usuario
                  (ej. 'cafetera', 'licuadoras', 'C100'). Si no se sabe el
                  nombre exacto, pasar el texto del usuario y la funcion
                  intenta resolverlo.
    """
    nombre = _resolver_producto(consulta)
    if not nombre:
        return {"encontrado": False,
                "mensaje": "El producto no esta en el catalogo."}
    info = base_datos.buscar_producto(nombre)
    info["encontrado"] = True
    return info


def listar_productos_disponibles() -> list:
    """Lista los productos que tienen stock disponible, con nombre,
    modelo y precio, ordenados del mas barato al mas caro. Útil para
    recomendaciones, catálogo o comparar productos.
    """
    return base_datos.productos_en_stock()


def consultar_pedido(numero: str) -> dict:
    """Consulta el estado de un pedido a partir de su numero de guia.

    Args:
        numero: numero de guia o factura del pedido (ej. '1001'). Si el
                texto trae palabras de mas, la funcion extrae el numero.
    """
    coincidencia = re.search(r"\d+", str(numero))
    if not coincidencia:
        return {"encontrado": False,
                "mensaje": "No se recibio un numero de guia valido."}
    pedido = base_datos.buscar_pedido(coincidencia.group())
    if not pedido:
        return {"encontrado": False,
                "mensaje": "No existe un pedido con ese numero."}
    return {"encontrado": True, **pedido}


# ---------------------------------------------------------------------------
# Cliente de Gemini
# ---------------------------------------------------------------------------
class AsistenteGemini:
    """
    Sesion de conversacion con Gemini + RESPALDO AUTOMATICO DE MODELOS.

    Google a veces tiene picos de demanda por modelo (error 503 temporal).
    Para que el chatbot no se caiga por eso, la clase mantiene una cadena
    de modelos: empieza con el configurado en .env (GEMINI_MODELO) y, si
    esta sobrecargado, prueba automaticamente con el siguiente.

    Nota: al cambiar de modelo se pierde el historial de la conversacion
    (cada modelo mantiene el suyo). En la practica es transparente.
    """

    # Modelos de respaldo si el principal esta sobrecargado
    RESPALDOS = ["gemini-3.7-flash", "gemini-3.6-flash", "gemini-flash-latest"]

    def __init__(self):
        from google import genai
        from google.genai import types

        self._types = types
        self.cliente = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

        # Cadena: modelo configurado primero, luego los respaldos
        configurado = os.getenv("GEMINI_MODELO", "gemini-3.8-flash")
        self.modelos = [configurado] + [m for m in self.RESPALDOS
                                        if m != configurado]
        self.indice = 0
        self._chat = self._nuevo_chat()

    def _nuevo_chat(self):
        """Crea la sesion de chat con function calling automatico."""
        config = self._types.GenerateContentConfig(
            system_instruction=INSTRUCCIONES_SISTEMA,
            tools=[consultar_producto, listar_productos_disponibles,
                   consultar_pedido],
            temperature=0.3,   # respuestas estables, poco "creativas"
        )
        return self.cliente.chats.create(
            model=self.modelos[self.indice], config=config)

    @property
    def modelo_actual(self):
        return self.modelos[self.indice]

    def responder(self, texto_usuario, reintentos=2):
        """
        Envia un mensaje y devuelve el texto final (ya con los datos de
        las herramientas incorporados).

        Si el modelo esta sobrecargado (503), prueba el siguiente modelo
        de la cadena; si se acaban, reintenta y finalmente propaga el
        error para que chatbot3.py degrade al modelo local.
        """
        import time

        ultimo_error = None
        # Un barrido completo por la cadena de modelos + reintentos extra:
        # cada modelo tiene su propia cuota, asi que si uno esta agotado
        # (429) u ocupado (503), el siguiente puede responder igual.
        for _ in range(len(self.modelos) + reintentos):
            try:
                respuesta = self._chat.send_message(texto_usuario)
                return (respuesta.text
                        or "No pude generar una respuesta, intenta de nuevo.")
            except Exception as e:
                ultimo_error = e
                # 503 = modelo ocupado | 429 = cuota por minuto agotada
                sobrecargado = any(x in str(e) for x in
                                   ("503", "UNAVAILABLE", "429",
                                    "RESOURCE_EXHAUSTED"))
                if not sobrecargado:
                    raise                       # error real: no reintentar
                if self.indice + 1 < len(self.modelos):
                    anterior = self.modelo_actual
                    self.indice += 1
                    self._chat = self._nuevo_chat()
                    print(f"[INFO] Modelo {anterior} sin cuota u ocupado; "
                          f"cambiando a {self.modelo_actual}...")
                else:
                    time.sleep(4)               # todos ocupados: esperar
        raise ultimo_error


def api_key_disponible():
    """True si hay una API key configurada en .env o en el entorno."""
    return bool(os.getenv("GEMINI_API_KEY", "").strip())
