const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/api${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(localStorage.getItem('spliteasy-token') ? { Authorization: `Bearer ${localStorage.getItem('spliteasy-token')}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Could not reach the API. Start the server and check its database connection.');
  }
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (response.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    localStorage.removeItem('spliteasy-token');
    window.dispatchEvent(new Event('spliteasy:unauthorized'));
  }
  if (!response.ok) throw new Error(payload?.message || `Request failed (${response.status}).`);
  return payload;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });
export const api = {
  health: () => request('/health'),
  auth: {
    register: (data) => request('/auth/register', json('POST', data)),
    login: (data) => request('/auth/login', json('POST', data)),
    me: () => request('/auth/me'),
  },
  groups: {
    list: () => request('/groups'),
    create: (data) => request('/groups', json('POST', data)),
    remove: (id) => request(`/groups/${id}`, { method: 'DELETE' }),
    expenses: (id) => request(`/groups/${id}/expenses`),
    settlements: (id) => request(`/groups/${id}/settlements`),
    addExpense: (id, data) => request(`/groups/${id}/expenses`, json('POST', data)),
    updateExpense: (id, expenseId, data) => request(`/groups/${id}/expenses/${expenseId}`, json('PUT', data)),
    removeExpense: (id, expenseId) => request(`/groups/${id}/expenses/${expenseId}`, { method: 'DELETE' }),
  },
};
