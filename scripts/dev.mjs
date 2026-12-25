import http from 'node:http';
import {localDb} from './d1-local.mjs';
import worker from '../dist/server/index.js';
const DB=localDb();
const server=http.createServer(async (req,res)=>{try{
 let body=[];for await(const b of req)body.push(b);
 let request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:req.method==='GET'||req.method==='HEAD'?undefined:Buffer.concat(body)});
 let response=await worker.fetch(request,{DB});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch(e){console.error(e);res.writeHead(500);res.end('Error')}});
server.listen(Number(process.env.PORT)||Number(process.argv[process.argv.indexOf('--port')+1])||4173,'0.0.0.0',()=>console.log('Santa preview listening'));
