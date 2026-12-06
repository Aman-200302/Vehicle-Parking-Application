import os

timezone = 'Asia/Kolkata'

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379/0")

# Celery broker configuration
broker_url = REDIS_URL

# Celery result backend
result_backend = REDIS_URL

# Retry connection when Redis starts
broker_connection_retry_on_startup = True
