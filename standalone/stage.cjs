const fs=require('fs'),path=require('path');
const file=path.join(__dirname,'.stage-background.json');
let state={mode:'transparent'};
try{state=JSON.parse(fs.readFileSync(file,'utf8'))}catch{}
function publish(res){res.write('event: stage\ndata: '+JSON.stringify({mode:state.mode,rev:state.rev,hasImage:!!state.image})+'\n\n')}
function handle(q,r,host,viewers){
 if(q.url.split('?')[0]==='/stage-image'&&q.method==='GET'){
  if(!state.image){r.writeHead(404);r.end();return true}
  r.setHeader('Content-Type','image/jpeg');r.end(Buffer.from(state.image,'base64'));return true
 }
 if(q.url!=='/stage')return false;
 if(q.method==='GET'){r.setHeader('Content-Type','application/json');r.end(JSON.stringify({mode:state.mode,rev:state.rev,hasImage:!!state.image}));return true}
 if(q.method!=='POST'||q.headers.origin!=='http://'+host){r.writeHead(403);r.end();return true}
 let size=0;const chunks=[];
 q.on('data',b=>{size+=b.length;if(size<=4*1024*1024)chunks.push(b)});
 q.on('end',()=>{
  if(size>4*1024*1024){r.writeHead(413);r.end();return}
  try{
   const {mode,image}=JSON.parse(Buffer.concat(chunks));
   if(!['transparent','green','light','image'].includes(mode))throw Error();
   const next={mode,rev:Math.max(Date.now(),(state.rev||0)+1),image:state.image};
   if(mode==='image' && image===undefined && !next.image)throw Error();
   if(mode==='image' && image!==undefined){
    if(typeof image!=='string'||!image.startsWith('/9j/')||!/^[A-Za-z0-9+/=]+$/.test(image))throw Error();
    next.image=image
   }
   fs.writeFileSync(file+'.tmp',JSON.stringify(next));fs.renameSync(file+'.tmp',file);
   state=next;for(const v of viewers)publish(v);r.end(JSON.stringify({mode,rev:next.rev,hasImage:!!next.image}))
  }catch{r.writeHead(400);r.end()}
 });return true
}
module.exports={handle,publish};

