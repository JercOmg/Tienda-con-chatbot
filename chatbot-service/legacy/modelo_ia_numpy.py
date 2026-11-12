# -*- coding: utf-8 -*-
"""
modelo_ia_numpy.py
============================================================================
MOTOR DE IA EN NUMPY PURO (sin scikit-learn)
============================================================================
Implementa desde cero las dos piezas del clasificador de intenciones:

  1) TF-IDF (Term Frequency - Inverse Document Frequency)
     Convierte cada frase en un vector numerico:
       - tokeniza en palabras sueltas y pares de palabras (bigramas)
       - tf  sublineal:   tf = 1 + ln(conteo)   si la palabra aparece
       - idf suavizado:   idf = ln((1+N)/(1+df)) + 1
       - multiplica tf * idf y normaliza el vector (norma L2 = 1)

  2) Regresion logistica multinomial (softmax)
     Clasificador lineal con una columna de pesos por cada intencion.
     Se entrena por DESCENSO DE GRADIENTE minimizando la entropia cruzada
     con regularizacion L2. Entrega una probabilidad por intencion, de la
     cual sale la "confianza" que usa el chatbot.

Se usa aqui porque Smart App Control de Windows bloquea las DLL de
scipy/scikit-learn (binarios sin firma). La matematica es la misma que
aplican TfidfVectorizer + LogisticRegression de scikit-learn.
============================================================================
"""

import math
from pathlib import Path

import numpy as np

from texto_utils import cargar_dataset, preprocesar

RUTA_MODELO = Path(__file__).parent / "modelo_numpy.npz"

# Hiperparametros del entrenamiento
# (elegidos experimentalmente: maximizan la separacion entre la confianza
#  de frases validas nuevas y la de frases fuera de dominio)
EPOCAS = 2000           # pasadas completas sobre el dataset
TASA_APRENDIZAJE = 0.5  # paso del descenso de gradiente
L2 = 1e-4               # regularizacion (castiga pesos muy grandes)
PORCENTAJE_PRUEBA = 0.2

# Calibracion de la confianza: dividir los puntajes del softmax por una
# TEMPERATURA suaviza las probabilidades (tecnica estandar: "temperature
# scaling") y hace que la confianza sea comparable entre frases vistas y
# nuevas, lo que permite fijar el umbral CONFIANZA_MINIMA del chatbot.
TEMPERATURA = 1.2

_MODELO = None  # cache del modelo ya cargado


# ---------------------------------------------------------------------------
# 1. TF-IDF
# ---------------------------------------------------------------------------
def _tokenizar_ngramas(texto):
    """Palabras sueltas (unigramas) + pares consecutivos (bigramas)."""
    tokens = preprocesar(texto).split()
    ngramas = list(tokens)
    ngramas += [f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1)]
    return ngramas


def _construir_vocabulario(corpus):
    """
    Crea el vocabulario (ngrama -> indice) y el vector idf a partir del
    corpus de entrenamiento. df = en cuantas frases aparece cada ngrama.
    """
    df = {}
    for frase in corpus:
        for ngrama in set(_tokenizar_ngramas(frase)):
            df[ngrama] = df.get(ngrama, 0) + 1

    vocab = {ngrama: i for i, ngrama in enumerate(sorted(df))}
    n = len(corpus)
    idf = np.array([math.log((1 + n) / (1 + df[ng])) + 1 for ng in sorted(df)])
    return vocab, idf


def _vectorizar(frases, vocab, idf):
    """Convierte una lista de frases en su matriz TF-IDF (una fila por frase)."""
    X = np.zeros((len(frases), len(vocab)))
    for f, frase in enumerate(frases):
        conteos = {}
        for ngrama in _tokenizar_ngramas(frase):
            if ngrama in vocab:
                conteos[vocab[ngrama]] = conteos.get(vocab[ngrama], 0) + 1
        for indice, conteo in conteos.items():
            X[f, indice] = 1.0 + math.log(conteo)   # tf sublineal
    X *= idf
    normas = np.linalg.norm(X, axis=1, keepdims=True)
    normas[normas == 0] = 1.0
    return X / normas                                # normalizacion L2


# ---------------------------------------------------------------------------
# 2. Regresion logistica softmax
# ---------------------------------------------------------------------------
def _softmax(Z):
    """Convierte puntajes en probabilidades (cada fila suma 1)."""
    Z = Z - Z.max(axis=1, keepdims=True)
    E = np.exp(Z)
    return E / E.sum(axis=1, keepdims=True)


def _descenso_gradiente(X, y_idx, clases, mostrar_metricas):
    """Entrena W y b minimizando entropia cruzada + regularizacion L2."""
    n, d = X.shape
    k = len(clases)
    Y = np.eye(k)[y_idx]                    # etiquetas en formato one-hot
    W = np.zeros((d, k))
    b = np.zeros(k)

    for _ in range(EPOCAS):
        P = _softmax(X @ W + b)             # probabilidades actuales
        G = (P - Y) / n                     # gradiente de la entropia cruzada
        W -= TASA_APRENDIZAJE * (X.T @ G + L2 * W)
        b -= TASA_APRENDIZAJE * G.sum(axis=0)

    return W, b


# ---------------------------------------------------------------------------
# 3. Evaluacion honesta (el modelo no ve las frases de prueba al entrenar)
# ---------------------------------------------------------------------------
def _division_estratificada(y_idx, n_clases, semilla=42):
    """Reserva el 20% de frases de cada intencion para prueba."""
    rng = np.random.default_rng(semilla)
    prueba = []
    for c in range(n_clases):
        indices = np.where(y_idx == c)[0]
        rng.shuffle(indices)
        k = max(1, round(len(indices) * PORCENTAJE_PRUEBA))
        prueba.extend(indices[:k])
    prueba = np.array(sorted(prueba))
    entrenamiento = np.setdiff1d(np.arange(len(y_idx)), prueba)
    return entrenamiento, prueba


def _metricas(y_real, y_pred, clases):
    """Accuracy global + precision/recall/F1 por intencion."""
    print(f"\nFrases de prueba (nunca vistas por el modelo): {len(y_real)}")
    print(f"Precision global (accuracy): {(y_real == y_pred).mean():.2%}")
    print(f"\n{'intencion':<18}{'precision':>10}{'recall':>9}{'f1':>8}{'soporte':>9}")
    for c, nombre in enumerate(clases):
        tp = ((y_pred == c) & (y_real == c)).sum()
        fp = ((y_pred == c) & (y_real != c)).sum()
        fn = ((y_pred != c) & (y_real == c)).sum()
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        soporte = (y_real == c).sum()
        print(f"{nombre:<18}{precision:>10.2f}{recall:>9.2f}{f1:>8.2f}{soporte:>9}")


# ---------------------------------------------------------------------------
# 4. Entrenamiento / carga / prediccion
# ---------------------------------------------------------------------------
def entrenar(mostrar_metricas=True):
    """
    Protocolo completo:
      1. Divide 80/20 estratificado y evalua con el 20% nunca visto.
      2. Reentrena con el 100% de los datos (modelo final).
      3. Guarda vocabulario, idf, W y b en modelo_numpy.npz.
    """
    frases, etiquetas = cargar_dataset()
    clases = sorted(set(etiquetas))
    y_idx = np.array([clases.index(e) for e in etiquetas])

    # --- Evaluacion con 80/20 ---
    if mostrar_metricas:
        ent, pru = _division_estratificada(y_idx, len(clases))
        vocab_ev, idf_ev = _construir_vocabulario([frases[i] for i in ent])
        X_ent = _vectorizar([frases[i] for i in ent], vocab_ev, idf_ev)
        X_pru = _vectorizar([frases[i] for i in pru], vocab_ev, idf_ev)
        W_ev, b_ev = _descenso_gradiente(X_ent, y_idx[ent], clases, False)
        y_pred_pru = (X_pru @ W_ev + b_ev).argmax(axis=1)
        _metricas(y_idx[pru], y_pred_pru, clases)

    # --- Modelo final con todos los datos ---
    vocab, idf = _construir_vocabulario(frases)
    X = _vectorizar(frases, vocab, idf)
    W, b = _descenso_gradiente(X, y_idx, clases, False)

    np.savez(RUTA_MODELO,
             W=W, b=b, idf=idf,
             vocab=np.array(sorted(vocab), dtype=object),
             clases=np.array(clases, dtype=object))
    return cargar_modelo()


def cargar_modelo():
    """Carga el modelo desde disco (una sola vez); si no existe, lo entrena."""
    global _MODELO
    if _MODELO is not None:
        return _MODELO
    if not RUTA_MODELO.exists():
        return entrenar(mostrar_metricas=True)

    datos = np.load(RUTA_MODELO, allow_pickle=True)
    vocab = {ngrama: i for i, ngrama in enumerate(datos["vocab"])}
    _MODELO = {"vocab": vocab, "idf": datos["idf"],
               "W": datos["W"], "b": datos["b"],
               "clases": [str(c) for c in datos["clases"]]}
    return _MODELO


def clasificar(texto):
    """
    Devuelve (intencion, confianza) para una frase del usuario.
    La confianza es la probabilidad softmax (calibrada con TEMPERATURA)
    de la intencion ganadora.
    """
    modelo = cargar_modelo()
    X = _vectorizar([texto], modelo["vocab"], modelo["idf"])
    Z = (X @ modelo["W"] + modelo["b"]) / TEMPERATURA
    probabilidades = _softmax(Z)[0]
    indice = int(probabilidades.argmax())
    return modelo["clases"][indice], float(probabilidades[indice])
