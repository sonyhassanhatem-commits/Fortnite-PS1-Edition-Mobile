export const IS_MOBILE_ONLY_BUILD: boolean =
  import.meta.env?.VITE_MOBILE_ONLY === 'true';

export const CONFIGURED_SERVER_URL: string =
  (import.meta.env?.VITE_SERVER_URL as string | undefined)?.trim() ?? '';

/**
 * Pure helper that resolves the WebSocket endpoint for online cross-play.
 * Inside a native Android APK (Capacitor WebView), window.location.host is
 * localhost rather than the game server, so VITE_SERVER_URL takes priority.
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
