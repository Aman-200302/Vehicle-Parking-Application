#!/usr/bin/env bash
python -m celery -A app.celery worker -B --loglevel=info &
python -m gunicorn app:app --bind 0.0.0.0:$PORT
