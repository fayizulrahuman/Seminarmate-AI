"""Persist session JSON in PostgreSQL (Render) or SQLite (local development)."""
import json
import os
import sqlite3
from pathlib import Path
from contextlib import contextmanager

DATABASE_URL = os.getenv('DATABASE_URL', '').strip()
LOCAL_DB = Path(__file__).parent / 'seminarmate_local.sqlite3'

@contextmanager
def connection():
    if DATABASE_URL:
        import psycopg
        with psycopg.connect(DATABASE_URL, connect_timeout=10) as db:
            yield db
    else:
        with sqlite3.connect(LOCAL_DB, timeout=15) as db:
            yield db

def initialize():
    with connection() as db:
        db.execute('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, data TEXT NOT NULL)')
        db.commit()

def load(sid):
    with connection() as db:
        row = db.execute('SELECT data FROM sessions WHERE id=%s' if DATABASE_URL else 'SELECT data FROM sessions WHERE id=?', (sid,)).fetchone()
    return json.loads(row[0]) if row else None

def save(sid, data):
    payload=json.dumps(data, ensure_ascii=False)
    with connection() as db:
        sql=('INSERT INTO sessions (id,data) VALUES (%s,%s) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data' if DATABASE_URL else 'INSERT INTO sessions (id,data) VALUES (?,?) ON CONFLICT (id) DO UPDATE SET data=excluded.data')
        db.execute(sql,(sid,payload))
        db.commit()
