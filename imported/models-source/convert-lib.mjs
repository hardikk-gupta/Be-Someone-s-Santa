// 3D Builds meshes -> one light GLB for the website. Metres, Y up, fronts toward +Z.
import fs from 'fs'; import * as T from 'three'; import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as S } from 'meshoptimizer'; import { Document, NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, prune, dedup, reorder } from '@gltf-transform/functions'; import { MeshoptEncoder } from 'meshoptimizer';
await S.ready; await MeshoptEncoder.ready;
const RAW = './raw/', L = JSON.parse(fs.readFileSync(RAW + 'list.json')), by = Object.fromEntries(L.map(l => [l.name, l]));
const f32 = n => { const b = fs.readFileSync(RAW + n + '.pos'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, u32 = n => { const b = fs.readFileSync(RAW + n + '.idx'); return new Uint32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const Z = new T.Matrix4().makeRotationX(-Math.PI / 2).premultiply(new T.Matrix4().makeScale(.001, .001, .001)), mat = n => new T.Matrix4().set(...by[n].m);
/** tri: target count; err: allowed error in mm; crease: degrees; frame: part whose own axes to use, or null for the scene's. */
export function part(name, { tri = 1e9, err = 3, crease = 40, frame = null, sloppy = false } = {}) {
  const src = by[name].src, P = f32(src), I = u32(src), key = new Map(), map = new Uint32Array(P.length / 3), pos = [];
  for (let i = 0; i < map.length; i++) { const k = Math.round(P[i * 3] * 50) + ',' + Math.round(P[i * 3 + 1] * 50) + ',' + Math.round(P[i * 3 + 2] * 50); let v = key.get(k); if (v === undefined) { v = pos.length / 3; key.set(k, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } map[i] = v; }
  let idx = []; for (let i = 0; i < I.length; i += 3) { const a = map[I[i]], b = map[I[i + 1]], c = map[I[i + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); } idx = new Uint32Array(idx); const V = new Float32Array(pos), n0 = idx.length / 3;
  if (n0 > tri) { const sc = S.getScale(V, 3), [r, e] = S.simplify(idx, V, 3, Math.round(tri) * 3, err / sc, []); idx = r; if (idx.length / 3 > tri * 1.25 && sloppy) { const [q] = S.simplifySloppy(idx, V, 3, Math.round(tri) * 3, err * 4 / sc); idx = q; } }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(V, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); g = g.toNonIndexed();
  const M = mat(name); if (frame) M.premultiply(mat(frame).invert()); g = toCreasedNormals(g, crease * Math.PI / 180); g.applyMatrix4(M.premultiply(Z)); g = mergeVertices(g, 1e-5); console.log(name.padEnd(34), n0, '->', g.index.count / 3, 'verts', g.attributes.position.count); return g;
}
export class Out { constructor() { this.d = new Document(); this.b = this.d.createBuffer(); this.s = this.d.createScene(); this.m = {}; this.g = {}; }
  group(n) { return this.g[n] ??= (() => { const x = this.d.createNode(n); this.s.addChild(x); return x; })(); }
  add(grp, name, geo, material, extra) { const A = (a, t) => this.d.createAccessor().setType(t).setArray(a).setBuffer(this.b), p = this.d.createPrimitive().setAttribute('POSITION', A(geo.attributes.position.array, 'VEC3')).setAttribute('NORMAL', A(geo.attributes.normal.array, 'VEC3')).setIndices(A(geo.index.count && geo.attributes.position.count < 65535 ? new Uint16Array(geo.index.array) : new Uint32Array(geo.index.array), 'SCALAR')); this.m[material] ??= this.d.createMaterial(material); p.setMaterial(this.m[material]); this.group(grp).addChild(this.d.createNode(name).setMesh(this.d.createMesh(name).addPrimitive(p))); }
  async write(f) { await this.d.transform(dedup({ keepUniqueNames: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ quantizePosition: 14, quantizeNormal: 8 }), prune({ keepLeaves: true })); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await io.write(f, this.d); console.log(f, fs.statSync(f).size); } }
export { by, L, T };
