const bcrypt = require('bcryptjs');
const { pool } = require('./db');

// Creates demo users on first start. Password for all: password123
async function seed() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users');
  if (rows[0].n > 0) return;

  const hash = await bcrypt.hash('password123', 10);
  const mgr = await pool.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ('Maya Manager', 'manager@demo.com', $1, 'manager') RETURNING id`,
    [hash]
  );
  await pool.query(
    `INSERT INTO users (name, email, password_hash, role, manager_id) VALUES
     ('Eli Employee',  'employee@demo.com', $1, 'employee', $2),
     ('Esha Employee', 'esha@demo.com',     $1, 'employee', $2)`,
    [hash, mgr.rows[0].id]
  );
  console.log('Seeded demo users (password: password123)');
}

module.exports = seed;
