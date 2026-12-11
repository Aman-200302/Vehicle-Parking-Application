#!/usr/bin/env bash
celery -A app.celery worker --loglevel=info --concurrency=1 &
sleep 3
gunicorn app:app --bind 0.0.0.0:$PORT --workers 1
