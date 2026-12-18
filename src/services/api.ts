let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const isKnownStaticHost =
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('.netlify.app') || window.location.hostname.endsWith('.github.io'));
let staticFallbackActive = !API_BASE && isKnownStaticHost;

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path}`;
}

async function runStaticFallback<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { handleStaticApi } = await import('./staticFallback.ts');
  const authHeader = authToken ? `Bearer ${authToken}` : null;
  return handleStaticApi<T>(path, options, authHeader);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  if (staticFallbackActive && !API_BASE && path.startsWith('/api')) {
    return runStaticFallback<T>(path, options);
  }

  const headers = new Headers(options.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const isStaticHostMissingApi =
    !API_BASE &&
    path.startsWith('/api') &&
    ((!res.ok && (res.status === 404 || res.status === 405) && !contentType.includes('application/json')) ||
      contentType.includes('text/html'));

  if (isStaticHostMissingApi) {
    staticFallbackActive = true;
    return runStaticFallback<T>(path, options);
  }

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const data = await res.json().catch(() => null);
      if (data?.error) errMsg = data.error;
      else if (data?.detail) errMsg = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } else if (res.status === 404 || res.status === 405) {
      errMsg =
        'Backend API not reachable. Deploy with the Node/Express server (npm start) or set VITE_API_BASE_URL to your backend URL.';
    }
    throw new ApiError(errMsg, res.status);
  }

  if (contentType.includes('application/json')) {
    return (await res.json()) as T;
  }
  if (contentType.includes('text/html') && path.startsWith('/api')) {
    throw new ApiError(
      'Backend API not reachable (received HTML instead of JSON). Deploy with the Node/Express server or set VITE_API_BASE_URL.',
      502
    );
  }
  return (await res.text()) as unknown as T;
}

export async function apiDownload(path: string, filename: string) {
  if (staticFallbackActive && !API_BASE && path.startsWith('/api')) {
    const text = await runStaticFallback<string>(path, { method: 'GET' });
    const isJsonBackup = path.includes('/admin/backup');
    const blob = new Blob([text], { type: isJsonBackup ? 'application/json' : 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isJsonBackup ? filename.replace(/\.db$/, '.json') : filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

  const headers = new Headers();
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  const res = await fetch(resolveApiUrl(path), { headers });
  const contentType = res.headers.get('content-type') || '';
  if (
    !API_BASE &&
    path.startsWith('/api') &&
    ((!res.ok && (res.status === 404 || res.status === 405) && !contentType.includes('application/json')) ||
      contentType.includes('text/html'))
  ) {
    staticFallbackActive = true;
    return apiDownload(path, filename);
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Download failed.' }));
    throw new Error(err.error || 'Download failed.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
