// One loopback origin for Creator web-desktop, the Colyseus API and its websocket.
import {createServer,request} from 'node:http';
import {connect} from 'node:net';
import {createReadStream,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname,resolve,sep} from 'node:path';
import {createGzip} from 'node:zlib';

const root=fileURLToPath(new URL('../cocos/build/web-desktop/',import.meta.url));
const local='127.0.0.1',api=2667;
const hosts=new Set(['league-dev.starci.org','127.0.0.1:7459','localhost:7459']);
const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.ico':'image/x-icon','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer((req,res)=>{
 if(!hosts.has(req.headers.host))return res.writeHead(403).end();
 let path;
 try{path=decodeURIComponent(req.url.split('?')[0])}catch{return res.writeHead(400).end()}
 if(/^\/(?:matchmake\/|decks(?:\/back)?$|profile\/avatar$|health$)/.test(path)){
   const upstream=request({hostname:local,port:api,path:req.url,headers:req.headers,method:req.method},reply=>{
     res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
   });
   upstream.on('error',()=>res.writeHead(502).end());
   req.pipe(upstream);return;
 }
 if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
 if(path.startsWith('/ux-v4/'))return res.writeHead(302,{location:'/?vfx&hero=sangrath&variant=sangrath-a'}).end();
 if(path==='/')path='/index.html';
 if(!/^\/(?:assets\/|src\/|cocos-js\/|index\.html$|(?:index|application)(?:\.[\da-f]+)?\.js$|style(?:\.[\da-f]+)?\.css$|favicon\.ico$)/i.test(path)||/[\\:\0]/.test(path)||path.includes('..'))return res.writeHead(404).end();
 const file=resolve(root,'.'+path);
 if(!file.startsWith(resolve(root)+sep)||!statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end();
 const ext=extname(file),zip=/\bgzip\b/.test(req.headers['accept-encoding']??'')&&['.js','.css','.json','.html'].includes(ext);
 const headers={'content-type':mime[ext]??'application/octet-stream','cache-control':'no-store','vary':'Accept-Encoding'};
 if(zip)headers['content-encoding']='gzip';
 res.writeHead(200,headers);
 if(req.method==='HEAD')return res.end();
 const stream=createReadStream(file).on('error',()=>res.destroy());
 if(zip)stream.pipe(createGzip({level:3})).pipe(res);
 else stream.pipe(res);
});
server.on('upgrade',(req,socket,head)=>{
 if(!hosts.has(req.headers.host)||req.headers.upgrade?.toLowerCase()!=='websocket')return socket.destroy();
 const upstream=connect(api,local,()=>{
   upstream.write('GET '+req.url+' HTTP/1.1\r\n');
   for(let i=0;i<req.rawHeaders.length;i+=2)upstream.write(req.rawHeaders[i]+': '+req.rawHeaders[i+1]+'\r\n');
   upstream.write('\r\n');if(head.length)upstream.write(head);
   socket.pipe(upstream).pipe(socket);
 });
 socket.on('error',()=>upstream.destroy());upstream.on('error',()=>socket.destroy());
 socket.on('close',()=>upstream.destroy());upstream.on('close',()=>socket.destroy());
});
server.listen(7459,local,()=>console.log('Creator dev on http://127.0.0.1:7459'));
