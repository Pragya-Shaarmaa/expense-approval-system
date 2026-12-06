// Integration tests. They need a running PostgreSQL (see DATABASE_URL).
process.env.LOGIN_RATE_LIMIT = '1000';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { pool, migrate } = require('../src/db');
const seed = require('../src/seed');
const app = require('../src/app');

let server;
let base;
const tokens = {};

async function call(method, path, token, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function login(email) {
  const r = await call('POST', '/api/auth/login', null, { email, password: 'password123' });
  assert.equal(r.status, 200);
  return r.body.token;
}

before(async () => {
  await migrate();
  await seed();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
  tokens.eli = await login('employee@demo.com');
  tokens.esha = await login('esha@demo.com');
  tokens.maya = await login('manager@demo.com');
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test('login rejects wrong password and protected routes need a token', async () => {
  const bad = await call('POST', '/api/auth/login', null, { email: 'employee@demo.com', password: 'nope' });
  assert.equal(bad.status, 401);
  assert.equal((await call('GET', '/api/expenses')).status, 401);
});

test('employee submits an expense; validation rejects bad input', async () => {
  const ok = await call('POST', '/api/expenses', tokens.eli, { title: 'Taxi', category: 'Travel', amount: '450.50' });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.status, 'pending');

  for (const bad of [
    { title: '', category: 'Travel', amount: 10 },
    { title: 'x', category: 'Nope', amount: 10 },
    { title: 'x', category: 'Travel', amount: -5 },
    { title: 'x', category: 'Travel', amount: 10, expenseDate: '2999-01-01' },
  ]) {
    assert.equal((await call('POST', '/api/expenses', tokens.eli, bad)).status, 400);
  }
});

test('managers cannot submit expenses; employees cannot decide', async () => {
  const exp = await call('POST', '/api/expenses', tokens.eli, { title: 'Role test', category: 'Other', amount: 20 });
  assert.equal((await call('POST', '/api/expenses', tokens.maya, { title: 'x', category: 'Other', amount: 1 })).status, 403);
  assert.equal((await call('POST', `/api/expenses/${exp.body.id}/decision`, tokens.eli, { decision: 'approved' })).status, 403);
});

test('manager approves once, cannot decide twice, and the audit log records it', async () => {
  const exp = await call('POST', '/api/expenses', tokens.eli, { title: 'Laptop stand', category: 'Equipment', amount: 1999 });
  const id = exp.body.id;

  const approved = await call('POST', `/api/expenses/${id}/decision`, tokens.maya, { decision: 'approved', note: 'ok' });
  assert.equal(approved.status, 200);
  assert.equal(approved.body.status, 'approved');

  assert.equal((await call('POST', `/api/expenses/${id}/decision`, tokens.maya, { decision: 'rejected', note: 'x' })).status, 409);

  const audit = await call('GET', `/api/expenses/${id}/audit`, tokens.eli);
  assert.deepEqual(audit.body.map((a) => a.action), ['submitted', 'approved']);
  assert.equal(audit.body[1].actor_name, 'Maya Manager');
});

test('rejection requires a note', async () => {
  const exp = await call('POST', '/api/expenses', tokens.eli, { title: 'Dinner', category: 'Meals', amount: 800 });
  assert.equal((await call('POST', `/api/expenses/${exp.body.id}/decision`, tokens.maya, { decision: 'rejected' })).status, 400);
  assert.equal((await call('POST', `/api/expenses/${exp.body.id}/decision`, tokens.maya, { decision: 'rejected', note: 'Over limit' })).status, 200);
});

test('employees cannot see each other\'s expenses or audit trails', async () => {
  const exp = await call('POST', '/api/expenses', tokens.eli, { title: 'Private', category: 'Other', amount: 5 });
  const list = await call('GET', '/api/expenses?limit=50', tokens.esha);
  assert.ok(!list.body.data.some((e) => e.id === exp.body.id));
  assert.equal((await call('GET', `/api/expenses/${exp.body.id}/audit`, tokens.esha)).status, 403);
});

test('list supports pagination and stats add up', async () => {
  const page = await call('GET', '/api/expenses?limit=2&page=1', tokens.maya);
  assert.equal(page.status, 200);
  assert.ok(page.body.data.length <= 2);
  assert.ok(page.body.total >= page.body.data.length);

  const stats = await call('GET', '/api/expenses/stats', tokens.maya);
  const sum = stats.body.pending.count + stats.body.approved.count + stats.body.rejected.count;
  assert.equal(sum, page.body.total);
});
