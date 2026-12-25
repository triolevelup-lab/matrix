// Peças da rede elétrica feitas com os mesmos blocos dos veículos e das obras: pátios, usinas, torres, antenas e semáforos.
const EM = .5, STEEL = 0x8d979d, DARK = 0x4a5257, BURNT = 0x24211f, BLUE = 0x1d3a5c, SIG = [0xff3b30, 0xffc02e, 0x35e06a], OFF = [0x2a1512, 0x2b2410, 0x10261a];
let FENCE = 0xaeb8bd; export const dusk = k => { const f = 1 - .8 * k; FENCE = (0xae * f | 0) << 16 | (0xb8 * f | 0) << 8 | 0xbd * f | 0; }; // a grade é translúcida e não recebe a luz ambiente: escurece aqui
// luz de estado: verde funcionando, vermelha piscando em pane, apagada quando destruída
const pilot = (B, x, y, z, on, dead, t, k = .4) => B.b(x, y, z, k, k, k, dead ? 0x201c1a : on ? 0x43e07a : (t * 2 | 0) & 1 ? 0xff4030 : 0x4a1410, dead ? 1 : EM);
// torre de transmissão; a = direção da linha
export function pylon(B, x, y, a, down, near) {
  if (down) { B.at(x, y, 0, a + .9); B.b(0, 0, 0, 2.4, 2.4, 1.5, 0x6b6f70, 1, .7); B.b(12, 0, .1, 23, 1.5, 1.2, STEEL, 1, .8); B.b(17, 0, .4, .5, 9.5, .5, STEEL); B.b(21, 0, .3, .4, 7, .4, STEEL); return; }
  B.at(x, y, 0, a); if (near) for (const u of [-1.1, 1.1]) for (const v of [-1.1, 1.1]) B.b(u, v, 0, .28, .28, 7.5, STEEL, 1, .8); B.b(0, 0, near ? 5 : 0, near ? 1.7 : 2.3, near ? 1.7 : 2.3, near ? 22 : 27, STEEL, 1, .16); for (const [z, w] of [[19.4, 9.6], [23.2, 7]]) { B.b(0, 0, z, .34, w, .34, STEEL); if (near) for (const s of [-1, 1]) B.b(0, s * w * .48, z - 1.3, .18, .18, 1.3, 0x5c3a2a); }
}
// subestação: pátio cercado, prédio adaptado ou galeria sob a calçada · q: estado vindo da simulação
export function yard(B, s, q, t, near, z) {
  const dead = q ? q.st === 2 : 0, on = q ? q.ok : 1, hurt = q && q.st === 1, m = dead ? BURNT : STEEL; B.at(s.x, s.y, z, 0);
  if (s.k === 'predio') { for (const x of [-2.6, 1.2]) { B.b(x, 0, 0, 3, 2.4, 1.7, dead ? BURNT : 0xaab2b6); if (near) for (const u of [-.7, .7]) B.b(x + u, 0, 1.7, 1, 1, .14, 0x2d3236); } B.b(3.8, 0, 0, .3, 1.8, 2.2, 0xf0b62c); pilot(B, 3.8, 0, 2.4, on, dead, t, .6); return; }
  if (s.k === 'galeria') { for (const x of [-1.5, 1.5]) B.b(x, 0, 0, 2.6, 1.7, .1, dead ? BURNT : 0x3c4347); B.b(0, 2.1, 0, 1.3, .8, 1.5, dead ? BURNT : 0x5d6b61); pilot(B, 0, 2.1, 1.55, on, dead, t, .3); return; }
  const W = s.hw * 2, H = s.hh * 2, n = s.big ? 3 : 2; B.b(0, 0, 0, W, H, .1, 0x75726a); for (const [x, y, l, w] of [[0, -s.hh, W, .1], [0, s.hh, W, .1], [-s.hw, 0, .1, H], [s.hw, 0, .1, H]]) B.b(x, y, 0, l, w, 2.2, FENCE, near ? .26 : .3);
  for (const x of [-.62, .62]) { for (const y of [-.72, 0, .72]) B.b(x * s.hw, y * s.hh, .1, .3, .3, 9, m, 1, .6); B.b(x * s.hw, 0, 8.6, .3, H * .74, .34, m); if (near) for (const y of [-.5, -.22, .22, .5]) B.b(x * s.hw, y * s.hh, 7.3, .2, .2, 1.3, 0x5c3a2a); }
  for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * H * .62 / n * 1.2, bad = dead || hurt && i === 0; B.b(0, y, .1, 3.8, 2.2, 2.6, bad ? BURNT : 0x7f8b84, 1, bad ? .8 : 1); if (near) { for (const u of [-2.3, 2.3]) B.b(u, y, .3, .5, 2, 2, bad ? BURNT : 0x6b766f); for (const u of [-1, 0, 1]) B.b(u, y, 2.7, .22, .22, 1.1, bad ? BURNT : 0x7a4a34, 1, .6); } }
  B.b(-s.hw + 2.4, s.hh - 2, .1, 3.6, 2.8, 2.7, dead ? 0x4a4542 : 0xc9c4b6); pilot(B, -s.hw + 2.4, s.hh - 2, 2.9, on, dead, t, .55); if (q?.mob) { B.b(s.hw + 4, 0, .8, 8, 2.5, 2.6, 0xe9ecef); B.b(s.hw + 4, 0, 3.4, 5, 1.6, .5, 0xf0b62c); }
}
// usina: q = {out, cap, man, hp}; gone(j) diz se a unidade j foi destruída
export function plant(B, p, q, gone, t, near, z, wd, wv) {
  const n = p.parts.length, on = q ? q.man && q.out > 0 : 1; if (p.k === 'externa') return;
  if (p.k === 'eolica') { p.parts.forEach(([x, y], j) => { if (gone(j)) { B.at(x, y, 0, j * 1.7); B.b(0, 0, 0, 2.6, 2.6, 9, 0xd9dcdd, 1, .8); B.b(20, 1, .2, 32, 2, 1.8, 0xc9cdcf, 1, .7); return; } B.at(x, y, 0, wd); B.b(0, 0, 0, 2.7, 2.7, 46, 0xeef0f1, 1, .5); B.b(-.4, 0, 45, 4.6, 1.7, 1.7, 0xe3e6e7); B.b(1.4, 0, 46.8, .3, .3, .3, (t * 1.3 | 0) & 1 ? 0xff3030 : 0x501010, EM); B.at(x + Math.cos(wd) * 2.3, y + Math.sin(wd) * 2.3, 45.8, wd + 1.5708); const w = t * (on ? .5 + wv * 2.6 : .06) + j; for (let k = 0; k < 3; k++) B.b(0, 0, 0, 1.5, .24, 21, 0xf4f5f6, 1, .3, w + k * 2.0944); }); return; }
  const at = p.b >= 0, U = p.hw * 1.7 / n; B.at(p.x, p.y, at ? z : 0, 0);
  if (at) { for (let j = 0; j < n; j++) { const bad = gone(j), x = (j - (n - 1) / 2) * 4.2; B.b(x, 0, 0, 1.7, 1.7, bad ? 4 : 13, bad ? BURNT : 0xb9b3a8, 1, .74); if (!bad) { B.b(x, 0, 9.6, 1.42, 1.42, 1.5, 0xc0392f, 1, .96); if (near) B.b(x, 0, 13.1, .3, .3, .3, (t * 1.3 | 0) & 1 ? 0xff3030 : 0x501010, EM); } } B.b(0, 3, 0, 5, 2, 2, 0x8d979d); return; }
  B.b(0, 0, 0, p.hw * 2, p.hh * 2, .1, p.k === 'solar' ? 0x6b7152 : 0x75726a); if (near) for (const [x, y, l, w] of [[0, -p.hh, p.hw * 2, .1], [0, p.hh, p.hw * 2, .1], [-p.hw, 0, .1, p.hh * 2], [p.hw, 0, .1, p.hh * 2]]) B.b(x, y, 0, l, w, 2.2, FENCE, .26);
  if (p.k === 'solar') { const R = Math.max(3, Math.floor(p.hh * 1.8 / 4.4)); for (let j = 0; j < n; j++) { const x = (j - (n - 1) / 2) * U, bad = gone(j); for (let r = 0; r < R; r++) { const y = (r - (R - 1) / 2) * 4.4; if (bad) { B.b(x + (r % 2) * .8, y, .1, U * .5, 2, .35, BURNT, 1, .7); continue; } B.b(x, y, .95, U * .92, 2.9, .13, BLUE); if (near) { B.b(x, y, 1.09, U * .92, .07, .02, 0x9fb4c4); for (let k = 1; k < 5; k++) B.b(x + (k / 5 - .5) * U * .92, y, 1.09, .07, 2.9, .02, 0x9fb4c4); for (const u of [-.35, .35]) B.b(x + u * U, y, 0, .14, .14, .95, STEEL); } } } B.b(p.hw - 3, p.hh - 2.4, .1, 3.4, 2.6, 2.6, 0xc9c4b6); pilot(B, p.hw - 3, p.hh - 2.4, 2.8, on, 0, t, .5); return; }
  for (let j = 0; j < n; j++) {
    const x = (j - (n - 1) / 2) * U, bad = gone(j), h = p.hh * .55 + 2.5; if (p.k === 'hidro') { B.b(x, 0, .1, U * .86, p.hh * 1.05, bad ? 2.4 : h, bad ? BURNT : 0xb7bdb9, 1, bad ? .7 : .97); if (!bad) { B.b(x, -p.hh * .72, 0, 2, p.hh * .5, 2, 0x4f7f99); B.b(x, p.hh * .3, h, U * .5, 1.6, .5, 0x5d6b73); if (near) B.b(x, p.hh * .54, 1.2, U * .5, .12, 1.4, 0x26323a); } }
    else { B.b(x, -p.hh * .12, .1, U * .84, p.hh * 1.1, bad ? 3 : h + 2, bad ? BURNT : p.k === 'geotermica' ? 0xdfe3e2 : 0x9aa19c, 1, bad ? .7 : 1); const c = p.k === 'geotermica' ? 11 : 24; B.b(x, p.hh * .7, 0, 2.1, 2.1, bad ? 6 : c, bad ? BURNT : 0xb9b3a8, 1, .68); if (!bad && p.k === 'termica') { B.b(x, p.hh * .7, c * .72, 1.68, 1.68, 1.8, 0xc0392f, 1, .95); B.b(x, p.hh * .7, c, .3, .3, .3, (t * 1.3 | 0) & 1 ? 0xff3030 : 0x501010, EM); } }
  } pilot(B, p.hw - 1.6, p.hh - 1.6, 2, on, 0, t, .5);
}
// antena de telefonia no alto de um prédio
export function mast(B, x, y, z, on, near, t) { B.at(x, y, z, .4); B.b(0, 0, 0, .5, .5, 9, STEEL, 1, .5); for (let k = 0; k < 3; k++) { const a = k * 2.0944; B.b(Math.cos(a) * .6, Math.sin(a) * .6, 6, .22, .4, 1.9, 0xe6eaeb, 1, 1, 0, a); } if (near) B.b(.6, 0, 3.6, .25, 1, 1, 0xd9dee0); B.b(0, 0, 9, .32, .32, .32, on && (t * 1.6 | 0) & 1 ? 0xff3030 : 0x401412, on ? EM : 1); }
// estação de bombeamento: caixa-d'água com luz de estado
export function pump(B, x, y, z, q, near, t) { B.at(x, y, z, 0); B.b(0, 0, 0, 3.8, 3.8, 3.2, 0x7fb1c9, 1, .96); B.b(0, 0, 3.2, 3.4, 3.4, .4, 0x5f8ea6, 1, .5); if (near) { B.b(2.6, 0, 0, 1.2, 1.4, 1.3, DARK); B.b(1.96, 0, 1, .05, .5, 1.6, 0xf0f3f4); } pilot(B, 0, 0, 3.7, !q || q.on, q && q.res <= 0, t, .45); }
// semáforo de um sentido: st 0 vermelho, 1 amarelo, 2 verde, −1 apagado · k aumenta as luzes vistas de longe
export function signal(B, x, y, a, st, k) { B.at(x, y, 0, a); B.b(0, 0, 0, .17, .17, 5.5, DARK); B.b(0, -1.6, 5.3, .12, 3.3, .12, DARK); for (const [v, z] of [[-3.1, 4.5], [0, 2.5]]) { B.b(0, v, z, .3, .44, 1.2, 0x14171a); for (let i = 0; i < 3; i++) { const on = st === i, s = on ? .26 * k : .24; B.b(-.18, v, z + 1 - i * .36 - s / 2, .07, s, s, on ? SIG[i] : OFF[i], on ? EM : 1); } } }
