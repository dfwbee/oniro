const RAW_BACKEND_URL = (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return RAW_BACKEND_URL ? `${RAW_BACKEND_URL}${cleanPath}` : cleanPath;
}

export function wsUrl(): string {
  if (RAW_BACKEND_URL) {
    try {
      const parsed = new URL(RAW_BACKEND_URL);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}/ws`;
    } catch {
      // Fallback to window host if malformed
    }
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}
