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
export async function handle(req,DB=d1Rest()){
 const url=new URL(req.url);
 if(url.pathname==='/api/santa'){
   const route=url.searchParams.get('route');
   if(!route)return new Response('Not found',{status:404});
   url.pathname='/api/'+route;
 }
 if(!/^\/api\/(?:tree|ornaments|report|gifts(?:\/[a-zA-Z0-9-]{20,80})?)$/.test(url.pathname))return new Response('Not found',{status:404});
 let response;
 try{response=await api(req,{DB},url)}catch{response=new Response(JSON.stringify({error:'The shared database is temporarily unavailable.'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})}
 // Static Vercel pages have no Worker response to set the visitor cookie.
 if(!req.headers.get('Cookie')?.includes('santa_visitor='))response.headers.append('Set-Cookie','santa_visitor='+crypto.randomUUID()+'; Path=/; Max-Age=86400; HttpOnly; SameSite=Lax'+(url.protocol==='https:'?'; Secure':''));
 return response;
}
export default {fetch(request){return handle(request)}};
