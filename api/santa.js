import {api} from '../src/api.js';

// Vercel does not have a native Cloudflare Worker D1 binding.
// Adapt the same prepared statements to the official D1 HTTPS API.
export function d1Rest(env=process.env, transport=fetch){
 const account=env.CLOUDFLARE_ACCOUNT_ID, database=env.CLOUDFLARE_D1_DATABASE_ID, token=env.CLOUDFLARE_API_TOKEN;
 if(!account||!database||!token)return undefined;
 const endpoint='https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(account)+'/d1/database/'+encodeURIComponent(database)+'/query';
 return {prepare(sql){let params=[];const run=async()=>{
   const response=await transport(endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({sql,params}),signal:AbortSignal.timeout(18000)});
   const payload=await response.json();
   if(!response.ok||!payload.success||!payload.result?.[0]?.success)throw new Error('D1 query failed');
   return payload.result[0];
  };return {bind(...values){params=values;return this},async first(){return (await run()).results?.[0]??null},async all(){return await run()},async run(){return await run()}};
 }};
}
// The Vercel deployment can use the exact same Sites-managed D1 database
// without exposing database credentials or making the private Site public.
export function sitesBridge(env=process.env, transport=fetch){
 const site=env.SANTA_SITES_ORIGIN, token=env.SANTA_SITES_SERVICE_TOKEN;
 if(!site||!token)return undefined;
 let base;
 try{base=new URL(site);if(base.protocol!=='https:'||!base.hostname.endsWith('.chatgpt.site')||base.pathname!=='/'||base.username||base.password||base.search||base.hash)throw Error('Invalid Site origin');}catch{return undefined}
 return async (req,url)=>{
  const path=url.pathname, method=req.method;
  const allowed=(method==='GET'&&(path==='/api/tree'||/^\/api\/gifts\/[a-zA-Z0-9-]{20,80}$/.test(path)))||
    (method==='POST'&&['/api/gifts','/api/ornaments','/api/report'].includes(path));
  if(!allowed)return Response.json({error:'Not found'},{status:404});
  const origin=req.headers.get('Origin');if(method==='POST'&&origin&&origin!==new URL(req.url).origin)return Response.json({error:'Origin not allowed.'},{status:403});
  const visitor=req.headers.get('Cookie')?.match(/(?:^|;\s*)santa_visitor=([a-z0-9-]{20,80})(?:;|$)/i)?.[1]||crypto.randomUUID();
  let body;if(method==='POST'){body=await req.text();if(body.length>2500)return Response.json({error:'Message is too long.'},{status:400});try{JSON.parse(body)}catch{return Response.json({error:'Invalid request.'},{status:400})}}
  // Only this configured ChatGPT Site receives the service credential; never relay browser auth or arbitrary URLs.
  const upstream=await transport(new URL(path,base),{method,headers:{'OAI-Sites-Authorization':'Bearer '+token,'Content-Type':'application/json','Cookie':'santa_visitor='+visitor},body,redirect:'error',signal:AbortSignal.timeout(18000)});
  if(!upstream.headers.get('Content-Type')?.includes('application/json'))return Response.json({error:'The shared database is temporarily unavailable.'},{status:503});
  const data=await upstream.json();
  // All approved endpoints return JSON. Incoming and outgoing auth headers stay private.
  const response=Response.json(data,{status:upstream.status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(!req.headers.get('Cookie')?.includes('santa_visitor='))response.headers.append('Set-Cookie','santa_visitor='+visitor+'; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax'+(url.protocol==='https:'?'; Secure':''));
  return response;
 };
}
export async function handle(req,DB=d1Rest(),bridge=sitesBridge()){
 const url=new URL(req.url);
 if(url.pathname==='/api/santa'){
   const route=url.searchParams.get('route');
   if(!route)return new Response('Not found',{status:404});
   url.pathname='/api/'+route;
 }
 if(!/^\/api\/(?:tree|ornaments|report|gifts(?:\/[a-zA-Z0-9-]{20,80})?)$/.test(url.pathname))return new Response('Not found',{status:404});
 let response;
 try{if(bridge)return await bridge(req,url);response=await api(req,{DB},url)}catch{response=new Response(JSON.stringify({error:'The shared database is temporarily unavailable.'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
 // Static Vercel pages have no Worker response to set the visitor cookie.
 if(!req.headers.get('Cookie')?.includes('santa_visitor='))response.headers.append('Set-Cookie','santa_visitor='+crypto.randomUUID()+'; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax'+(url.protocol==='https:'?'; Secure':''));
 return response;
}
export default {fetch(request){return handle(request)}};
