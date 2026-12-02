// Copies the theme files from the @engine9/components library into ui/e9/, so the
// static page wears the same tokens as every other engine9 surface. The page has
// no build step for CSS, so the files are vendored rather than imported.
//
//   node scripts/sync-e9-theme.mjs [--from ../components] [--check]
//
// --from   a checkout of https://github.com/engine9-ai/components (default ../components)
// --check  exit 1 if ui/e9/ differs from that checkout, without writing anything
//
// Never edit ui/e9/ by hand: change the library, then run this again.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'ui', 'e9');
const FILES = ['index.css', 'tokens.css', 'themes/light.css', 'themes/dark.css', 'density.css', 'base.css'];
const MARK = '/* Vendored from engine9-ai/components';

const args = process.argv.slice(2);
const fromAt = args.indexOf('--from');
const from = resolve(ROOT, fromAt >= 0 ? args[fromAt + 1] : '../components');
const check = args.includes('--check');
const src = join(from, 'src', 'styles');
if (!existsSync(join(src, 'index.css'))) {
  console.error(`No components checkout at ${from} (looked for src/styles/index.css). Pass --from <path>.`);
  process.exit(2);
}

let commit = 'unknown';
try { commit = execFileSync('git', ['-C', from, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* not a git checkout */ }

const strip = (text) => (text.startsWith(MARK) ? text.slice(text.indexOf('*/\n') + 3) : text);
let differs = 0;
for (const f of FILES) {
  const body = readFileSync(join(src, f), 'utf8');
  const dest = join(OUT, f);
  const now = existsSync(dest) ? strip(readFileSync(dest, 'utf8')) : null;
  if (now === body) continue;
  differs++;
  if (check) { console.error(`ui/e9/${f} differs from ${from}/src/styles/${f}`); continue; }
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, `${MARK} src/styles/${f} @ ${commit}. Do not edit: run npm run sync-theme. */\n${body}`);
  console.log(`updated ui/e9/${f}`);
}
if (check && differs) process.exit(1);
if (!differs) console.log(`ui/e9/ matches components @ ${commit}`);
