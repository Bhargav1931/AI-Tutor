import dns from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB (covers larger official NCERT chapter PDFs)
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 25_000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 169 && b === 254) return true; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) return isPrivateIpv4(ip);
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
    if (lower.startsWith('fe80:') || lower.startsWith('ff')) return true; // Link-local / multicast
    if (lower.startsWith('::ffff:')) return isPrivateIpv4(lower.slice(7));
    return false;
  }
  return true;
}

async function assertSafePublicUrl(raw: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error('Please enter a valid web address starting with https:// or http://.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// textbook URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or private network URLs cannot be imported.');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private IP addresses cannot be imported.');
    return parsed;
  }
  let records: Array<{ address: string }>;
  try {
    records = await dns.lookup(host, { all: true });
  } catch {
    throw new Error(`Could not resolve domain “${host}”. Check the URL and try again.`);
  }
  if (records.length === 0 || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('That URL points to a private network address and cannot be imported.');
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function extractTextFromHtml(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ').trim()).slice(0, 120)
    : '';

  // Prefer <main> or <article> when present for cleaner textbook articles
  const articleMatch =
    html.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  let body = articleMatch ? articleMatch[1] : html;

  body = body
    .replace(/<script[\s\S]*?<\/script>/gi, '\n')
    .replace(/<style[\s\S]*?<\/style>/gi, '\n')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '\n')
    .replace(/<svg[\s\S]*?<\/svg>/gi, '\n')
    .replace(/<nav[\s\S]*?<\/nav>/gi, '\n')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '\n')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '\n')
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, '\n')
    .replace(/<header[\s\S]*?<\/header>/gi, '\n')
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n\n# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<(?:p|div|section|br|tr)[^>]*>/gi, '\n')
    .replace(/<\/(?:p|div|section|ul|ol|table|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const cleaned = decodeHtmlEntities(body)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { title, text: cleaned };
}

export async function fetchAndExtractTextbookUrl(rawUrl: string): Promise<{
  finalUrl: string;
  detectedType: 'pdf' | 'html' | 'markdown' | 'text';
  suggestedTitle: string;
  fileName: string;
  rawText: string;
}> {
  let currentUrl = await assertSafePublicUrl(rawUrl);
  // If a student pastes an official NCERT portal reader URL (textbook.php?jesc1=3-13),
  // automatically resolve it to the direct official chapter PDF (jesc103.pdf).
  if (
    currentUrl.hostname.toLowerCase() === 'ncert.nic.in' &&
    currentUrl.pathname.toLowerCase().endsWith('/textbook.php')
  ) {
    const m = currentUrl.search.match(/^\?([a-z]{4}\d)=(\d+)-\d+/i);
    if (m) {
      const code = m[1].toLowerCase();
      const idx = parseInt(m[2], 10);
      if (idx >= 1 && idx <= 99) {
        currentUrl = new URL(
          `https://ncert.nic.in/textbook/pdf/${code}${String(idx).padStart(2, '0')}.pdf`
        );
      } else if (idx === 0) {
        currentUrl = new URL(`https://ncert.nic.in/textbook/pdf/${code}ps.pdf`);
      }
    }
  }
  let response: Response | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; BooksparkAITutor/1.0; +https://github.com/Bhargav1931/AI-Tutor)',
          Accept: 'application/pdf,text/markdown,text/plain,text/html;q=0.9,*/*;q=0.5',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new Error(
        `Could not reach ${currentUrl.hostname}. Make sure the URL is publicly accessible (note: in sandboxed previews, only GitHub/npm/PyPI hosts are reachable — all public URLs work once deployed to Vercel).`
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location');
      if (!loc) break;
      if (hop === MAX_REDIRECTS) throw new Error('Too many redirects while fetching that URL.');
      const next = new URL(loc, currentUrl);
      currentUrl = await assertSafePublicUrl(next.toString());
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    throw new Error(
      `The server responded with HTTP ${response?.status ?? 'error'} for that URL. Ensure the link is public and does not require a login.`
    );
  }

  const contentLength = parseInt(response.headers.get('content-length') ?? '0', 10);
  if (contentLength > MAX_BYTES) {
    throw new Error('Remote textbook file is larger than the 25 MB import limit.');
  }

  // Stream with strict byte cap
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_BYTES) {
          reader.cancel().catch(() => undefined);
          throw new Error('Remote textbook file exceeds the 25 MB import limit.');
        }
        chunks.push(value);
      }
    }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  const pathSegment = decodeURIComponent(currentUrl.pathname.split('/').filter(Boolean).pop() ?? 'chapter');
  const isPdfMagic =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46;

  if (contentType.includes('application/pdf') || pathSegment.toLowerCase().endsWith('.pdf') || isPdfMagic) {
    const { extractText, getDocumentProxy } = await import('unpdf');
    const pdf = await getDocumentProxy(bytes);
    const extracted = await extractText(pdf, { mergePages: false });
    const rawText = Array.isArray(extracted.text)
      ? extracted.text
          .map((pageText: string, idx: number) => `--- Page ${idx + 1} ---\n${pageText}`)
          .join('\n\n')
      : String(extracted.text ?? '');
    const suggestedTitle = pathSegment.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
    return {
      finalUrl: currentUrl.toString(),
      detectedType: 'pdf',
      suggestedTitle: suggestedTitle || currentUrl.hostname,
      fileName: pathSegment.toLowerCase().endsWith('.pdf') ? pathSegment : `${suggestedTitle || 'textbook'}.pdf`,
      rawText,
    };
  }

  const decoded = new TextDecoder('utf-8').decode(bytes);
  if (
    contentType.includes('text/html') ||
    contentType.includes('application/xhtml') ||
    /<!doctype\s+html|<html[\s>]/i.test(decoded.slice(0, 400))
  ) {
    const { title, text } = extractTextFromHtml(decoded);
    return {
      finalUrl: currentUrl.toString(),
      detectedType: 'html',
      suggestedTitle: title || pathSegment.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' '),
      fileName: `${currentUrl.hostname}.html`,
      rawText: text,
    };
  }

  const isMd = contentType.includes('markdown') || pathSegment.toLowerCase().endsWith('.md');
  const firstHeading = decoded.match(/^#\s+(.{3,100})$/m)?.[1]?.trim() ?? '';
  return {
    finalUrl: currentUrl.toString(),
    detectedType: isMd ? 'markdown' : 'text',
    suggestedTitle: firstHeading || pathSegment.replace(/\.(md|txt)$/i, '').replace(/[_-]+/g, ' '),
    fileName: pathSegment || 'imported.txt',
    rawText: decoded,
  };
}
