import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
const root='imported/website';
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.woff2':'font/woff2','.webp':'image/webp','.jpg':'image/jpeg','.glb':'model/gltf-binary','.txt':'text/plain; charset=utf-8'};
const files={};
async function walk(d){for(const n of await fs.readdir(d,{withFileTypes:true})){const f=path.join(d,n.name);if(n.isDirectory()){await walk(f);continue;}const rel='/'+path.relative(root,f).split(path.sep).join('/'),e=path.extname(f);const raw=await fs.readFile(f);const textual=['.html','.css','.js','.txt'].includes(e);if(!types[e])continue;files[rel]={type:types[e],text:textual,body:textual?raw.toString('utf8'):raw.toString('base64')};}}
await walk(root);
const api=await fs.readFile('src/api.js','utf8');
const worker=`const FILES=${JSON.stringify(files)};\n${api}\n
function response(body,type,cache='no-store'){return new Response(body,{headers:{'Content-Type':type,'Cache-Control':cache,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})}
export default {async fetch(req,env){const u=new URL(req.url);try{
if(u.pathname.startsWith('/api/'))return await api(req,env,u);
if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405});
const page=u.pathname==='/'||/^\\/gift\\/[a-zA-Z0-9-]{20,80}\\/?$/.test(u.pathname);
const f=FILES[page?'/index.html':u.pathname];if(!f)return new Response('Not found',{status:404});
const body=req.method==='HEAD'?null:f.text?f.body:Uint8Array.from(atob(f.body),c=>c.charCodeAt(0));
const out=response(body,f.type,page||f.text?'no-cache':'public, max-age=3600');
if(page&&!req.headers.get('Cookie')?.includes('santa_visitor='))out.headers.set('Set-Cookie','santa_visitor='+crypto.randomUUID()+'; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax'+(u.protocol==='https:'?'; Secure':''));
return out;
}catch(e){return new Response(JSON.stringify({error:'Something went wrong. Please try again.'}),{status:500,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}) }}};`;
await fs.mkdir('worker',{recursive:true}); await fs.writeFile('worker/index.js',worker);console.log('Worker raw',Buffer.byteLength(worker),'gzip',zlib.gzipSync(worker,{level:9}).length,'files',Object.keys(files).length);
