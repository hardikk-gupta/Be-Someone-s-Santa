// Draws everything suspended inside a glass fortune card, one transparent canvas per layer.
import { FORTUNES, STYLES, signoff, seeded } from './data.js';
export const W = 1024, H = 1496;
const DISPLAY = 'Caprasimo, "Cooper Black", Georgia, serif', TEXT = '"Hanken Grotesk", system-ui, sans-serif';

const LOOK = {
  north: { base: '#173a2f', deep: '#0f2a22', panel: '#f6ecd6', ink: '#1c2a22', foil: '#e0bd77', accent: '#b52d1a', back: '#0e211b', backInk: '#f3e7cd' },
  post: { base: '#efe6d3', deep: '#dfd3ba', panel: '#fffaf0', ink: '#2a2622', foil: '#aeb4b6', accent: '#c5341c', back: '#c5341c', backInk: '#fff4e2' },
  midnight: { base: '#4a1226', deep: '#2d0a18', panel: '#270815', ink: '#fbeed6', foil: '#e6b976', accent: '#e6b976', back: '#210711', backInk: '#fbeed6' },
};

/** A transparent layer. `bleed` is extra picture past the edges, so a layer can slide under its window. */
function layer(x, y, w, h, scale, fn, bleed = 0) {
  const c = document.createElement('canvas'); c.width = Math.round((w + bleed * 2) * scale); c.height = Math.round((h + bleed * 2) * scale); const k = c.getContext('2d'); k.scale(scale, scale); k.translate(bleed - x, bleed - y); fn(k); return { canvas: c, x, y, w, h, bleed };
}
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const line = (c, ...p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
export function star(c, x, y, R, r, n, rot = -Math.PI / 2) {
  c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; c[i ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a)); } c.closePath();
}
function wrap(c, text, max) {
  const out = []; let row = '';
  for (let word of text.split(' ')) {
    while (c.measureText(word).width > max) { let n = word.length; while (c.measureText(word.slice(0, n)).width > max) n--; if (row) { out.push(row); row = ''; } out.push(word.slice(0, n)); word = word.slice(n); }
    const t = row ? row + ' ' + word : word;
    if (c.measureText(t).width > max && row) { out.push(row); row = word; } else row = t;
  }
  return row ? [...out, row] : out;
}
/** Largest size that fits the box; returns the height used. */
function fit(c, text, x, y, w, h, { max, min = 26, face = DISPLAY, lead = 1.22, align = 'left', middle = false }) {
  let size = max, rows;
  for (; size >= min; size -= 2) { c.font = `${size}px ${face}`; rows = wrap(c, text, w); if (rows.length * size * lead <= h) break; }
  c.textAlign = align; c.textBaseline = 'alphabetic';
  const used = rows.length * size * lead, top = y + (middle ? (h - used) / 2 : 0);
  rows.forEach((r, i) => c.fillText(r, align === 'center' ? x + w / 2 : x, top + size * .92 + i * size * lead));
  return used;
}
function fir(c, x, y, w, h, tiers = 4) {
  c.beginPath(); c.moveTo(x, y - h);
  for (let i = 1; i <= tiers; i++) { const q = w * i / tiers / 2, yy = y - h + h * i / tiers; c.lineTo(x + q, yy); if (i < tiers) c.lineTo(x + q * .55, yy - 4); }
  c.lineTo(x - w / 2, y);
  for (let i = tiers - 1; i > 0; i--) { const q = w * i / tiers / 2, yy = y - h + h * i / tiers; c.lineTo(x - q * .55, yy - 4); c.lineTo(x - q, yy); }
  c.closePath(); c.fill();
}
// Fine frost inside the glass.
const grit = (c, x0, y0, w, h, n, dark) => { const r = seeded(9); for (let i = 0; i < n; i++) { const q = r(); c.fillStyle = q > .55 ? `rgba(255,255,255,${.03 + r() * .10})` : dark ? `rgba(0,0,0,${.05 + r() * .14})` : `rgba(70,50,20,${.03 + r() * .07})`; const s = .7 + r() * r() * 2.6; c.fillRect(x0 + r() * w, y0 + r() * h, s, s); } };
const shadow = (c, b, y, col = '#0009') => { c.shadowColor = col; c.shadowBlur = b; c.shadowOffsetY = y; };

/** Emblem centre and picture window, shared with card.js. */
export const EMBLEM = { x: W / 2, y: 462, r: 150 }, WINDOW = [92, 268, W - 184, 392], INSET = 34;
const E = EMBLEM, [WX, WY, WW, WH] = WINDOW;

function frameLines(c, k) {
  c.lineWidth = 5; box(c, 50, 50, W - 100, H - 100, 30); c.stroke(); c.lineWidth = 2; box(c, 63, 63, W - 126, H - 126, 21); c.stroke();
  if (k === 'post') { for (let x = 100; x < W - 88; x += 24) for (const y of [80, H - 80]) { c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); } }
  else for (let i = 0; i < 4; i++) { star(c, i % 2 ? W - 84 : 84, i > 1 ? H - 84 : 84, 15, 4.5, 4); c.fill(); }
}
let firs = [];
const B = 170; // how far the picture layers may slide

/** Front of the card, back to front. kind: ink is printed, foil is metal. deep is extra depth in card widths. */
export function frontLayers(g, only) {
  const k = g.style, L = LOOK[k], dark = k !== 'post', want = n => !only || only.includes(n), out = {};
  if (want('sheet')) out.sheet = { kind: 'ink', deep: .05, ...layer(INSET, INSET, W - INSET * 2, H - INSET * 2, .62, c => {
    const G = c.createLinearGradient(0, 0, 0, H); G.addColorStop(0, L.base); G.addColorStop(.5, L.deep); G.addColorStop(1, L.base); c.fillStyle = G; c.globalAlpha = dark ? .76 : .88; c.fillRect(-200, -200, W + 400, H + 400); c.globalAlpha = 1; grit(c, 0, 0, W, H, 15000, dark); }, 60) };
  if (want('sky')) out.sky = { kind: 'ink', deep: .27, ...layer(WX, WY, WW, WH, .75, c => {
    c.fillStyle = L.deep; c.fillRect(-400, -400, 2000, 2400); c.fillStyle = k === 'north' ? '#225644' : k === 'post' ? '#eadfc8' : '#641c38';
    for (let i = 0; i < 48; i += 2) { const t = i * Math.PI / 24, u = (i + 1) * Math.PI / 24; c.beginPath(); c.moveTo(E.x, E.y); c.lineTo(E.x + 1100 * Math.cos(t), E.y + 1100 * Math.sin(t)); c.lineTo(E.x + 1100 * Math.cos(u), E.y + 1100 * Math.sin(u)); c.fill(); }
    const G = c.createRadialGradient(E.x, E.y, 40, E.x, E.y, 480); G.addColorStop(0, dark ? '#fff2cf55' : '#ffffffaa'); G.addColorStop(1, '#0000'); c.fillStyle = G; c.fillRect(-400, -400, 2000, 2400); grit(c, WX - B, WY - B, WW + 2 * B, WH + 2 * B, 5200, dark); }, B) };
  if (want('stars')) out.stars = { kind: 'foil', deep: .22, ...layer(WX, WY, WW, WH, .75, c => { c.fillStyle = c.strokeStyle = '#fff'; const r = seeded(31);
    if (k !== 'post') for (let i = 0; i < 46; i++) { star(c, WX - B + r() * (WW + 2 * B), WY - B + r() * (WH + 60), 5 + r() * 9, 2, 4); c.fill(); }
    else for (let i = 0; i < 5; i++) { c.lineWidth = 4; c.beginPath(); for (let x = 720; x < 930; x += 4) c.lineTo(x, 318 + i * 20 + 6 * Math.sin(x / 15)); c.stroke(); } }, B) };
  // The same rendered spruces that stand in the forest, tinted to the edition and set at two depths.
  const T = { north: ['#3f7c66', .5, '#0c2a20', .22], post: ['#d9ccb0', .62, '#8a7a58', .42], midnight: ['#7a3552', .62, '#2a0a18', .45] }[k];
  const grove = (c, seed, lo, hi, base, col, amt, gap) => { const r = seeded(seed), list = []; for (let x = WX - B; x < WX + WW + B; x += 46 + r() * 34) list.push([x, lo + r() * (hi - lo), r() * 3 | 0, r() > .5]); list.sort((p, q) => p[1] - q[1]);
    for (const [x, h, i, m] of list) { if (Math.abs(x - E.x) < gap) continue; const im = firs[i], w = h * .5625; if (!im) { c.fillStyle = col; fir(c, x, base, w * .8, h, 5); continue; } const t = document.createElement('canvas'); t.width = 170; t.height = 302; const q = t.getContext('2d'); q.drawImage(im, 0, 0, 170, 302); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = amt; q.fillStyle = col; q.fillRect(0, 0, 170, 302); c.save(); c.translate(x, base); if (m) c.scale(-1, 1); c.drawImage(t, -w / 2, -h, w, h); c.restore(); } };
  const drift = (c, y, col, edge) => { const G = c.createLinearGradient(0, y - 40, 0, y + 90); G.addColorStop(0, col); G.addColorStop(1, edge); c.fillStyle = G; c.beginPath(); c.moveTo(-200, y + 8); c.bezierCurveTo(180, y - 34, 420, y + 26, 600, y - 4); c.bezierCurveTo(800, y - 38, 960, y + 20, 1300, y - 20); c.lineTo(1300, 1200); c.lineTo(-200, 1200); c.fill(); };
  if (want('far')) out.far = { kind: 'ink', deep: .165, ...layer(WX, WY, WW, WH, .85, c => { grove(c, 5, 130, 235, 622, T[0], T[1], 0); drift(c, 606, dark ? '#a9c0cf' : '#f1e8d6', dark ? '#6f8ba3' : '#dccfb4'); }, B) };
  if (want('near')) out.near = { kind: 'ink', deep: .075, ...layer(WX, WY, WW, WH, .85, c => { shadow(c, 18, 4, '#0007'); grove(c, 12, 230, 390, 662, T[2], T[3], 190); shadow(c, 22, -5, '#0006'); drift(c, 640, dark ? '#eef4f8' : '#fffdf8', dark ? '#b9cddd' : '#eadfc9'); }, B) };
  if (want('ring')) out.ring = { kind: 'foil', deep: .045, move: true, ...layer(E.x - 215, E.y - 215, 430, 430, .9, c => { c.strokeStyle = '#fff'; c.lineWidth = 2.6; for (const r of [172, 181]) { c.beginPath(); c.arc(E.x, E.y, r, 0, 7); c.stroke(); } for (let i = 0; i < 72; i++) { const t = i * Math.PI / 36, q = i % 6 ? 190 : 203; line(c, [E.x + 185 * Math.cos(t), E.y + 185 * Math.sin(t)], [E.x + q * Math.cos(t), E.y + q * Math.sin(t)]); } }) };
  if (want('panels')) out.panels = { kind: 'ink', deep: .012, move: true, ...layer(INSET, INSET, W - INSET * 2, H - INSET * 2, .7, c => {
    shadow(c, 26, 9, '#000a'); c.fillStyle = dark ? '#f6ecd6f0' : '#fffaf0f2'; box(c, WX, 100, WW, 146, 12); c.fill(); c.fillStyle = k === 'midnight' ? '#22060fee' : L.panel + 'f0'; box(c, WX, 684, WW, 622, 14); c.fill(); shadow(c, 0, 0, '#0000');
    c.save(); c.beginPath(); c.rect(...WINDOW); c.clip(); c.shadowColor = '#000'; c.shadowBlur = 34; c.lineWidth = 16; c.strokeStyle = '#000a'; c.strokeRect(WX - 9, WY - 9, WW + 18, WH + 18); c.restore(); c.save(); box(c, WX, 100, WW, 146, 12); c.clip(); grit(c, WX, 100, WW, 146, 1100, false); c.restore(); c.save(); box(c, WX, 684, WW, 622, 14); c.clip(); grit(c, WX, 684, WW, 622, 3600, k === 'midnight'); c.restore(); }) };
  if (want('text')) out.text = { kind: 'ink', deep: 0, ...layer(INSET, INSET, W - INSET * 2, H - INSET * 2, 1, c => {
    c.textBaseline = 'alphabetic'; c.fillStyle = '#5b5342'; c.font = `600 27px ${TEXT}`; c.fillText(g.to ? 'For' : 'For you', 122, 146); c.textAlign = 'right'; c.fillText(STYLES.find(s => s.id === k).name, W - 122, 146); c.textAlign = 'left';
    c.fillStyle = '#1f1c16'; fit(c, g.to || 'A little something', 120, 158, W - 240, 76, { max: 62, min: 24, lead: 1.1, middle: true });
    c.fillStyle = L.accent; c.font = `42px ${DISPLAY}`; c.fillText('Your days ahead', 138, 762); c.fillStyle = L.ink; fit(c, FORTUNES[g.fortune], 138, 796, W - 276, 480, { max: 68, lead: 1.2 });
    c.fillStyle = dark ? '#f0d9a6' : L.accent; shadow(c, 8, 3, dark ? '#0008' : '#0000'); fit(c, signoff(g), 120, 1318, W - 240, 78, { max: 48, min: 24, align: 'center', middle: true }); }) };
  if (want('frame')) out.frame = { kind: 'foil', deep: 0, ...layer(INSET, INSET, W - INSET * 2, H - INSET * 2, .85, c => { c.fillStyle = c.strokeStyle = '#fff'; frameLines(c, k); c.lineWidth = 3; c.strokeRect(...WINDOW); box(c, WX, 100, WW, 146, 12); c.stroke(); box(c, WX, 684, WW, 622, 14); c.stroke(); c.lineWidth = 1.6; box(c, WX + 12, 696, WW - 24, 598, 8); c.stroke(); }) };
  return out;
}

export function backLayers(g, only) {
  const k = g.style, L = LOOK[k], want = n => !only || only.includes(n), out = {}, R = [INSET, INSET, W - INSET * 2, H - INSET * 2];
  if (want('sheet')) out.sheet = { kind: 'ink', deep: .14, ...layer(...R, .62, c => { c.fillStyle = L.back; c.globalAlpha = .82; c.fillRect(-300, -300, W + 600, H + 600); c.globalAlpha = 1; c.strokeStyle = k === 'post' ? '#d95038' : k === 'north' ? '#1a4033' : '#471428'; c.lineWidth = 2.4; for (let r = 60; r < 1500; r += 22) { c.beginPath(); c.arc(W / 2, 330, r, 0, 7); c.stroke(); } grit(c, 0, 0, W, H, 15000, true); }, 120) };
  if (want('stars')) out.stars = { kind: 'foil', deep: .08, ...layer(...R, .62, c => { c.fillStyle = '#fff'; const r = seeded(64); for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * 560; if (Math.hypot(x - W / 2, y - 330) > 190) { star(c, x, y, 5 + r() * 9, 2, 4); c.fill(); } } }, 120) };
  if (want('ring')) out.ring = { kind: 'foil', deep: .03, move: true, ...layer(W / 2 - 170, 160, 340, 340, .9, c => { c.strokeStyle = '#fff'; c.lineWidth = 3; for (const r of [150, 160]) { c.beginPath(); c.arc(W / 2, 330, r, 0, 7); c.stroke(); } }) };
  if (want('panels')) out.panels = { kind: 'ink', deep: .012, move: true, ...layer(...R, .7, c => { if (!g.wish) return; shadow(c, 26, 9, '#000a'); c.fillStyle = k === 'post' ? '#a92a15ee' : L.back + 'ee'; box(c, 96, 510, W - 192, 720, 14); c.fill(); shadow(c, 0, 0, '#0000'); grit(c, 100, 514, W - 200, 712, 3600, true); }) };
  if (want('text')) out.text = { kind: 'ink', deep: 0, ...layer(...R, 1, c => {
    c.textBaseline = 'alphabetic'; const gold = k === 'post' ? '#ffe9c8' : '#f0d9a6'; shadow(c, 9, 3, '#0008');
    if (g.wish) { c.fillStyle = gold; c.font = `42px ${DISPLAY}`; c.fillText('A note for you', 144, 592); c.fillStyle = L.backInk; fit(c, g.wish, 144, 624, W - 288, 560, { max: 66, lead: 1.24 }); }
    else { c.fillStyle = L.backInk; c.font = `62px ${DISPLAY}`; c.textAlign = 'center'; ['Receive something.', 'Leave something.', 'Pass it on.'].forEach((t, i) => c.fillText(t, W / 2, 740 + i * 88)); }
    c.fillStyle = L.backInk; fit(c, signoff(g), 120, 1256, W - 240, 70, { max: 42, min: 24, align: 'center', middle: true }); c.font = `500 26px ${TEXT}`; c.textAlign = 'center'; c.fillText(`${STYLES.find(s => s.id === k).name} edition · Christmas 2026`, W / 2, 1368); }) };
  if (want('frame')) out.frame = { kind: 'foil', deep: 0, ...layer(...R, .85, c => { c.fillStyle = c.strokeStyle = '#fff'; frameLines(c, k); if (g.wish) { c.lineWidth = 2.4; box(c, 96, 510, W - 192, 720, 14); c.stroke(); } }) };
  return out;
}
export const foilColor = k => LOOK[k].foil;

/** Flattened picture for devices without 3D. */
export function flatten(g, back) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), L = LOOK[g.style], S = back ? backLayers(g) : frontLayers(g); x.fillStyle = back ? L.back : L.base; box(x, 0, 0, W, H, 50); x.fill(); x.clip();
  for (const n in S) { const l = S[n], s = l.canvas.width / (l.w + l.bleed * 2); let src = l.canvas; if (l.kind === 'foil') { src = document.createElement('canvas'); src.width = l.canvas.width; src.height = l.canvas.height; const q = src.getContext('2d'); q.drawImage(l.canvas, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = L.foil; q.fillRect(0, 0, src.width, src.height); } x.drawImage(src, l.bleed * s, l.bleed * s, l.w * s, l.h * s, l.x, l.y, l.w, l.h); if (n === 'ring') { x.fillStyle = L.foil; star(x, back ? W / 2 : E.x, back ? 330 : E.y, back ? 105 : 150, back ? 34 : 34, back ? 8 : 4); x.fill(); } }
  return c;
}
let firPromise;
const loadFirs = () => firPromise ??= Promise.all([0, 1, 2].map(i => new Promise(ok => { const im = new Image(); im.onload = () => { firs[i] = im; ok(); }; im.onerror = ok; im.src = `tex/fir${i}.webp`; })));
/** Fonts and pictures the card needs before it can be drawn. */
export const fontsReady = () => Promise.race([Promise.all([loadFirs(), ...['60px Caprasimo', '600 27px "Hanken Grotesk"'].map(f => document.fonts.load(f, 'Aé’'))]), new Promise(r => setTimeout(r, 4000))]).catch(() => {});
