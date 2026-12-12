// All communication with the backend goes through this file.
const TOKEN_KEY = 'uc-token';

// sessionStorage: survives a refresh, ends with the tab, and lets two students
// be logged in side by side in two tabs (useful for the last-seat demo).
export const token = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (value) => sessionStorage.setItem(TOKEN_KEY, value),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function send(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: {
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...(token.get() && { Authorization: `Bearer ${token.get()}` }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new ApiError(0, 'The server cannot be reached. Check your connection and try again.');
  }
  if (res.status === 401 && token.get() && path !== '/auth/login') {
    token.clear();
    window.dispatchEvent(new Event('session-ended'));
  }
  return res;
}

// Returns { data, message } or throws an ApiError with a readable message.
export async function api(path, options) {
  const res = await send(path, options);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new ApiError(res.status, json?.message || 'The server is not responding. Try again in a moment.');
  }
  return json;
}

export const post = (path, body = {}) => api(path, { method: 'POST', body });
export const patch = (path, body = {}) => api(path, { method: 'PATCH', body });
export const put = (path, body = {}) => api(path, { method: 'PUT', body });
export const del = (path) => api(path, { method: 'DELETE' });

export async function download(path, filename) {
  const res = await send(path);
  if (!res.ok) throw new ApiError(res.status, 'The file could not be created. Try again.');
  const url = URL.createObjectURL(await res.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
