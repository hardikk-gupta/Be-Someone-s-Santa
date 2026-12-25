// Packs the three GLB models into the text files the website loads.  Run:  node pack.mjs
import fs from 'fs'; import zlib from 'zlib';
for (const n of ['set', 'cast', 'santa']) { const t = zlib.gzipSync(fs.readFileSync(n + '.glb'), { level: 9 }).toString('base64'); fs.writeFileSync(`../website/models/${n}.txt`, t); console.log(n, t.length, 'bytes'); }
console.log('If the sizes changed, copy them into SIZE near the top of website/js/world.js. They only drive the loading percentage.');
