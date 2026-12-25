// The 3D Builds scene, brought onto the web: loads its parts, gives them real surfaces, and rigs the reindeer.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/meshopt_decoder.js';
// Decode the lossless compressed meshes in dedicated workers, not the interaction loop.
try { if(typeof Worker!=='undefined'&&!location.hostname.endsWith('.chatgpt.site')) MeshoptDecoder.useWorkers(Math.min(2,Math.max(1,(navigator.hardwareConcurrency||4)>>2))); } catch {}
const modelLoader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tex } from './tex.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { smoothstep: ss, lerp } = T.MathUtils;

/** Models travel as gzipped text, because visitors on a public link aren't served binary model files. */
export async function fetchModel(url, tick) {
 const res=await fetch(url);if(!res.ok)throw new Error(url+' '+res.status);
 const reader=res.body.getReader(), chunks=[];let total=0;
 for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);total+=value.length;tick?.(value.length);}
 const raw=new Uint8Array(total);let off=0;for(const b of chunks){raw.set(b,off);off+=b.length;}
 performance.mark('model:download:'+url); const scene=(await modelLoader.parseAsync(raw.buffer,'')).scene;performance.mark('model:decoded:'+url);return scene;
}
/** One group of parts, with plain float positions in the group's own metres. */
export function parts(scene, group) {
  const g = scene.getObjectByName(group), out = []; g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert();
  g.traverse(o => { if (!o.isMesh) return; const s = o.geometry, a = new T.BufferGeometry(), n = s.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = V(), M = inv.clone().multiply(o.matrixWorld), K = new T.Matrix3().getNormalMatrix(M);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(s.attributes.position, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(s.attributes.normal, i).applyMatrix3(K).normalize().toArray(N, i * 3); }
    a.setAttribute('position', new T.BufferAttribute(P, 3)); a.setAttribute('normal', new T.BufferAttribute(N, 3)); a.setIndex(s.index); out.push({ name: o.name, kind: o.material.name, geo: a }); });
  return out;
}

// ---- Surfaces ---------------------------------------------------------------
const NOISE = 'float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+1.),f.x),f.y),f.z);}';
/** Grain worked out from the shape itself, so it needs no unwrapping. f: how fine along each axis, a: colour variation, b: relief in metres. */
export function grain(m, { f = [30, 30, 30], a = .15, b = 0, logs = false, aside = false, extra = '' } = {}) {
  const key = 'g' + [f, a, b, logs, aside, extra].join(), prev = m.onBeforeCompile, pk = m.userData.key || '';
  m.onBeforeCompile = (s, r) => { prev?.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 gP,gN;${aside ? 'varying float vF;uniform vec3 asideAt;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ngP=position;gN=normal;${aside ? ASIDE : ''}`);
    if (aside) s.uniforms.asideAt = { value: m.userData.at || V() };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 gP,gN;${aside ? 'varying float vF;' : ''}\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${aside ? DITHER : ''}vec3 gq=gP${logs ? '*(abs(gN.x)>.5&&abs(gP.x)>1.7?vec3(1.,1.,.09):vec3(.09,1.,1.))' : ''}*vec3(${f.map(x => x.toFixed(2)).join()});float gr=vn(gq)*.65+vn(gq*2.7+3.1)*.35;float gw=1.-smoothstep(.25,1.1,max(length(dFdx(gq)),length(dFdy(gq))));diffuseColor.rgb*=1.+(gr-.5)*${(a * 2).toFixed(3)}*mix(.35,1.,gw);${extra}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${b ? `{vec3 sx=dFdx(-vViewPosition)*1e3,sy=dFdy(-vViewPosition)*1e3,r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1),hh=gr*${(b * 1e3).toFixed(3)}*gw;vec3 bn=abs(dt)*normal-sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);if(dot(bn,bn)>1e-12)normal=normalize(bn);}` : ''}`); };
  m.customProgramCacheKey = () => pk + key; return m;
}
// Whatever stands between the camera and the tree dissolves, so walking round never puts a wall in the way.
const ASIDE = `\n#ifdef USE_INSTANCING\nvec3 asP=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\n#else\nvec3 asP=asideAt;\n#endif\nvF=smoothstep(-4.6,-2.4,distance(cameraPosition.xz,asP.xz)-length(cameraPosition.xz));`;
const DITHER = 'if(vF<.995&&vF<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;';

const S = (color, roughness = .8, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o }), glow = (c, k) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) });
const METAL = (c, r = .3, k = 4) => S(c, r, { metalness: .95, envMapIntensity: k });
const MAKE = {
  logs: o => grain(S('#6b4329', .86), { f: [34, 60, 34], a: .42, b: .012, logs: true, ...o }), trim: o => grain(S('#d3c5a8', .8), { f: [30, 30, 30], a: .16, b: .002, ...o }), door: o => grain(S('#7d141a', .62), { f: [55, 4, 55], a: .3, b: .004, ...o }),
  window: o => grain(new T.MeshBasicMaterial({ color: '#ffb14e' }), { f: [3, 3, 3], a: .2, extra: 'diffuseColor.rgb*=vec3(1.5,1.28,1.05)*(.72+.75*smoothstep(.0,.9,gr));', ...o }),
  stone: o => grain(S('#68645f', .95), { f: [22, 22, 22], a: .5, b: .012, ...o }), ice: o => { const m = S('#bfdcf2', .12, { transparent: true, opacity: .72, envMapIntensity: 5 }); return grain(m, { a: 0, ...o }); },
  snow: o => grain(S('#dce8f6', .8), { f: [26, 26, 26], a: .07, b: .01, ...o }), needle: o => grain(S('#1d3d2a', .85), { f: [90, 90, 90], a: .6, b: .006, ...o }), core: o => grain(S('#0f2217', 1), { f: [40, 40, 40], a: .6, b: .01, ...o }),
  bark: o => grain(S('#4d3827', .95), { f: [18, 70, 70], a: .55, b: .014, ...o }), cut: () => grain(S('#b98d5e', .9), { f: [60, 60, 60], a: .25, b: .002 }),
  brass: () => METAL('#dba94a', .28), lantern: o => o ? grain(METAL('#a87a35', .36), { a: 0, ...o }) : METAL('#a87a35', .36), wire: () => METAL('#c99a45', .25), star: () => { const m = METAL('#e9bd6c', .3, 3); m.emissive.set('#ff9d35'); m.emissiveIntensity = .32; return m; },
  lampglass: () => new T.MeshPhysicalMaterial({ color: '#ffe3b8', transparent: true, opacity: .3, roughness: .06, emissive: '#ff9b3d', emissiveIntensity: .55, side: T.DoubleSide, depthWrite: false }), flame: () => glow('#ffb45e', 8),
  lacquer: () => new T.MeshPhysicalMaterial({ color: '#8c0d16', roughness: .32, clearcoat: .8, clearcoatRoughness: .14, envMapIntensity: 3, side: T.DoubleSide }), velvet: () => grain(new T.MeshPhysicalMaterial({ color: '#17463a', roughness: .9, sheen: 1, sheenRoughness: .4, sheenColor: new T.Color('#4f9a83') }), { f: [260, 260, 260], a: .25, b: .0008 }),
  sack: () => grain(S('#7a5534', .95), { f: [210, 210, 210], a: .5, b: .0035 }), rope: () => grain(S('#bda271', .95), { f: [160, 160, 160], a: .5, b: .003 }), pole: () => grain(S('#6d4427', .7), { f: [12, 90, 12], a: .4 }), strap: () => grain(S('#8a2018', .6), { f: [120, 120, 120], a: .3, b: .001 }),
  pblue: () => S('#2b5583', .6), pgreen: () => S('#2b6044', .6), pgold: () => S('#bd9445', .5, { metalness: .4 }), gold: () => METAL('#d9a83c', .35), cream: () => S('#efe4cc', .55), satin: o => { const m = new T.MeshPhysicalMaterial({ color: '#a3131b', roughness: .38, sheen: .7, sheenRoughness: .3, sheenColor: new T.Color('#ff8a70'), side: T.DoubleSide }); return o ? grain(m, { a: 0, ...o }) : m; },
  hide: () => grain(S('#95694a', .9, { emissive: '#5a3a22', emissiveIntensity: .16 }), { f: [120, 26, 60], a: .5, b: .004, extra: 'diffuseColor.rgb*=mix(1.55,.95,smoothstep(.62,.86,gP.y));' }), ruff: () => furSkin(S('#c9b393', .95, { emissive: '#6a5a44', emissiveIntensity: .12 }), .045, 10, 210, 1.1, 'lay'), mane: () => grain(S('#bfa788', .95), { f: [120, 16, 120], a: .45, b: .005 }), antler: () => grain(S('#c4a679', .75, { emissive: '#4a3a24', emissiveIntensity: .15 }), { f: [90, 14, 90], a: .4, b: .003 }), hoof: () => S('#1f1814', .5), pupil: () => S('#0d0a08', .08, { envMapIntensity: 7 }), glint: () => glow('#ffffff', 1.1),
  skin: () => grain(S('#e6ab8b', .55, { emissive: '#7a3420', emissiveIntensity: .22 }), { f: [420, 420, 420], a: .05, b: .0002, extra: FLUSH }), blush: () => dress('skin'), eye: () => S('#f4f1ea', .18, { envMapIntensity: 2 }), iris: () => S('#2f78c0', .2, { emissive: '#123a66', emissiveIntensity: .6, envMapIntensity: 2 }), mouth: () => S('#571520', .7), lip: () => S('#b8574f', .45, { emissive: '#4a1512', emissiveIntensity: .3 }),
  hair: () => grain(S('#eceae4', .85, { emissive: '#8a94a6', emissiveIntensity: .12 }), { f: [330, 22, 330], a: .3, b: .003 }), fur: () => S('#f0efec', .95), coat: () => { const m = new T.MeshPhysicalMaterial({ color: '#a50f18', roughness: .9, sheen: .7, sheenRoughness: .5, sheenColor: new T.Color('#ff6a5a') }); return grain(m, { f: [300, 300, 300], a: .18, b: .0008 }); },
};
// Rosy cheeks and nose, fading into the skin
const FLUSH = 'float fl=max(smoothstep(.040,.010,distance(gP,vec3(0.,-.022,.180))),smoothstep(.052,.008,distance(vec3(abs(gP.x),gP.yz),vec3(.074,-.024,.142)))*.85);diffuseColor.rgb*=mix(vec3(1.),vec3(1.06,.70,.62),fl);';
const made = {};
export function dress(kind, o) { const k = kind + (o ? JSON.stringify(o.aside ? 'aside' : o) : ''); if (o?.fresh) { const { fresh, ...rest } = o; return MAKE[kind](rest); } return made[k] ??= MAKE[kind](o); }
export function group(list, o = {}) { const g = new T.Group(); for (const p of list) { const m = new T.Mesh(p.geo, dress(p.kind, o.aside ? { aside: true } : undefined)); m.name = p.name; m.castShadow = !/lampglass|flame|window|ice/.test(p.kind); m.receiveShadow = true; g.add(m); } return g; }

/** Short fur as layers of a shape, each a little further out and a little sparser. */
function furSkin(m, len, layers, dense, droop, level) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${level === 'lay' ? 'attribute float lay;' : ''}varying vec3 fP;varying float fL;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nfL=${level};fP=position;transformed+=normal*fL*${len}+vec3(0.,-fL*fL*${(len * droop).toFixed(5)},0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 fP;varying float fL;\n${NOISE}`).replace('#include <map_fragment>', `vec3 fq=fP*${dense.toFixed(1)}+(vn(fP*70.)-.5)*3.*fL;float fr=h1(floor(fq));vec3 fc=fract(fq)-.5;if(fL>.01&&(fr<fL*.96||dot(fc,fc)>.42*(1.05-fL)))discard;diffuseColor.rgb*=mix(.62,1.12,fL)*(.86+.28*vn(fP*60.));`); };
  m.customProgramCacheKey = () => 'fur' + len + layers + dense + level; return m;
}
export function fur(geo, { color = '#f3f2ee', len = .016, layers = 14, dense = 260, droop = .4 } = {}) {
  const m = S(color, .95, { emissive: '#8a94a6', emissiveIntensity: .1 }), o = new T.InstancedMesh(geo, m, layers), I = new T.Matrix4(); for (let i = 0; i < layers; i++) o.setMatrixAt(i, I); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true;
  furSkin(m, len, layers, dense, droop, `float(gl_InstanceID)/${(layers - 1).toFixed(1)}`);
  return o;
}

// ---- Reindeer: position-based skin, so the design's one-piece coat can gallop ----
const LEG = { FL: [V(.115, .80, .40), V(.115, .50, .53)], FR: [V(-.115, .80, .40), V(-.115, .43, .39)], BL: [V(.13, .80, -.42), V(.13, .50, -.54)], BR: [V(-.13, .80, -.42), V(-.13, .50, -.54)] }, BODY = V(0, .95, 0), NECK = V(0, 1.10, .50), NAMES = ['body', 'head', ...Object.keys(LEG).flatMap(k => [k, 's' + k])];
export function deerSkins(list) {
  const p = V(), layers = 10; list = list.flatMap(q => { if (q.kind !== 'mane') return [q]; const all = [...Array(layers)].map((_, i) => { const g = q.geo.clone(); g.setAttribute('lay', new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i / (layers - 1)), 1)); return g; }); return [{ ...q, kind: 'ruff', geo: mergeGeometries(all) }]; });
  return list.map(({ geo, kind, name }) => { const P = geo.attributes.position, n = P.count, ix = new Uint8Array(n * 4), wt = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); const w = [], add = (k, v) => v > .004 && w.push([NAMES.indexOf(k), v]); const nk = /antler|eyes|glints/.test(name) ? 1 : /harness|bells/.test(name) ? 0 : ss((p.y - 1.06) * .72 + (p.z - .46) * .69, .02, .22), low = /harness|bells|mane/.test(name) ? 0 : 1 - ss(p.y, .60, .84), side = ss(p.x, -.03, .03); let left = 1;
      for (const [k, zone] of [['F', ss(p.z, .14, .27)], ['B', 1 - ss(p.z, -.35, -.21)]]) for (const [s, q] of [['L', side], ['R', 1 - side]]) { const a = low * zone * q, kn = LEG[k + s][1].y, sh = a * (1 - ss(p.y, kn - .06, kn + .06)); add('s' + k + s, sh); add(k + s, a - sh); left -= a; }
      add('head', nk * left); add('body', (1 - nk) * left); w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); const sum = w.reduce((a, b) => a + b[1], 0) || 1; w.forEach(([b, v], m) => { ix[i * 4 + m] = b; wt[i * 4 + m] = v / sum; }); }
    geo.setAttribute('skinIndex', new T.BufferAttribute(ix, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(wt, 4)); return { geo, kind }; });
}
export function deer(skins) {
  const d = new T.Group(), b = Object.fromEntries(NAMES.map(n => [n, new T.Bone()])); d.add(b.body); b.body.position.copy(BODY); b.body.add(b.head); b.head.position.copy(NECK).sub(BODY); for (const k in LEG) { b.body.add(b[k]); b[k].position.copy(LEG[k][0]).sub(BODY); b[k].add(b['s' + k]); b['s' + k].position.copy(LEG[k][1]).sub(LEG[k][0]); }
  d.updateMatrixWorld(true); const bones = NAMES.map(n => b[n]), sk = new T.Skeleton(bones); for (const s of skins) { const m = new T.SkinnedMesh(s.geo, dress(s.kind)); m.frustumCulled = false; m.castShadow = s.kind !== 'glint'; m.receiveShadow = true; d.add(m); m.updateMatrixWorld(true); m.bind(sk); }
  return { d, body: b.body, head: b.head, legs: ['FL', 'BR', 'FR', 'BL'].map(k => [b[k], b['s' + k]]) };
}

// ---- Santa's head: the design's face on the walking body ----
export function santaHead(list) {
  const g = new T.Group(), eyes = {}, C = { L: V(.0475, .0135, .1185), R: V(-.0475, .0135, .1185) }; g.scale.setScalar(.96); g.position.set(0, .213, 0);
  for (const s of 'LR') { const e = eyes['eye' + s] = new T.Group(); e.position.copy(C[s]); const l = eyes['lid' + s] = new T.Group(); l.position.copy(C[s]); const cap = new T.Mesh(new T.SphereGeometry(.0262, 24, 12, 0, Math.PI * 2, 0, Math.PI * .5).rotateX(-1.02), dress('skin')); l.add(cap); g.add(e, l); }
  for (const p of list) {
    if (/irises|pupils|glints/.test(p.name)) { const P = p.geo.attributes.position, ix = p.geo.index.array; for (const s of 'LR') { const keep = []; for (let i = 0; i < ix.length; i += 3) if ((P.getX(ix[i]) > 0) === (s === 'L')) keep.push(ix[i], ix[i + 1], ix[i + 2]); const q = p.geo.clone(); q.setIndex(keep); q.translate(-C[s].x, -C[s].y, -C[s].z); eyes['eye' + s].add(new T.Mesh(q, dress(p.kind))); } continue; }
    const m = new T.Mesh(p.geo, dress(p.kind)); m.name = p.name; m.castShadow = /beard|hat$/.test(p.name); m.receiveShadow = /coat|fur|hair/.test(p.kind); g.add(m); if (p.kind === 'fur') g.add(fur(p.geo, { len: .017, layers: 14 }));
  }
  return { g, eyes };
}

// ---- Needles --------------------------------------------------------------------
/** Curved sprig rooted at the origin, reaching along +Z, lit as if from above. */
export function sprigGeo(sx = 2, sy = 3) { const g = new T.PlaneGeometry(.825, 1.1, sx, sy), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) + .52; p.setXYZ(i, x, -.16 * y * y - .5 * x * x, y); } for (let i = 0; i < n.count; i++) { const v = V(p.getX(i) * .9, .8, .25 + p.getZ(i) * .5).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; }
/** Which bough each point of a sculpted part belongs to. */
export function nearestBough(P, boughs) { const mids = boughs.flatMap((b, k) => [.3, .6, .88].map(u => [...along(b, u).toArray(), k])).sort((a, b) => a[1] - b[1]), id = new Float32Array(P.count), ys = mids.map(m => m[1]);
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); let lo = 0, hi = ys.length; while (lo < hi) { const m = lo + hi >> 1; if (ys[m] < y) lo = m + 1; else hi = m; } let bd = 1e9; const test = m => { const d = (m[0] - x) ** 2 + (m[1] - y) ** 2 + (m[2] - z) ** 2; if (d < bd) { bd = d; id[i] = m[3]; } }; for (let a = lo - 1, b = lo; a >= 0 || b < ys.length; a--, b++) { if (a >= 0) test(mids[a]); if (b < ys.length) test(mids[b]); if ((a < 0 || (y - ys[a]) ** 2 > bd) && (b >= ys.length || (ys[b] - y) ** 2 > bd)) break; } } return id; }
const nz = (x, y, z) => { const h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), q = t => t * t * (3 - 2 * t), u = q(x - X), v = q(y - Y), w = q(z - Z); let o = 0; for (let i = 0; i < 8; i++) o += h(X + (i & 1), Y + (i >> 1 & 1), Z + (i >> 2)) * (i & 1 ? u : 1 - u) * (i & 2 ? v : 1 - v) * (i & 4 ? w : 1 - w); return o; };
/** Boughs shrink under their needles; lying snow is broken into natural lumps. */
export function weather(geo, id, boughs, snow) { const P = geo.attributes.position, N = geo.attributes.normal; for (let i = 0; i < P.count; i++) { const r = Math.min(1.6, boughs[id[i]][1]), x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = snow ? r * (-.016 + .085 * (nz(x * 7, y * 7, z * 7) - .5) + .05 * (nz(x * 19, y * 19, z * 19) - .5)) : -.030 * r; P.setXYZ(i, x + N.getX(i) * k, y + N.getY(i) * k, z + N.getZ(i) * k); } geo.computeVertexNormals(); }
const mid = (y, r, u) => y + r * (.20 - .49 * u + .04 * u * u);
/** Points along a bough of the design, as the design draws it. */
export const along = ([y, r, a], u, side = 0) => V(Math.cos(a) * r * u - Math.sin(a) * side * r, mid(y, r, u), -Math.sin(a) * r * u - Math.cos(a) * side * r);
/** Matrices for the sprigs that clothe a list of boughs. */
export function sprigs(boughs, rnd, thin = 1) {
  const out = [], q = new T.Quaternion(), e = new T.Euler(), spec = [[.12, 0, 0, .46, .2], [.34, 0, 0, .46, -.3], [.60, 0, 0, .44, .15], [.26, .02, .55, .50, .35], [.26, -.02, -.55, .50, -.35], [.50, .03, .5, .44, .25], [.50, -.03, -.5, .44, -.25], [.30, 0, .15, .5, 1.0], [.30, 0, -.15, .5, -1.0], [.06, 0, .3, .4, .7], [.58, 0, .25, .34, .9], [.58, 0, -.25, .34, -.9], [.70, 0, 0, .36, 0], [.42, .08, .75, .40, .1], [.42, -.08, -.75, .40, -.1], [.62, .06, .62, .34, 0], [.62, -.06, -.62, .34, 0], [.76, 0, .3, .28, .5], [.76, 0, -.3, .28, -.5]];
  boughs.forEach((b, i) => { const [y, r, a] = b, n = r > .55 ? spec.length : r > .3 ? 8 : 5; for (let k = 0; k < n; k++) { if (rnd() > thin) continue; const [u, sd, yaw, l, roll] = spec[k], p = along(b, u, sd); p.y += r * .015 * (k < 3 ? 1.6 : 0); const L = Math.max(.16, r * l) * (.88 + rnd() * .26); e.set(.40 - .05 * u + (rnd() - .5) * .16 + (k > 6 ? .14 : 0), a + Math.PI / 2 + yaw + (rnd() - .5) * .22, roll + (rnd() - .5) * .3, 'YXZ'); q.setFromEuler(e); out.push({ i, m: new T.Matrix4().compose(p, q, V(L * 1.15, L, L)), v: rnd() }); } });
  return out;
}
/** Bare and snowed-on needles, photographed one by one in Blender. sn says how much snow each sprig carries. */
export function needleMat({ low = false, aside = false, warm = 1, uniformSnow = null, twoSided }) {
  const mat = twoSided(new T.MeshStandardMaterial({ map: tex('bough_bare', true), normalMap: tex('bough_normal'), roughness: .72, alphaTest: .42, alphaToCoverage: !low })); mat.shadowSide = T.DoubleSide; mat.userData.key = 'ndl' + aside + warm + uniformSnow; const snowMap = tex('bough_snow', true), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, x) => { base(s, x); s.uniforms.snowMap = { value: snowMap };
    s.vertexShader = `${uniformSnow === null ? 'attribute float sn;' : ''}varying float vSn;${aside ? 'varying float vF;attribute vec3 stand;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvSn=${uniformSnow === null ? 'sn' : uniformSnow.toFixed(2)};${aside ? 'vF=smoothstep(-4.6,-2.4,distance(cameraPosition.xz,(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz)-length(cameraPosition.xz));' : ''}`);
    s.fragmentShader = `uniform sampler2D snowMap;varying float vSn;${aside ? 'varying float vF;' : ''}\n` + s.fragmentShader.replace('#include <map_fragment>', `${aside ? DITHER : ''}vec4 bA=texture2D(map,vMapUv),bB=texture2D(snowMap,vMapUv);float sk=smoothstep(.06,.3,vSn-(1.-dot(bB.rgb-bA.rgb,vec3(.5)))*.35)*(gl_FrontFacing?.1:1.);diffuseColor*=mix(bA,bB,sk);`).replace('#include <normal_fragment_maps>', 'vec3 keepN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(keepN,normal,.35+.45*sk));').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.34,.21,.12)*${warm.toFixed(2)}*(.6+.4*vSn);`); };
  if (aside) mat.onBeforeCompile = (f => (s, x) => { f(s, x); s.vertexShader = s.vertexShader.replace('attribute vec3 stand;', ''); })(mat.onBeforeCompile); return mat;
}
export { mergeGeometries };
