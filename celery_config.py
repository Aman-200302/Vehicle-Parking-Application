timezone = 'Asia/Kolkata'



# Celery broker configuration
broker_url = "redis://localhost:6379/0"

# Celery result backend
result_backend = "redis://localhost:6379/0"

# Retry connection when Redis starts
broker_connection_retry_on_startup = True