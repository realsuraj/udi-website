export const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
let token = null;
let refreshInFlight = null;
let sessionVersion = 0;
const sessionChannel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('kiosk-admin-session') : null;
const changed = () => window.dispatchEvent(new Event('kiosk-records-changed'));

function sessionChanged(user) {
  window.dispatchEvent(new CustomEvent('kiosk-session-changed', { detail: user }));
}

function clearSession() {
  sessionVersion++;
  token = null;
  sessionChanged(null);
}

if (sessionChannel) sessionChannel.onmessage = event => {
  if (event.data === 'logout') clearSession();
};

function sessionLock(work) {
  return navigator.locks ? navigator.locks.request('kiosk-admin-session', work) : work();
}

export async function request(path, method = 'GET', body, allowRefresh = true, { binary = false, signal } = {}) {
  const sentToken = token;
  const authRequest = path.startsWith('/auth/');
  const multipart = body instanceof FormData;
  const upload = body instanceof Blob;
  const response = await fetch(base + path, { method, credentials: 'include', signal,
    headers: { Accept: binary ? 'image/jpeg' : 'application/json', ...(body && !multipart ? { 'Content-Type': upload ? 'application/octet-stream' : 'application/json' } : {}), ...(!authRequest && sentToken ? { Authorization: 'Bearer ' + sentToken } : {}) },
    ...(body ? { body: multipart || upload ? body : JSON.stringify(body) } : {}) });
  if (binary && response.ok) {
    if (response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') throw new Error('Invalid image response.');
    return response.blob();
  }
  const text = await response.text();
  let data = null;
  if (text.trim()) {
    try { data = JSON.parse(text); }
    catch {
      if (response.ok) throw new Error('The server returned an invalid response.');
      data = { message: text.trim() };
    }
  }
  if (response.status === 401 && allowRefresh && !authRequest) {
    // A parallel request may already have renewed this access token.
    if (!token || token === sentToken) await renewSession();
    return request(path, method, body, false, {binary, signal});
  }
  if (!response.ok) {
    if (response.status === 401 && !authRequest && !allowRefresh) clearSession();
    const error = new Error(data?.message || data?.error || 'Request failed (' + response.status + ')');
    error.status = response.status;
    throw error;
  }
  return data;
}

async function renewSession() {
  if (!refreshInFlight) {
    const version = sessionVersion;
    refreshInFlight = sessionLock(async () => {
      if (version !== sessionVersion) throw new Error('Session changed. Please try again.');
      const data = await request('/auth/admin/refresh', 'POST', {}, false);
      if (version !== sessionVersion) throw new Error('Session changed. Please try again.');
      token = data.accessToken;
      sessionChanged(data.user);
      return data;
    }).catch(error => {
      // Network failures and service restarts must not discard a valid session.
      if (version === sessionVersion && [401, 403].includes(error.status)) clearSession();
      throw error;
    }).finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

export async function restoreSession() {
  try { return (await renewSession()).user; }
  catch (error) {
    if ([401, 403].includes(error.status)) return null;
    throw error;
  }
}

export async function login(username, password) {
  return sessionLock(async () => {
    const data = await request('/auth/admin/login', 'POST', { username, password }, false);
    sessionVersion++;
    token = data.accessToken;
    sessionChanged(data.user);
    return data.user;
  });
}
export async function logout() {
  await sessionLock(() => request('/auth/admin/logout', 'POST', {}, false));
  clearSession();
  sessionChannel?.postMessage('logout');
}

export function repository(resource) {
  const path = '/admin/' + resource;
  return {
    list: () => request(path),
    async save({ id, ...values }) {
      const item = await request(id ? path + '/' + encodeURIComponent(id) : path, id ? 'PATCH' : 'POST', values);
      changed();
      return item;
    },
    async remove(id) {
      await request(path + '/' + encodeURIComponent(id), 'DELETE');
      changed();
    },
  };
}
