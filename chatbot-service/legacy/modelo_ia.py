# -*- coding: utf-8 -*-
"""
modelo_ia.py
============================================================================
FACHADA DEL MODELO DE IA DEL CHATBOT3
============================================================================
Reemplaza la "clasificacion de intenciones por interseccion de conjuntos"
del chatbot2 por un clasificador de Machine Learning real:

    Texto del usuario
        |
        v
    TF-IDF (convierte el texto en un vector numerico ponderado, con
            palabras sueltas y pares de palabras consecutivas)
        |
        v
    Regresion logistica (softmax) entrenada con ejemplos en español;
        devuelve una probabilidad por cada intencion
        |
        v
    Intencion mas probable + nivel de confianza (0 a 1)

Este modulo ELIGE el motor automaticamente:
    - modelo_ia_sklearn.py  -> preferido en maquinas sin restricciones
    - modelo_ia_numpy.py    -> respaldo, implementacion desde cero en
                               numpy (necesario con Smart App Control de
                               Windows activo, que bloquea las DLL de
                               scipy/scikit-learn)

Ambos motores usan el mismo preprocesamiento (texto_utils.py) y el mismo
dataset (datos_entrenamiento.json), por lo que el chatbot funciona igual
con cualquiera.

Ventajas del modelo IA sobre el chatbot2:
    - Entiende frases que NUNCA vio: "a como esta la licuadora" y
      "dime el valor de la licuadora" caen en la misma intencion (precio)
      aunque no compartan palabras clave exactas.
    - Entrega una CONFIANZA: si el modelo esta inseguro, el chatbot pide
      aclaracion en lugar de adivinar.
    - Se evalua con metricas (precision, recall, F1) y mejora agregando
      mas frases al dataset JSON.

Ejecutar este archivo directamente entrena el modelo activo y muestra
sus metricas:   python modelo_ia.py
============================================================================
"""

CONFIANZA_MINIMA = 0.35

# Si la probabilidad queda por debajo de este valor, el chatbot responde
# "no entendi" en lugar de adivinar (mejora clave sobre chatbot2).


_MOTOR = None  # cache del veredicto (comprobarlo cuesta, solo se hace una vez)


def motor_activo():
    """
    Devuelve el nombre del motor de IA que se esta usando:
    'scikit-learn' si funciona de verdad; si no, 'numpy puro'.

    No basta con 'import sklearn': Smart App Control de Windows bloquea
    las DLL de scipy de forma INTERMITENTE (a veces pasa, a veces no).
    Por eso se hace una prueba funcional minima: entrenar un mini modelo
    real. Si alguna DLL falta, falla aqui y se usa numpy.
    """
    global _MOTOR
    if _MOTOR is None:
        try:
            from sklearn.feature_extraction.text import TfidfVectorizer
            from sklearn.linear_model import LogisticRegression

            # Prueba funcional: carga TODAS las DLL que sklearn necesita
            mini = TfidfVectorizer().fit_transform(
                ["hola que tal", "adios amigo", "hola de nuevo", "chao chao"])
            LogisticRegression(max_iter=100).fit(mini, [0, 1, 0, 1])
            _MOTOR = "scikit-learn"
        except Exception:
            _MOTOR = "numpy puro"
    return _MOTOR


def _backend():
    """Importa y devuelve el modulo del motor disponible."""
    if motor_activo() == "scikit-learn":
        import modelo_ia_sklearn as backend
    else:
        import modelo_ia_numpy as backend
    return backend


def entrenar(mostrar_metricas=True):
    """Entrena el motor activo y guarda el modelo resultante en disco."""
    return _backend().entrenar(mostrar_metricas=mostrar_metricas)


def cargar_modelo():
    """Carga el modelo entrenado; lo entrena si aun no existe."""
    return _backend().cargar_modelo()


def clasificar(texto):
    """
    Clasifica una frase del usuario.
    Devuelve (intencion, confianza), con confianza entre 0 y 1.
    """
    return _backend().clasificar(texto)


# ---------------------------------------------------------------------------
# Ejecucion directa: python modelo_ia.py
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    print("=" * 60)
    print("   ENTRENAMIENTO DEL MODELO DE IA (TF-IDF + Reg. Logistica)")
    print(f"   Motor activo: {motor_activo()}")
    print("=" * 60)
    entrenar(mostrar_metricas=True)

    # Demostracion: frases que el chatbot2 NO entenderia por palabras clave
    print("\nPrueba de generalizacion (frases fuera del dataset):")
    pruebas = [
        "a como anda el valor de la cafetera",   # intencion esperada: precio
        "se malogro mi plancha",                 # intencion esperada: garantia
        "en donde anda mi paquete 1002",         # intencion esperada: pedido
        "buenisimo te lo agradesco",             # intencion esperada: agradecimiento
        "cual es la capital de francia",         # fuera de dominio -> no entendi
    ]
    for frase in pruebas:
        intencion, conf = clasificar(frase)
        aviso = "" if conf >= CONFIANZA_MINIMA else "  (baja confianza -> no entendi)"
        print(f"  '{frase}'  ->  {intencion} ({conf:.0%}){aviso}")
