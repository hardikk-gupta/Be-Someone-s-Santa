// Interface and journey: arrival > gift > card > (make > shared) > ornament > place > tree.
import { FORTUNES, STYLES, SHAPES, FINISHES, COLORS, encodeGift, decodeGift, defaultGift, signoff, tidy, nameProblem, keep, treeCountLabel } from './data.js';
import { store } from './store.js';
import { Powder } from './powder.js';

// Where shared links point while the site lives on claude.ai. On your own domain the page's address is used.
// Gift links use this Site’s origin and persistent gift records.
const $ = id => document.getElementById(id), dock = $('dock'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const say = t => { $('live').textContent = ''; setTimeout(() => $('live').textContent = t, 60); };
const later = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

let world = null, flat = null, stage = 'arrival', wantSkip = false, tagged = null, busy = false, previewing = false;
let mine = defaultGift(), shown = mine, made = null;                    // mine = the card this visitor received
const draft = { to: '', wish: '', from: '', anon: true, style: 'north', fortune: 0, ...keep.get('draft', 'sessionStorage') };
const orn = { key: crypto.randomUUID(), shape: 'bauble', finish: 'metallic', color: 'gold', name: '', ...keep.get('ornament', 'sessionStorage') };
const powder = new Powder($('powder'), () => stage === 'tree' ? $('treeSanta') : dock); powder.quiet = still;

// ---- Stages -------------------------------------------------------------
function go(next, { quiet } = {}) {
  const had = dock.contains(document.activeElement) || document.activeElement === document.body;
  if(world?.snowPlay&&next!=='tree'&&next!=='gift'){world.setSnowPlay(false);$('snowMode').setAttribute('aria-pressed','false');$('snowMode').textContent='Play with snow';$('snowHint').hidden=true;}stage=next;document.body.dataset.stage=next;$('snowMode').hidden=!world||!['gift','tree'].includes(next); for (const s of dock.querySelectorAll('section')) s.hidden = s.dataset.for !== next; dock.scrollTop = 0;
  $('goCard').hidden = !['tree', 'place', 'ornament'].includes(next) || !keep.get('opened', 'sessionStorage'); $('goTree').hidden = next === 'tree' || next === 'arrival';
  if (next === 'card') { cardText(shown); $('backToLink').hidden = !previewing; world?.card.print(shown); $('toMake').hidden = previewing; } if (next === 'make') { fillMake(); world?.card.print(asGift()); }
  if (next === 'ornament') { fillOrn(); if (world) { world.hold(orn); world.fresh = true; } } if (next === 'tree') { treeLine(); const done = !!keep.get('hung'); $('treeMake').hidden = done; $('treeSanta').className = done ? 'main' : 'ghost'; $('treeNote').hidden = true; }
  world?.go(next); flat?.(next); frame();
  if (had && !quiet) (dock.querySelector(`[data-for=${next}] h1`) ?? $('cardText')).focus({ preventScroll: true });
}
function frame() {
  const r = dock.getBoundingClientRect(), W = innerWidth, H = innerHeight; document.documentElement.style.setProperty('--dockh', r.height + 'px'); if (!world) return;
  if (stage === 'tree') return world.frameFor([56, 0, W < 700 ? 74 : 24, 0]);
  world.frameFor(r.left > W * .4 ? [56, W - r.left + 12, 20, 0] : [56, 0, H - r.top + 26, 0]);
}
new ResizeObserver(frame).observe(dock); addEventListener('resize', () => { powder.size(); frame(); });
dock.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });

// ---- Arrival and unwrapping ----------------------------------------------
function open(g, { replay } = {}) {
  shown = g; const personal = g.to || g.from || g.wish || decodeGift(location.hash);
  $('arriveTitle').textContent = g.to ? `Someone's here for you, ${g.to}.` : "Someone's here for you.";
  $('giftLine').textContent = personal ? `${signoff(g)}${g.to ? ', for ' + g.to : ''}. Tap the box or pull the ribbon.` : 'Tap the box, pull the ribbon, or use the button.'; $('unwrap').disabled = false;
  if (!world) return; world.card.print(g);world.prepareCard(g);world.stage='gift';
  if (replay || (keep.get('arrived', 'sessionStorage') === g.id && !previewing)) { world.settle(); go('gift'); return; }
  keep.set('arrived', g.id, 'sessionStorage'); go('arrival', { quiet: true }); world.arrive(() => { if (stage === 'arrival') go('gift', { quiet: true }); }); if (wantSkip) skip();
}
function skip() { if (!world?.ready) { if (flat) return go('gift'); wantSkip = true; $('skip').textContent = 'Fetching your gift…'; $('skip').disabled = true; return; } wantSkip = false; world.settle(); if (stage === 'arrival') go('gift'); }
function unwrap(pull = 1) {
  if ($('unwrap').disabled) return; $('unwrap').disabled = true; $('giftLine').textContent = 'Here it comes.';
  const done = () => { if (stage !== 'gift') return; keep.set('opened', 1, 'sessionStorage'); go('card'); say(cardWords(shown)); };
  if(world){$('dock').style.visibility='';Promise.resolve(world.cardPrepared).then(()=>{if(stage==='gift')world?.unwrap(pull,done);});}else done();
}
$('skip').onclick = skip; $('unwrap').onclick = () => unwrap(1);
$('replay').onclick = () => open(shown, { replay: true });

// ---- The card --------------------------------------------------------------
const cardWords = g => [g.to && `For ${g.to}.`, 'Your days ahead.', FORTUNES[g.fortune], g.wish && `A note for you: ${g.wish}`, signoff(g) + '.'].filter(Boolean).join('\n');
function cardText(g) { $('cardText').textContent = cardWords(g); faceLabel(0); }
function faceLabel(f) { $('flip').textContent = f ? 'Back to the front' : shown.wish ? 'Read the note on the back' : 'Turn it over'; }
$('flip').onclick = () => world ? world.flip() : flat('flip'); $('mFlip').onclick = $('flip').onclick;
async function copy(text, btn, field) {
  let ok = true; try { await navigator.clipboard.writeText(text); } catch { if (field) { field.focus(); field.select(); } try { ok = document.execCommand('copy'); } catch { ok = false; } }
  const old = btn.dataset.t ??= btn.textContent; btn.textContent = ok ? 'Copied' : field ? 'Select and copy the link above' : 'Copy didn’t work'; say(btn.textContent); setTimeout(() => btn.textContent = old, 2200); return ok;
}
$('copyMsg').onclick = e => copy(cardWords(shown), e.currentTarget);
$('toMake').onclick = $('treeSanta').onclick = () => { previewing = false; go('make'); };
$('toOrnament').onclick = $('sharedNext').onclick = $('treeMake').onclick = () => { ornFrom = stage; go('ornament'); };
$('snowMode').onclick=()=>{if(!world)return;world.setSnowPlay(!world.snowPlay);$('snowMode').setAttribute('aria-pressed',String(world.snowPlay));$('snowMode').textContent=world.snowPlay?'Done playing':'Play with snow';$('snowHint').hidden=!world.snowPlay;say(world.snowPlay?'Drag the snow on the ground to pile it up.':'Snow play off.');};
$('goTree').onclick = () => go('tree'); $('goCard').onclick = () => { if (previewing) { previewing = false; } shown = mine; go('card'); };
$('backToLink').onclick = () => { previewing = false; shown = mine; go('shared'); };

// ---- Become someone's Santa ------------------------------------------------
const asGift = () => ({ id: 'draft', to: tidy(draft.to, 32), from: tidy(draft.from, 32), wish: tidy(draft.wish, 180), anon: draft.anon, style: draft.style, fortune: draft.fortune });
function radios(box, name, items, get, set) {
  box.append(...items.map((it, i) => { const l = document.createElement('label'), r = document.createElement('input'); r.type = 'radio'; r.name = name; r.id = name + i; r.value = it.id; r.checked = get() === it.id; if (it.hex) { l.style.setProperty('--c', it.hex); r.ariaLabel = it.name; l.title = it.name; l.append(r); } else l.append(r, it.name); r.onchange = () => set(it.id); return l; }));
}
const saveDraft = () => keep.set('draft', draft, 'sessionStorage');
const reprint = later(() => { if (stage === 'make') { world?.card.print(asGift()); flat?.('make'); } }, 110);
function changed(face) { saveDraft(); reprint(); if (world && world.face !== face) world.yawT = face * Math.PI; $('mCount').textContent = draft.wish ? `${180 - draft.wish.length} left` : 'Optional, up to 180 characters'; $('mFromRow').hidden = draft.anon; }
radios($('mStyles'), 'style', STYLES, () => draft.style, v => { draft.style = v; changed(0); });
const fortuneTitles=['Good things ahead','A beautiful next chapter','Precious days','Courage to take the leap','Good people & adventures'];
$('mFortunes').replaceChildren(...FORTUNES.map((fortune,i)=>{const opt=document.createElement('option');opt.value=String(i);opt.textContent=fortuneTitles[i]||fortune;return opt}));
$('mFortunes').value=String(draft.fortune);$('mFortunes').onchange=e=>{draft.fortune=Number(e.target.value);changed(0)};
for (const [id, key, face] of [['mTo', 'to', 0], ['mWish', 'wish', 1], ['mFrom', 'from', 0]]) $(id).oninput = e => { draft[key] = e.target.value; $('makeErr').textContent = ''; changed(face); };
$('mAnon').onchange = e => { draft.anon = e.target.checked; changed(0); if (!draft.anon) $('mFrom').focus(); };
function fillMake() { $('mFortunes').value = String(draft.fortune); $('mTo').value = draft.to; $('mWish').value = draft.wish; $('mFrom').value = draft.from; $('mAnon').checked = draft.anon; changed(0); }

let giftRequest = null, wrapping = false;
$('makeForm').onsubmit = async e => {
 e.preventDefault(); if(wrapping)return; const g = asGift();
 if (!g.anon && !g.from) { $('makeErr').textContent = 'Add your name, or keep yourself secret.'; $('mFrom').focus(); return; }
 const fp=JSON.stringify(g);if(!giftRequest||giftRequest.fp!==fp)giftRequest={fp,id:crypto.randomUUID()};
 wrapping=true;$('wrap').disabled=true;$('makeErr').textContent='';
 try{
   const response=await fetch('/api/gifts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:giftRequest.id,name:g.to,wish:g.wish,sender:g.from,anonymous:g.anon,fortune:FORTUNES[g.fortune],style:g.style})});
   const state=await response.json();if(!response.ok||!state.token)throw Error(state.error||'Could not wrap your gift.');
   made={...g,id:state.token};$('giftLink').value=location.origin+'/gift/'+state.token;
   $('sharedLine').textContent=g.to?`It opens to this exact card, just for ${g.to}.`:'It opens to this exact card.';go('shared');say('Your gift is ready. Copy the link to send it.');
 }catch(x){$('makeErr').textContent=x.message||'Could not wrap your gift. Try again.';}
 finally{wrapping=false;$('wrap').disabled=false;}
};
$('giftLink').onfocus = e => e.target.select(); $('copyLink').onclick = e => copy($('giftLink').value, e.currentTarget, $('giftLink'));
$('shareLink').hidden = !navigator.share || self.parent !== self;
$('shareLink').onclick = async () => { try { await navigator.share({ title: "Be Someone's Santa", text: 'Someone left you a gift.', url: $('giftLink').value }); } catch (x) { if (x.name !== 'AbortError') copy($('giftLink').value, $('copyLink'), $('giftLink')); } };
$('preview').onclick = () => { previewing = true; open(made); };
$('another').onclick = () => { Object.assign(draft, { to: '', wish: '' }); go('make'); };

// ---- Ornament ---------------------------------------------------------------
let ornFrom = 'card', lastHang = 0;
const saveOrn = () => { keep.set('ornament', orn, 'sessionStorage'); $('ornErr').textContent = ''; world?.hold(orn); flat?.('ornament'); };
radios($('oShapes'), 'shape', SHAPES, () => orn.shape, v => { orn.shape = v; saveOrn(); }); radios($('oColors'), 'color', COLORS, () => orn.color, v => { orn.color = v; saveOrn(); }); radios($('oFinishes'), 'finish', FINISHES, () => orn.finish, v => { orn.finish = v; saveOrn(); });
const retag = later(() => { if (stage === 'ornament') world?.hold({ ...orn, name: tidy(orn.name, 24) }); }, 130);
$('oName').oninput = e => { orn.name = e.target.value; retag(); keep.set('ornament', orn, 'sessionStorage'); $('ornErr').textContent = ''; };
const fillOrn = () => { $('oName').value = orn.name; $('ornErr').textContent = ''; };
function ornOk() { orn.name = tidy(orn.name, 24); const p = nameProblem(orn.name); if (p) { if (stage !== 'ornament') go('ornament'); $('ornErr').textContent = p; $('oName').focus(); return false; } return true; }
$('ornForm').onsubmit = e => { e.preventDefault(); if (!ornOk()) return; if (!world) return hang(); $('placeLine').textContent = placeHint; go('place'); };
const placeHint = $('placeLine').textContent; $('ornBack').onclick = () => go(['card', 'shared', 'tree'].includes(ornFrom) ? ornFrom : 'tree');
$('hangAuto').onclick = $('hangAuto2').onclick = () => hang();

async function slotOrder(first) {
  const slots = world ? world.slots : (await import('./flat.js')).SLOTS, used = new Set(store.items.map(i => i.slot)), free = slots.filter(s => !used.has(s.id)); if (!free.length) return [];
  let a = first && slots.find(s => s.id === first);
  if (!a) { const az = world?.orb.az ?? 0, c = free.filter(s => Math.cos(s.a - az) > .55 && s.pos.y > 1.4 && s.pos.y < 4.6), pool = c.length ? c : free; a = pool[Math.random() * pool.length | 0]; }
  const d = s => Math.hypot(s.pos.x - a.pos.x, s.pos.y - a.pos.y, s.pos.z - a.pos.z); return free.sort((p, q) => d(p) - d(q)).map(s => s.id);
}
async function hang(want) {
  if (busy || !ornOk()) return; const fail = t => { (stage === 'place' ? $('placeLine') : $('ornErr')).textContent = t; say(t); };
  if (Date.now() - lastHang < 15000) return fail('Give your last ornament a moment to settle, then hang another.');
  if (store.mode === 'loading') return fail('Still reaching the tree. Try again in a few seconds.');
  busy = true; $('hangAuto').disabled = $('hangAuto2').disabled = $('pickBranch').disabled = true;
  try {
    const { slot, saved } = await store.hang(orn, await slotOrder(want)); lastHang = Date.now(); orn.key = crypto.randomUUID(); saveOrn(); if (saved) keep.set('hung', slot);
    go('tree'); $('treeMake').hidden = true; $('treeSanta').className = 'main'; $('treeTitle').textContent = 'You left your little piece of Christmas.'; if (!saved) { $('treeNote').textContent = notSaved(); $('treeNote').hidden = false; } else if (want && slot !== want) say('Someone reached that branch first, so yours is on the next one.');
    if (world) { world.focus(slot); setTimeout(() => { if (stage === 'tree' && !tagged) { Object.assign(world.orbT, { zoom: 1, y: 3.35, el: .1 }); } }, 6500); }
  } catch (x) { if (!x?.code) console.error(x); fail(x?.code === 'full' || x?.code === 'quota_exceeded' ? 'Every branch is taken. Nothing was hung, but you can still look around the tree.' : x?.code === 'busy' ? 'Those branches filled up just now. Pick another one.' : x?.code === 'invalid_argument' ? 'This link lets you look at the tree but not hang on it.' : 'The tree didn’t answer. Your ornament is safe here, so try again.'); }
  busy = false; $('hangAuto').disabled = $('hangAuto2').disabled = $('pickBranch').disabled = false;
}

// ---- The shared tree --------------------------------------------------------
const notSaved = () => store.mode === 'readonly' ? 'The shared tree is temporarily unavailable. Try again shortly.' : 'The shared tree is temporarily unavailable. Try again shortly.';
function treeLine() {
  const label = treeCountLabel(store.items, store.mode), countEl = $('treeCount');
  if (countEl.textContent !== label) countEl.textContent = label;
  const n = store.items.length; $('treeLine').textContent = store.mode === 'loading' ? 'Finding the ornaments…' : store.mode === 'readonly' && !n ? 'The shared tree can’t be reached from here, but you can still look around.' : n ? `${n} ${n === 1 ? 'ornament' : 'ornaments'} so far. ${world?'Drag to walk around it; ':''}tap one to see who left it.` : 'No ornaments yet. Yours could be the first.';
  $('nameList').replaceChildren(...store.items.map(i => { const li = document.createElement('li'), b = document.createElement('button'); b.className = 'chip'; b.textContent = i.name; b.onclick = () => { world?.focus(i.slot); tag(i); }; li.append(b); return li; })); $('names').hidden = !n;
}
function tag(o) { tagged = o; $('tag').hidden = !o; if (!o) return; $('tagName').textContent = o.name; $('tagMeta').textContent = [FINISHES.find(f => f.id === o.finish).name, COLORS.find(c => c.id === o.color).name.toLowerCase(), SHAPES.find(s => s.id === o.shape).name.toLowerCase()].join(' ') + (o.at ? ', hung ' + new Date(o.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : ''); $('tagReport').hidden = o.hidden; $('tagRemove').hidden = !(store.canModerate && store.mode === 'shared'); if (!world) Object.assign($('tag').style, { left: '16px', top: '64px', transform: '' }); }
$('tagReport').onclick = async () => { const k = tagged.key; try { await store.report(k); tag(null); say('Thanks. That name is hidden now.'); } catch { say('That didn’t go through. Try again.'); } };
$('tagRemove').onclick = async () => { const s = tagged.slot; try { await store.remove(s); tag(null); say('Ornament removed.'); } catch { say('That didn’t go through. Try again.'); } };
$('orbitTools').onclick = e => { const k = e.target.dataset?.orbit; if (k) { world?.orbit(k); if (k === 'reset') tag(null); } };
addEventListener('keydown', e => { if (e.key === 'Escape') tag(null); });

// ---- Start ------------------------------------------------------------------
let giftRoute=0;
async function route(first) {
 const h=location.hash.slice(1), m=location.pathname.match(/^\/gift\/([a-zA-Z0-9-]{20,80})\/?$/), generation=++giftRoute;
 let g=h.startsWith('gift-')?decodeGift(h):null; previewing=false;
 if(m&&!g){try{const res=await fetch('/api/gifts/'+m[1]);if(!res.ok)throw Error('Gift not found');const x=await res.json();g={id:m[1],to:x.name,from:x.sender,wish:x.wish,anon:x.anonymous,style:STYLES.some(y=>y.id===x.style)?x.style:'north',fortune:Math.max(0,FORTUNES.indexOf(x.fortune))};}catch{if(generation!==giftRoute)return;open(mine);$('arriveTitle').textContent='This gift could not be opened.';$('giftLine').textContent='Ask the sender to check the link. Here is a gift from us meanwhile.';return;}}
 if(generation!==giftRoute)return;
 if(g){mine=g;open(g);if(!world&&flat&&stage==='arrival')go('gift');}
 else if(h==='tree'){shown=mine;go('tree');if(world){world.settle();world.go('tree');world.cut=true;}}
 else if(h.startsWith('gift-')){open(mine);$('arriveTitle').textContent='That gift link looks cut off.';say('Ask the sender to copy it again. Here is a gift from us meanwhile.');$('giftLine').textContent='Ask the sender to copy it again. Meanwhile, here’s one from us.';}
 else if(first)open(mine);
}
async function fallback() {if(world)world.paused=true;world=null;$('snowMode').hidden=true; $('stage').hidden = $('powder').hidden = true; $('flat').hidden = false; flat = (await import('./flat.js')).start({ gift: () => stage === 'make' ? asGift() : stage === 'shared' ? made : shown, orn, items: () => store.items, face: faceLabel, tag, hang }); $('orbitTools').hidden = true; $('pickBranch').hidden = true; if (stage === 'arrival') { $('skip').disabled = false; await route(true); go(stage === 'tree' ? 'tree' : 'gift'); } else go(stage); }

store.open(items => { world?.sync(items); if (stage === 'tree') treeLine(); flat?.(stage); });
try {
  const { World } = await import('./world.js');
  const w = new World($('stage'), { still, on: {
    offered: () => { if (stage === 'arrival') go('gift', { quiet: true }); }, gift: unwrap, face: faceLabel, slot: hang, tag, lost: fallback,
    grab: (x, y) => powder.grab(x, y), move: (x, y, a, b) => powder.move(x, y, a, b), drop: () => powder.drop(), gust: () => powder.gust(innerWidth / 2, innerHeight * .45, 900),
    frame: () => { if (tagged && world) { const o = world.ornaments.get(tagged.slot); if (!o) return tag(null); const p = world.screen(o.slot.pos), t = $('tag'), x = Math.min(innerWidth - t.offsetWidth - 10, Math.max(10, p.x + 22)), y = Math.max(58, p.y - t.offsetHeight - 14); t.style.transform = `translate(${x}px,${y}px)`; } },
  } });
  world=w;frame();w.cut=true;w.run();if(!location.pathname.startsWith('/gift/')&&!location.hash.startsWith('#gift-'))w.prepareCard(mine); // the forest shows while Santa is on his way
  let t = performance.now(); const snow = now => { requestAnimationFrame(snow); if(now-t<30)return;if(!document.hidden&&!$('powder').hidden)powder.step(Math.min(.08,(now-t)/1000));t=now; }; requestAnimationFrame(snow);
  await w.load((n, all) => { if (!wantSkip || !all) return; $('skip').textContent = `Fetching your gift, ${Math.round(n / Math.max(all, n) * 100)}%`; });
  w.sync(store.items); await route(true);
  if (/^(127\.|localhost)/.test(location.hostname)) Object.assign(self, { world: w, powder, store, go });
} catch (e) { console.error(e); await fallback(); }
addEventListener('hashchange', () => route(false));
