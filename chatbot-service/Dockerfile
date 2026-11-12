FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    # Matrices pequeñas: más hilos BLAS solo generan contención (39 s → 0,6 s al entrenar)
    OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2
WORKDIR /srv

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app app
RUN useradd --system --uid 10001 nexi
USER nexi

EXPOSE 8007
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=5 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8007/health').status==200 else 1)"
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8007", "--workers", "2"]
