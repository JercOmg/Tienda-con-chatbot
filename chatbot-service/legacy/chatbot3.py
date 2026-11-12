# -*- coding: utf-8 -*-
"""
chatbot3.py
============================================================================
CHATBOT DE ATENCION AL CLIENTE - PRODUCTOS HOGAR (version con IA y BD)
============================================================================
Evolucion del chatbot2 (notebook de reglas):

  | Antes (chatbot2)                        | Ahora (chatbot3)                     |
  |-----------------------------------------|--------------------------------------|
  | Intenciones por interseccion de sets    | Modelo IA: TF-IDF + Reg. Logistica   |
  | Inventario/pedidos en diccionarios      | PostgreSQL en Docker                 |
  | Conversacion guardada en JSON suelto    | Conversacion guardada en la BD       |
  | Palabra clave no vista => no entiende   | Generaliza por similitud + confianza |

Arquitectura:
    Cliente (consola)
        -> chatbot3.py        (flujo, contexto entre turnos, respuestas)
            -> ia_externa.py  (MODO IA EXTERNA: Gemini via API key,
                               function calling contra la base de datos)
            -> modelo_ia.py   (MODO LOCAL: clasifica la intencion con ML;
                               es el respaldo si no hay key o falla Gemini)
            -> base_datos.py  (consulta y guarda todo en PostgreSQL)

Ejecutar:
    1) docker compose up -d          (dentro de la carpeta chatbot3)
    2) pip install -r requirements.txt
    3) (opcional) pega tu API key de Gemini en el archivo .env
    4) python chatbot3.py
============================================================================
"""

import string
import sys

from dotenv import load_dotenv

import base_datos
import ia_externa
import modelo_ia
from modelo_ia import clasificar, cargar_modelo, CONFIANZA_MINIMA

# Lee el archivo .env (GEMINI_API_KEY, GEMINI_MODELO) si existe
load_dotenv()

# Consola en UTF-8 para imprimir tildes y eñes sin errores en Windows
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")


# Genero gramatical para construir respuestas ("La licuadora", "El ventilador").
# Por defecto se asume "La"; agregar aqui nuevos productos con otro genero.
ARTICULOS = {"ventilador": "El", "horno": "El", "televisor": "El"}


def articulo(nombre):
    return ARTICULOS.get(nombre, "La")


# ---------------------------------------------------------------------------
# 1. RECONOCIMIENTO DE ENTIDADES (NER por reglas, ahora contra datos de la BD)
# ---------------------------------------------------------------------------
def normalizar(texto):
    """Minusculas, sin tildes ni signos (mismo criterio que el modelo de IA)."""
    remplazos = str.maketrans("áéíóúüñÁÉÍÓÚÜÑ", "aeiouunAEIOUUN")
    texto = texto.lower().translate(remplazos)
    return texto.translate(str.maketrans("", "", string.punctuation + "¿¡"))


def extraer_entidad_producto(entrada, catalogo):
    """
    Identifica productos mencionados por NOMBRE (licuadora/licuadoras)
    o por CODIGO de modelo (C100). El catalogo viene de la base de datos,
    no de un diccionario fijo en el codigo.
    """
    tokens = normalizar(entrada).split()
    encontrados = []
    for token in tokens:
        for nombre, modelo in catalogo:
            if token == nombre or token == modelo.lower():
                if nombre not in encontrados:
                    encontrados.append(nombre)
            elif token.endswith("s") and token[:-1] == nombre:
                if nombre not in encontrados:
                    encontrados.append(nombre)
    return encontrados


def extraer_entidad_numerica(entrada):
    """Devuelve los numeros escritos en la frase (posibles guias de pedido)."""
    return [t for t in normalizar(entrada).split() if t.isdigit()]


# ---------------------------------------------------------------------------
# 2. RESPUESTAS POR INTENCION (la intencion ahora la decide el modelo de IA)
# ---------------------------------------------------------------------------
def responder(intencion, productos, numeros, contexto):
    """
    Construye la respuesta consultando la base de datos real.
    Devuelve (texto_respuesta, producto_para_persistir).
    """
    bd = base_datos

    # -- Contexto entre turnos: si el usuario no nombra un producto pero la
    #    intencion lo necesita, reutiliza el ultimo producto mencionado.
    #    (ej: "cuanto cuesta la cafetera" -> "y tiene stock?" usa el contexto)
    if not productos and contexto["ultimo_producto"] and intencion in ("precio", "stock"):
        productos = [contexto["ultimo_producto"]]

    if intencion == "saludo":
        if contexto["ya_saludo"]:
            return "Hola de nuevo! Hay algo mas en lo que pueda ayudarte?", None
        contexto["ya_saludo"] = True
        return ("Hola! Soy tu asistente virtual con IA. Puedo darte precios, "
                "stock, seguimiento de pedidos, medios de pago y recomendaciones."), None

    if intencion == "precio":
        contexto["ultima_intencion"] = "precio"
        if not productos:
            return ("De que producto te gustaria saber el precio? Manejamos "
                    "licuadoras, cafeteras, aspiradoras, planchas y ventiladores."), None
        partes = []
        for prod in productos:
            info = bd.buscar_producto(prod)          # consulta SQL a PostgreSQL
            if info:
                partes.append(f"{articulo(info['nombre'])} {info['nombre']} "
                              f"(Mod. {info['modelo']}) tiene un valor de "
                              f"${info['precio']:,}.")
        return " ".join(partes), productos[0]

    if intencion == "stock":
        contexto["ultima_intencion"] = "stock"
        if not productos:
            return ("Manejamos licuadoras, cafeteras, aspiradoras, planchas y "
                    "ventiladores. Buscas alguno en especifico?"), None
        partes = []
        for prod in productos:
            info = bd.buscar_producto(prod)
            if info:
                estado = (f"{info['stock']} unidades disponibles"
                          if info["stock"] > 0 else "Agotado temporalmente")
                partes.append(f"Sobre {articulo(info['nombre']).lower()} "
                              f"{info['nombre']}, estado de inventario: {estado}.")
        return " ".join(partes), productos[0]

    if intencion == "pedido":
        contexto["ultima_intencion"] = "pedido"
        if not numeros:
            return ("Para rastrear tu envio, escribe el numero de tu pedido o "
                    "factura (ej. 1001)."), None
        pedido = bd.buscar_pedido(numeros[0])        # consulta SQL a PostgreSQL
        if pedido:
            return f"Revisando la guia {pedido['numero']}... {pedido['estado']}", None
        return (f"No encuentro la guia {numeros[0]} en nuestro sistema. "
                "Verifica el numero e intenta de nuevo."), None

    if intencion == "pago":
        return ("Aceptamos tarjetas de credito/debito, transferencias y pago "
                "contra entrega."), None

    if intencion == "garantia":
        extra = f"Lamento lo de tu {productos[0]}. " if productos else ""
        return (extra + "Todos nuestros productos cuentan con 12 meses de "
                "garantia por defectos de fabrica. Para un caso puntual puedo "
                "pasarte con un asesor (escribe 'asesor')."), None

    if intencion == "asesor":
        return ("Te transferire con un asesor de servicio al cliente. "
                "Por favor espera un momento en linea..."), None

    if intencion == "recomendacion":
        disponibles = bd.productos_en_stock()        # consulta SQL ordenada por precio
        if not disponibles:
            return "Por ahora no tenemos productos disponibles.", None
        lista = ", ".join(f"{articulo(p['nombre']).lower()} {p['nombre']} "
                          f"(${p['precio']:,})"
                          for p in disponibles[:3])
        return (f"Te recomiendo: {lista}. Son los mejores valorados y "
                "todos tienen stock. Quieres el precio de alguno?"), None

    if intencion == "agradecimiento":
        return "Con gusto! Estoy aqui para lo que necesites.", None

    # -- Fallback inteligente: baja confianza del modelo --------------------
    #    Si el modelo no esta seguro PERO se detecto un producto, entrega un
    #    resumen del producto (precio + stock) como hacian los chatbots regla.
    if productos:
        info = bd.buscar_producto(productos[0])
        if info:
            estado = f"{info['stock']} disponibles" if info["stock"] > 0 else "Agotado"
            return (f"{articulo(info['nombre'])} {info['nombre']} "
                    f"(Mod. {info['modelo']}) cuesta "
                    f"${info['precio']:,} y su estado actual es: {estado}."), productos[0]

    return ("Disculpa, no logre entender tu consulta con suficiente seguridad. "
            "Puedo ayudarte con precios, stock, pedidos, pagos, garantias o "
            "recomendaciones. Reformula tu pregunta por favor."), None


# ---------------------------------------------------------------------------
# 3. BUCLE PRINCIPAL DEL CHAT
# ---------------------------------------------------------------------------
def chatbot():
    print("=" * 64)
    print("   CHATBOT CON IA + BASE DE DATOS - PRODUCTOS HOGAR (chatbot3)")
    print("=" * 64)

    # 3a. Verificar base de datos antes de iniciar
    if not base_datos.verificar_conexion():
        print("\nSugerencia: dentro de la carpeta chatbot3 ejecuta "
              "'docker compose up -d' y vuelve a intentar.")
        return

    # 3b. Elegir el motor de IA: Gemini (si hay API key) o modelo local
    usar_gemini = False
    chat_ia = None
    if ia_externa.api_key_disponible():
        try:
            chat_ia = ia_externa.AsistenteGemini()
            usar_gemini = True
            print(f"Modo IA: Google Gemini (externa, modelo {chat_ia.modelo_actual})")
        except Exception as e:
            print(f"[AVISO] No se pudo iniciar Gemini: {e}")
            print("[AVISO] Se usara el modelo local.")
    if not usar_gemini:
        print(f"Modo IA: modelo local ({modelo_ia.motor_activo()})")
        cargar_modelo()
    catalogo = base_datos.obtener_nombres_productos()

    print("Chatbot: Bienvenido a nuestra tienda de productos domesticos.")
    print("Chatbot: En que puedo ayudarte hoy? (Escribe 'salir' para terminar)")
    print("-" * 64)

    # 3c. Memoria de conversacion: el historial ahora se guarda en PostgreSQL
    sesion_id = base_datos.iniciar_sesion()
    turno = 0
    contexto = {
        "ultimo_producto": None,    # ultimo producto mencionado
        "ultima_intencion": None,   # ultima intencion detectada
        "ya_saludo": False,         # evita repetir el saludo inicial
    }

    while True:
        try:
            entrada = input("Cliente: ").strip()
        except (EOFError, KeyboardInterrupt):
            entrada = "salir"       # Ctrl+D / Ctrl+C cierran con orden

        if not entrada:
            continue

        turno += 1
        productos = extraer_entidad_producto(entrada, catalogo)
        numeros = extraer_entidad_numerica(entrada)

        # "salir" escrito a mano siempre cierra (no depende de la IA)
        salir = entrada.lower() in {"salir", "exit", "quit"}

        respuesta, producto = "", None
        intencion, confianza = None, None

        # -- Camino A: IA externa (Gemini + function calling) ---------------
        #    Gemini mantiene su propio historial (memoria de conversacion)
        #    y llama solo las herramientas de ia_externa.py para consultar
        #    la base de datos.
        if usar_gemini:
            try:
                respuesta = chat_ia.responder(entrada)
                intencion = "gemini"
                if productos:
                    producto = productos[0]   # trazabilidad en la BD
            except Exception as e:
                print(f"\n[AVISO] Fallo la llamada a Gemini: {e}")
                print("[AVISO] Se continua con el modelo local.\n")
                usar_gemini = False           # degrada al modo local
                cargar_modelo()               # precarga el respaldo local

        # -- Camino B: modelo local (TF-IDF + softmax) ----------------------
        if not usar_gemini:
            intencion, confianza = clasificar(entrada)

            # Atajos de robustez:
            # a) escribio una guia y el modelo dudo -> consulta de pedido
            if numeros and intencion != "pedido" and confianza < CONFIANZA_MINIMA:
                intencion = "pedido"
            # b) el modelo no esta seguro -> no adivinar: responder con lo
            #    que si se sabe o pedir aclaracion
            elif confianza < CONFIANZA_MINIMA:
                intencion = "desconocida"
            if salir:
                intencion = "despedida"

            respuesta, producto = responder(intencion, productos,
                                            numeros, contexto)

        if intencion == "despedida" or salir:
            respuesta = "Gracias por visitarnos. Que tengas un excelente dia!"
            print(f"Chatbot: {respuesta}")
            base_datos.guardar_mensaje(sesion_id, turno, "cliente", entrada,
                                       "despedida", confianza, None)
            base_datos.guardar_mensaje(sesion_id, turno, "chatbot", respuesta)
            break
        print(f"Chatbot: {respuesta}")
        print("-" * 64)

        # 3d. Persistencia del turno en la base de datos (antes: JSON)
        base_datos.guardar_mensaje(sesion_id, turno, "cliente", entrada,
                                   intencion, confianza, producto)
        base_datos.guardar_mensaje(sesion_id, turno, "chatbot", respuesta)

        if producto:
            contexto["ultimo_producto"] = producto

    # 3e. Cierre de sesion y resumen con datos reales de la BD
    base_datos.cerrar_sesion(sesion_id, turno)
    stats = base_datos.resumen_general()
    print("=" * 64)
    print(f"Conversacion guardada en PostgreSQL (sesion #{sesion_id}, "
          f"{turno} turnos).")
    print(f"BD acumulada: {stats['sesiones']} sesiones | {stats['mensajes']} "
          f"mensajes | {stats['productos']} productos | {stats['pedidos']} pedidos")
    print("Para ver el historial:")
    print("  docker exec -it chatbot3-db psql -U chatbot -d tienda_db "
          "-c \"SELECT turno, rol, texto FROM mensajes ORDER BY id;\"")
    print("=" * 64)


if __name__ == "__main__":
    chatbot()
