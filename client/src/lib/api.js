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

// Opens a PDF (or downloads a file) from an API route that needs the login token.
// openFile('/receipts/R-0565.pdf')  ·  openFile('/reports/branch-summary?format=xlsx', { download: 'summary.xlsx' })
export async function openFile(path, { download } = {}) {
  const token = getToken();
  // Open the tab first (inside the click) so pop-up blockers allow it, then fill it in.
  const win = download ? null : window.open('', '_blank');
  let res;
  try {
    res = await fetch('/api' + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  } catch {
    if (win) win.close();
    throw new ApiError('Cannot reach the Kisti server. Is it running on port 1237?', 0);
  }
  if (!res.ok) {
    if (win) win.close();
    const data = await res.json().catch(() => null);
    throw new ApiError((data && data.message) || 'Could not open the file (' + res.status + ')', res.status);
  }
  const url = URL.createObjectURL(await res.blob());
  if (win) win.location.href = url;
  else {
    const a = document.createElement('a');
    a.href = url;
    a.download = download;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
