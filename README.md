# Expense Approval System

Role-based full stack web app. Employees submit expenses, managers approve or reject them, and every decision is recorded in an audit log.

**Stack:** React.js (Vite) · Node.js / Express · PostgreSQL · JWT · Docker

## Features

- JWT login with bcrypt-hashed passwords and a login rate limit
- Role-based access: employees submit and see their own expenses; managers only see and decide on their direct reports' expenses
- Approve / reject with a note (a note is required when rejecting)
- Audit log: every submission and decision stores who did it, when, and the status change
- Dashboard totals, status/category filters and pagination
- Input validation (zod), security headers (helmet), safe concurrent approvals (row locking in a transaction)
- PostgreSQL schema with constraints and indexes, applied automatically on startup
- Integration tests for the API
- Docker: one command runs database, API and frontend

## Option A: run with Docker

```bash
docker compose up --build
```

Open http://localhost:3000. To change the secrets, copy `.env.example` to `.env` first.
Stop with Ctrl+C then `docker compose down` (add `-v` to wipe the database).

## Option B: run without Docker

Needs Node.js 20+ and PostgreSQL.

1. Create an empty database called `expense_db` (pgAdmin, or `createdb expense_db`).
2. Backend:
   ```bash
   cd backend
   npm install
   copy .env.example .env      # Windows   (Mac/Linux: cp .env.example .env)
   ```
   Edit `backend/.env` and put your PostgreSQL password in `DATABASE_URL`. Then:
   ```bash
   npm start
   ```
   Tables and demo users are created automatically.
3. Frontend (second terminal):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173.

### Windows: "running scripts is disabled"

If PowerShell blocks `npm`, run this once and reopen the terminal:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

## Demo accounts (password `password123`)

| Role     | Email              |
|----------|--------------------|
| Manager  | manager@demo.com   |
| Employee | employee@demo.com  |
| Employee | esha@demo.com      |

## Tests

With PostgreSQL running and `backend/.env` set:

```bash
cd backend
npm test
```

## API

| Method | Path                           | Who                              |
|--------|--------------------------------|----------------------------------|
| POST   | `/api/auth/login`              | public                           |
| GET    | `/api/auth/me`                 | any user                         |
| POST   | `/api/expenses`                | employee                         |
| GET    | `/api/expenses?status=&category=&page=&limit=` | any (scoped by role) |
| GET    | `/api/expenses/stats`          | any (scoped by role)             |
| POST   | `/api/expenses/:id/decision`   | manager of that employee         |
| GET    | `/api/expenses/:id/audit`      | the owner or their manager       |

## Project layout

```
backend/
  db/schema.sql        tables, constraints, indexes, audit_log
  src/routes/          auth + expenses endpoints
  src/middleware/      JWT/RBAC, validation, error handling
  tests/               API integration tests
frontend/src/          React components
docker-compose.yml     db + backend + frontend
```
