-- Idempotent schema: safe to run on every startup.

DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('employee', 'manager');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE expense_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'employee',
  manager_id    INTEGER REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- employees must have a manager; managers must not report to anyone here
  CONSTRAINT employee_has_manager CHECK (role <> 'employee' OR manager_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS expenses (
  id            SERIAL PRIMARY KEY,
  employee_id   INTEGER NOT NULL REFERENCES users(id),
  title         TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT,
  amount        NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  expense_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  status        expense_status NOT NULL DEFAULT 'pending',
  decided_by    INTEGER REFERENCES users(id),
  decided_at    TIMESTAMPTZ,
  decision_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- a decided expense must record who decided and when
  CONSTRAINT decision_fields CHECK (
    (status = 'pending' AND decided_by IS NULL AND decided_at IS NULL)
    OR (status <> 'pending' AND decided_by IS NOT NULL AND decided_at IS NOT NULL)
  )
);

-- Audit log: append-only record of every state change (who, what, when).
CREATE TABLE IF NOT EXISTS audit_log (
  id          SERIAL PRIMARY KEY,
  expense_id  INTEGER NOT NULL REFERENCES expenses(id) ON DELETE CASCADE,
  actor_id    INTEGER NOT NULL REFERENCES users(id),
  action      TEXT NOT NULL,
  from_status expense_status,
  to_status   expense_status NOT NULL,
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for the main access patterns
CREATE INDEX IF NOT EXISTS idx_expenses_employee_created ON expenses (employee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_status_created   ON expenses (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_pending          ON expenses (employee_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_users_manager             ON users (manager_id);
CREATE INDEX IF NOT EXISTS idx_audit_expense_created     ON audit_log (expense_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor               ON audit_log (actor_id);
