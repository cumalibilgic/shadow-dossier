/** Checks that a build holds everything the published site needs, and nothing that points elsewhere. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const html = existsSync('dist/index.html') ? readFileSync('dist/index.html', 'utf8') : '';
const assets = existsSync('dist/assets') ? readdirSync('dist/assets') : [];
const licences = existsSync('dist/THIRD-PARTY-LICENSES.txt') ? readFileSync('dist/THIRD-PARTY-LICENSES.txt', 'utf8') : '';
const local = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);

const checks = {
  'a content security policy without network access': /Content-Security-Policy[^>]*connect-src ('|&#39;)none/.test(html),
  'relative asset paths that exist': local.length > 2 && local.every((p) => p.startsWith('./') && existsSync(`dist/${p}`)),
  'a favicon': existsSync('dist/favicon.svg'),
  'bundled fonts': assets.some((a) => a.endsWith('.woff2')),
  'font and library licences': licences.includes('SIL OPEN FONT LICENSE') && licences.includes('MIT'),
};
const missing = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
if (missing.length) {
  process.stderr.write(`dist/ is missing: ${missing.join('; ')}\n`);
  process.exit(1);
}
process.stdout.write('dist/ is complete.\n');
