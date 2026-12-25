import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import {localDb} from './d1-local.mjs';
import {branchSlots} from '../imported/website/js/slots.js';
const DB=localDb();
const req=(path,method='GET',body)=>worker.fetch(new Request('https://example.test'+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),{DB});
let response=await req('/');assert.equal(response.status,200);assert((await response.text()).includes('<base href="/">'));
for(const p of ['/js/main.js','/js/world.js','/js/store.js','/js/slots.js','/styles.css','/vendor/three/three.module.min.js','/vendor/fonts/fonts.css','/tex/fir1.webp','/thumb.jpg']){response=await req(p);assert.equal(response.status,200,p);assert((await response.arrayBuffer()).byteLength>100,p);}
for(const [model,groups] of Object.entries({set:['tree','cabin','spruce','mountain','lantern','log','drifts'],cast:['sleigh','deer','sack','presents','giftbow','santahead','harness'],santa:['santa','head','body']})){response=await req('/models/'+model+'.glb');assert.equal(response.status,200);const b=Buffer.from(await response.arrayBuffer());assert.equal(b.subarray(0,4).toString(),'glTF');const g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());for(const name of groups)assert(g.nodes.some(n=>n.name===name),model+': '+name);assert(g.meshes.length>20);}
for(const p of ['/js/build.js','/js/boughs.js'])assert.equal((await req(p)).status,200);
assert.equal(new Set(branchSlots().map(s=>s.id)).size,120);
const fortune="Good things are waiting to meet you. Here's to days that feel wildly alive, unexpectedly kind and beautifully yours.";
const oldid=crypto.randomUUID(),oldtoken=crypto.randomUUID().replaceAll('-','');
await DB.prepare('INSERT INTO gifts (id,token,request_id,name,fortune,wish,sender,anonymous,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(oldid,oldtoken,crypto.randomUUID(),'Old recipient',fortune,'Legacy wish','Old sender',0,Date.now()).run();
assert.equal((await(await req('/api/gifts/'+oldtoken)).json()).style,'north');
assert.equal((await req('/gift/'+oldtoken)).status,200);
const payload={name:'Ada',fortune,wish:'See you soon!',sender:'Someone',anonymous:false,style:'midnight',requestId:crypto.randomUUID()};
response=await req('/api/gifts','POST',payload);assert.equal(response.status,201);const g=await response.json();assert.equal((await(await req('/api/gifts','POST',payload)).json()).token,g.token);
const gift=await(await req('/api/gifts/'+g.token)).json();assert.equal(gift.style,'midnight');assert.equal(gift.name,'Ada');assert.equal(gift.wish,'See you soon!');assert.equal(gift.sender,'Someone');assert.equal((await req('/gift/'+g.token)).status,200);
const orn={name:'Ada',shape:'star',color:'ruby',finish:'glass',slot:119,slots:[119,118,117],requestId:crypto.randomUUID()};
response=await req('/api/ornaments','POST',orn);assert.equal(response.status,201);const a=(await response.json()).ornament;assert.equal(a.slot,119);
let b=(await(await req('/api/ornaments','POST',{...orn,name:'Bob',requestId:crypto.randomUUID()})).json()).ornament;assert.equal(b.slot,118);
let dup=(await(await req('/api/ornaments','POST',orn)).json()).ornament;assert.equal(dup.id,a.id);
let tree=await(await req('/api/tree')).json();assert.equal(tree.count,2);assert.equal(tree.ornaments.find(x=>x.id===a.id).name,'Ada');assert(tree.ornaments.find(x=>x.id===a.id).at);
assert.equal((await req('/api/ornaments','POST',{...orn,name:'<script>',requestId:crypto.randomUUID()})).status,400);
assert.equal((await req('/api/report','POST',{id:a.id})).status,201);tree=await(await req('/api/tree')).json();assert.equal(tree.ornaments.find(x=>x.id===a.id).name,'Name hidden');assert.equal(tree.ornaments.find(x=>x.id===a.id).hidden,true);assert.equal(tree.count,2);
console.log('Imported website, native GLB, 120 slots, old/new gift links, new card style, D1 persistence, collision handling, validation and reporting passed.');


const {treeCountLabel}=await import('../imported/website/js/data.js');
assert.equal(treeCountLabel([], 'loading'), 'Counting names…');
assert.equal(treeCountLabel([], 'shared'), '0 names on the tree');
assert.equal(treeCountLabel([{name:'Ada'}], 'shared'), '1 name on the tree');
assert.equal(treeCountLabel([{name:'Ada'},{name:'Sam'},{name:''},{name:'   '},{name:'Name hidden',hidden:true}], 'shared'), '2 names on the tree');
assert.equal(treeCountLabel([], 'readonly'), 'Name count unavailable');
assert.equal(treeCountLabel([{name:'Ada'}], 'readonly'), '1 name on the tree · reconnecting');
console.log('Visible named ornament count: live, empty, hidden/cleared, and offline states passed.');
