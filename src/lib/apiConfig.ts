export function normalizeApiBaseUrl(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function resolveApiUrl(path: string, baseUrl: string | undefined | null): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let normalizedBase = normalizeApiBaseUrl(baseUrl);
  if (normalizedPath.startsWith('/api/') && normalizedBase.endsWith('/api')) {
    normalizedBase = normalizedBase.slice(0, -4);
  }
  return `${normalizedBase}${normalizedPath}`;
}

export function apiUrl(path: string): string {
  const configuredBase =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined;
  return resolveApiUrl(path, configuredBase);
}
