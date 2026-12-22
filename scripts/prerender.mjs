// Build-time prerender: renders the app with the SSR bundle (dist-ssr/entry-server.js)
// and writes the HTML into dist/index.html's #root, so the first paint is real
// content and React hydrates it. Also preloads the latin Mona Sans file (the body
// face), whose hashed name is only known after the client build.
//
// Run by `npm run build` after `vite build` and `vite build --ssr`.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const htmlPath = path.join(root, 'dist', 'index.html');
const ROOT_MARKER = '<div id="root"></div>';

const { render, render404, renderPages, jsonLd, llmsTxt } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'entry-server.js')).href);

let html = await readFile(htmlPath, 'utf8');
const template = html; // the untouched shell, for the 404 page
if (!html.includes(ROOT_MARKER)) {
  throw new Error(`prerender: ${ROOT_MARKER} not found in dist/index.html (was it already prerendered?)`);
}

const appHtml = render();
if (!appHtml.includes('Aslam')) throw new Error('prerender: the rendered app does not contain the name');
// A replacer function, not a string: '$&', "$'" and '$$' in the content stay literal.
const rootHtml = `<div id="root">${appHtml}</div>`;
html = html.replace(ROOT_MARKER, () => rootHtml);
if (!html.includes(rootHtml)) throw new Error('prerender: #root does not hold the rendered app');

// Structured data (site, profile page, person, projects), generated from src/content. Home page only.
html = html.replace('</head>', () => `  <script type="application/ld+json">${jsonLd()}</script>\n  </head>`);

// The deploy base ('/' or '/portfolio/') is whatever Vite used for the stylesheet link.
const stylesheet = html.match(/<link\b[^>]*rel="stylesheet"[^>]*>/)?.[0] ?? '';
const cssHref = stylesheet.match(/href="([^"]+)"/)?.[1] ?? '/assets/';
const base = cssHref.slice(0, cssHref.indexOf('assets/'));

const assets = await readdir(path.join(root, 'dist', 'assets'));
const monaLatin = assets.find((file) => /^mona-sans-latin-wght-normal-[\w-]+\.woff2$/.test(file));
if (monaLatin) {
  const preload = `<link rel="preload" href="${base}assets/${monaLatin}" as="font" type="font/woff2" crossorigin />`;
  html = html.replace('</title>', () => `</title>\n    ${preload}`);
}

await writeFile(htmlPath, html);

// A Markdown summary for AI assistants at /llms.txt (llmstxt.org), from the same content.
await writeFile(path.join(root, 'dist', 'llms.txt'), llmsTxt());
console.log('prerender: dist/llms.txt written');
console.log(
  `prerender: dist/index.html now holds ${(appHtml.length / 1024).toFixed(1)} KB of prerendered markup` +
    (monaLatin ? ` and preloads ${monaLatin}` : ' (Mona Sans latin file not found, no preload)')
);

// ---------- 404.html ----------
// The same shell (stylesheet, fonts, theme script) with the 404 body and no app bundle: it is
// plain HTML plus one line of script that writes the visitor's real path into the page.
// Cloudflare (not_found_handling = "404-page") and GitHub Pages both serve it for unknown paths.
const notFoundBody = render404();
if (!notFoundBody.includes('command not found')) throw new Error('prerender: the 404 page did not render');
/** The shell without the app bundle, holding `body`: what the 404 page and the project pages are made of. */
function staticPage(body) {
  // data-static tells the head script there is no hero here, so it saves the name's intro.
  let out = template
    .replace('<html ', '<html data-static ')
    .replace(ROOT_MARKER, () => `<div id="root">${body}</div>`)
    .replace(/<script type="module"[^>]*><\/script>\s*/g, '')
    .replace(/<link rel="modulepreload"[^>]*>\s*/g, '');
  if (monaLatin) {
    out = out.replace('</title>', () => `</title>\n    <link rel="preload" href="${base}assets/${monaLatin}" as="font" type="font/woff2" crossorigin />`);
  }
  return out;
}
let page = staticPage(notFoundBody)
  .replace(/<title>[\s\S]*?<\/title>/, () => '<title>Not found — Aslam Muhammed</title>')
  .replace(/\s*<link rel="canonical"[^>]*>/, '')
  .replace('</head>', () => '  <meta name="robots" content="noindex" />\n  </head>');
// textContent, not innerHTML: the path is the visitor's, so it is never parsed as markup.
const script =
  '<script>try{var e=document.getElementById("nf-path");if(e)e.textContent=decodeURIComponent(location.pathname).slice(0,80)}catch(x){}</script>';
page = page.replace('</body>', () => `${script}\n  </body>`);
await writeFile(path.join(root, 'dist', '404.html'), page);
console.log('prerender: dist/404.html written');

// ---------- work/<id>/index.html ----------
// One page per featured project (src/ProjectPage.tsx): the same shell, no app bundle, and a
// head of its own, so a link to one project unfurls and is indexed as that project.
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** Swap one tag of the shell's head; a missing one means index.html changed, so fail the build. */
function swap(html, pattern, tag) {
  if (!pattern.test(html)) throw new Error(`prerender: ${pattern} not found in the shell`);
  return html.replace(pattern, () => tag);
}
const pages = renderPages();
for (const p of pages) {
  let out = staticPage(p.html);
  out = swap(out, /<title>[\s\S]*?<\/title>/, `<title>${attr(p.title)}</title>`);
  out = swap(out, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${p.url}" />`);
  out = swap(out, /\s*<meta name="keywords"[^>]*>/, '');
  const meta = [
    ['name', 'description', p.description],
    ['property', 'og:type', 'article'],
    ['property', 'og:title', p.title],
    ['property', 'og:description', p.description],
    ['property', 'og:url', p.url],
    ['property', 'og:image', p.image],
    ['property', 'og:image:alt', p.title],
    ['name', 'twitter:title', p.title],
    ['name', 'twitter:description', p.description],
    ['name', 'twitter:image', p.image],
    ['name', 'twitter:image:alt', p.title],
  ];
  for (const [kind, name, value] of meta) {
    out = swap(out, new RegExp(`<meta\\s+${kind}="${name}"\\s+content="[^"]*"\\s*/?>`), `<meta ${kind}="${name}" content="${attr(value)}" />`);
  }
  out = out.replace('</head>', () => `  <script type="application/ld+json">${p.jsonLd}</script>\n  </head>`);
  const dir = path.join(root, 'dist', p.path);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'index.html'), out);
}
console.log(`prerender: ${pages.length} project pages written (${pages.map((p) => p.path).join(', ')})`);
