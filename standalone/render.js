const headRoles=new Set(['head','portrait','fringe','eye-open','eye-half','eye-closed','iris','brow','cheek','mouth-open','mouth-small','mouth-rest']);
// The two jacket sprites have slightly different collar centres. Fit the skin
// inside each opening before drawing the moving head over it.
function fitCollar(img,mode){
 const surface=document.createElement('canvas');
 surface.width=img.width;surface.height=img.height;
 const g=surface.getContext('2d');
 g.drawImage(img,0,0);
 g.translate(mode==='pad'?3:0,0);
 g.beginPath();
 g.moveTo(215,1);g.lineTo(297,1);
 g.bezierCurveTo(289,23,288,43,299,55);
 g.bezierCurveTo(291,63,271,71,258,74.5);
 g.bezierCurveTo(244,70,225,65,216,56);
 g.bezierCurveTo(224,43,224,20,215,1);
 g.closePath();
 g.fillStyle='#d6a57e';g.fill();
 g.strokeStyle='#513b31';g.lineWidth=1.3;g.stroke();
 g.clip();
 g.fillStyle='#b78a69';
 g.beginPath();g.moveTo(210,0);g.lineTo(302,0);g.lineTo(295,29);
 g.quadraticCurveTo(268,48,246,52);g.lineTo(215,38);g.fill();
 return surface;
}
async function initAvatar(){
 const {name,width,height,parts}=window.AVATAR;
 document.title=name+' · 主播台';document.querySelector('h1').textContent=name;
 frame.width=display.canvas.width=width;frame.height=display.canvas.height=height;
 layers=await Promise.all(parts.map(async p=>{
  const img=new Image();img.src=p.src;await img.decode();
  if(!p.rect&&(img.width!==width||img.height!==height))throw Error('素材画布尺寸不同：'+p.src);
  if(window.AVATAR.detectiveCollar&&p.role==='body'&&p.mode){
   const [x,y,w,h]=p.rect,drop=26/height;
   return {...p,img:fitCollar(img,p.mode),rect:[x,y+drop,w,h-drop]};
  }
  return {...p,img};
 }));
 const hasPad=parts.some(p=>p.mode==='pad');
 for(const button of document.querySelectorAll('[data-mode]')){
  button.disabled=button.dataset.mode==='pad'&&!hasPad;
  button.onclick=()=>{holding=button.dataset.mode==='pad';
   document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  };
 }
 for(const b of document.querySelectorAll('[data-expression]')){
  b.disabled=b.dataset.expression!=='smile'&&!parts.some(p=>p.expression===b.dataset.expression);
 }
 $('#status').textContent='角色已就绪';requestAnimationFrame(renderAvatar);
}
// A slot may have an expression-specific replacement. Keep unspecified layers
// (including the blink and mouth sets) available across all expressions.
function activeParts(p){
 const mode=p.gamepad?'pad':'normal';
 const pool=layers.filter(a=>(!a.mode||a.mode===mode)&&(!a.expression||a.expression===p.expression));
 const priority=a=>(a.expression?2:0)+(a.mode?1:0);
 return pool.filter(a=>!a.slot||!pool.some(b=>b.slot===a.slot&&priority(b)>priority(a)));
}
let nextBlink=2400;
function renderAvatar(t){
 updateAction(t);
 if(t>nextBlink+210)nextBlink=t+2800+Math.random()*1700;
 const p=drive(t,Math.sin(Math.PI*clamp((t-nextBlink)/210,0,1)));
 const w=frame.width,h=frame.height,parts=activeParts(p);
 const roles=new Set(parts.map(a=>a.role));
 const mouth=p.mouth<.09?'mouth-rest':p.mouth<.46&&roles.has('mouth-small')?'mouth-small':'mouth-open';
 const eyelid=p.closed>.78?'eye-closed':p.closed>.32&&roles.has('eye-half')?'eye-half':'eye-open';
 ctx.clearRect(0,0,w,h);ctx.save();
 ctx.translate(w*.5+p.shift*w/1024,h*.86+p.bob*h/1536);
 ctx.rotate(p.tilt);ctx.scale(.94,.94+p.breath);ctx.translate(-w*.5,-h*.86);
 for(const part of parts){
  const {role,img}=part;
  if(role.startsWith('mouth-')&&role!==mouth||role.startsWith('eye-')&&role!==eyelid||role==='iris'&&eyelid!=='eye-open')continue;
  ctx.save();const [x,y]=part.pivot||[.5,.42];
  ctx.translate(w*x,h*y);
  if(headRoles.has(role)){
   ctx.translate(w*(rig.x*.012+look*.00065),h*(rig.y*.012+nod*.00055));
   ctx.rotate(rig.z*.08+look*.002);
  }
  if(role==='iris')ctx.translate(w*(rig.gx*.002+gaze*.001),h*rig.gy*.0015);
  if(role==='brow')ctx.translate(0,-h*(rig.brow*.003+joy*.0015));
  if(role==='mouth-rest')ctx.scale(1+.035*Math.max(joy,rig.sm),1);
  if(role==='sleeve-left')ctx.rotate(p.leftSleeve||0);
  if(role==='sleeve-right')ctx.rotate(-(p.rightSleeve||0));
  const [rx,ry,rw,rh]=part.rect||[0,0,1,1];
  if(role==='body'&&part.mode){
   // Sleeve movement increases below the shoulder; the collar remains attached.
   const left=p.leftSleeve||0,right=p.rightSleeve||0;
   const stripes=24;
   for(let i=0;i<stripes;i++){
    const t=i/stripes,y0=Math.floor(t*img.height),y1=Math.floor((i+1)/stripes*img.height);
    const swell=Math.sin(t*Math.PI)*t;
    const dxL=-left*w*.28*swell,dxR=right*w*.28*swell;
    ctx.drawImage(img,0,y0,img.width,y1-y0,(rx-x)*w+dxL,(ry-y)*h+y0/img.height*rh*h,rw*w+dxR-dxL,(y1-y0)/img.height*rh*h+.36);
   }
  }else{ctx.drawImage(img,(rx-x)*w,(ry-y)*h,rw*w,rh*h)}
  ctx.restore();
 }
 ctx.restore();display.clearRect(0,0,w,h);display.drawImage(frame,0,0);
 requestAnimationFrame(renderAvatar);
}
