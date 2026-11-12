# -*- coding: utf-8 -*-
"""
base_datos.py
============================================================================
CAPA DE ACCESO A LA BASE DE DATOS (PostgreSQL en Docker)
============================================================================
En chatbot2 los datos vivian en diccionarios de memoria (INVENTARIO,
PEDIDOS) y la conversacion se guardaba en archivos JSON sueltos.

En chatbot3 TODO vive en PostgreSQL (contenedor "chatbot3-db"):
    - productos  : catalogo con precio y stock
    - pedidos    : guias y su estado
    - sesiones   : una fila por cada conversacion iniciada
    - mensajes   : cada turno, con la intencion y confianza del modelo

Se usa el driver pg8000 (100% Python puro, sin DLLs) porque Smart App
Control de Windows bloquea los binarios sin firma de psycopg. La
programacion es identica: consultas SQL con parametros.

La configuracion se puede sobreescribir con variables de entorno
(DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD).
============================================================================
"""

import os

from pg8000.native import Connection

# Mismas credenciales que docker-compose.yml.
# El puerto del host es 5433 porque el 5432 ya estaba ocupado en esta maquina.
CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5433")),
    "database": os.getenv("DB_NAME", "tienda_db"),
    "user": os.getenv("DB_USER", "chatbot"),
    "password": os.getenv("DB_PASSWORD", "chatbot123"),
}


def conectar():
    """Abre una conexion nueva a PostgreSQL."""
    return Connection(**CONFIG)


def _ejecutar(sql, **parametros):
    """
    Ejecuta una consulta con parametros (protegidos contra inyeccion SQL)
    y devuelve las filas como lista de diccionarios {columna: valor}.
    """
    conn = conectar()
    try:
        datos = conn.run(sql, **parametros)
        if not datos or conn.columns is None:   # INSERT/UPDATE sin RETURNING
            return []
        columnas = [c["name"] for c in conn.columns]
        return [dict(zip(columnas, fila)) for fila in datos]
    finally:
        conn.close()


def verificar_conexion():
    """Devuelve True si la base de datos responde."""
    try:
        _ejecutar("SELECT 1 AS ok")
        return True
    except Exception as e:
        print(f"[ERROR] No se pudo conectar a PostgreSQL: {e}")
        print("        Levanta la base de datos con:  docker compose up -d")
        return False


# ---------------------------------------------------------------------------
# Consultas de catalogo y pedidos (antes: diccionario INVENTARIO / PEDIDOS)
# ---------------------------------------------------------------------------
def obtener_nombres_productos():
    """Nombres y modelos del catalogo (para detectar entidades en el texto)."""
    filas = _ejecutar("SELECT nombre, modelo FROM productos ORDER BY id")
    return [(f["nombre"], f["modelo"]) for f in filas]


def buscar_producto(nombre):
    """Devuelve el producto como dict, o None si no existe."""
    filas = _ejecutar(
        "SELECT nombre, modelo, precio, stock FROM productos WHERE nombre = :n",
        n=nombre,
    )
    return filas[0] if filas else None


def productos_en_stock():
    """Productos con stock > 0, empezando por los mas baratos (para recomendar)."""
    return _ejecutar(
        "SELECT nombre, modelo, precio, stock FROM productos "
        "WHERE stock > 0 ORDER BY precio ASC"
    )


def buscar_pedido(numero):
    """Devuelve el pedido por su numero de guia, o None."""
    filas = _ejecutar(
        "SELECT numero, estado FROM pedidos WHERE numero = :n",
        n=numero,
    )
    return filas[0] if filas else None


# ---------------------------------------------------------------------------
# Persistencia de la conversacion (antes: archivo JSON en chatbot2)
# ---------------------------------------------------------------------------
def iniciar_sesion():
    """Registra una nueva sesion de chat y devuelve su id."""
    filas = _ejecutar("INSERT INTO sesiones DEFAULT VALUES RETURNING id")
    return filas[0]["id"]


def guardar_mensaje(sesion_id, turno, rol, texto, intencion=None,
                    confianza=None, producto=None):
    """Guarda un turno de la conversacion en la tabla mensajes."""
    _ejecutar(
        """
        INSERT INTO mensajes (sesion_id, turno, rol, texto,
                              intencion, confianza, producto)
        VALUES (:sid, :t, :r, :txt, :i, :c, :p)
        """,
        sid=sesion_id, t=turno, r=rol, txt=texto,
        i=intencion, c=confianza, p=producto,
    )


def cerrar_sesion(sesion_id, total_turnos):
    """Marca la hora de fin y el total de turnos de la sesion."""
    _ejecutar(
        "UPDATE sesiones SET fin = NOW(), total_turnos = :t WHERE id = :s",
        t=total_turnos, s=sesion_id,
    )


def resumen_general():
    """Estadisticas globales almacenadas en la BD (para mostrar al salir)."""
    return _ejecutar(
        """
        SELECT
            (SELECT COUNT(*) FROM sesiones)  AS sesiones,
            (SELECT COUNT(*) FROM mensajes)  AS mensajes,
            (SELECT COUNT(*) FROM productos) AS productos,
            (SELECT COUNT(*) FROM pedidos)   AS pedidos
        """
    )[0]
