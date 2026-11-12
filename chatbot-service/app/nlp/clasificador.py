"""Clasificador de intenciones: TF-IDF + regresión logística softmax en numpy.

Portado del chatbot3 (tematica 3) e implementado desde cero:

    texto → preprocesado → TF-IDF (unigramas + bigramas, tf sublineal, idf
    suavizado, norma L2) → softmax(XW + b) entrenado por descenso de
    gradiente con entropía cruzada + L2 → (intención, confianza)

El modelo se entrena en memoria al iniciar el servicio (≈1 s con el dataset
actual), así no se versionan binarios ni se usa pickle (riesgo de
deserialización insegura).
"""
import json
import math
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from .texto import preprocesar

RUTA_DATOS = Path(__file__).parent / "datos_entrenamiento.json"

EPOCAS = 2000
TASA_APRENDIZAJE = 0.5
L2 = 1e-4
TEMPERATURA = 1.2  # temperature scaling: calibra la confianza
PORCENTAJE_PRUEBA = 0.2


def cargar_dataset(ruta: Path = RUTA_DATOS):
    with open(ruta, encoding="utf-8") as f:
        dataset = json.load(f)
    frases, etiquetas = [], []
    for intencion, ejemplos in dataset.items():
        frases.extend(ejemplos)
        etiquetas.extend([intencion] * len(ejemplos))
    return frases, etiquetas


def _ngramas(texto: str) -> list[str]:
    tokens = preprocesar(texto).split()
    return tokens + [f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1)]


def _softmax(Z):
    Z = Z - Z.max(axis=1, keepdims=True)
    E = np.exp(Z)
    return E / E.sum(axis=1, keepdims=True)


@dataclass
class Clasificador:
    vocab: dict = field(default_factory=dict)
    idf: np.ndarray | None = None
    W: np.ndarray | None = None
    b: np.ndarray | None = None
    clases: list = field(default_factory=list)

    # ─── TF-IDF ───────────────────────────────────────────────────────────────
    def _ajustar_vocabulario(self, corpus):
        df: dict[str, int] = {}
        for frase in corpus:
            for ng in set(_ngramas(frase)):
                df[ng] = df.get(ng, 0) + 1
        orden = sorted(df)
        self.vocab = {ng: i for i, ng in enumerate(orden)}
        n = len(corpus)
        self.idf = np.array([math.log((1 + n) / (1 + df[ng])) + 1 for ng in orden])

    def _vectorizar(self, frases):
        X = np.zeros((len(frases), len(self.vocab)))
        for f, frase in enumerate(frases):
            conteos: dict[int, int] = {}
            for ng in _ngramas(frase):
                if ng in self.vocab:
                    conteos[self.vocab[ng]] = conteos.get(self.vocab[ng], 0) + 1
            for j, c in conteos.items():
                X[f, j] = 1.0 + math.log(c)
        X *= self.idf
        normas = np.linalg.norm(X, axis=1, keepdims=True)
        normas[normas == 0] = 1.0
        return X / normas

    # ─── Entrenamiento ────────────────────────────────────────────────────────
    def entrenar(self, frases, etiquetas):
        self.clases = sorted(set(etiquetas))
        y = np.array([self.clases.index(e) for e in etiquetas])
        self._ajustar_vocabulario(frases)
        X = self._vectorizar(frases)
        n, d = X.shape
        k = len(self.clases)
        Y = np.eye(k)[y]
        self.W = np.zeros((d, k))
        self.b = np.zeros(k)
        for _ in range(EPOCAS):
            G = (_softmax(X @ self.W + self.b) - Y) / n
            self.W -= TASA_APRENDIZAJE * (X.T @ G + L2 * self.W)
            self.b -= TASA_APRENDIZAJE * G.sum(axis=0)
        return self

    def clasificar(self, texto: str) -> tuple[str, float]:
        X = self._vectorizar([texto])
        if not X.any():  # ninguna palabra conocida
            return "desconocida", 0.0
        p = _softmax((X @ self.W + self.b) / TEMPERATURA)[0]
        i = int(p.argmax())
        return self.clases[i], float(p[i])


def evaluar(semilla: int = 42) -> dict:
    """Evaluación honesta: 80/20 estratificado; métricas sobre frases nunca vistas."""
    frases, etiquetas = cargar_dataset()
    clases = sorted(set(etiquetas))
    y = np.array([clases.index(e) for e in etiquetas])
    rng = np.random.default_rng(semilla)
    prueba = []
    for c in range(len(clases)):
        idx = np.where(y == c)[0]
        rng.shuffle(idx)
        prueba.extend(idx[: max(1, round(len(idx) * PORCENTAJE_PRUEBA))])
    prueba = np.array(sorted(prueba))
    entreno = np.setdiff1d(np.arange(len(y)), prueba)

    modelo = Clasificador().entrenar([frases[i] for i in entreno], [etiquetas[i] for i in entreno])
    pred = [modelo.clasificar(frases[i])[0] for i in prueba]
    reales = [etiquetas[i] for i in prueba]

    por_clase = {}
    for c in clases:
        tp = sum(p == c and r == c for p, r in zip(pred, reales))
        fp = sum(p == c and r != c for p, r in zip(pred, reales))
        fn = sum(p != c and r == c for p, r in zip(pred, reales))
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        por_clase[c] = {"precision": round(precision, 3), "recall": round(recall, 3), "f1": round(f1, 3), "soporte": int(sum(r == c for r in reales))}
    accuracy = sum(p == r for p, r in zip(pred, reales)) / len(reales)
    return {
        "frases_totales": len(frases),
        "frases_prueba": len(reales),
        "intenciones": len(clases),
        "accuracy": round(accuracy, 4),
        "macro_f1": round(sum(m["f1"] for m in por_clase.values()) / len(clases), 4),
        "por_intencion": por_clase,
    }


def validacion_cruzada(k: int = 5, semilla: int = 42) -> dict:
    """k-fold estratificado: cada frase se predice exactamente una vez sin haber sido vista."""
    frases, etiquetas = cargar_dataset()
    clases = sorted(set(etiquetas))
    rng = np.random.default_rng(semilla)
    pliegue = np.zeros(len(frases), dtype=int)
    for c in clases:
        idx = np.array([i for i, e in enumerate(etiquetas) if e == c])
        rng.shuffle(idx)
        pliegue[idx] = np.arange(len(idx)) % k
    aciertos, por_pliegue = 0, []
    confusion: dict[str, dict[str, int]] = {c: {} for c in clases}
    for f in range(k):
        ent = [i for i in range(len(frases)) if pliegue[i] != f]
        pru = [i for i in range(len(frases)) if pliegue[i] == f]
        m = Clasificador().entrenar([frases[i] for i in ent], [etiquetas[i] for i in ent])
        ok = 0
        for i in pru:
            pred = m.clasificar(frases[i])[0]
            ok += pred == etiquetas[i]
            confusion[etiquetas[i]][pred] = confusion[etiquetas[i]].get(pred, 0) + 1
        aciertos += ok
        por_pliegue.append(round(ok / len(pru), 4))
    errores = sorted(
        ((real, pred, n) for real, fila in confusion.items() for pred, n in fila.items() if pred != real),
        key=lambda x: -x[2],
    )[:8]
    return {
        "k": k,
        "accuracy_media": round(aciertos / len(frases), 4),
        "accuracy_por_pliegue": por_pliegue,
        "desviacion": round(float(np.std(por_pliegue)), 4),
        "confusiones_frecuentes": [{"real": r, "predicha": p, "veces": n} for r, p, n in errores],
    }


_MODELO: Clasificador | None = None


def modelo() -> Clasificador:
    global _MODELO
    if _MODELO is None:
        _MODELO = Clasificador().entrenar(*cargar_dataset())
    return _MODELO


if __name__ == "__main__":  # python -m app.nlp.clasificador
    print(json.dumps({"holdout_80_20": evaluar(), "validacion_cruzada": validacion_cruzada()}, indent=2, ensure_ascii=False))
