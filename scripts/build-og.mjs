// Renders the link-preview images (1200x630): public/og.png from scripts/og/og.html, and one
// card per project page, public/og/<id>.png, from scripts/og/project.html and src/content.
// Committed output, so the site build never needs a browser. Re-run after changing the
// template, the name face or the title:
//
//   npx playwright install chromium   # once; Playwright is not a dependency of the site
//   npm i --no-save playwright && node scripts/build-og.mjs
//
// The AM Display face is read from the inline block in index.html, so the card always
// uses the same cut as the hero. The PNG is then reduced to a 256-colour palette with
// Pillow (pip install pillow): the card is two flat colours and the greys between them.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Playwright is not a dependency; PLAYWRIGHT_DIR may point at a global install's node_modules.
let playwright;
try {
  playwright = await import('playwright');
} catch {
  if (!process.env.PLAYWRIGHT_DIR) throw new Error('build-og: playwright not found (set PLAYWRIGHT_DIR or npm i --no-save playwright)');
  playwright = createRequire(path.join(process.env.PLAYWRIGHT_DIR, 'x.js'))('playwright');
}
const { chromium } = playwright;

const index = await readFile(path.join(root, 'index.html'), 'utf8');
const amDisplay = index.match(/<!-- am-display:start -->\s*([\s\S]*?)\s*<!-- am-display:end -->/)?.[1];
if (!amDisplay) throw new Error('build-og: AM Display block not found in index.html');

const fontFile = (pkg, name) => pathToFileURL(path.join(root, 'node_modules', '@fontsource-variable', pkg, 'files', name)).href;
const fill = (html) =>
  html
    .replace('/*AM_DISPLAY*/', () => amDisplay.replace(/<\/?style>/g, ''))
    .replace('/*MONA*/', () => fontFile('mona-sans', 'mona-sans-latin-wght-normal.woff2'))
    .replace('/*CASCADIA*/', () => fontFile('cascadia-mono', 'cascadia-mono-latin-wght-normal.woff2'));
const template = (name) => readFile(path.join(root, 'scripts', 'og', name), 'utf8');

// The content layer is TypeScript: bundle it once to a module Node can import.
const bundle = path.join(root, 'scripts', 'og', '.content.mjs');
await build({
  entryPoints: [path.join(root, 'src', 'content', 'index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: bundle,
  define: { 'import.meta.env.BASE_URL': '"/"' },
  logLevel: 'silent',
});
const c = await import(pathToFileURL(bundle).href);
await rm(bundle);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const project = await template('project.html');
const cards = [
  { out: 'og.png', html: await template('og.html') },
  ...c.featuredProjects.map((p) => ({
    out: `og/${p.id}.png`,
    html: project
      .replace('{{name}}', () => esc(p.name))
      .replace('{{summary}}', () => esc(p.summary))
      .replace('{{meta}}', () => esc(`${p.org} · ${c.formatPeriod(p.period)}`)),
  })),
];

await mkdir(path.join(root, 'public', 'og'), { recursive: true });
const tmp = path.join(root, 'scripts', 'og', '.render.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const card of cards) {
  await writeFile(tmp, fill(card.html));
  await page.goto(pathToFileURL(tmp).href);
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(root, 'public', card.out);
  await page.screenshot({ path: out, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  // Quantise to a 256-colour palette: ink on graphite needs no more, and nothing dithers.
  execFileSync('python3', ['-c', `
from PIL import Image
im = Image.open(r"${out}").convert("RGB")
im.quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(r"${out}", optimize=True)
`]);
  console.log(`build-og: wrote public/${card.out}`);
}
await browser.close();
await rm(tmp);
