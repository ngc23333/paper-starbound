import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.PORT||4173);
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.mp3':'audio/mpeg','.json':'application/json; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
 try {
  const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(pathname==='/favicon.ico'){res.writeHead(204).end();return;}
  const relative=pathname==='/'?'index.html':pathname.slice(1);
  if(!/^(index\.html|game\/|vendor\/|PNG\/|assets\/|video\/tools\/)/.test(relative))throw new Error('Not allowed');
  const target=path.resolve(root,relative);
  if(!target.startsWith(root+path.sep))throw new Error('Outside project');
  const info=await stat(target);if(!info.isFile())throw new Error('Not file');
  if(path.extname(target)==='.mp3'){
   const headers={'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'};
   let start=0,end=info.size-1,status=200;
   if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if(!match||(!match[1]&&!match[2])){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
    if(!match[1])start=Math.max(0,info.size-Number(match[2]));
    else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=info.size){res.writeHead(416,{'Content-Range':'bytes */'+info.size}).end();return;}
    status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+info.size;
   }
   headers['Content-Length']=end-start+1;res.writeHead(status,headers);
   if(req.method==='HEAD'){res.end();return;}
   const stream=createReadStream(target,{start,end});stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);return;
  }
  const data=await readFile(target);res.writeHead(200,{'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(data);
 }catch{res.writeHead(404,{'Content-Type':'text/plain'}).end('Not found');}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port 4173 is occupied. Close the previous game server or set PORT to a free port.':e);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('Paper Starbound — http://127.0.0.1:'+port+'\nKeep this window open. Ctrl+C stops the server. No network or npm install needed.'));
