import assert from 'node:assert/strict';
import {handle,d1Rest} from '../api/santa.js';
import {localDb} from './d1-local.mjs';
const sqlite=localDb();
const DB=d1Rest({CLOUDFLARE_ACCOUNT_ID:'test-account',CLOUDFLARE_D1_DATABASE_ID:'test-database',CLOUDFLARE_API_TOKEN:'test-only'},async (url,{body})=>{
 const {sql,params}=JSON.parse(body);
 const result=await sqlite.prepare(sql).bind(...params).all();
 return Response.json({success:true,result:[{success:true,results:result.results}]});
});
const request=(route,method='GET',body)=>handle(new Request('https://example.test/api/santa?route='+route,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),DB);
const r=await request('tree');assert.equal(r.status,200);assert.equal((await r.json()).count,0);assert(r.headers.get('Set-Cookie').includes('santa_visitor='));
const gift=await request('gifts','POST',{requestId:crypto.randomUUID(),name:'Test',fortune:"Good things are waiting to meet you. Here's to days that feel wildly alive, unexpectedly kind and beautifully yours.",wish:'Vercel',anonymous:true});
assert.equal(gift.status,201);const g=await gift.json();
assert.equal((await(await request('gifts/'+g.token)).json()).wish,'Vercel');
assert.equal((await handle(new Request('https://example.test/api/tree'),null)).status,503);
console.log('Vercel rewritten API paths, mock D1 REST adapter, cookie and missing DB behavior verified.');
