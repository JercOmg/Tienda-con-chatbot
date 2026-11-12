# -*- coding: utf-8 -*-
"""
texto_utils.py
============================================================================
UTILIDADES DE TEXTO COMPARTIDAS POR LOS DOS MOTORES DE IA
============================================================================
Contiene el preprocesamiento de texto y la carga del dataset de
entrenamiento. Tanto el motor numpy (modelo_ia_numpy.py) como el motor
scikit-learn (modelo_ia_sklearn.py) usan EXACTAMENTE el mismo
preprocesamiento, para que el comportamiento sea comparable.
============================================================================
"""

import json
import unicodedata
from pathlib import Path

RUTA_DATOS = Path(__file__).parent / "datos_entrenamiento.json"


def preprocesar(texto):
    """
    Limpia una frase: minusculas, sin tildes, sin signos de puntuacion.
    Es la version mejorada de limpiar_y_tokenizar() del chatbot2: aqui el
    texto limpio se entrega al modelo de IA, que aprende patrones.
    """
    texto = texto.lower()
    # Quita tildes descomponiendo el caracter en letra base + acento
    texto = unicodedata.normalize("NFD", texto)
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    # Conserva solo letras, numeros y espacios
    texto = "".join(c if c.isalnum() or c.isspace() else " " for c in texto)
    return " ".join(texto.split())


def cargar_dataset():
    """
    Lee datos_entrenamiento.json: un diccionario {intencion: [frases...]}.
    Agregar mas frases ahi es la forma directa de mejorar el modelo.
    """
    with open(RUTA_DATOS, encoding="utf-8") as f:
        dataset = json.load(f)

    frases, etiquetas = [], []
    for intencion, ejemplos in dataset.items():
        for frase in ejemplos:
            frases.append(frase)
            etiquetas.append(intencion)
    return frases, etiquetas
