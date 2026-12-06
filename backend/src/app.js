const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { pool } = require('./db');
const { notFound, errorHandler } = require('./middleware/validate');

const app = express();
app.set('trust proxy', 1); // behind nginx in Docker
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/expenses', require('./routes/expenses'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
