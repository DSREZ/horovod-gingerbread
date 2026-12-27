import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const destination = path.join(root, 'dist');
const mediaTypes = {
  '.png': 'image/png', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2'
};
const escapeEnd = (text, tag) => text.replace(new RegExp('</'+tag,'gi'), '<\\/'+tag);

// Embed the theme's external CSS URLs, for offline playback.
async function themeStyle(folder, name) {
  const css = await readFile(path.join(folder,name),'utf8');
  const pattern = /url\(\s*(['"]?)(\.\/[^)'"]+)\1\s*\)/g;
  const files = [...new Set([...css.matchAll(pattern)].map(match => match[2]))];
  const replacements = new Map();
  for (const file of files) {
    const mime = mediaTypes[path.extname(file)];
    if (!mime) throw new Error('Unknown media type: '+file);
    const bytes = await readFile(path.join(folder,file));
    replacements.set(file,'url("data:'+mime+';base64,'+bytes.toString('base64')+'")');
  }
  return css.replace(pattern, (_, quote, file) => replacements.get(file));
}

const skin = path.join(root, 'skins/01');
const styleSheets = ['stage.css','final-wreath.css','turntable.css','final-console.css','ginger-console.css','ginger-stage.css','ginger-festive-edge.css','ginger-platter.css'];

async function buildInstrument() {
  const result = await build({
    absWorkingDir: root, entryPoints: ['react/main.tsx'], bundle: true, write: false, minify: true,
    legalComments: 'eof', format: 'iife', platform: 'browser', target: 'es2022', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: { '@instrument': path.join(root,'react/ginger-instrument.ts'), '@horovod': path.join(root,'shared/horovod'), '@synth': path.join(root,'shared/src') },
    loader: Object.fromEntries(Object.keys(mediaTypes).map(ext => [ext,'dataurl'])),
    outdir: 'dist'
  });
  const commonJS = result.outputFiles.find(file => file.path.endsWith('.js')).text;
  const commonCSS = result.outputFiles.find(file => file.path.endsWith('.css')).text;
  const styles = await Promise.all(styleSheets.map(name => themeStyle(skin, name)));
  const edgePath = path.join(skin,'sugar-snow.js');
  const edge = (await build({entryPoints:[edgePath], bundle:true, write:false, minify:true, format:'iife', target:'es2022', loader:{'.png':'dataurl','.webp':'dataurl'}})).outputFiles[0].text;
  const notices = await Promise.all(['schillmania.txt','canvas-confetti.txt','WebsintAlex.txt','PT-Serif-OFL.txt','Мятные леденцы.md'].map(file => readFile(path.join(root,'licenses',file),'utf8')));
  const html = `<!doctype html><html lang="ru" data-skin="01" data-concept="ginger"><head>
<meta charset="utf-8"><script type="text/plain" id="asset-credits">${escapeEnd(notices.join('\n\n'),'script')}</script><meta name="viewport" content="width=1200, initial-scale=1">
<meta name="theme-color" content="#f4e8d1"><title>Хоровод · Имбирный пряник</title>
<style>${escapeEnd([commonCSS,...styles].join('\n'),'style')}</style>
</head><body data-skin="01"><div id="horovod"></div>
<script>${escapeEnd(commonJS,'script')}</script><script>${escapeEnd(edge,'script')}</script></body></html>`;
  // The download and the GitHub Pages entry point are the same offline instrument.
  await Promise.all(['dist/Хоровод.html', 'Хоровод.html', 'index.html'].map(
    name => writeFile(path.join(root, name), html)
  ));
  console.log('dist/Хоровод.html · Хоровод.html · index.html');
}

await mkdir(destination,{recursive:true});
await buildInstrument();
