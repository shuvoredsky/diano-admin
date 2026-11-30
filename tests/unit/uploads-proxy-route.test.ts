import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  GET,
  sanitizeUploadPath,
  buildSafeUploadUpstreamUrl,
} from '@/app/uploads/[...path]/route';

describe('Uploads Proxy Route Security (/uploads/[...path])', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('blocks direct path traversal, encoded traversal, backslashes, and absolute paths', () => {
    const maliciousPaths: string[][] = [
      [],
      ['..', 'etc', 'passwd'],
      ['products', '..', 'secret.png'],
      ['%2e%2e', 'secret.png'],
      ['%252e%252e', 'secret.png'],
      ['products%2f..%2fsecret.png'],
      ['products\\..\\secret.png'],
      ['products%5csecret.png'],
      ['/etc/passwd'],
      ['C:', 'Windows', 'win.ini'],
      ['http://evil.com/shell.png'],
      ['https://evil.com/x.png'],
      ['products', 'img.png\0.jpg'],
    ];

    for (const segments of maliciousPaths) {
      expect(sanitizeUploadPath(segments)).toBeNull();
    }
  });

  it('allows valid relative upload paths and locks upstream URL to configured backend origin', () => {
    const safe = sanitizeUploadPath(['products', 'panjabi-123.webp']);
    expect(safe).toBe('products/panjabi-123.webp');

    const url = buildSafeUploadUpstreamUrl('http://localhost:5000', safe!);
    expect(url?.toString()).toBe('http://localhost:5000/uploads/products/panjabi-123.webp');
  });

  it('returns 400 without calling fetch for traversal payloads', async () => {
    const fetchSpy = vi.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3001/uploads/%2e%2e/secret.txt', { method: 'GET' });
    const res = await GET(req, { params: Promise.resolve({ path: ['%2e%2e', 'secret.txt'] }) });

    expect(res.status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('proxies only to configured backend origin with GET and safe Content-Type passthrough', async () => {
    const bytes = new Uint8Array([137, 80, 78, 71]);
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(bytes, {
        status: 200,
        headers: { 'content-type': 'image/png; charset=binary' },
      })
    );
    global.fetch = fetchSpy as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3001/uploads/products/logo.png', { method: 'GET' });
    const res = await GET(req, { params: Promise.resolve({ path: ['products', 'logo.png'] }) });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe('http://localhost:5000/uploads/products/logo.png');
    expect(calledInit.method).toBe('GET');
    expect(calledInit.redirect).toBe('manual');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('content-security-policy')).toBe("default-src 'none'");
  });

  it('downgrades unsafe upstream content-types (e.g. text/html, image/svg+xml) to application/octet-stream', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response('<script>alert(1)</script>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    );
    global.fetch = fetchSpy as unknown as typeof fetch;

    const req = new NextRequest('http://localhost:3001/uploads/products/xss.html', { method: 'GET' });
    const res = await GET(req, { params: Promise.resolve({ path: ['products', 'xss.html'] }) });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/octet-stream');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});

