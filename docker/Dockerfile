# Image for the Flask web app (Ollama runs in its own container)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Dependencies first, so this layer is cached when only code changes
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Keep the same layout as the project: /app/backend and /app/frontend
COPY backend/ backend/
COPY frontend/ frontend/
COPY test_models/models_free.json test_models/models_free.json

RUN useradd --create-home appuser && chown -R appuser /app
USER appuser

WORKDIR /app/backend
EXPOSE 5000

CMD ["python", "app.py"]