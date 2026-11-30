import { NextResponse, type NextRequest } from 'next/server';
import { getServerEnv } from '@/config/env';

const SAFE_CONTENT_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
  'video/mp4',
  'video/webm',
  'application/pdf',
]);

/**
 * Validates and normalizes path segments to prevent path traversal,
 * encoded traversal, absolute paths, backslashes, and arbitrary URL injection.
 */
export function sanitizeUploadPath(segments: string[] | undefined): string | null {
  if (!Array.isArray(segments) || segments.length === 0) {
    return null;
  }

  const cleanSegments: string[] = [];

  for (const raw of segments) {
    if (typeof raw !== 'string' || raw.length === 0) {
      return null;
    }

    // Reject raw backslashes, null bytes, or protocol/scheme markers
    if (
      raw.includes('\\') ||
      raw.includes('\0') ||
      raw.includes('..') ||
      raw.startsWith('/') ||
      /^[a-zA-Z]:/.test(raw) ||
      /^https?:/i.test(raw)
    ) {
      return null;
    }

    // Decode up to 2 passes to catch single- and double-encoded traversal (%2e%2e, %252e%252e, %2f, %5c)
    let decoded = raw;
    try {
      for (let i = 0; i < 2; i++) {
        const next = decodeURIComponent(decoded);
        if (next === decoded) break;
        decoded = next;
      }
    } catch {
      return null;
    }

    if (
      !decoded ||
      decoded === '.' ||
      decoded === '..' ||
      decoded.includes('..') ||
      decoded.includes('/') ||
      decoded.includes('\\') ||
      decoded.includes('\0') ||
      /^[a-zA-Z]:/.test(decoded) ||
      /^https?:/i.test(decoded)
    ) {
      return null;
    }

    cleanSegments.push(encodeURIComponent(decoded));
  }

  return cleanSegments.join('/');
}

/**
 * Resolves a safe upstream URL strictly within the configured backend's `/uploads/` prefix.
 */
export function buildSafeUploadUpstreamUrl(backendApiUrl: string, safeRelativePath: string): URL | null {
  try {
    const base = new URL(backendApiUrl);
    const uploadsRoot = new URL('/uploads/', base.origin);
    const target = new URL(safeRelativePath, uploadsRoot);

    if (target.origin !== base.origin) {
      return null;
    }
    if (!target.pathname.startsWith('/uploads/') || target.pathname === '/uploads/') {
      return null;
    }
    if (target.search || target.hash) {
      return null;
    }

    return target;
  } catch {
    return null;
  }
}

function getSafeContentType(rawHeader: string | null): string {
  if (!rawHeader) return 'application/octet-stream';
  const mime = rawHeader.split(';')[0]?.trim().toLowerCase() ?? '';
  return SAFE_CONTENT_TYPES.has(mime) ? mime : 'application/octet-stream';
}

/**
 * Same-Origin BFF Proxy Route for Local Uploaded Media (`/uploads/[...path]`).
 * Strictly GET-only, traversal-safe, origin-locked to BACKEND_API_URL/uploads/.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const safeRelativePath = sanitizeUploadPath(path);

  if (!safeRelativePath) {
    return NextResponse.json({ error: 'Invalid upload path' }, { status: 400 });
  }

  const serverEnv = getServerEnv();
  const upstreamUrl = buildSafeUploadUpstreamUrl(serverEnv.BACKEND_API_URL, safeRelativePath);

  if (!upstreamUrl) {
    return NextResponse.json({ error: 'Invalid upload target' }, { status: 400 });
  }

  try {
    const upstreamRes = await fetch(upstreamUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: request.headers.get('accept') || '*/*',
      },
      redirect: 'manual',
      cache: 'force-cache',
    });

    if (!upstreamRes.ok) {
      return new NextResponse(null, { status: upstreamRes.status });
    }

    const contentType = getSafeContentType(upstreamRes.headers.get('content-type'));
    const body = await upstreamRes.arrayBuffer();

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
