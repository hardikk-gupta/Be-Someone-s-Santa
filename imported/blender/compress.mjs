// node compress.mjs santa.glb small.glb, needs: npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, weld, prune, dedup } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(process.argv[2]), seen = new Set();
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const uv = p.getAttribute('TEXCOORD_0'); if (!uv) continue; if (/Hair|Fur/.test(m.getName())) { p.setAttribute('TEXCOORD_0', null); continue; }
  if (seen.has(uv)) continue; seen.add(uv); const a = uv.getArray(); for (let i = 0; i < a.length; i++) a[i] = (a[i] + 32) / 64; uv.setArray(a);
}
await d.transform(weld(), dedup(), quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeTexcoord: 16, quantizeColor: 8 }), prune({ keepLeaves: true })); await io.write(process.argv[3], d);
