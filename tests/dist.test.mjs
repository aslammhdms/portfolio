// Checks on the built site (run `npm run build` first): what a crawler, a link preview or a
// visitor following a link would hit. No browser and no dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const ORIGIN = 'https://aslammhd.dev';
const read = (file) => readFileSync(path.join(dist, file), 'utf8');
const pages = readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.html')).map((f) => f.split(path.sep).join('/'));
const indexed = pages.filter((f) => f !== '404.html');
const urlOf = (file) => `${ORIGIN}/${file.replace(/index\.html$/, '')}`;
const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const pick = (html, re) => html.match(re)?.[1];
const fileFor = (pathname) => (pathname.endsWith('/') ? `${pathname}index.html` : pathname).slice(1);

test('there is a home page, a 404 page and a page per featured project', () => {
  assert.ok(pages.includes('index.html') && pages.includes('404.html'));
  assert.equal(pages.filter((f) => f.startsWith('work/')).length, 5);
});

for (const file of pages) {
  const html = read(file);

  test(`${file}: every internal link and file exists`, () => {
    for (const [, raw] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
      const url = new URL(raw.replace(/&amp;/g, '&'), urlOf(file));
      if (url.origin !== ORIGIN) continue;
      const target = fileFor(url.pathname);
      assert.ok(existsSync(path.join(dist, target)), `${raw} → ${target} is missing`);
      if (url.hash && target.endsWith('.html')) {
        assert.ok(ids(read(target)).has(decodeURIComponent(url.hash.slice(1))), `${raw}: no such id in ${target}`);
      }
    }
  });

  test(`${file}: ids are unique and there is one h1`, () => {
    const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(all.filter((id, i) => all.indexOf(id) !== i), []);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
  });

  test(`${file}: the content security policy allows its inline scripts`, () => {
    const headers = read('_headers');
    for (const [, attrs, code] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (attrs.includes('src=') || attrs.includes('ld+json')) continue;
      assert.ok(headers.includes(createHash('sha256').update(code).digest('base64')));
    }
  });
}

test('each page has its own title, description, canonical URL and preview image', () => {
  const seen = { title: new Set(), description: new Set() };
  for (const file of indexed) {
    const html = read(file);
    const title = pick(html, /<title>([^<]+)<\/title>/);
    const description = pick(html, /<meta\s+name="description"\s+content="([^"]+)"/);
    assert.ok(title && description, file);
    assert.ok(!seen.title.has(title) && !seen.description.has(description), `${file} repeats another page's head`);
    seen.title.add(title);
    seen.description.add(description);
    assert.equal(pick(html, /<link rel="canonical" href="([^"]+)"/), urlOf(file));
    assert.equal(pick(html, /<meta\s+property="og:url"\s+content="([^"]+)"/), urlOf(file));
    const image = new URL(pick(html, /<meta\s+property="og:image"\s+content="([^"]+)"/));
    assert.ok(existsSync(path.join(dist, image.pathname)), `${file}: ${image} is missing`);
  }
});

test('structured data parses, and its links into the site resolve', () => {
  for (const file of indexed) {
    const data = JSON.parse(pick(read(file), /<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
    assert.ok(Array.isArray(data['@graph']), file);
    for (const [, url] of JSON.stringify(data).matchAll(/"url":"(https:\/\/aslammhd\.dev[^"]*)"/g)) {
      const { pathname } = new URL(url);
      assert.ok(existsSync(path.join(dist, fileFor(pathname))), `${file}: ${url}`);
    }
  }
});

test('the sitemap lists exactly the indexed pages', () => {
  const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  assert.deepEqual(urls, indexed.map(urlOf).sort());
});

test('the 404 page is not indexed', () => assert.match(read('404.html'), /name="robots" content="noindex"/));

test('the résumé size shown on the page is the size of the file', () => {
  const bytes = readFileSync(path.join(dist, 'doc/Aslam_Muhammed_Resume.pdf')).length;
  assert.ok(read('index.html').includes(`${Math.round(bytes / 1024)} KB`), `the PDF is ${bytes} bytes: update profile.resume`);
});
