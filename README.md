# React + Python starter

The frontend uses React and Vite. The backend uses FastAPI. Both API modules are placeholders.

## Frontend

From `frontend`, run `npm install` then `npm run dev`.

## Backend

From `backend`, run `python -m venv .venv`, then activate it and install dependencies.

On PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

Vite proxies `/api` to `http://127.0.0.1:8000` during development. Add routes in `backend/app/api.py` and client functions in `frontend/src/api.js`.
