import fs from 'fs'; import path from 'path'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export function loadCity(id) { const s = fs.readFileSync(path.join(root, 'dist/cities', id + '.js'), 'utf8'), m = s.match(/ZAR_CITY\('[^']+','([^']+)'\)/); return JSON.parse(zlib.gunzipSync(Buffer.from(m[1], 'base64'))); }
let fails = 0; export const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) { fails++; process.exitCode = 1; } return c; }; export const end = n => console.log(`${n}: ${fails ? fails + ' falha(s)' : 'tudo certo'}`);
export const run = (S, sec, fn) => { for (let k = 0; k < sec * 10; k++) { S.step(); S.events.length = 0; fn?.(k); } };
// tempo limpo e fixo: os testes de outras mecânicas não dependem do clima sorteado; o clima tem os próprios testes em clima.mjs
export const CLEAR = { mes: 3, ini: 'limpo', fixo: 1 };
