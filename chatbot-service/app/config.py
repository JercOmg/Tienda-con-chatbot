"""Configuración del chatbot-service (variables de entorno)."""
import os
from pathlib import Path

from dotenv import load_dotenv

# En local se reutiliza backend/.env; en Docker las variables vienen del compose
load_dotenv(Path(__file__).resolve().parents[2] / "backend" / ".env")
load_dotenv(Path(__file__).resolve().parents[1] / ".env")


def _required(name: str) -> str:
    value = os.getenv(name)
    if not value:
        raise RuntimeError(f"Variable de entorno obligatoria no definida: {name}")
    return value


DB_URL = (
    f"postgresql+pg8000://{os.getenv('DB_USER', 'postgres')}:{_required('DB_PASSWORD')}"
    f"@{os.getenv('DB_HOST', 'localhost')}:{os.getenv('DB_PORT', '5432')}/{os.getenv('DB_NAME', 'nexo_ecommerce')}"
)
JWT_SECRET = _required("JWT_SECRET")
CATALOG_URL = os.getenv("CATALOG_SERVICE_URL", "http://localhost:8003")
ORDER_URL = os.getenv("ORDER_SERVICE_URL", "http://localhost:8004")
PORT = int(os.getenv("PORT", os.getenv("PORT_CHATBOT", "8007")))

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODELO = os.getenv("GEMINI_MODELO", "gemini-flash-latest").strip() or "gemini-flash-latest"

# Si la probabilidad de la intención ganadora queda por debajo de este
# umbral, el bot no adivina (pide aclaración o usa las entidades detectadas)
CONFIANZA_MINIMA = float(os.getenv("CHATBOT_CONFIANZA_MINIMA", "0.30"))
MAX_LONGITUD_MENSAJE = 500
