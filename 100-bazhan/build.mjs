// Складає файли з public/ усередину сервера, щоб викладати все одним файлом. Запускається сам перед dev і deploy.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('.', import.meta.url), TYPE = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg' };
const names = readdirSync(new URL('public/', root)).filter(n => TYPE[n.split('.').pop()]).sort(), images = names.filter(n => n.endsWith('.jpg'));
const row = n => { const data = readFileSync(new URL(`public/${n}`, root)), i = images.indexOf(n); return `  ${JSON.stringify('/' + n)}: { type: ${JSON.stringify(TYPE[n.split('.').pop()])}, tag: '"${createHash('sha256').update(data).digest('hex').slice(0, 20)}"', body: ${i < 0 ? JSON.stringify(data.toString('utf8')) : `image${i}`} },`; };
mkdirSync(new URL('.build/', root), { recursive: true });
writeFileSync(new URL('.build/files.js', root), `${images.map((n, i) => `import image${i} from '../public/${n}';`).join('\n')}\nexport const FILES = {\n${names.map(row).join('\n')}\n};\n`);
