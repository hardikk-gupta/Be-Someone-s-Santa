// Content, options and the gift link format.

// Append only: gift links store the position in this list.
export const FORTUNES = [
  "Good things are waiting to meet you. Here's to days that feel wildly alive, unexpectedly kind and beautifully yours.",
  "May the next chapter surprise you in all the best ways. More courage, more laughter, and more moments that make you say, “I'm glad I'm here.”",
  "May the days ahead be precious enough to remember, easy enough to breathe through, and wild enough to make a good story.",
  "Here's to the version of you who tries the thing, takes the leap, and finds joy in the little bits in between.",
  "May your life be full of good people, ridiculous little adventures and memories you'd happily live twice.",
];
export const STYLES = [
  { id: 'north', name: 'North Star' },
  { id: 'post', name: 'Winter Post' },
  { id: 'midnight', name: 'Midnight Wish' },
];
export const SHAPES = [{ id: 'bauble', name: 'Bauble' }, { id: 'star', name: 'Star' }, { id: 'bell', name: 'Bell' }];
export const FINISHES = [{ id: 'glass', name: 'Glass' }, { id: 'satin', name: 'Satin' }, { id: 'metallic', name: 'Metallic' }];
// Same palette and IDs as the existing shared tree.
export const COLORS = [
 { id:'gold', name:'Gold', hex:'#d5a752' }, { id:'ruby', name:'Ruby', hex:'#b33c30' },
 { id:'pine', name:'Pine', hex:'#528c6e' }, { id:'ice', name:'Ice', hex:'#9cc4dc' },
 { id:'pearl', name:'Pearl', hex:'#ebdabc' }, { id:'rose', name:'Rose', hex:'#d79094' }
];

const URLISH = /(https?:|www\.|\/\/|@|\b[\w-]+\.(com|net|org|io|in|co|me|app|xyz|link|gg)\b)/i;
const BLOCKED = /(fuck|shit|bitch|cunt|asshole|whore|slut|porn|nazi|hitler|chutiya|madarchod|bhenchod|gandu|randi)/i;
export const tidy = (s, max) => [...String(s ?? '').replace(/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('');
/** Returns an error sentence, or '' when the public name is fine. */
export function nameProblem(name) {
  if (!name) return 'Add a name, nickname or initials for the tag.';
  if (URLISH.test(name)) return 'Links and addresses can’t go on the tree. Use a name or initials.';
  if (BLOCKED.test(name.replace(/[\s._*-]/g, ''))) return 'Please choose a different name for a public tree.';
  return '';
}

// ---- Gift link ----------------------------------------------------------
// The whole gift travels inside the link, as letters and digits after "#gift-",
// so it opens for people who aren't signed in and is stored nowhere else.
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const sum = b => b.reduce((h, x) => (Math.imul(h, 31) + x) & 0xffff, 7);

export function encodeGift(g) {
  const salt = crypto.getRandomValues(new Uint8Array(4));
  // An anonymous sender's name never enters the link.
  const text = new TextEncoder().encode([g.to, g.anon ? '' : g.from, g.wish].join('\0'));
  const body = [1, ...salt, Math.max(0, STYLES.findIndex(s => s.id === g.style)), g.fortune, g.anon ? 1 : 0, ...text];
  const c = sum(body), all = [1, c >> 8, c & 255, ...body];
  let n = BigInt('0x' + all.map(x => x.toString(16).padStart(2, '0')).join('')), out = '';
  while (n) { out = ABC[Number(n % 62n)] + out; n /= 62n; }
  return 'gift-' + out;
}
/** Returns the gift, or null when the link is damaged. */
export function decodeGift(code) {
  try {
    const s = code.replace(/^#?gift-/, '');
    if (!s || s.length > 1400) return null;
    let n = 0n;
    for (const ch of s) { const i = ABC.indexOf(ch); if (i < 0) return null; n = n * 62n + BigInt(i); }
    let hex = n.toString(16); if (hex.length % 2) hex = '0' + hex;
    const all = hex.match(/../g).map(h => parseInt(h, 16)), body = all.slice(3);
    if (all[0] !== 1 || body[0] !== 1 || sum(body) !== (all[1] << 8 | all[2])) return null;
    const [to = '', from = '', wish = ''] = new TextDecoder().decode(new Uint8Array(body.slice(8))).split('\0');
    if (!STYLES[body[5]] || !FORTUNES[body[6]]) return null;
    return { id: s.slice(-12), to: tidy(to, 32), from: tidy(from, 32), wish: tidy(wish, 180), anon: !!body[7], style: STYLES[body[5]].id, fortune: body[6] };
  } catch { return null; }
}

const mem = {};
export const keep = {
  get(k, area = 'localStorage') { try { return JSON.parse(self[area].getItem('santa.' + k)) ?? mem[k] ?? null; } catch { return mem[k] ?? null; } },
  set(k, v, area = 'localStorage') { mem[k] = v; try { self[area].setItem('santa.' + k, JSON.stringify(v)); } catch { /* private mode: memory only */ } },
};
/** A public visitor's own gift: random once, then the same fortune every visit. */
export function defaultGift() {
  let id = keep.get('gift');
  if (typeof id !== 'string') { id = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join(''); keep.set('gift', id); }
  return { id, to: '', from: '', wish: '', anon: true, style: 'north', fortune: parseInt(id.slice(0, 6), 16) % 5 };
}
export const signoff = g => g.anon || !g.from ? 'From your Secret Santa' : 'From ' + g.from;

/** Small seeded generator, so every visitor gets the same tree. */
export function seeded(a) { return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Count names people can actually see, without guessing unique identities. */
export function treeCountLabel(items, mode) {
  if (mode === 'loading') return 'Counting names…';
  const count = items.filter(o => !o.hidden && typeof o.name === 'string' && o.name.trim()).length;
  if (mode === 'readonly' && !items.length) return 'Name count unavailable';
  return `${count} ${count === 1 ? 'name' : 'names'} on the tree${mode === 'readonly' ? ' · reconnecting' : ''}`;
}
