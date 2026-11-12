"""Preprocesamiento de texto compartido por el clasificador y el extractor de entidades."""
import unicodedata


def preprocesar(texto: str) -> str:
    """Minúsculas, sin tildes, sin signos de puntuación y espacios normalizados."""
    texto = unicodedata.normalize("NFD", texto.lower())
    texto = "".join(c for c in texto if not unicodedata.combining(c))
    texto = "".join(c if c.isalnum() or c.isspace() else " " for c in texto)
    return " ".join(texto.split())


def singular(token: str) -> str:
    """Singularización simple del español: 'audifonos' -> 'audifono', 'relojes' -> 'reloj'."""
    if len(token) > 4 and token.endswith("es") and token[-3] not in "aeiou":
        return token[:-2]
    if len(token) > 3 and token.endswith("s"):
        return token[:-1]
    return token
