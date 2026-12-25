// The same journey without WebGL: printed card, drawn tree, all controls in the dock.
import { flatten, fontsReady } from './cardart.js';
import { COLORS, seeded } from './data.js';
import { branchSlots } from './slots.js';
export const SLOTS = branchSlots();
const NS = 'http://www.w3.org/2000/svg', el = (n, a, kids = []) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const X = x => 200 + x * 68, Y = y => 470 - y * 66, tri = (y, w, h) => `M200 ${Y(y + h)}L${200 + w} ${Y(y)}Q200 ${Y(y) + 26} ${200 - w} ${Y(y)}Z`;
export function start(api) {
  const box = document.getElementById('flat'); let face = 0;
  const hang = (o, x, y, s = 11) => { const fill = COLORS.find(c => c.id === o.color).hex, g = el('g', { transform: `translate(${x} ${y}) scale(${s / 11})` }); g.append(o.shape === 'star' ? el('path', { d: 'M0-13 4-4 13-4 6 3 8 13 0 7-8 13-6 3-13-4-4-4Z', fill }) : o.shape === 'bell' ? el('path', { d: 'M-4-10Q0-14 4-10 7 4 12 9H-12Q-7 4-4-10Z', fill }) : el('circle', { r: 11, fill }), el('circle', { cy: -12, r: 3, fill: '#dcbc7c' })); return g; };
  const tree = () => el('svg', { viewBox: '0 0 400 480', width: 400, height: 480, role: 'img', 'aria-label': 'Snowy Christmas tree' }, [el('ellipse', { cx: 200, cy: 458, rx: 190, ry: 20, fill: '#e9eeee' }), el('path', { d: 'M188 420h24v40h-24z', fill: '#4a3222' }), ...[[.7, 150, 2.6], [2.1, 118, 2.4], [3.5, 84, 2.1], [4.7, 52, 1.6]].flatMap(([y, w, h], i) => [el('path', { d: tri(y, w, h), fill: ['#1b4535', '#205040', '#265b49', '#2d6753'][i] }), el('path', { d: tri(y + h * .62, w * .36, h * .38), fill: '#e9eeee' })])]);
  return async what => {
    if (what === 'flip') { face ^= 1; api.face(face); what = document.body.dataset.stage; } else if (what === 'card') face = 0;
    if (['card', 'make', 'shared'].includes(what)) { await fontsReady(); const g = api.gift(); if (!g) return; const c = flatten(g, face); c.setAttribute('role', 'img'); c.setAttribute('aria-label', face ? 'Back of the card' : 'Front of the card'); return box.replaceChildren(c); }
    const s = tree(); if (what === 'gift' || what === 'arrival') s.append(el('path', { d: 'M150 400h100v64H150z', fill: '#f3e6cb' }), el('path', { d: 'M193 400h14v64h-14zM146 392h108v12H146zM200 392q-34-34-30-4zM200 392q34-34 30-4z', fill: '#c4311d' }));
    if (what === 'ornament') s.append(hang(api.orn, 200, 250, 60)); else for (const o of api.items()) { const p = SLOTS.find(q => q.id === o.slot); if (!p) continue; const g = hang(o, X(p.pos.x), Y(p.pos.y)); g.style.cursor = 'pointer'; g.onclick = () => api.tag(o); s.append(g); }
    box.replaceChildren(s);
  };
}
