# Chatbot (FastAPI + búsqueda en PDF). Se construye desde la raíz del repositorio.
# Funciona en ARM64 (Oracle) y en x86-64.
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/opt/hf

WORKDIR /app

# torch solo para CPU (la versión por defecto trae CUDA y pesa varios GB).
COPY chatbot/requirements.txt ./
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch \
 && pip install -r requirements.txt

# El modelo de embeddings queda dentro de la imagen: el contenedor no descarga
# nada al arrancar.
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')"

COPY chatbot/busqueda_pdf.py ./
# Datos iniciales. En producción /app/data es un volumen: Docker copia estos
# archivos la primera vez y después conserva los PDF que suba el administrador.
COPY chatbot/documentos ./data/documentos
COPY chatbot/documentos.db ./data/documentos.db

ENV CHATBOT_DOCS_FOLDER=/app/data/documentos \
    CHATBOT_DB_PATH=/app/data/documentos.db \
    HF_HUB_OFFLINE=1

RUN useradd --system --uid 10001 chatbot && chown -R chatbot /app/data
USER chatbot
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/', timeout=4)" || exit 1

CMD ["uvicorn", "busqueda_pdf:app", "--host", "0.0.0.0", "--port", "8000"]
