FROM python:3.12-slim
 
# --------------------------------------------------
# 1. Python environment configuration
# --------------------------------------------------
 
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1
 
# --------------------------------------------------
# 2. Application working directory
# --------------------------------------------------
 
WORKDIR /app
 
# --------------------------------------------------
# 3. Install required system dependencies
# --------------------------------------------------
 
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*
 
# --------------------------------------------------
# 4. Install Python dependencies
# --------------------------------------------------
 
COPY requirements.txt .
 
RUN pip install --upgrade pip \
    && pip install -r requirements.txt
 
# --------------------------------------------------
# 5. Copy Django backend source code
# --------------------------------------------------
 
COPY . .
 
# --------------------------------------------------
# 6. Collect Django static files
# No production secrets used during image build
# --------------------------------------------------
 
RUN DJANGO_DEBUG=0 \
    DJANGO_SECRET_KEY=build-time-dummy-secret-key-for-collectstatic-1234567890 \
    DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1 \
    python manage.py collectstatic --noinput
 
# --------------------------------------------------
# 7. Create non-root application user
# --------------------------------------------------
 
RUN adduser --disabled-password --gecos "" appuser \
    && chown -R appuser:appuser /app
 
USER appuser
 
# --------------------------------------------------
# 8. Expose Django application port
# --------------------------------------------------
 
EXPOSE 8000
 
# --------------------------------------------------
# 9. Container health check
# --------------------------------------------------
 
HEALTHCHECK --interval=30s \
    --timeout=10s \
    --start-period=60s \
    --retries=3 \
    CMD curl --fail --silent http://127.0.0.1:8000/api/v1/health/ || exit 1
 
# --------------------------------------------------
# 10. Start Django production server
# --------------------------------------------------
 
CMD ["gunicorn", \
     "config.wsgi:application", \
     "--bind", "0.0.0.0:8000", \
     "--workers", "1", \
     "--worker-class", "gthread", \
     "--threads", "4", \
     "--timeout", "180", \
     "--graceful-timeout", "30", \
     "--keep-alive", "5", \
     "--access-logfile", "-", \
     "--error-logfile", "-", \
     "--capture-output"]
