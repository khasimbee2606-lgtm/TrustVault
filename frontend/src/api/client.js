const PRODUCTION_API_URL = 'https://trustvault-kc0r.onrender.com/api';
const AUTH_TOKEN_KEY = 'trustvault_auth_token';

let inMemoryAuthToken = null;

function resolveApiBase() {
  const configured = (import.meta.env.VITE_API_URL || '').trim();
  if (configured) {
    const cleaned = configured.replace(/\/+$/, '');
    return cleaned.endsWith('/api') ? cleaned : `${cleaned}/api`;
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return '/api';
    }
    return PRODUCTION_API_URL;
  }

  return '/api';
}

const API_BASE = resolveApiBase();

export function getAuthToken() {
  if (inMemoryAuthToken) return inMemoryAuthToken;
  try {
    const stored = window.localStorage.getItem(AUTH_TOKEN_KEY);
    if (stored) {
      inMemoryAuthToken = stored;
      return stored;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function setAuthToken(token) {
  inMemoryAuthToken = token || null;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function clearAuthToken() {
  setAuthToken(null);
}

export function getAuthHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function buildAuthenticatedPreviewUrl(docId, query = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });
  const token = getAuthToken();
  if (token) {
    params.set('auth', token);
  }
  const qs = params.toString();
  return `${API_BASE}/documents/${docId}/preview${qs ? `?${qs}` : ''}`;
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, isFormData = false, ...rest } = options;

  const finalHeaders = {
    ...getAuthHeaders(),
    ...headers,
  };
  if (!isFormData && body !== undefined && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: finalHeaders,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : null;

  if (!response.ok) {
    if (response.status === 401 && path === '/auth/me') {
      clearAuthToken();
    }
    throw new ApiError(
      data?.error || `Request failed with status ${response.status}`,
      response.status,
      data
    );
  }

  if (data === null) {
    throw new ApiError('Unexpected non-JSON response from server', response.status, null);
  }

  return data;
}

export function getApiBase() {
  return API_BASE;
}
