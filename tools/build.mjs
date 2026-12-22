// Gera dist/zar.js (um único arquivo clássico, funciona por file://) com o Worker embutido como texto.
import { build } from 'esbuild'; import fs from 'fs';
const o = { bundle: true, minify: true, target: 'es2022', legalComments: 'none', write: false, charset: 'utf8' };
const w = await build({ ...o, entryPoints: ['src/sim/worker.js'], format: 'iife' }), src = w.outputFiles[0].text;
const a = await build({ ...o, entryPoints: ['src/audio/worker.js'], format: 'iife' }), snd = a.outputFiles[0].text;
const m = await build({ ...o, entryPoints: ['src/main.js'], format: 'iife', plugins: [{ name: 'worker', setup(b) { b.onResolve({ filter: /^zar-(worker|sound)$/ }, q => ({ path: q.path, namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, q => ({ contents: 'export default ' + JSON.stringify(q.path === 'zar-sound' ? snd : src), loader: 'js' })); } }] });
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/zar.js', '/* Z.A.R. — PixiJS (MIT) e earcut (ISC) incluídos. */\n' + m.outputFiles[0].text); console.log('dist/zar.js', (fs.statSync('dist/zar.js').size / 1024).toFixed(0), 'KB; worker', (src.length / 1024).toFixed(0), 'KB');
