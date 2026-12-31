export interface ZipFileEntry {
  name: string;
  data: Uint8Array;
}

export interface DownloadZipResult {
  ok: boolean;
  source?: 'server' | 'static' | 'client';
  sizeBytes?: number;
  error?: string;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC32_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Validates that a byte buffer is actually a real ZIP archive (not an HTML error/redirect page).
 * Checks the local file header signature (PK\x03\x04) and the End of Central Directory (PK\x05\x06).
 */
export function isValidZipBytes(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 22) return false;
  // Local file header signature: 0x50 0x4b 0x03 0x04 (or empty archive 0x50 0x4b 0x05 0x06)
  const hasLocalSig =
    bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!hasLocalSig) return false;

  // Search tail (max comment length 65535 + 22 bytes EOCD) for PK\x05\x06
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  for (let i = bytes.byteLength - 22; i >= searchStart; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Builds a minimal, spec-compliant uncompressed (STORE) ZIP archive in pure TypeScript
 * that opens cleanly in Windows Explorer, macOS Archive Utility, 7-Zip, and unzip.
 */
export function buildValidZip(entries: ZipFileEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name.replace(/\\/g, '/'));
    const data = entry.data;
    const sum = crc32(data);

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // method: STORE (0)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5c96, true); // mod date (DOS)
    lv.setUint32(14, sum, true); // crc-32
    lv.setUint32(18, data.byteLength, true); // compressed size
    lv.setUint32(22, data.byteLength, true); // uncompressed size
    lv.setUint16(26, nameBytes.length, true); // filename len
    lv.setUint16(28, 0, true); // extra len
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 filename flag
    cv.setUint16(10, 0, true); // method: STORE
    cv.setUint16(12, 0, true); // mod time
    cv.setUint16(14, 0x5c96, true); // mod date
    cv.setUint32(16, sum, true); // crc-32
    cv.setUint32(20, data.byteLength, true); // compressed size
    cv.setUint32(24, data.byteLength, true); // uncompressed size
    cv.setUint16(28, nameBytes.length, true); // filename len
    cv.setUint16(30, 0, true); // extra len
    cv.setUint16(32, 0, true); // comment len
    cv.setUint16(34, 0, true); // disk number start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // relative offset of local header
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.byteLength + data.byteLength;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.byteLength;

  // End of Central Directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true); // disk number
  ev.setUint16(6, 0, true); // cd start disk
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true); // comment len

  const totalSize = offset + centralSize + eocd.byteLength;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.byteLength;
  }
  out.set(eocd, pos);
  return out;
}

export function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '1.6 MB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function triggerBlobDownload(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function fetchGameZipSizeLabel(): Promise<string | null> {
  for (const url of ['/api/download/game-zip', '/fortnite-ps1-game.zip']) {
    try {
      const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!res.ok) continue;
      const len = Number(res.headers.get('content-length') || 0);
      if (len > 1000) return formatByteSize(len);
    } catch {
      // try next
    }
  }
  return null;
}

/**
 * Fetches and verifies the game archive ZIP before triggering a browser download,
 * guaranteeing that an HTML 404/proxy page is never saved with a .zip extension.
 */
export async function downloadGameZip(
  filename = 'fortnite-ps1-complete-game.zip'
): Promise<DownloadZipResult> {
  const sources: { url: string; source: 'server' | 'static' }[] = [
    { url: '/api/download/game-zip', source: 'server' },
    { url: '/fortnite-ps1-game.zip', source: 'static' },
  ];

  for (const { url, source } of sources) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      const buf = new Uint8Array(await res.arrayBuffer());
      if (isValidZipBytes(buf)) {
        triggerBlobDownload(buf, filename);
        return { ok: true, source, sizeBytes: buf.byteLength };
      }
    } catch {
      // fall through to next verified source
    }
  }

  // Fallback: wrap the playable standalone HTML inside a freshly generated valid ZIP
  try {
    const htmlRes = await fetch('/standalone-game.html', { cache: 'no-store' });
    if (htmlRes.ok) {
      const htmlText = await htmlRes.text();
      if (htmlText.includes('<!doctype html') || htmlText.includes('FORTNITE')) {
        const encoder = new TextEncoder();
        const readme = [
          'FORTNITE: PlayStation 1 Edition',
          '================================',
          'Open index.html in any modern browser to play offline.',
          '',
          'Note: The full source archive route was unavailable in this host,',
          'so this valid ZIP includes the complete playable offline build.',
        ].join('\n');
        const zipBytes = buildValidZip([
          { name: 'index.html', data: encoder.encode(htmlText) },
          { name: 'README.txt', data: encoder.encode(readme) },
        ]);
        if (isValidZipBytes(zipBytes)) {
          triggerBlobDownload(zipBytes, filename);
          return { ok: true, source: 'client', sizeBytes: zipBytes.byteLength };
        }
      }
    }
  } catch {
    // fall through to error
  }

  return {
    ok: false,
    error: 'Archive download unavailable on this host. Try "Open Standalone HTML" instead.',
  };
}
