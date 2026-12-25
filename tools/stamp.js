// Run "npm run stamp" before publishing. It labels every file in index.html with a
// fingerprint of its contents, so phones never mix old and new files.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const mark = (file) => `${file}?v=${createHash('sha256').update(readFileSync(new URL(file, root))).digest('hex').slice(0, 8)}`;
const list = (dir) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith('.js')).map((f) => dir + f);
const files = ['vendor/three.min.js', ...list('js/'), ...list('js/worlds/')];
const map = JSON.stringify({ imports: Object.fromEntries(files.map((f) => [`./${f}`, `./${mark(f)}`])) });

const page = new URL('index.html', root);
const html = readFileSync(page, 'utf8')
  .replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${map}</script>`)
  .replace(/css\/style\.css(\?v=\w+)?/, mark('css/style.css'))
  .replace(/(modulepreload" href=")vendor\/three\.min\.js(\?v=\w+)?/, `$1${mark('vendor/three.min.js')}`)
  .replace(/src="js\/main\.js(\?v=\w+)?"/, `src="${mark('js/main.js')}"`);
writeFileSync(page, html);
console.log(`stamped ${files.length + 1} files`);
