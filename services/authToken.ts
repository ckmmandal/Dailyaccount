// Session token store for authenticated backend API calls.
// Persists in tab-scoped sessionStorage so reloads, PWA windows, and preview iframes
// never lose authentication when SameSite cookies are restricted, and clears on logout.

const SESSION_TOKEN_STORAGE_KEY = 'ZEN_AUTH_SESSION_TOKEN';

function readStoredToken(): string | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

let activeSessionToken: string | null = readStoredToken();

export function setAuthToken(token: string | null): void {
  const cleaned = token && token.trim() ? token.trim() : null;
  activeSessionToken = cleaned;
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (cleaned) {
        sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, cleaned);
      } else {
        sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore restricted storage errors
  }
}

export function getAuthToken(): string | null {
  if (!activeSessionToken) {
    activeSessionToken = readStoredToken();
  }
  return activeSessionToken;
}

export function clearAuthToken(): void {
  activeSessionToken = null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore restricted storage errors
  }
}

export function getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extraHeaders };
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
