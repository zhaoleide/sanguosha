// One self-contained review copy. The regular Pages build never embeds
// the gallery, and loads the contour volumes only on demand.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const here = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const assetDir = here('../../public/game/assets/');
const { output } = await build({
  root: here('../../'),
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    modulePreload: false,
    rollupOptions: { input: here('app.js'), output: { format: 'iife', inlineDynamicImports: true } },
  },
});
if (output.length !== 1 || output[0].type !== 'chunk' || output[0].imports.length) {
  throw new Error('The gallery must run without external scripts');
}

const text = (path) => readFileSync(here(path), 'utf8');
const credits = [
  '../../LICENSE',
  '../../public/game/THIRD_PARTY_NOTICES.txt',
  '../../public/game/assets/fx/OFL.txt',
]
  .map(text)
  .join('\n\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;');
const images = [];
function collect(folder) {
  for (const entry of readdirSync(assetDir + folder, { withFileTypes: true })) {
    const name = folder + '/' + entry.name;
    if (entry.isDirectory()) collect(name);
    else if (/^[a-z0-9_/-]+\.webp$/.test(name) && (folder !== 'heroes' || /^heroes\/(shen|mo)_/.test(name))) {
      const data = readFileSync(assetDir + name).toString('base64');
      images.push('<script type="image/webp" id="./assets/' + name + '">' + data + '</script>');
    }
  }
}
for (const folder of ['heroes', 'skins', 'faces']) collect(folder);
const font = readFileSync(assetDir + 'fx/brush.woff2').toString('base64');
const page = text('index.html')
  .replace('%%STYLE%%', () => text('gallery.css').replace('%%FONT%%', () => font))
  .replace('%%LICENSE%%', () => credits)
  .replace('%%IMAGES%%', () => images.join('\n'))
  .replace('%%APP%%', () => output[0].code.replaceAll('</script', '<\\/script'));

if (/%%[A-Z]+%%/.test(page)) throw new Error('Missing gallery content');
writeFileSync(here('../../yunque-skin-gallery.html'), page);
console.log('yunque-skin-gallery.html · ' + images.length + ' 张内置图片');
