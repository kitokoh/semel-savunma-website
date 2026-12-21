FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home --uid 10001 app
COPY novatech_ai/ novatech_ai/
USER app
CMD ["python","-m","uvicorn","novatech_ai.api:app","--host","0.0.0.0","--port","8000","--no-access-log"]

