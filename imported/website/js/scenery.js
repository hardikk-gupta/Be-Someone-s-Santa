import { branchSlots } from './slots.js';
// The place itself: snowfield, tree with branch points, wrapped gift, ornaments. Built in code because people play with all of it.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { seeded, COLORS } from './data.js';
import { facetStar } from './card.js';
import { tex } from './tex.js';

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); return o; };
export const SNOW = new T.MeshStandardMaterial({ color: '#dfe9f4', roughness: .82 });
/** Ribbons of hair and flat foliage are lit from their stored normal on both sides. */
export function twoSided(m) { m.side = T.DoubleSide; const prev = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; m.customProgramCacheKey = () => 'two' + (m.userData.key || ''); return m; }

/** Snowfield: flat where the story happens, soft drifts further out. */
export const groundY = (x, z) => {
  const r = Math.hypot(x, z), k = T.MathUtils.smoothstep(r, 5, 12), far = Math.max(0, r - 20);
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
// Boughs are rendered needle by needle in Blender, bare and snowed on, and carried on curved cards.
const TOP = 6.45, LOW = .62;
export const treeR = y => 2.35 * Math.pow(Math.max(0, 1 - (y - LOW) / (TOP - LOW)), .92) + .07;
function sprayGeo() {
  const one = (roll, drop, k) => { const g = new T.PlaneGeometry(.825, 1.1, 4, 6), p = g.attributes.position, n = g.attributes.normal, e = new T.Matrix4().makeRotationZ(roll); for (let i = 0; i < p.count; i++) { const x = p.getX(i) * k, y = p.getY(i) + .52; p.setXYZ(i, x, -.2 * y * y - .55 * x * x + drop, y * k); } g.applyMatrix4(e); for (let i = 0; i < n.count; i++) { const v = new T.Vector3(p.getX(i) * .9, .75, .3 + p.getZ(i) * .5).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  return mergeGeometries([one(0, 0, 1), one(.62, -.05, .86), one(-.62, -.05, .86)]);
}
export function makeTree(low) {
  const tree = new T.Group(), r = seeded(20261225), boughs = [], M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3();
  const inner = new T.LatheGeometry([...Array(16)].map((_, i) => { const y = LOW + .1 + (TOP - LOW - .3) * i / 15; return new T.Vector2(Math.max(.02, (treeR(y) - .32) * .55), y); }), 24);
  tree.add(mesh(inner, new T.MeshStandardMaterial({ color: '#1b3122', roughness: 1, side: T.DoubleSide })));
  const bark = tex('bark', false, 1); bark.repeat.set(2, 1); tree.add(mesh(new T.CylinderGeometry(.13, .19, 1.3, 14), new T.MeshStandardMaterial({ color: '#4b3727', roughness: .95, normalMap: bark }), 0, .5, 0));
  const tiers = low ? 21 : 27;
  for (let t = 0; t < tiers; t++) {
    const u = t / (tiers - 1), y = LOW + .08 + (TOP - LOW - .2) * Math.pow(u, .94), R = treeR(y), L = T.MathUtils.clamp(R * .82, .36, 1.3), n = Math.max(7, Math.round(R * Math.PI * 2 / (low ? .5 : .41)));
    for (let i = 0; i < n; i++) { const a = (i + (t % 2) * .5 + (r() - .5) * .5) / n * Math.PI * 2, l = L * (.84 + r() * .34); boughs.push({ a, y: y + (r() - .5) * .14, r0: Math.max(0, R - L), l, tilt: -.12 - .3 * (1 - u) + (r() - .5) * .2 + (u > .9 ? .75 : u > .8 ? .3 : 0), roll: (r() - .5) * .5, snow: Math.min(1, .1 + r() * 1.0), v: r() }); }
  }
  for (let i = 0; i < 96; i++) { const u = i / 95, y = TOP - 1.9 + 1.85 * u; boughs.push({ a: i * 2.39996, y, r0: 0, l: .66 - .42 * u + r() * .06, tilt: -.15 + .95 * u * u, roll: (r() - .5) * .5, snow: .3 + r() * .6, v: r() }); } // full, upswept crown
  const mat = twoSided(new T.MeshStandardMaterial({ map: tex('bough_bare', true), normalMap: tex('bough_normal'), roughness: .72, alphaTest: .42, alphaToCoverage: !low })); mat.shadowSide = T.DoubleSide; mat.userData.key = 'bough';
  const snowMap = tex('bough_snow', true), base = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, x) => { base(s, x); s.uniforms.snowMap = { value: snowMap }; s.vertexShader = 'attribute float sn;varying float vSn;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSn=sn;'); s.fragmentShader = 'uniform sampler2D snowMap;varying float vSn;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 bA=texture2D(map,vMapUv),bB=texture2D(snowMap,vMapUv);float sk=smoothstep(.06,.3,vSn-(1.-dot(bB.rgb-bA.rgb,vec3(.5)))*.35)*(gl_FrontFacing?.1:1.);diffuseColor*=mix(bA,bB,sk);').replace('#include <normal_fragment_maps>', 'vec3 keepN=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(keepN,normal,.35+.45*sk));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.34,.21,.12)*(.6+.4*vSn);'); };
  const geo = sprayGeo(), im = new T.InstancedMesh(geo, mat, boughs.length), col = new T.Color(), sn = new T.InstancedBufferAttribute(new Float32Array(boughs.length), 1).setUsage(T.DynamicDrawUsage); geo.setAttribute('sn', sn);
  im.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: mat.map, alphaTest: .42 }); im.castShadow = true; im.receiveShadow = true;
  const caps = boughs.map((b, i) => {
    e.set(-b.tilt, b.a, b.roll, 'YXZ'); q.setFromEuler(e); v.set(Math.sin(b.a) * b.r0, b.y, Math.cos(b.a) * b.r0); M.compose(v, q, new T.Vector3(b.l * 1.12, b.l, b.l)); im.setMatrixAt(i, M); b.tip = new T.Vector3(0, -.24, .98).applyMatrix4(M); col.setHSL(.33, .10, .80 + b.v * .2); im.setColorAt(i, col); sn.setX(i, b.snow);
    return { i, amount: 1, want: 1, base: b.snow, pos: new T.Vector3(0, -.08, .68).applyMatrix4(M) };
  });
  const setCap = c => sn.setX(c.i, c.base * c.amount); tree.add(im);

  // Branch points: well-spaced bough tips, in a fixed order every visitor shares.
  const slots = branchSlots().map(s=>({...s,pos:new T.Vector3(s.pos.x,s.pos.y,s.pos.z)}));

  // Warm lamps wound through the branches
  const bulbs = [], N = low ? 130 : 230;
  for (let i = 0; i < N; i++) { const h = 1 - Math.sqrt(1 - (i + .5) / N * .985), y = LOW + .15 + (TOP - LOW - .35) * h, a = 74 * h, R = treeR(y) * (.86 + .12 * Math.sin(i * 2.3)); bulbs.push(new T.Vector3(Math.sin(a) * R, y - .04 + .05 * Math.sin(i * 1.7), Math.cos(a) * R)); }
  const tagAt = new T.Vector3(), clear = p => slots.every(s => tagAt.copy(s.pos).setY(s.pos.y - .3).distanceTo(p) > .27); // never in front of a name
  bulbs.splice(0, bulbs.length, ...bulbs.filter(clear));
  const lamp = new T.InstancedMesh(new T.SphereGeometry(.017, 8, 6), new T.MeshBasicMaterial({ color: new T.Color('#ffc27a').multiplyScalar(5) }), bulbs.length);
  bulbs.forEach((p, i) => lamp.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z))); tree.add(lamp);
  const glow = glows(bulbs, .5, '#ff9a3f', .42); tree.add(glow);
  const topper = new T.Group(), starG = facetStar(.3, .125, 5, .1), gold = new T.MeshStandardMaterial({ color: '#e9bd6c', metalness: .9, roughness: .3, emissive: '#ff9d35', emissiveIntensity: .55 });
  topper.add(mesh(starG, gold)); const bk = mesh(starG, gold); bk.rotation.y = Math.PI; topper.add(bk); topper.position.y = TOP + .27; tree.add(topper, glows([new T.Vector3(0, TOP + .27, 0)], 2.2, '#ffa84a', .5));
  return { tree, slots, caps, setCap, snowAttr: sn, glow };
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
  const mt = new T.Mesh(new T.CylinderGeometry(80, 80, 50, 40, 1, true, Math.PI - .85, 1.7), new T.MeshBasicMaterial({ map: tex('mountain', true), transparent: true, side: T.BackSide, fog: false, color: '#7088a8', opacity: .55, depthWrite: false })); mt.material.map.wrapS = T.RepeatWrapping; mt.material.map.repeat.x = -1; mt.position.y = 13; mt.renderOrder = -4; g.add(mt);
  const put = (a, d, s, b) => { const x = Math.sin(a) * d, z = Math.cos(a) * d; if (d > 20) s *= 1 - .52 * Math.exp(-(((Math.abs(((a % 6.2832) + 6.2832) % 6.2832 - Math.PI)) / .55) ** 2)); firs[r() * 3 | 0].push({ x, z, y: groundY(x, z) - .25, s, flip: r() > .5, b }); };
  for (let i = 0; i < 26; i++) { const a = Math.PI + (r() - .5) * 3.1, d = 10.5 + r() * 6; if (Math.abs(Math.sin(a) * d - 7.4) > 3.4 || Math.cos(a) * d > -6) put(a, d, .5 + r() * .55, 1.05); } // clearing's edge
  for (let i = 0; i < 74; i++) put(i / 74 * Math.PI * 2 + (r() - .5) * .1, 23 + r() * 9, .95 + r() * .5, .8);
  for (let i = 0; i < 80; i++) put(i / 80 * Math.PI * 2 + (r() - .5) * .1, 36 + r() * 14, 1.25 + r() * .7, .7);
  firs.forEach((l, i) => g.add(standing(tex('fir' + i, true), 5.96, 10.6, l)));
  // Dark trunks and boughs close to the lens, framing the first scenes only
  const near = { value: 1 }, frame = standing(tex('fir1', true), 5.96, 10.6, [{ x: -5.9, y: -.5, z: 7.6, s: 1.05, b: .16 }, { x: 6.3, y: -.6, z: 7.2, s: 1.15, flip: 1, b: .16 }, { x: -8.6, y: -.4, z: 4.2, s: 1.0, b: .3 }, { x: 9, y: -.4, z: 3.2, s: .95, b: .3 }], { fade: false, uniforms: { show: near } }); g.add(frame);
  const hut = standing(tex('cabin', true), 7.5, 5, [{ x: 7.4, y: groundY(7.4, -10) - .62, z: -10, s: 1 }], { test: .4, color: '#c2b3a6' }); g.add(hut);
  const lamp = glows([new T.Vector3(6.1, 1.5, -8.6), new T.Vector3(8.2, 1.4, -8.6)], 6, '#ff8a2e', .28); g.add(lamp);
  // Chimney smoke
  const sm = new T.Mesh(new T.PlaneGeometry(1.7, 5.5).translate(0, 2.75, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, o: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float t,o;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float w=.05+.3*u.y;float x=(u.x-.5-(n(vec2(u.y*2.4-t*.32,2.))-.5)*.5*u.y)/w;float a=exp(-x*x*3.)*(.35+.9*n(vec2(u.x*5.,u.y*6.-t*.8)))*smoothstep(0.,.06,u.y)*pow(max(0.,1.-u.y),1.4);gl_FragColor=vec4(.42,.52,.68,a*.5*o);}' })); g.add(sm); sm.position.set(8.75, 3.55, -10.1);
  return { group: g, near, hut, lamp, smoke: sm, sky };
}
/** The storm lantern that explains the warm light on Santa and the gift. */
export function makeLantern() {
  const g = new T.Group(), iron = new T.MeshStandardMaterial({ color: '#4b3a22', metalness: .85, roughness: .42 }), L = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 28);
  g.add(mesh(L([[0, 0], [.105, 0], [.11, .02], [.098, .05], [.07, .065], [.066, .085], [0, .085]]), iron), mesh(L([[.066, .29], [.082, .3], [.078, .32], [.045, .355], [.04, .39], [.05, .4], [.03, .42], [0, .425]]), iron));
  g.add(mesh(L([[.062, .085], [.076, .13], [.08, .19], [.074, .25], [.062, .29]]), new T.MeshPhysicalMaterial({ color: '#ffe3b8', transparent: true, opacity: .28, roughness: .06, emissive: '#ff9b3d', emissiveIntensity: .5, side: T.DoubleSide, depthWrite: false })));
  const flame = mesh(new T.SphereGeometry(.02, 12, 10), new T.MeshBasicMaterial({ color: new T.Color('#ffb45e').multiplyScalar(9) }), 0, .165, 0); flame.scale.set(.8, 2, .8); g.add(flame);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; g.add(mesh(new T.CylinderGeometry(.005, .005, .23, 6), iron, Math.cos(a) * .088, .19, Math.sin(a) * .088)); }
  const h = mesh(new T.TorusGeometry(.1, .0055, 6, 30, Math.PI), iron, 0, .36, 0); h.rotation.z = -.0; g.add(h, glows([new T.Vector3(0, .17, 0)], 1.5, '#ff9235', .5)); g.traverse(o => { if (o.material === iron) o.castShadow = true; }); return g;
}
export function makeLog() {
  const g = new T.Group(), b = tex('bark', false, 1); b.repeat.set(3, 1); const side = new T.MeshStandardMaterial({ color: '#4f3a2a', roughness: .95, normalMap: b, normalScale: new T.Vector2(1.6, 1.6) }), l = new T.CylinderGeometry(.33, .37, .44, 28, 3), p = l.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .03 * Math.sin(a * 5) + .02 * Math.sin(a * 11); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } l.computeVertexNormals(); const o = mesh(l, side, 0, .2, 0); o.castShadow = o.receiveShadow = true;
  const s = new T.SphereGeometry(1, 30, 12, 0, 7, 0, Math.PI / 2), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), f = 1 + .05 * Math.sin(a * 3) + .03 * Math.sin(a * 7); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } s.scale(.355, .075, .355).computeVertexNormals(); const c = mesh(s, SNOW, 0, .405, 0); c.receiveShadow = true;
  const drift = mesh(s.clone().scale(1.75, 1.1, 1.75), SNOW, 0, -.01, 0); drift.receiveShadow = true; g.add(o, c, drift); return g;
}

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

// ---- Ornaments ----------------------------------------------------------
const lathe = p => new T.LatheGeometry(p.map(q => new T.Vector2(...q)), 40);
const geos = {}, mats = {};
function bodyGeo(id) {
  if (geos[id]) return geos[id];
  if (id === 'bauble') return geos[id] = new T.SphereGeometry(.15, 32, 24).translate(0, -.19, 0);
  if (id === 'bell') return geos[id] = lathe([[0, -.045], [.045, -.05], [.075, -.075], [.088, -.13], [.098, -.21], [.125, -.275], [.158, -.305], [.16, -.32], [.142, -.325], [.115, -.29], [.082, -.2], [.07, -.12], [0, -.075]]);
  const f = facetStar(.185, .088, 5, .07), b = f.clone().rotateY(Math.PI); return geos[id] = mergeGeometries([f, b]).translate(0, -.215, 0);
}
const brass = new T.MeshStandardMaterial({ color: '#e0b768', metalness: 1, roughness: .3 });
let trimG;
function trims(id) {
  trimG ??= { cap: mergeGeometries([new T.CylinderGeometry(.034, .038, .036, 14).translate(0, -.032, 0), new T.TorusGeometry(.02, .005, 6, 16).translate(0, .003, 0)]), band: mergeGeometries([new T.TorusGeometry(.1505, .0055, 6, 48).rotateX(Math.PI / 2).translate(0, -.17, 0), new T.TorusGeometry(.1475, .0045, 6, 48).rotateX(Math.PI / 2).translate(0, -.215, 0)]), clap: mergeGeometries([new T.SphereGeometry(.036, 14, 10).translate(0, -.335, 0), new T.TorusGeometry(.112, .006, 6, 40).rotateX(Math.PI / 2).translate(0, -.24, 0)]) };
  return [trimG.cap, ...(id === 'bauble' ? [trimG.band] : id === 'bell' ? [trimG.clap] : [])];
}
export function ornamentMat(finish, color) {
  const k = finish + color; if (mats[k]) return mats[k];
  const c = COLORS.find(x => x.id === color).hex;
  return mats[k] = finish === 'glass' ? new T.MeshPhysicalMaterial({ color: c, roughness: .04, metalness: .1, transparent: true, opacity: .74, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.7, side: T.DoubleSide })
    : finish === 'metallic' ? new T.MeshStandardMaterial({ color: c, roughness: .16, metalness: 1, envMapIntensity: 1.5 })
    : new T.MeshPhysicalMaterial({ color: c, roughness: .55, sheen: .7, sheenRoughness: .4, sheenColor: new T.Color(c).lerp(new T.Color('#fff'), .5) });
}
/** Paper slip on a thread, so whoever zooms in can read who left it. */
const SLIP = [.36, .125], slipG = new T.PlaneGeometry(...SLIP), threadG = new T.CylinderGeometry(.0016, .0016, .075, 5), threadM = new T.MeshStandardMaterial({ color: '#e8d9b4', roughness: .9 });
function nameSlip(name) {
  const c = document.createElement('canvas'), W = c.width = 460, H = c.height = 160, x = c.getContext('2d'), k = 26; x.beginPath(); x.moveTo(k, 6); x.lineTo(W - k, 6); x.lineTo(W - 6, k); x.lineTo(W - 6, H - k); x.lineTo(W - k, H - 6); x.lineTo(k, H - 6); x.lineTo(6, H - k); x.lineTo(6, k); x.closePath();
  x.fillStyle = '#f7edd8'; x.fill(); x.strokeStyle = '#a3281a'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#2a2016'; x.beginPath(); x.arc(W / 2, 20, 6, 0, 7); x.fill();
  let s = 74; do x.font = `${s}px Caprasimo, "Cooper Black", Georgia, serif`; while (x.measureText(name).width > W - 58 && --s > 20); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, W / 2, H / 2 + 10);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const g = new T.Group(), m = new T.Mesh(slipG, new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .2, roughness: .85, alphaTest: .5, side: T.DoubleSide })); m.position.y = -.075 - SLIP[1] / 2 + .012; const th = new T.Mesh(threadG, threadM); th.position.y = -.0375; g.add(th, m); g.name = 'slip'; g.userData.map = t; g.userData.mat = m.material; return g;
}
/** Swap the slip when a name changes, is typed or gets hidden. */
export function setSlip(g, o) {
  const old = g.getObjectByName('slip'); if (old) { g.remove(old); old.userData.map.dispose(); old.userData.mat.dispose(); } if (!o.name) return;
  const s = nameSlip(o.name); s.position.set(0, { bauble: -.335, bell: -.365, star: -.35 }[o.shape], .03); g.add(s);
}
export function makeOrnament(o) { const g = new T.Group(); g.add(new T.Mesh(bodyGeo(o.shape), ornamentMat(o.finish, o.color)), ...trims(o.shape).map(t => new T.Mesh(t, brass))); setSlip(g, o); return g; }
