// Talks to the Kisti backend. The login token is kept in localStorage (or sessionStorage if "keep me logged in" is off).
const TOKEN_KEY = 'kisti.token';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
}
// remember = true keeps the login after the browser closes; false forgets it (shared phones).
export function setToken(token, remember = true) {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
  } catch { /* private mode */ }
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details || [];
  }
  fieldErrors() {
    return Object.fromEntries(this.details.filter((d) => d.field).map((d) => [d.field, d.message]));
  }
}

// api('/loan-products')  ·  api('/complaints', { method: 'POST', body: {...} })  ·  api('/memberships', { method: 'POST', form })
export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch('/api' + path, { method, headers, body: payload });
  } catch {
    throw new ApiError('Cannot reach the Kisti server. Is it running on port 1237?', 0);
  }
  const data = await res.json().catch(() => null);
  // The Vite proxy answers 5xx with no JSON when the backend is not running.
  if (data === null && res.status >= 500) throw new ApiError('Cannot reach the Kisti server. Is it running on port 1237?', 0);
  if (data === null) throw new ApiError('Something went wrong (' + res.status + ')', res.status);
  if (!res.ok || data.success === false) {
    if (res.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event('kisti:logout'));
    }
    throw new ApiError(data.message || 'Something went wrong (' + res.status + ')', res.status, data.errors || data.failedRules);
  }
  return data; // { success, message?, data }
}
