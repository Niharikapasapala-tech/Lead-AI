# Project Setup

```
backend/   Django + Django REST Framework (Python 3.10+)
frontend/  React + Vite (Node 20+)
```

## Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py createsuperuser   # optional, for /admin
python manage.py runserver         # http://localhost:8000
```

## Frontend

```bash
cd frontend
npm install
npm run dev                        # http://localhost:5173
```

Run both at the same time in two terminals.
