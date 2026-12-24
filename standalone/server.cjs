const http=require('http'),fs=require('fs'),path=require('path');
const stage=require('./stage.cjs');
const viewers=new Set(), port=Number(process.env.PORT||18767),host='127.0.0.1:'+port;
const chosen=process.argv[2] || path.join(__dirname,'character');
const imported=fs.existsSync(path.join(chosen,'avatar.js'));
const artRoot=imported?chosen:__dirname;
const raw=fs.readFileSync(path.join(artRoot,'avatar.js'),'utf8').trim();
const config=JSON.parse(raw.replace(/^window\.AVATAR\s*=\s*/, '').replace(/;$/, ''));
config.detectiveCollar=!imported;
if(!Array.isArray(config.parts)||!config.parts.length)throw Error('角色缺少图层');
for(const part of config.parts){
 if(!/^assets-rebuilt\/[a-z0-9_-]+\.png$/i.test(part.src)||!fs.existsSync(path.join(artRoot,part.src)))throw Error('无法读取角色图片 '+part.src);
}
http.createServer((q,r)=>{
 const fail=()=>{r.writeHead(404);r.end()}; if(q.headers.host!==host)return fail();
 r.setHeader('Cache-Control','no-store');
 if(q.url.split('?')[0]==='/avatar.js'){
 r.setHeader('Content-Type','text/javascript');r.end('window.AVATAR='+JSON.stringify(config)+';');return;
 }
 if(stage.handle(q,r,host,viewers))return;
 if(q.url==='/events'){
 r.writeHead(200,{'Content-Type':'text/event-stream'});r.write(': ready\n\n');viewers.add(r);stage.publish(r);r.on('close',()=>viewers.delete(r));return}
 if(q.url==='/pose'&&q.method==='POST'&&q.headers.origin==='http://'+host){let s='';q.on('data',b=>{s+=b;if(s.length>2048)q.destroy()});q.on('end',()=>{try{const line='data: '+JSON.stringify(JSON.parse(s))+'\n\n';for(const v of viewers)if(!v.writableNeedDrain)v.write(line);r.end()}catch{fail()}});return}
 let p;try{p=decodeURIComponent(q.url.split('?')[0].slice(1))||'index.html'}catch{return fail()}
 if(!/^(stage\.js|studio\.css|index\.html|avatar\.js|render\.js|app\.js|tracking\.js|shoulders\.js|face\.task|package\/pose-lite\.task|package\/vision_bundle\.mjs|package\/wasm\/\w+\.(js|wasm)|assets-rebuilt\/[^/\\:]+\.png)$/.test(p))return fail();
 r.setHeader('Content-Type',({css:'text/css',html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',wasm:'application/wasm',png:'image/png'})[path.extname(p).slice(1)]||'application/octet-stream');fs.createReadStream(path.join(p.startsWith('assets-rebuilt/')?artRoot:__dirname,p)).on('error',fail).pipe(r)
}).listen(port,'127.0.0.1',()=>{
 console.log('http://'+host);
 if(process.env.OPEN_STUDIO==='1'){
 const cp=require('child_process');
 if(process.platform==='win32')cp.spawn('rundll32.exe',['url.dll,FileProtocolHandler','http://'+host]);
 else cp.spawn('open',['http://'+host]);
 }
});

