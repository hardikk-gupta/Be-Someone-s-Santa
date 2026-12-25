import assert from 'node:assert/strict';
import {sitesBridge,handle} from '../api/santa.js';
const env={SANTA_SITES_ORIGIN:'https://test.chatgpt.site',SANTA_SITES_SERVICE_TOKEN:'test-only'};
let calls=0;
const bridge=sitesBridge(env,async (url,opt)=>{
 calls++;
 assert.equal(url.origin,'https://test.chatgpt.site');assert.equal(opt.headers['OAI-Sites-Authorization'],'Bearer test-only');assert.equal(opt.redirect,'error');assert(opt.headers.Cookie.startsWith('santa_visitor='));
 if(url.pathname==='/api/tree')return Response.json({ornaments:[],count:0,capacity:120});
 assert.equal(url.pathname,'/api/gifts');assert.equal(opt.method,'POST');assert.equal(JSON.parse(opt.body).name,'Test');return Response.json({token:'test-token'},{status:201});
});
let r=await handle(new Request('https://example.test/api/santa?route=tree'),null,bridge);
assert.equal(r.status,200);assert.equal((await r.json()).count,0);assert(r.headers.get('Set-Cookie').includes('santa_visitor='));assert(!r.headers.has('OAI-Sites-Authorization'));
r=await handle(new Request('https://example.test/api/santa?route=gifts',{method:'POST',headers:{Origin:'https://example.test'},body:JSON.stringify({name:'Test'})}),null,bridge);
assert.equal(r.status,201);assert.equal((await r.json()).token,'test-token');
r=await handle(new Request('https://example.test/api/santa?route=gifts',{method:'POST',headers:{Origin:'https://untrusted.test'},body:'{}'}),null,bridge);assert.equal(r.status,403);
r=await handle(new Request('https://example.test/api/santa?route=admin'),null,bridge);assert.equal(r.status,404);assert.equal(calls,2);
assert.equal(sitesBridge({SANTA_SITES_ORIGIN:'https://untrusted.test',SANTA_SITES_SERVICE_TOKEN:'test-only'}),undefined);
console.log('Sites bridge: exact upstream API routes, credentials stay server-side, origin checks and cookie continuity passed.');
