const TOKEN_KEY = 'expense_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Called when the server says the token is no longer valid
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

async function request(path, { method = 'GET', body } = {}) {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onUnauthorized();
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}

const qs = (params) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => v !== '' && v != null && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => request('/auth/me'),
  list: (params) => request(`/expenses${qs(params)}`),
  stats: () => request('/expenses/stats'),
  create: (body) => request('/expenses', { method: 'POST', body }),
  decide: (id, decision, note) =>
    request(`/expenses/${id}/decision`, { method: 'POST', body: { decision, note } }),
  audit: (id) => request(`/expenses/${id}/audit`),
};

export const CATEGORIES = ['Travel', 'Meals', 'Software', 'Equipment', 'Other'];
export const money = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n));
export const dateTime = (d) => new Date(d).toLocaleString();
export const dateOnly = (d) => new Date(d).toLocaleDateString();
