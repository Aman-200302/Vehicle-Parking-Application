#!/usr/bin/env bash
celery -A app.celery worker --loglevel=info &
gunicorn app:app --bind 0.0.0.0:$PORT
