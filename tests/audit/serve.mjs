// tiny server mimicking Firebase rewrites for desk-site
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.argv[2]; const port = +process.argv[3]||8080;
const types={'.html':'text/html; charset=utf-8','.png':'image/png','.webmanifest':'application/manifest+json','.xml':'text/xml','.txt':'text/plain','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
http.createServer((q,s)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);let f=path.join(root,p);
 if(!(fs.existsSync(f)&&fs.statSync(f).isFile())){ f = /^\/[a-z0-9-]+\/quote(\/.*)?$/.test(p)? path.join(root,'quote/index.html') : path.join(root,'index.html'); }
 s.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'no-cache'}); fs.createReadStream(f).pipe(s);}).listen(port,()=>console.log('up',port));
