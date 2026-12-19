const headRoles=new Set(['head','portrait','fringe','eye-open','eye-half','eye-closed','iris','brow','cheek','mouth-open','mouth-small','mouth-rest']);
async function initAvatar(){
 const {name,width,height,parts}=window.AVATAR;
 document.title=name+' · 主播台';document.querySelector('header').hidden=true;
 frame.width=display.canvas.width=width;frame.height=display.canvas.height=height;
 layers=await Promise.all(parts.map(async p=>{
  const img=new Image();img.src=p.src;await img.decode();
  if(!p.rect&&(img.width!==width||img.height!==height))throw Error('素材画布尺寸不同：'+p.src);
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
 if(!isObs && demoStart!==null){
  const elapsed=t-demoStart;
  if(elapsed>=6000){demoStart=null;$('#demoNote').textContent='预览结束';}
  else {
   p.closed=elapsed>900 && elapsed<1150 ? 1 : 0;
   p.mouth=elapsed>1700 && elapsed<3500 ? Math.abs(Math.sin(elapsed/120)) : 0;
   $('#demoNote').textContent=elapsed<1500?'微笑与眨眼':elapsed<3500?'说话口型':'左右看';
   if(elapsed>=3500 && !demoLook){triggerAction('look');demoLook=true;}
  }
 }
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
  ctx.drawImage(img,(rx-x)*w,(ry-y)*h,rw*w,rh*h);ctx.restore();
 }
 ctx.restore();display.clearRect(0,0,w,h);display.drawImage(frame,0,0);
 requestAnimationFrame(renderAvatar);
}

let demoStart=null, demoLook=false;
window.addEventListener('DOMContentLoaded',()=>{
$('#demo').onclick=()=>{
 if(!layers.length){$('#demoNote').textContent='正在加载角色，请稍后预览';return;}
 demoStart=performance.now();demoLook=false;
};
$('#revisionCopy').onclick=async()=>{
 const field=$('#revisionText');
 field.value='请只调整「'+window.AVATAR.name+'」的'+$('#revision').value+'。我的具体要求是：____。保留当前版本，在副本中修改，用相同动作展示修改前后效果，并给我两个预览。';
 field.hidden=false;field.select();
 try{await navigator.clipboard.writeText(field.value);$('#revisionCopy').textContent='已复制，请补充具体要求';}
 catch{$('#revisionCopy').textContent='请选择并复制下方文字';}
};
$('#readiness').onclick=async()=>{
 const camera=video.readyState>=2 && !!video.srcObject?.active;
 const checks=[camera?'摄像头已有画面':'请先开启面捕摄像头',
 camera && performance.now()-seen<1100?'已检测到脸':'请正视摄像头，确认脸部在画面内'];
 let peak=0;
 for(let i=0;i<12;i++){
  peak=Math.max(peak,level);
  await new Promise(resolve=>setTimeout(resolve,80));
 }
 checks.push(!stream?'请开启口型麦克风':peak>.03?'麦克风检测到声音':'请说一句话，再次自检');
 try{
  const res=await fetch('?obs=1');
  if(!res.ok || !(await res.text()).includes('id="clean"'))throw Error();
  checks.push('OBS 输出页可访问 · '+new URL('?obs=1',location.href).href);
 }catch{checks.push('输出页无法访问，请检查本机服务');}
 $('#checks').textContent=checks.join('\n');
};
});