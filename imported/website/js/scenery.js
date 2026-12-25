import { branchSlots } from './slots.js';
// The place itself: snowfield, tree with branch points, wrapped gift, ornaments. Built in code because people play with all of it.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded, COLORS } from './data.js';
import { facetStar } from './card.js';
import { tex } from './tex.js';
import { TREE, SPRUCE } from './boughs.js';
import { parts, group, dress, grain, sprigGeo, nearestBough, weather, sprigs, needleMat, along } from './build.js';

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
export const SNOW = new T.MeshStandardMaterial({ color: '#dfe9f4', roughness: .82 });
/** Ribbons of hair and flat foliage are lit from their stored normal on both sides. */
export function twoSided(m) { m.side = T.DoubleSide; const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'two' + (m.userData.key || ''); return m; }

/** Where the design puts the cabin and the spruces: x, z, turn, and size against the tall spruce. */
export const CABIN = { x: 4.7, z: -4.3, turn: -Math.PI / 9 };
const SPRUCES = [[-4.6, -5.9, 0, 1], [.8, -7.7, 2.44, 1], [-1.9, -7.5, 1.05, .76], [-6.9, -3.3, 2.1, .76], [7.6, 0, .7, .76], [-7.9, -.7, .35, .47], [-3.3, -3.3, 1.2, .47], [5.6, 2.3, 4.1, .47]];
/** Snowfield: flat where the story happens, soft drifts further out. */
export const groundY = (x, z) => {
  const r = Math.hypot(x, z), k = T.MathUtils.smoothstep(r, 5, 12) * T.MathUtils.smoothstep(Math.hypot(x - CABIN.x, z - CABIN.z), 3.4, 6), far = Math.max(0, r - 20);
  return k * (.17 * Math.sin(x * .42 + 1) * Math.cos(z * .37) + .1 * Math.sin(x * .9 + z * .7)) + far * .06 + far * .03 * Math.sin(x * .13 + 2) * Math.cos(z * .11) + .02 * Math.sin(x * 2.1) * Math.sin(z * 1.7 + 1);
};
export function makeGround() {
  const g = new T.PlaneGeometry(130, 130, 190, 190).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) * (.35 + .65 * Math.abs(p.getX(i)) / 65), z = p.getZ(i) * (.35 + .65 * Math.abs(p.getZ(i)) / 65); p.setXYZ(i, x, groundY(x, z), z); uv.setXY(i, x / 2.4, z / 2.4); }
  g.computeVertexNormals();
  const m = new T.MeshStandardMaterial({ color: '#d9e6f5', roughness: .78, normalMap: tex('snow', false, 1), normalScale: new T.Vector2(.55, .55) });
  m.onBeforeCompile = s => { // crystals that catch the light as the camera moves
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gW;').replace('#include <begin_vertex>', '#include <begin_vertex>\ngW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 gW;float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}')
      .replace('#include <opaque_fragment>', 'vec3 cv=normalize(cameraPosition-gW);float cd=length(cameraPosition-gW);vec3 ce=vec3(floor(gW.xz*85.),1.);float cr=h3(ce+floor(cv*34.));outgoingLight+=vec3(.9,.95,1.)*smoothstep(.9965,1.,cr)*smoothstep(15.,3.,cd)*(.25+dot(outgoingLight,vec3(.8)));\n#include <opaque_fragment>'); };
  const o = mesh(g, m); o.receiveShadow = true; return o;
}
/** Runner grooves, hoof and boot prints pressed into the snow. Drawn once, faded in after landing. */
export function makeTracks() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 512; const x = c.getContext('2d'), S = 128, X = v => (v + 4.6) * S, Z = v => (v - 1.9) * S;
  const dent = (px, pz, a, w, l) => { x.save(); x.translate(X(px), Z(pz)); x.rotate(a); for (const [o, col] of [[-2, '#f4f9ff66'], [2, '#1c335699'], [0, '#46669299']]) { x.fillStyle = col; x.beginPath(); x.ellipse(o, o, w * S, l * S, 0, 0, 7); x.fill(); } x.restore(); };
  for (const o of [-.43, .43]) for (const [d, w, col] of [[-5, 5, '#eef6ff70'], [5, 5, '#1c335680'], [0, 9, '#3f5f8c90']]) { x.strokeStyle = col; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, px = 1.0 - u * 4.4, pz = 3.78 - .95 * u + o * (1 + .05 * u); x.lineTo(X(px), Z(pz) + d); } x.stroke(); }
  const r = seeded(8); for (let i = 0; i < 26; i++) for (const o of [-.5, .5]) dent(-1.6 - i * .15 + r() * .05, 3.42 - i * .035 + o + (i % 2 ? .1 : -.1), 1.5 + r() * .2, .035, .055);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = mesh(new T.PlaneGeometry(12, 4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1.4, .024, 3.9); o.receiveShadow = true; return o;
}

// ---- Tree ---------------------------------------------------------------
// The design's own boughs and lying snow, dressed with real needles along the same branches.
const TOP = 6.45, LOW = .62;
export const treeR = y => 2.35 * Math.pow(Math.max(0, 1 - (y - LOW) / (TOP - LOW)), .92) + .07;
export function makeTree(low) {
  const tree = new T.Group(), M = new T.Matrix4(), v = new T.Vector3(), r = seeded(20261225), tip = b => along(b, .985);
  // Branch points: a fixed order every visitor shares, each settled on the nearest free bough tip.
  // Retain every persistent branch ID (s000–s119) from the original shared tree.
  // Project each original position onto the closest free sculpted branch tip.
  const slots = branchSlots().map(s=>({...s,pos:new T.Vector3(s.pos.x,s.pos.y,s.pos.z)}));
  const tips = TREE.flatMap((b,i)=>[.985,.76,.55].map(u=>({b,i,p:along(b,u)}))).filter(t=>t.p.y>.62&&t.p.y<5.75);
  const taken = [];
  for(const s of slots){
    let best=null,bd=Infinity;
    for(const min of [.4,.31,.2,0]){
      for(const t of tips){if(t.used||taken.some(p=>p.distanceTo(t.p)<min))continue;const d=t.p.distanceTo(s.pos);if(d<bd){bd=d;best=t;}}
      if(best)break;
    }
    if(best){best.used=true;taken.push(best.p);s.a=Math.atan2(best.p.x,best.p.z);s.pos=best.p.clone().add(v.set(Math.sin(s.a)*.09,-.02,Math.cos(s.a)*.09));}
    else taken.push(s.pos.clone());
  }


  // Snow that can be knocked off: one amount for each bough, read by the snow and by its needles
  const N = TREE.length, amt = new Uint8Array(N * 4).fill(255), capT = new T.DataTexture(amt, N, 1), list = sprigs(TREE, r, low ? .7 : 1), geo = sprigGeo(), sn = new T.InstancedBufferAttribute(new Float32Array(list.length), 1).setUsage(T.DynamicDrawUsage), im = new T.InstancedMesh(geo, needleMat({ low, twoSided }), list.length), col = new T.Color(), mine = TREE.map(() => []); capT.needsUpdate = true; geo.setAttribute('sn', sn);
  list.forEach((s, k) => { im.setMatrixAt(k, s.m); im.setColorAt(k, col.setHSL(.33, .10, .82 + s.v * .2)); s.sn = .16 + .5 * r(); sn.setX(k, s.sn); mine[s.i].push(k); }); im.castShadow = im.receiveShadow = true; im.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: im.material.map, alphaTest: .42 }); im.frustumCulled = false; tree.add(im);
  const caps = TREE.map((b, i) => ({ i, amount: 1, want: 1, pos: along(b, .62) })), setCap = c => { amt[c.i * 4] = c.amount * 255; for (const k of mine[c.i]) sn.setX(k, list[k].sn * c.amount); }, snowAttr = { set needsUpdate(x) { sn.needsUpdate = x; capT.needsUpdate = x; } };

  // Warm lamps at the bough tips and twigs, as the design places them; never in front of a name
  const bulbs = []; TREE.forEach((b, i) => { const R = b[1]; if (R < .33) return; const used = taken.some(p => p.distanceTo(tip(b)) < .2); bulbs.push(along(b, used ? .72 : .985, used ? .05 : 0).add(v.set(0, .05, 0))); if (R > .7) bulbs.push(i % 2 ? along(b, .625, -.29).add(v.set(0, .04, 0)) : along(b, .655, .27).add(v.set(0, .04, 0))); });
  const lamp = new T.InstancedMesh(new T.SphereGeometry(.018, 8, 6), new T.MeshBasicMaterial({ color: new T.Color('#ffc27a').multiplyScalar(5) }), bulbs.length);
  bulbs.forEach((p, i) => lamp.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z))); tree.add(lamp);
  const glow = glows(bulbs, .5, '#ff9a3f', .42); tree.add(glow, glows([new T.Vector3(0, 6.61, 0)], 2.2, '#ffa84a', .5));
  /** The sculpted boughs, snow, trunk and star, once they have arrived. */
  const grow = kit => { const list = parts(kit, 'tree'); for (const p of list) { let m, id; if (/snow|core/.test(p.kind)) { id = nearestBough(p.geo.attributes.position, TREE); weather(p.geo, id, TREE, p.kind === 'snow'); } if (p.kind === 'snow') {
      p.geo.setAttribute('ci', new T.BufferAttribute(id, 1));
      const mat = dress('snow', { fresh: true }); mat.emissive.set('#5b3a20'); mat.emissiveIntensity = .55; mat.userData.key = 'cap'; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey; mat.onBeforeCompile = (s, x) => { prev(s, x); s.uniforms.capT = { value: capT }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ci;uniform sampler2D capT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ca=1.-texelFetch(capT,ivec2(int(ci+.5),0),0).r;transformed-=normal*ca*.05;transformed.y-=ca*.13;'); }; mat.customProgramCacheKey = () => 'cap' + pk(); m = new T.Mesh(p.geo, mat); }
    else m = new T.Mesh(p.geo, dress(p.kind)); m.castShadow = m.receiveShadow = true; tree.add(m); } };
  return { tree, slots, caps, setCap, snowAttr, glow, grow };
}

let soft;
export function softDot() {
  if (soft) return soft;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fff'); g.addColorStop(.25, '#ffffffa0'); g.addColorStop(.6, '#ffffff28'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return soft = new T.CanvasTexture(c);
}
export function glows(points, size, color, opacity) {
  return new T.Points(new T.BufferGeometry().setFromPoints(points), new T.PointsMaterial({ size, color, opacity, map: softDot(), transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
}

// ---- Dusk, mountain, forest, cabin -----------------------------------------
export const HAZE = '#2b4870';
/** Upright pictures that turn to face the camera, and step aside when they would stand between it and the tree. */
function standing(map, w, h, list, { fade = true, color = '#fff', test = .5, uniforms = {} } = {}) {
  const g = new T.PlaneGeometry(w, h).translate(0, h / 2, 0), m = new T.MeshBasicMaterial({ map, color, alphaTest: test, side: T.DoubleSide }), o = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(), c = new T.Color(); o.frustumCulled = false; m.userData.key = fade ? 'f' : 'n'; m.customProgramCacheKey = () => 'stand' + m.userData.key;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { show: { value: 1 } }, uniforms); s.vertexShader = 'varying float vF;uniform float show;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 at=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 toC=normalize(cameraPosition.xz-at.xz);vec3 transformed=vec3(position.x*toC.y,position.y,-position.x*toC.x*sign(instanceMatrix[0][0]));vF=show*${fade ? 'smoothstep(-1.,4.,distance(cameraPosition.xz,at.xz)-length(cameraPosition.xz))' : '1.'};`); s.fragmentShader = 'varying float vF;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a*=vF;\n#include <alphatest_fragment>'); };
  list.forEach((p, i) => { o.setMatrixAt(i, M.makeScale(p.s * (p.flip ? -1 : 1), p.s, p.s).setPosition(p.x, p.y, p.z)); o.setColorAt(i, c.setScalar(p.b ?? 1)); }); return o;
}
export function makeBackdrop(low) {
  const g = new T.Group(), r = seeded(41), firs = [[], [], []];
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}void main(){float y=max(0.,d.y);vec3 c=mix(vec3(.030,.075,.165),vec3(.006,.0145,.042),smoothstep(0.,.62,y));vec3 q=floor(d*210.);float s=step(.9978,h(q))*smoothstep(.12,.5,y);float f=length(fract(d*210.)-.5);c+=vec3(.7,.82,1.)*s*smoothstep(.42,.0,f)*(.25+h(q+3.)*.9);gl_FragColor=vec4(c,1.);}' })); sky.renderOrder = -5; g.add(sky);
  const put = (a, d, s, b) => { const x = Math.sin(a) * d, z = Math.cos(a) * d; if (d > 20) s *= 1 - .52 * Math.exp(-(((Math.abs(((a % 6.2832) + 6.2832) % 6.2832 - Math.PI)) / .55) ** 2)); firs[r() * 3 | 0].push({ x, z, y: groundY(x, z) - .25, s, flip: r() > .5, b }); };
  for (let i = 0; i < 26; i++) { const a = Math.PI + (r() - .5) * 3.1, d = 10.5 + r() * 6; const x = Math.sin(a) * d, z = Math.cos(a) * d; if (Math.hypot(x - CABIN.x, z - CABIN.z) > 5.2 && SPRUCES.every(s => Math.hypot(x - s[0], z - s[1]) > 2.9)) put(a, d, .6 + r() * .5, 1.05); } // clearing's edge
  for (let i = 0; i < 74; i++) put(i / 74 * Math.PI * 2 + (r() - .5) * .1, 23 + r() * 9, .95 + r() * .5, .8);
  for (let i = 0; i < 80; i++) put(i / 80 * Math.PI * 2 + (r() - .5) * .1, 36 + r() * 14, 1.25 + r() * .7, .7);
  firs.forEach((l, i) => g.add(standing(tex('fir' + i, true), 5.96, 10.6, l)));
  // Chimney smoke
  const sm = new T.Mesh(new T.PlaneGeometry(1.7, 5.5).translate(0, 2.75, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,o;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float w=.05+.3*u.y;float x=(u.x-.5-(n(vec2(u.y*2.4-t*.32,2.))-.5)*.5*u.y)/w;float a=exp(-x*x*3.)*(.35+.9*n(vec2(u.x*5.,u.y*6.-t*.8)))*smoothstep(0.,.06,u.y)*pow(max(0.,1.-u.y),1.4);gl_FragColor=vec4(.42,.52,.68,a*.5*o);}' })); g.add(sm); sm.position.set(6.28, 4.95, -4.68);
  const lamp = glows([[-1.32, 1.38, 2.42], [1.32, 1.38, 2.42], [0, 2.8, 2.42]].map(p => new T.Vector3(...p).applyAxisAngle(new T.Vector3(0, 1, 0), CABIN.turn).add(new T.Vector3(CABIN.x, 0, CABIN.z))), 3.4, '#ff8a2e', .2); g.add(lamp);
  /** Cabin, spruces, drifts and mountains from the design. */
  const settle = kit => {
    const at = new T.Vector3(CABIN.x, 0, CABIN.z), cabin = new T.Group(); for (const p of parts(kit, 'cabin')) { const mat = dress(p.kind === 'brass' ? 'lantern' : p.kind, { aside: true }); mat.userData.at = at; const m = new T.Mesh(p.geo, mat); m.castShadow = p.kind !== 'ice' && p.kind !== 'window'; m.receiveShadow = true; cabin.add(m); } cabin.position.copy(at); cabin.rotation.y = CABIN.turn; g.add(cabin);
    for (const m of group(parts(kit, 'drifts')).children) { m.castShadow = false; g.add(m); m.position.y = .005; }
    const M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), stand = SPRUCES.map(([x, z, a, k]) => new T.Matrix4().compose(new T.Vector3(x, groundY(x, z) - .03, z), q.setFromAxisAngle(up, a), new T.Vector3(k, k, k)));
    for (const p of parts(kit, 'spruce')) { if (/snow|core/.test(p.kind)) weather(p.geo, nearestBough(p.geo.attributes.position, SPRUCE), SPRUCE, p.kind === 'snow'); const m = new T.InstancedMesh(p.geo, dress(p.kind, { aside: true }), stand.length); stand.forEach((t, i) => m.setMatrixAt(i, t)); m.castShadow = !low && p.kind === 'snow'; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
    const one = sprigs(SPRUCE, seeded(5), low ? .55 : .85).map(s => { const x = sprigGeo(1, 2); x.applyMatrix4(s.m); return x; }), needles = mergeGeometries(one), im = new T.InstancedMesh(needles, needleMat({ low, aside: true, warm: .12, uniformSnow: .42, twoSided }), stand.length); stand.forEach((t, i) => im.setMatrixAt(i, t)); im.frustumCulled = false; im.receiveShadow = true; g.add(im);
    const hills = parts(kit, 'mountain').map(p => { p.geo.computeVertexNormals(); const rock = p.kind === 'rock', m = grain(new T.MeshStandardMaterial({ color: rock ? '#3a5072' : '#93aed4', roughness: 1, fog: false, envMapIntensity: .5, emissive: rock ? '#13233f' : '#1d3557', emissiveIntensity: .8 }), { f: [2.6, 1.5, 2.6], a: rock ? .6 : .22, b: .10, extra: (rock ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.29,.43,.66),smoothstep(.50,.66,vn(gP*vec3(4.,1.3,4.)+vn(gP*9.)*.7))*.8);' : 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.09,.17),smoothstep(.60,.74,vn(gP*vec3(5.,1.6,5.)+vn(gP*11.)*.8))*.7);') + 'diffuseColor.rgb=mix(vec3(.060,.122,.235),diffuseColor.rgb,smoothstep(.6,6.5,gP.y)*.72);' }); return [p.geo, m]; });
    for (const [k, h, a] of low ? [[6.6, 5.0, 0]] : [[6.6, 5.0, 0], [6.9, 3.6, 2.5], [6.9, 3.4, -2.4]]) { const o = new T.Group(); for (const [geo, m] of hills) { const x = new T.Mesh(geo, m); x.frustumCulled = false; o.add(x); } o.scale.set(k, h, k); o.rotation.y = a; o.position.y = -3; g.add(o); }
    return cabin; };
  return { group: g, lamp, smoke: sm, sky, settle };
}
/** The storm lantern that explains the warm light on Santa and the gift, and the log he sits on. */
export function makeLantern(kit) { const g = group(parts(kit, 'lantern')); g.add(glows([new T.Vector3(0, .17, 0)], 1.5, '#ff9235', .5)); return g; }
export const makeLog = kit => group(parts(kit, 'log'));

// ---- Gift ---------------------------------------------------------------
const B = .72; // box edge
export const GIFT = B;
function paper() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e9dcc2'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const px = 51 + i * 102.4, py = 51 + j * 102.4; x.save(); x.translate(px, py); x.fillStyle = x.strokeStyle = (i + j) % 2 ? '#2f5443' : '#a82c1e';
    if ((i + j) % 2) { x.beginPath(); for (const [a, b] of [[0, -24], [13, -4], [7, -4], [18, 16], [3, 16], [3, 24], [-3, 24], [-3, 16], [-18, 16], [-7, -4], [-13, -4]]) x.lineTo(a, b); x.fill(); }
    else { x.lineWidth = 4; x.lineCap = 'round'; for (let k = 0; k < 6; k++) { x.rotate(Math.PI / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -22); x.moveTo(-7, -20); x.lineTo(0, -13); x.lineTo(7, -20); x.stroke(); } } x.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Flat strip whose centre line is recomputed as it flies. */
class Strip {
  constructor(mat, n = 26) { this.n = n; const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array((n + 1) * 6), 3)); const ix = []; for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; }
  set(f, side, w) { const p = this.geo.attributes.position, v = new T.Vector3(); for (let i = 0; i <= this.n; i++) { f(i / this.n, v); p.setXYZ(i * 2, v.x + side.x * w, v.y + side.y * w, v.z + side.z * w); p.setXYZ(i * 2 + 1, v.x - side.x * w, v.y - side.y * w, v.z - side.z * w); } p.needsUpdate = true; this.geo.computeVertexNormals(); }
}
export const springOut = (t, over = 1.7) => { if (t <= 0) return 0; if (t >= 1) return 1; const s = t - 1; return 1 + (over + 1) * s * s * s + over * s * s; };

export class Gift {
  constructor() {
    this.root = new T.Group(); const map = paper();
    const wrap = new T.MeshStandardMaterial({ map, roughness: .58, normalMap: tex('paper', false, 1), normalScale: new T.Vector2(.14, .14) }), card = new T.MeshStandardMaterial({ color: '#c9a878', roughness: .95 }), rib = new T.MeshPhysicalMaterial({ color: '#a81f14', roughness: .38, sheen: .6, sheenRoughness: .3, sheenColor: new T.Color('#ff8a70'), side: T.DoubleSide });
    const h = B / 2, slab = () => new T.BoxGeometry(B, B, .018), mats = [card, card, card, card, wrap, card];
    const wall = (hx, hy, hz, ry) => { const p = new T.Group(); p.position.set(hx, hy, hz); p.rotation.order = 'YXZ'; p.rotation.y = ry; const m = mesh(slab(), mats, 0, h, 0); m.castShadow = m.receiveShadow = true; p.add(m); this.root.add(p); return p; };
    this.right = wall(h, 0, 0, Math.PI / 2); this.left = wall(-h, 0, 0, -Math.PI / 2); this.front = wall(0, 0, h, 0); this.back = wall(0, 0, -h, Math.PI);
    this.root.add(mesh(new T.BoxGeometry(B, .02, B), card, 0, .01, 0));
    this.lid = new T.Group(); this.lid.position.set(0, B, -h); const plain = new T.MeshStandardMaterial({ color: '#e9dcc2', roughness: .6 }), top = mesh(new T.BoxGeometry(B + .05, .1, B + .05), [plain, plain, wrap, card, plain, plain], 0, .03, h); top.castShadow = true; this.lid.add(top); this.root.add(this.lid);
    this.cap = mesh(new T.SphereGeometry(1, 22, 10, 0, 7, 0, Math.PI / 2), SNOW, 0, .078, h); const cp = this.cap.geometry.attributes.position;
    for (let i = 0; i < cp.count; i++) { const a = Math.atan2(cp.getZ(i), cp.getX(i)), f = .86 + .13 * Math.sin(a * 3 + 1) + .07 * Math.sin(a * 5); cp.setX(i, cp.getX(i) * f); cp.setZ(i, cp.getZ(i) * f); } this.cap.geometry.computeVertexNormals(); this.cap.scale.set(.35, .055, .35); this.lid.add(this.cap);
    // Four ribbon arms run from the knot over the lid and down each side
    this.arms = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => { const s = new Strip(rib); this.root.add(s.mesh); return { s, x, z }; });
    this.bow = new T.Group(); this.bow.position.set(0, B + .095, 0); this.loops = [];
    for (const s of [-1, 1]) { const l = new Strip(rib, 30); l.set((u, v) => { const a = u * Math.PI * 2; v.set(s * (.02 + .15 * (1 - Math.cos(a))), .035 + .10 * Math.sin(a) + .05 * (1 - Math.cos(a)), .02 * Math.sin(a)); }, new T.Vector3(0, 0, 1), .066); const w = new T.Group(); w.add(l.mesh); w.rotation.y = s * .3; this.bow.add(w); this.loops.push(w); }
    this.knot = mesh(new T.SphereGeometry(.052, 14, 10), rib, 0, .05, 0); this.knot.scale.set(1, .8, 1.15); this.bow.add(this.knot);
    this.tails = [-1, 1].map(s => { const t = new Strip(rib); this.root.add(t.mesh); return { s: t, k: s }; }); this.root.add(this.bow); this.pose(0);
  }
  /** The design's bow: full loops and tails lying over the lid. */
  tie(list) { this.loops.forEach(l => this.bow.remove(l)); this.bow.remove(this.knot); const w = new T.Group(); for (const p of list) { p.geo.translate(0, -.342, 0).scale(1.96, 1.96, 1.96); const m = new T.Mesh(p.geo, dress(p.kind)); m.castShadow = m.receiveShadow = true; w.add(m); } w.position.y = -.012; this.bow.add(w); this.loops = [w]; this.cap.geometry = new T.BufferGeometry(); this.pose(0); }
  /** t in seconds since the tap; pull 0.8 to 1.4 scales how hard the ribbon flies. */
  pose(t, pull = 1, still = false) {
    const h = B / 2, r = Math.min(1, t / .22), fly = Math.max(0, t), gone = t > 1.5;
    const pop = 1 + .55 * Math.sin(Math.min(1, r) * Math.PI) * pull; this.bow.visible = t < .3;
    this.loops.forEach((l, i) => { l.scale.setScalar(t < .22 ? pop : Math.max(.001, 1 - (t - .22) / .08)); l.rotation.z = (i ? -1 : 1) * r * .5; });
    const D = B + .1, len = h + .03, tot = len + B + .05;
    for (const { s, x, z } of this.arms) {
      s.mesh.visible = !gone && !(still && t > 0); if (!s.mesh.visible) continue;
      s.set((u, v) => { const d = u * tot, out = Math.min(d, len), dn = Math.max(0, d - len), k = T.MathUtils.smootherstep(fly - u * .07, .02, .42), w = Math.sin(u * 7 - fly * 13) * .13 * k * u, e = (.3 + u * 1.15) * pull, f = fly * fly;
        v.set(x * T.MathUtils.lerp(out + .012, .1 + e * (.5 + fly * 1.5), k) + z * w, Math.max(.02, T.MathUtils.lerp(D - dn, D + .25 + .7 * fly - 1.9 * f * (.5 + u) + w, k)), z * T.MathUtils.lerp(out + .012, .1 + e * (.5 + fly * 1.5), k) + x * w); }, new T.Vector3(z, 0, x), .042 * (gone ? 0 : Math.min(1, (1.5 - t) * 3)));
    }
    for (const { s, k } of this.tails) {
      s.mesh.visible = !gone && !(still && t > 0); if (!s.mesh.visible) continue;
      s.set((u, v) => { const q = T.MathUtils.smoothstep(fly - u * .05, 0, .3), w = Math.sin(u * 8 - fly * 16) * .1 * q; v.set(k * T.MathUtils.lerp(.03 + u * .2, .12 + u * 1.3 * pull * (.5 + fly * 1.4), q), Math.max(.03, T.MathUtils.lerp(D + .04 + .035 * Math.sin(u * 6) - u * .02, D + .2 + .5 * u + fly * .9 - 2.1 * fly * fly + w, q)), .05 + u * .26 + w); }, new T.Vector3(.35 * k, 0, .94).normalize(), .034 * Math.min(1, Math.max(0, (1.5 - t) * 3)));
    }
    // One, two, three: each snap a little harder than the last
    const snap = (at, d, over) => still ? (t > 0 ? 1 : 0) : springOut((t - at) / d, over);
    this.left.rotation.x = 1.5 * snap(.24, .2, 1.9); this.right.rotation.x = 1.5 * snap(.34, .2, 2.5); this.lid.rotation.x = -2.05 * snap(.45, .22, 3.1);
    this.cap.visible = t < .45;
  }
}

/** Drawn as if a little closer, so a name or bauble is never lost behind the snow on its own bough. */
const nearer = (m, d) => { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n{float zz=max(.1,-mvPosition.z);vec4 nq=projectionMatrix*vec4(mvPosition.xyz*(1.-min(${d.toFixed(2)},zz*.4)/zz),1.);gl_Position.z=nq.z/nq.w*gl_Position.w;}`); }; m.customProgramCacheKey = () => 'near' + d; return m; };
// ---- Ornaments ----------------------------------------------------------
const lathe = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 40);
const geos = {}, mats = {};
function bodyGeo(id) {
  if (geos[id]) return geos[id];
  if (id === 'bauble') return geos[id] = new T.SphereGeometry(.15, 32, 24).translate(0, -.19, 0);
  if (id === 'bell') return geos[id] = lathe([[0, -.045], [.045, -.05], [.075, -.075], [.088, -.13], [.098, -.21], [.125, -.275], [.158, -.305], [.16, -.32], [.142, -.325], [.115, -.29], [.082, -.2], [.07, -.12], [0, -.075]]);
  const f = facetStar(.185, .088, 5, .07), b = f.clone().rotateY(Math.PI); return geos[id] = mergeGeometries([f, b]).translate(0, -.215, 0);
}
const brass = nearer(new T.MeshStandardMaterial({ color: '#e0b768', metalness: 1, roughness: .3 }), .35);
let trimG;
function trims(id) {
  trimG ??= { cap: mergeGeometries([new T.CylinderGeometry(.034, .038, .036, 14).translate(0, -.032, 0), new T.TorusGeometry(.02, .005, 6, 16).translate(0, .003, 0)]), band: mergeGeometries([new T.TorusGeometry(.1505, .0055, 6, 48).rotateX(Math.PI / 2).translate(0, -.17, 0), new T.TorusGeometry(.1475, .0045, 6, 48).rotateX(Math.PI / 2).translate(0, -.215, 0)]), clap: mergeGeometries([new T.SphereGeometry(.036, 14, 10).translate(0, -.335, 0), new T.TorusGeometry(.112, .006, 6, 40).rotateX(Math.PI / 2).translate(0, -.24, 0)]) };
  return [trimG.cap, ...(id === 'bauble' ? [trimG.band] : id === 'bell' ? [trimG.clap] : [])];
}
export function ornamentMat(finish, color) {
  const k = finish + color; if (mats[k]) return mats[k];
  const c = COLORS.find(x => x.id === color).hex;
  return mats[k] = nearer(finish === 'glass' ? new T.MeshPhysicalMaterial({ color: c, roughness: .04, metalness: .1, transparent: true, opacity: .74, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.7, side: T.DoubleSide })
    : finish === 'metallic' ? new T.MeshStandardMaterial({ color: c, roughness: .16, metalness: 1, envMapIntensity: 1.5 })
    : new T.MeshPhysicalMaterial({ color: c, roughness: .55, sheen: .7, sheenRoughness: .4, sheenColor: new T.Color(c).lerp(new T.Color('#fff'), .5) }), .35);
}
/** Paper slip on a thread, so whoever zooms in can read who left it. */
const SLIP = [.36, .125], slipG = new T.PlaneGeometry(...SLIP), threadG = new T.CylinderGeometry(.0016, .0016, .075, 5), threadM = nearer(new T.MeshStandardMaterial({ color: '#e8d9b4', roughness: .9 }), .6);
function nameSlip(name) {
  const c = document.createElement('canvas'), W = c.width = 460, H = c.height = 160, x = c.getContext('2d'), k = 26; x.beginPath(); x.moveTo(k, 6); x.lineTo(W - k, 6); x.lineTo(W - 6, k); x.lineTo(W - 6, H - k); x.lineTo(W - k, H - 6); x.lineTo(k, H - 6); x.lineTo(6, H - k); x.lineTo(6, k); x.closePath();
  x.fillStyle = '#f7edd8'; x.fill(); x.strokeStyle = '#a3281a'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#2a2016'; x.beginPath(); x.arc(W / 2, 20, 6, 0, 7); x.fill();
  let s = 74; do x.font = `${s}px Caprasimo, "Cooper Black", Georgia, serif`; while (x.measureText(name).width > W - 58 && --s > 20); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, W / 2, H / 2 + 10);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const g = new T.Group(), m = new T.Mesh(slipG, nearer(new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .2, roughness: .85, alphaTest: .5, side: T.DoubleSide }), .6)); m.position.y = -.075 - SLIP[1] / 2 + .012; const th = new T.Mesh(threadG, threadM); th.position.y = -.0375; g.add(th, m); g.name = 'slip'; g.userData.map = t; g.userData.mat = m.material; return g;
}
/** Swap the slip when a name changes, is typed or gets hidden. */
export function setSlip(g, o) {
  const old = g.getObjectByName('slip'); if (old) { g.remove(old); old.userData.map.dispose(); old.userData.mat.dispose(); } if (!o.name) return;
  const s = nameSlip(o.name); s.position.set(0, { bauble: -.335, bell: -.365, star: -.35 }[o.shape], .03); g.add(s);
}
export function makeOrnament(o) { const g = new T.Group(); g.add(new T.Mesh(bodyGeo(o.shape), ornamentMat(o.finish, o.color)), ...trims(o.shape).map(t => new T.Mesh(t, brass))); setSlip(g, o); return g; }
