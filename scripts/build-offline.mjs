// Build a playable single HTML without a server, service worker or CDNs.
// Vite produces the same UI and engine as Pages, with all chunks inlined.
// Static CSS gets data URLs. The larger skin library is decoded on demand.
import { build } from 'vite';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pub = join(root, 'public', 'game');
const { output } = await build({
  root,
  mode: 'offline',
  build: {
    write: false,
    copyPublicDir: false,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
});
const chunks = output.filter(entry => entry.type === 'chunk');
if (chunks.length !== 1 || chunks[0].imports.length || chunks[0].dynamicImports.length) {
  throw new Error('Unexpected external game scripts');
}

const mime = {
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain;charset=utf-8',
};
const encode = path => readFileSync(join(pub, path)).toString('base64');
const dataUrl = path => 'data:' + mime[extname(path)] + ';base64,' + encode(path);
const inCss = new Set();
const css = output.filter(e => e.fileName.endsWith('.css')).map(e => e.source).join('\n')
  .replace(/url\(["']?[.]*\/(assets\/[a-z0-9_./-]+)["']?\)/gi, (_, path) => {
    inCss.add(path);
    return 'url("' + dataUrl(path) + '")';
  });
if (!css || /url\((?!["']?data:)/.test(css)) throw new Error('Missing styles or external CSS');

const files = readdirSync(join(pub, 'assets'), { recursive: true })
  .map(name => 'assets/' + name.split(sep).join('/'));
files.push('THIRD_PARTY_NOTICES.txt');
const media = [];
for (const path of files.sort()) {
  const type = mime[extname(path)];
  // CSS receives data URLs. A literal assetUrl() reference to the same
  // file in the game also needs an element for the JS loader to decode.
  if (!type || (inCss.has(path) && !chunks[0].code.includes(path))) continue;
  if (!/^[a-z0-9_./-]+$/i.test(path)) throw new Error('Unsupported asset path ' + path);
  media.push('<script type="' + type + '" id="./' + path + '">' + encode(path) + '</script>');
}
const js = chunks[0].code.replaceAll('</script', '<\\/script');
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/<link rel="preload"[^>]*>/g, '')
  .replace('/cloud.svg', () => dataUrl('cloud.svg'))
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script type="module"[^>]*><\/script>/, () => media.join('\n') + '\n<script>' + js + '</script>');
if (!html.includes(js) || /<script [^>]*\bsrc=/.test(html)) throw new Error('Offline entry point missing');
const file = 'yunque-sanguosha.html';
writeFileSync(join(root, file), html);
console.log(file + ' · 已嵌入 ' + media.length + ' 份资源和 ' + inCss.size + ' 个样式素材');
