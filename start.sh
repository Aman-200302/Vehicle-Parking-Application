#!/usr/bin/env bash
python -m celery -A app.celery worker -B -s /tmp/celerybeat-schedule --pool=solo --max-tasks-per-child=10 --loglevel=info &
python -m gunicorn app:app --workers=1 --threads=2 --bind 0.0.0.0:$PORT
