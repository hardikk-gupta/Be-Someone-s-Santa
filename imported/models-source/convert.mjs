import { part, Out } from './convert-lib.mjs'; import fs from 'fs'; import zlib from 'zlib'; 
const OUT = '../website/models/', TMP = './', pack = (f, n) => { const z = zlib.gzipSync(fs.readFileSync(TMP + f), { level: 9 }).toString('base64'); fs.writeFileSync(OUT + n, z); console.log(n, (z.length / 1e6).toFixed(2), 'MB'); };
const maker = o => (g, n, m, opt) => o.add(g, n, part(n, opt), m);
{ const o = new Out(), A = maker(o), c = 'cabin_logs';
  for (const [n, m, t, k] of [['cabin_logs','logs',9818,35],['cabin_trim','trim',3400],['cabin_windows','window',280],['cabin_door','door',324],['cabin_handle','brass',522],['cabin_roof','logs',528],['cabin_roof_snow','snow',16000,80],['cabin_icicles','ice',6000,60],['cabin_chimney','stone',17000,45],['cabin_chimney_snow','snow',2500,80],['cabin_wreath','needle',11000,60],['cabin_wreath_bow','satin',3500,60],['cabin_step','logs',252]]) A('cabin', n, m, { tri: t, crease: k ?? 40, err: 9, frame: c });
  A('drifts', 'drifts', 'snow', { crease: 80 });
  for (const [n, m, t] of [['log_bark','bark',15000],['log_ends','cut',2656],['log_snow','snow',6000]]) A('log', n, m, { tri: t, crease: 70, err: 2, frame: 'log_bark' });
  for (const [n, m, t] of [['lantern_frame','lantern',7000],['lantern_glass','lampglass',2400],['lantern_flame','flame',500]]) A('lantern', n, m, { tri: t, err: .6, frame: 'lantern_frame' });
  for (const [n, m, t] of [['boughs','core',9000],['snow','snow',15000],['trunk','bark',1200]]) A('spruce', 'tall_spruce_1_' + n, m, { tri: t, crease: n === 'trunk' ? 75 : 180, err: 60, sloppy: true, frame: 'tall_spruce_1_boughs' });
  for (const [n, m, t] of [['mountain','rock',15000],['mountain_snow','peak',22000]]) A('mountain', n, m, { tri: t, crease: 60, err: 12 });
  for (const [n, m, t] of [['tree_boughs','core',36000],['tree_snow','snow',62000],['tree_trunk','bark',3000],['tree_star','star',262]]) A('tree', n, m, { tri: t, crease: n === 'tree_star' ? 20 : n === 'tree_trunk' ? 75 : 180, err: 16, sloppy: true });
  await o.write(TMP + 'set.glb'); pack('set.glb', 'set.txt'); }
{ const o = new Out(), A = maker(o), sl = 'sleigh_body', d = 'sleigh_right_reindeer_', F = 'santa_face';
  A('giftbow', 'gift_bow', 'satin', { tri: 10000, err: .6, crease: 80, frame: 'gift_box' });
  for (const [n, m, t, c] of [['sleigh_body','lacquer',4548,35],['sleigh_trim','brass',9000],['sleigh_runners','brass',8000],['sleigh_seat','velvet',5000,80]]) A('sleigh', n, m, { tri: t, crease: c ?? 60, err: 1.5, frame: sl });
  for (const [n, m, t, c] of [['sleigh_sack','sack',7000,80],['sleigh_rope','rope',2400,80]]) A('sack', n, m, { tri: t, crease: c, err: 2, frame: sl });
  for (const [n, m, t, c] of [['sleigh_blue_present','pblue',84],['sleigh_blue_ribbon','cream',3500,80],['sleigh_green_present','pgreen',84],['sleigh_green_ribbon','gold',76],['sleigh_gold_present','pgold',88],['sleigh_gold_ribbon','satin',3500,80]]) A('presents', n, m, { tri: t, crease: c ?? 30, err: 1.5, frame: sl });
  for (const [n, m, t] of [['sleigh_pole','pole',1220],['sleigh_traces','strap',5000]]) A('harness', n, m, { tri: t, crease: 60, err: 1.5, frame: sl });
  for (const [n, m, t] of [['coat','hide',20000],['mane','mane',3000],['antlers','antler',7000],['hooves','hoof',3000],['eyes','pupil',1400],['glints','glint',300],['harness','strap',7000],['bells','brass',5600]]) o.add('deer', 'deer_' + n, part(d + n, { tri: t, crease: 100, err: 1.5, frame: d + 'coat' }), m);
  for (const [n, m, t, c] of [['face','skin',22000,180],['eyes','eye',3000,60],['irises','iris',1600,60],['pupils','pupil',800,60],['glints','glint',500,60],['blush','blush',2000,180],['mouth','mouth',1500,60],['teeth','eye',1000,60],['lips','lip',2600,100],['glasses','wire',6000,60],['beard','hair',30000,180],['moustache','hair',14000,180],['brows','hair',3000,180],['hair','hair',14000,180],['hat_fur','fur',4200,180],['hat','coat',9000,180],['pompom','fur',1800,180]]) o.add('santahead', 'santa_' + n, part('santa_' + n, { tri: t, crease: c, err: n === 'hat_fur' || n === 'pompom' ? 5 : .6, frame: F }), m);
  await o.write(TMP + 'cast.glb'); }
pack('cast.glb', 'cast.txt'); pack('santa.glb', 'santa.txt'); // Santa's walking body comes from Blender
