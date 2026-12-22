// Writes dist/_headers, which Cloudflare applies to the static files it serves
// (developers.cloudflare.com/workers/static-assets/headers). Security headers for every
// page, and long caching for files whose names change with their content.
//
// The Content-Security-Policy allows only the inline scripts that are really in the built
// pages, by hash, so it has to be generated: editing the script in index.html changes it.
// 'unsafe-inline' is for styles only: the page sets element styles (--visual-h, the inline font).
// The two Cloudflare hosts are its Web Analytics beacon, which it adds itself if that is on.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const files = (await readdir(dist, { recursive: true })).filter((f) => f.endsWith('.html'));

const hashes = new Set();
for (const file of files) {
  const html = await readFile(path.join(dist, file), 'utf8');
  for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    // External files are covered by 'self'; JSON-LD is data and never runs.
    if (/\bsrc=/.test(attrs) || attrs.includes('ld+json')) continue;
    hashes.add(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  }
}

const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].join(' ')} https://static.cloudflareinsights.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' https://cloudflareinsights.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

await writeFile(
  path.join(dist, '_headers'),
  `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
  Cross-Origin-Opener-Policy: same-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`
);
console.log(`build-headers: wrote dist/_headers (${files.length} pages, ${hashes.size} inline scripts)`);
