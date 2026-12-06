require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/expense_db',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret',
  jwtExpiresIn: '8h',
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT) || 20,
};

if (config.env === 'production' && config.jwtSecret === 'dev-only-secret') {
  console.warn('WARNING: JWT_SECRET is not set. Set a strong secret in production.');
}

module.exports = config;
