const express = require('express');
const { z } = require('zod');
const { pool } = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validate, asyncHandler } = require('../middleware/validate');

const router = express.Router();
router.use(requireAuth);

const CATEGORIES = ['Travel', 'Meals', 'Software', 'Equipment', 'Other'];
const STATUSES = ['pending', 'approved', 'rejected'];

const idParams = z.object({ id: z.coerce.number().int().positive() });

const createSchema = z.object({
  title: z.string().trim().min(1, 'is required').max(120),
  category: z.enum(CATEGORIES),
  amount: z.coerce.number().positive('must be greater than 0').max(10_000_000).transform((n) => Math.round(n * 100) / 100),
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD')
    .refine((d) => d <= new Date().toISOString().slice(0, 10), 'cannot be in the future')
    .optional(),
  description: z.string().trim().max(1000).optional(),
});

const listSchema = z.object({
  status: z.enum(STATUSES).optional(),
  category: z.enum(CATEGORIES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const decisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    note: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.decision !== 'rejected' || (v.note && v.note.length > 0), {
    message: 'a note is required when rejecting',
    path: ['note'],
  });

// Employees see their own expenses; managers see their direct reports'.
const scopeSql = (role) => (role === 'manager' ? 'u.manager_id = $1' : 'e.employee_id = $1');

/* ---- Submit (employee only) ---- */
router.post(
  '/',
  requireRole('employee'),
  validate({ body: createSchema }),
  asyncHandler(async (req, res) => {
    const { title, category, amount, expenseDate, description } = req.valid.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `INSERT INTO expenses (employee_id, title, category, description, amount, expense_date)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6::date, CURRENT_DATE)) RETURNING *`,
        [req.user.id, title, category, description || null, amount, expenseDate || null]
      );
      await client.query(
        `INSERT INTO audit_log (expense_id, actor_id, action, from_status, to_status)
         VALUES ($1, $2, 'submitted', NULL, 'pending')`,
        [rows[0].id, req.user.id]
      );
      await client.query('COMMIT');
      res.status(201).json(rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  })
);

/* ---- List with filters + pagination ---- */
router.get(
  '/',
  validate({ query: listSchema }),
  asyncHandler(async (req, res) => {
    const { status, category, page, limit } = req.valid.query;
    const params = [req.user.id];
    let where = scopeSql(req.user.role);
    if (status) { params.push(status); where += ` AND e.status = $${params.length}`; }
    if (category) { params.push(category); where += ` AND e.category = $${params.length}`; }

    const total = await pool.query(
      `SELECT COUNT(*)::int AS n FROM expenses e JOIN users u ON u.id = e.employee_id WHERE ${where}`,
      params
    );
    params.push(limit, (page - 1) * limit);
    const { rows } = await pool.query(
      `SELECT e.*, u.name AS employee_name, d.name AS decided_by_name
         FROM expenses e
         JOIN users u ON u.id = e.employee_id
         LEFT JOIN users d ON d.id = e.decided_by
        WHERE ${where}
        ORDER BY e.created_at DESC, e.id DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    res.json({ data: rows, page, limit, total: total.rows[0].n });
  })
);

/* ---- Summary numbers for the dashboard ---- */
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT e.status, COUNT(*)::int AS count, COALESCE(SUM(e.amount), 0)::float8 AS total
         FROM expenses e JOIN users u ON u.id = e.employee_id
        WHERE ${scopeSql(req.user.role)}
        GROUP BY e.status`,
      [req.user.id]
    );
    const stats = Object.fromEntries(STATUSES.map((s) => [s, { count: 0, total: 0 }]));
    for (const r of rows) stats[r.status] = { count: r.count, total: r.total };
    res.json(stats);
  })
);

/* ---- Approve / reject (manager only) ---- */
router.post(
  '/:id/decision',
  requireRole('manager'),
  validate({ params: idParams, body: decisionSchema }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const { decision, note } = req.valid.body;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Row lock: two clicks / two requests cannot decide the same expense twice.
      const { rows } = await client.query(
        `SELECT e.id, e.status, u.manager_id
           FROM expenses e JOIN users u ON u.id = e.employee_id
          WHERE e.id = $1 FOR UPDATE OF e`,
        [id]
      );
      const exp = rows[0];
      if (!exp) { await client.query('ROLLBACK'); return res.status(404).json({ error: 'Expense not found' }); }
      if (exp.manager_id !== req.user.id) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: "You can only decide on your own team's expenses" });
      }
      if (exp.status !== 'pending') {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: `Expense is already ${exp.status}` });
      }
      const updated = await client.query(
        `UPDATE expenses
            SET status = $1, decided_by = $2, decided_at = now(), decision_note = $3
          WHERE id = $4 RETURNING *`,
        [decision, req.user.id, note || null, id]
      );
      await client.query(
        `INSERT INTO audit_log (expense_id, actor_id, action, from_status, to_status, note)
         VALUES ($1, $2, $3, 'pending', $4, $5)`,
        [id, req.user.id, decision, decision, note || null]
      );
      await client.query('COMMIT');
      res.json(updated.rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  })
);

/* ---- Audit trail (owner or their manager only) ---- */
router.get(
  '/:id/audit',
  validate({ params: idParams }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const { rows: ex } = await pool.query(
      `SELECT e.employee_id, u.manager_id
         FROM expenses e JOIN users u ON u.id = e.employee_id WHERE e.id = $1`,
      [id]
    );
    if (!ex[0]) return res.status(404).json({ error: 'Expense not found' });
    if (ex[0].employee_id !== req.user.id && ex[0].manager_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { rows } = await pool.query(
      `SELECT a.id, a.action, a.from_status, a.to_status, a.note, a.created_at, u.name AS actor_name
         FROM audit_log a JOIN users u ON u.id = a.actor_id
        WHERE a.expense_id = $1 ORDER BY a.created_at, a.id`,
      [id]
    );
    res.json(rows);
  })
);

module.exports = router;
