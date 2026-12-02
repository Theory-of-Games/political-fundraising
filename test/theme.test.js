// Theming guard for the page, after the engine9 components library's own
// test/themeTokens.test.ts. Skin values (color, type size and weight, layers,
// motion) are --e9-* tokens from ui/e9/, the vendored theme; nothing else may
// define or hard-code them. See docs/theming.md in engine9-ai/components.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const UI = join(ROOT, 'ui');
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const read = (p) => readFileSync(p, 'utf8');
const rel = (p) => relative(ROOT, p);
const stripCss = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');

const vendored = walk(join(UI, 'e9')).filter((p) => p.endsWith('.css'));
const pageCss = walk(UI).filter((p) => p.endsWith('.css') && !p.includes(`${join(UI, 'e9')}`));
const pageJs = ['app.js', 'theme.js'].map((f) => join(UI, f));
const html = join(UI, 'index.html');

function scan(files, pattern, prep = stripCss) {
  const hits = [];
  for (const p of files) prep(read(p)).split('\n').forEach((line, i) => { if (pattern.test(line)) hits.push(`${rel(p)}:${i + 1}: ${line.trim()}`); });
  return hits;
}

test('page CSS has no color literals (they live only in ui/e9/themes)', () => {
  assert.deepEqual(scan(pageCss, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/), []);
});

test('page scripts and HTML have no color literals', () => {
  assert.deepEqual(scan(pageJs, /["'`]#[0-9a-fA-F]{3,8}["'`]|\brgba?\(|\bhsla?\(/, (t) => t), []);
  assert.deepEqual(scan([html], /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|<style/, (t) => t), []);
});

test('font weights and sizes are tokens', () => {
  assert.deepEqual(scan(pageCss, /font-weight:\s*(?!var\()[0-9]/), []);
  assert.deepEqual(scan(pageCss, /font-size:\s*[0-9.]+px/), []);
});

test('z-index above local stacking uses layer tokens; transitions use the motion token', () => {
  assert.deepEqual(scan(pageCss, /z-index:\s*[0-9]{2,}/), []);
  assert.deepEqual(scan(pageCss, /transition[^;]*\b[0-9.]+m?s\b/), []);
});

test('no all-caps text', () => {
  assert.deepEqual(scan(pageCss, /text-transform:\s*uppercase/), []);
});

test('only --e9-* custom properties, and every one is defined in ui/e9/', () => {
  const defined = new Set();
  for (const p of vendored) for (const m of read(p).matchAll(/(--e9-[a-z0-9-]+)\s*:/g)) defined.add(m[1]);
  assert.ok(defined.size > 100, 'ui/e9/ looks empty: run npm run sync-theme');
  const bad = [];
  for (const p of [...pageCss, ...pageJs, html]) {
    const text = p.endsWith('.css') ? stripCss(read(p)) : read(p);
    for (const m of text.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) {
      if (!m[1].startsWith('--e9-')) bad.push(`${rel(p)}: ${m[1]} is not an --e9-* token`);
      else if (!defined.has(m[1])) bad.push(`${rel(p)}: ${m[1]} is not defined in ui/e9/`);
    }
    if (p.endsWith('.css')) for (const m of text.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)) bad.push(`${rel(p)}: declares ${m[1]} (tokens come from ui/e9/ only)`);
  }
  assert.deepEqual(bad, []);
});

test('index.html loads the e9 theme before the report styles', () => {
  const t = read(html);
  const theme = t.indexOf('theme.js'), e9 = t.indexOf('e9/index.css'), report = t.indexOf('report.css');
  assert.ok(theme > 0 && e9 > theme && report > e9, 'expected theme.js, then e9/index.css, then report.css in <head>');
  assert.match(t, /<body[^>]*class="[^"]*\be9-root\b/);
});

test('vendored light and dark themes declare the same tokens', () => {
  const names = (f) => new Set([...read(join(UI, 'e9', 'themes', f)).matchAll(/(--e9-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const light = names('light.css'), dark = names('dark.css');
  assert.deepEqual([...light].filter((n) => !dark.has(n)), []);
  assert.deepEqual([...dark].filter((n) => !light.has(n)), []);
});
