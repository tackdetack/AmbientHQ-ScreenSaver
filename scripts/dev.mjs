import http from 'node:http';
import worker from '../dist/server/index.js';
const option=(name)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:undefined};const port=Number(option('--port')||process.env.PORT||4173),host=option('--host')||process.env.HOST||'127.0.0.1';
http.createServer(async (req,res)=>{try{let headers=new Headers(req.headers);headers.set('oai-authenticated-user-id','local-preview-user');let r=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers}),process.env);res.writeHead(r.status,Object.fromEntries(r.headers));if(r.body)res.end(Buffer.from(await r.arrayBuffer()));else res.end()}catch(e){res.writeHead(500);res.end('Preview error')}}).listen(port,host,()=>console.log('AmbientHQ preview on '+host+':'+port));
