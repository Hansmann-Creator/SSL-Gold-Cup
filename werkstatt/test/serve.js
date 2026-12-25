const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..', process.argv[2]||'.');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]); if(u==='/')u='/index.html'; const f=path.join(root,u); if(!f.startsWith(root)||!fs.existsSync(f)){r.writeHead(404);return r.end('nf');} r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream','cache-control':'no-store'}); fs.createReadStream(f).pipe(r);}).listen(+(process.argv[3]||8765),()=>console.log('up'));
