export const IS_MOBILE_ONLY_BUILD: boolean =
  import.meta.env?.VITE_MOBILE_ONLY === 'true';

export const CONFIGURED_SERVER_URL: string =
  (import.meta.env?.VITE_SERVER_URL as string | undefined)?.trim() ?? '';

export const CUSTOM_SERVER_URL_KEY = 'fortnite_ps1_server_url_v1';

/**
 * Normalizes a user-entered or env-configured server URL (strips trailing slashes
 * and /ws suffix, defaults bare hostnames to https://).
 */
export function normalizeServerUrl(rawInput: string): string {
  const raw = rawInput.trim();
  if (!raw) return '';
  let withScheme = raw;
  if (
    !withScheme.startsWith('https://') &&
    !withScheme.startsWith('http://') &&
    !withScheme.startsWith('wss://') &&
    !withScheme.startsWith('ws://')
  ) {
    const isLocalHost =
      /^localhost(:\d+)?(\/|$)/i.test(withScheme) ||
      /^127\.0\.0\.1(:\d+)?(\/|$)/.test(withScheme) ||
      /^10\.\d+\.\d+\.\d+(:\d+)?(\/|$)/.test(withScheme) ||
      /^192\.168\.\d+\.\d+(:\d+)?(\/|$)/.test(withScheme);
    withScheme = `${isLocalHost ? 'http' : 'https'}://${withScheme}`;
  }
  return withScheme.replace(/\/+$/, '').replace(/\/ws$/i, '');
}

/**
 * Returns true if the URL points to an AI Studio private dev preview that
 * requires Google login cookies and cannot be reached directly by an APK.
 */
export function isPrivatePreviewHost(url: string): boolean {
  return /:\/\/ais-dev-[^/]+\.run\.app(\/|$)/i.test(url.trim());
}

/**
 * Returns true if the URL looks like a Capacitor WebView local origin
 * (meaning no real external multiplayer server is configured).
 */
export function isLocalAppShellHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === 'capacitor.localhost';
}

export function getStoredServerUrl(): string {
  try {
    return normalizeServerUrl(localStorage.getItem(CUSTOM_SERVER_URL_KEY) ?? '');
  } catch {
    return '';
  }
}

export function setStoredServerUrl(rawUrl: string): string {
  const normalized = normalizeServerUrl(rawUrl);
  try {
    if (normalized) {
      localStorage.setItem(CUSTOM_SERVER_URL_KEY, normalized);
    } else {
      localStorage.removeItem(CUSTOM_SERVER_URL_KEY);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

export function getActiveServerUrl(): string {
  return getStoredServerUrl() || normalizeServerUrl(CONFIGURED_SERVER_URL);
}

/**
 * Pure helper that resolves the WebSocket endpoint for online cross-play.
 * Inside a native Android APK (Capacitor WebView), window.location.host is
 * localhost rather than the game server, so a configured server URL takes priority.
 */
export function resolveWebSocketUrl(
  configuredServerUrl: string,
  locationProtocol: string,
  locationHost: string
): string {
  const raw = configuredServerUrl.trim();
  if (raw) {
    const normalized = raw.replace(/\/+$/, '');
    const withPath = normalized.endsWith('/ws') ? normalized : `${normalized}/ws`;
    if (withPath.startsWith('ws://') || withPath.startsWith('wss://')) {
      return withPath;
    }
    if (withPath.startsWith('https://')) {
      return withPath.replace(/^https:\/\//, 'wss://');
    }
    if (withPath.startsWith('http://')) {
      return withPath.replace(/^http:\/\//, 'ws://');
    }
    return `wss://${withPath}`;
  }
  const proto = locationProtocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${locationHost}/ws`;
}

/**
 * Pure helper that resolves an HTTP API endpoint (such as /api/online/players
 * or /api/online/health) against the active cross-play server URL.
 */
export function resolveHttpApiUrl(
  configuredServerUrl: string,
  apiPath: string,
  locationOrigin: string
): string {
  const cleanPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  const raw = configuredServerUrl.trim();
  if (raw) {
    const normalized = normalizeServerUrl(raw);
    if (normalized.startsWith('wss://')) {
      return `${normalized.replace(/^wss:\/\//, 'https://')}${cleanPath}`;
    }
    if (normalized.startsWith('ws://')) {
      return `${normalized.replace(/^ws:\/\//, 'http://')}${cleanPath}`;
    }
    return `${normalized}${cleanPath}`;
  }
  return `${locationOrigin.replace(/\/+$/, '')}${cleanPath}`;
}
