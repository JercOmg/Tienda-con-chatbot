"""Pruebas unitarias del NLP del asistente NEXI (sin red ni base de datos).

Ejecutar:  pytest -q   (desde chatbot-service/)
"""
import pytest

from app.nlp import clasificador, entidades
from app.nlp.texto import preprocesar, singular

CATALOGO = [
    {"id_producto": "aurora-headphones", "nombre": "Aurora Headphones", "stock_disponible": 45, "categoria_slug": "audio"},
    {"id_producto": "aurora-mini", "nombre": "Aurora Mini", "stock_disponible": 35, "categoria_slug": "audio"},
    {"id_producto": "echo-buds", "nombre": "Echo Buds Pro", "stock_disponible": 60, "categoria_slug": "audio"},
    {"id_producto": "orbit-watch", "nombre": "Orbit Watch S2", "stock_disponible": 20, "categoria_slug": "tecnologia"},
    {"id_producto": "orbit-watch-lite", "nombre": "Orbit Watch Lite", "stock_disponible": 40, "categoria_slug": "tecnologia"},
    {"id_producto": "terra-pack", "nombre": "Terra Everyday Pack", "stock_disponible": 35, "categoria_slug": "accesorios"},
    {"id_producto": "cloud-mug", "nombre": "Cloud Ceramic Mug", "stock_disponible": 80, "categoria_slug": "hogar"},
]


# ─── Preprocesamiento ─────────────────────────────────────────────────────────
def test_preprocesar_quita_tildes_y_signos():
    assert preprocesar("¿Cuánto CUESTA el envío?") == "cuanto cuesta el envio"


@pytest.mark.parametrize("plural,esperado", [("audifonos", "audifono"), ("relojes", "reloj"), ("tazas", "taza"), ("mes", "mes")])
def test_singular(plural, esperado):
    assert singular(plural) == esperado


# ─── Clasificador de intenciones ──────────────────────────────────────────────
@pytest.fixture(scope="module")
def modelo():
    return clasificador.modelo()


@pytest.mark.parametrize(
    "frase,intencion",
    [
        ("hola buenas tardes", "saludo"),
        ("muchas gracias por todo", "agradecimiento"),
        ("cuanto vale el reloj", "precio"),
        ("hay unidades disponibles de la mochila", "stock"),
        ("donde esta mi pedido", "estado_pedido"),
        ("quiero ver mis compras", "mis_pedidos"),
        ("cuanto se demora el envio", "envio"),
        ("quiero devolver un producto", "devolucion"),
        ("puedo pagar con pse", "pago"),
        ("se me dano el producto", "garantia"),
        ("olvide mi contrasena", "cuenta"),
        ("quiero hablar con un asesor", "asesor"),
        ("que me recomiendas", "recomendacion"),
    ],
)
def test_intenciones_conocidas(modelo, frase, intencion):
    pred, conf = modelo.clasificar(frase)
    assert pred == intencion
    assert 0 < conf <= 1


def test_frase_sin_vocabulario_conocido_no_adivina(modelo):
    assert modelo.clasificar("xyzzy qwerty") == ("desconocida", 0.0)


def test_confianza_menor_fuera_de_dominio(modelo):
    _, dentro = modelo.clasificar("cuanto cuesta el envio")
    _, fuera = modelo.clasificar("cual es la capital de mongolia")
    assert fuera < dentro


def test_validacion_cruzada_supera_linea_base():
    cv = clasificador.validacion_cruzada(k=5)
    # Línea base (adivinar la clase más frecuente) ≈ 9 %; se exige un modelo útil
    assert cv["accuracy_media"] >= 0.70


# ─── Entidades ────────────────────────────────────────────────────────────────
def test_producto_por_marca_prioriza_modelo_base():
    r = entidades.buscar_productos("cuanto cuesta el orbit watch", CATALOGO)
    assert [p["id_producto"] for p in r][:1] == ["orbit-watch"]


def test_producto_por_sinonimo_en_espanol():
    ids = {p["id_producto"] for p in entidades.buscar_productos("precio de los audifonos", CATALOGO)}
    assert {"aurora-headphones", "echo-buds"} <= ids
    assert "orbit-watch" not in ids


def test_marca_desambigua_entre_varios():
    r = entidades.buscar_productos("audifonos aurora", CATALOGO)
    assert r[0]["id_producto"] == "aurora-headphones"


def test_sin_producto():
    assert entidades.buscar_productos("hola que tal", CATALOGO) == []


@pytest.mark.parametrize(
    "texto,esperado",
    [("mi pedido NX-2048", "NX-2048"), ("orden nx 1975", "NX-1975"), ("NX-4821-9932 por favor", "NX-4821-9932"), ("pedido 2048", None)],
)
def test_detectar_pedido(texto, esperado):
    assert entidades.detectar_pedido(texto) == esperado


@pytest.mark.parametrize("texto,cat", [("algo para gaming", "gaming"), ("cosas para la casa", "hogar"), ("para hacer ejercicio", "bienestar"), ("hola", None)])
def test_detectar_categoria(texto, cat):
    assert entidades.detectar_categoria(texto) == cat
