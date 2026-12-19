const http=require('http'),fs=require('fs'),path=require('path');
const stage=require('./stage.cjs');
const viewers=new Set(), port=Number(process.env.PORT||18765),host='127.0.0.1:'+port;
http.createServer((q,r)=>{
 const fail=()=>{r.writeHead(404);r.end()}; if(q.headers.host!==host)return fail();
 r.setHeader('Cache-Control','no-store');
 if(stage.handle(q,r,host,viewers))return;
 if(q.url==='/events'){
 r.writeHead(200,{'Content-Type':'text/event-stream'});r.write(': ready\n\n');viewers.add(r);stage.publish(r);r.on('close',()=>viewers.delete(r));return}
 if(q.url==='/pose'&&q.method==='POST'&&q.headers.origin==='http://'+host){let s='';q.on('data',b=>{s+=b;if(s.length>2048)q.destroy()});q.on('end',()=>{try{const line='data: '+JSON.stringify(JSON.parse(s))+'\n\n';for(const v of viewers)if(!v.writableNeedDrain)v.write(line);r.end()}catch{fail()}});return}
 let p;try{p=decodeURIComponent(q.url.split('?')[0].slice(1))||'index.html'}catch{return fail()}
 if(!/^(stage\.js|studio\.css|index\.html|avatar\.js|render\.js|app\.js|tracking\.js|shoulders\.js|face\.task|package\/pose-lite\.task|package\/vision_bundle\.mjs|package\/wasm\/\w+\.(js|wasm)|assets-rebuilt\/[^/\\:]+\.png)$/.test(p))return fail();
 r.setHeader('Content-Type',({css:'text/css',html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',wasm:'application/wasm',png:'image/png'})[path.extname(p).slice(1)]||'application/octet-stream');fs.createReadStream(path.join(__dirname,p)).on('error',fail).pipe(r)
}).listen(port,'127.0.0.1',()=>console.log('http://'+host));
