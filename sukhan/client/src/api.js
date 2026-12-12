// Admin calls use the admin token; everything else uses the user token.
export const fmt = (d) => (d ? new Date(d).toLocaleString() : '—');

export async function api(path, { method = 'GET', body, form } = {}) {
  const isAdmin = path.startsWith('/api/admin');
  const token = localStorage.getItem(isAdmin ? 'sukhan_admin' : 'sukhan_token');
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(path, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (isAdmin && res.status === 403 && !path.endsWith('/login')) {
      localStorage.removeItem('sukhan_admin');
      window.location.href = '/admin/login';
    }
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}
