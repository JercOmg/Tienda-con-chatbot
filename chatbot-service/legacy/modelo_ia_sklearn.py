# -*- coding: utf-8 -*-
"""
modelo_ia_sklearn.py
============================================================================
MOTOR DE IA CON SCIKIT-LEARN (alternativa al motor numpy)
============================================================================
Misma arquitectura que modelo_ia_numpy.py pero usando las clases
estandar de la industria:

    Pipeline = TfidfVectorizer(preprocessor=preprocesar, ngram_range=(1,2))
             + LogisticRegression(max_iter=1000)

IMPORTANTE: este motor NO funciona en equipos con Smart App Control de
Windows activado (bloquea las DLL sin firma de scipy). El fachada
modelo_ia.py lo detecta y usa modelo_ia_numpy.py automaticamente.
En maquinas sin esa restriccion, este es el motor preferido.
============================================================================
"""

from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from texto_utils import cargar_dataset, preprocesar

RUTA_MODELO = Path(__file__).parent / "modelo_sklearn.joblib"

_MODELO = None  # cache del modelo ya cargado


def construir_pipeline():
    """Arquitectura del modelo: vectorizador TF-IDF + clasificador logistico."""
    return Pipeline([
        ("tfidf", TfidfVectorizer(
            preprocessor=preprocesar,   # limpieza custom (tildes, signos)
            ngram_range=(1, 2),         # palabras sueltas Y pares consecutivos
            sublinear_tf=True
        )),
        ("clf", LogisticRegression(max_iter=1000, C=10)),
    ])


def entrenar(mostrar_metricas=True):
    """
    1. Evalua con un 20% de frases reservadas (metricas honestas).
    2. Reentrena con el 100% y guarda el modelo final en .joblib.
    """
    frases, etiquetas = cargar_dataset()

    x_train, x_test, y_train, y_test = train_test_split(
        frases, etiquetas, test_size=0.2, random_state=42, stratify=etiquetas
    )

    if mostrar_metricas:
        pipeline_eval = construir_pipeline()
        pipeline_eval.fit(x_train, y_train)
        y_pred = pipeline_eval.predict(x_test)
        print(f"\nFrases de entrenamiento: {len(x_train)} | de prueba: {len(x_test)}")
        print(f"Precision global (accuracy): {accuracy_score(y_test, y_pred):.2%}")
        print("\nReporte por intencion:")
        print(classification_report(y_test, y_pred, zero_division=0))

    modelo_final = construir_pipeline()
    modelo_final.fit(frases, etiquetas)
    joblib.dump(modelo_final, RUTA_MODELO)
    return cargar_modelo()


def cargar_modelo():
    """Carga el modelo desde disco (una sola vez); si no existe, lo entrena."""
    global _MODELO
    if _MODELO is not None:
        return _MODELO
    if not RUTA_MODELO.exists():
        return entrenar(mostrar_metricas=True)
    _MODELO = joblib.load(RUTA_MODELO)
    return _MODELO


def clasificar(texto):
    """
    Devuelve (intencion, confianza) para una frase del usuario.
    La confianza es la probabilidad que LogisticRegression asigna a la
    intencion ganadora (predict_proba).
    """
    modelo = cargar_modelo()
    probabilidades = modelo.predict_proba([texto])[0]
    indice = probabilidades.argmax()
    return modelo.classes_[indice], float(probabilidades[indice])
