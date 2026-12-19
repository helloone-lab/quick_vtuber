const $=s=>document.querySelector(s),display=$('canvas').getContext('2d');
const frame=document.createElement('canvas');frame.width=1024;frame.height=1536;
const ctx=frame.getContext('2d');
let expression="smile",emotion=0;
let action=null,nod=0,look=0,joy=0,shoulder=0,gaze=0,lastMotionTime=0;
const actionNames={shake:'轻摇头',bow:'低头致意',up:'抬头',nod:'轻点头',look:'左右看',happy:'浅笑'};
function showAction(name){
 document.querySelectorAll('[data-action]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.action===name)));
 $('#action-status').textContent=name?'正在播放：'+actionNames[name]:'动作结束 · 已回到待机';
}
function triggerAction(name){
 if(!actionNames[name])return;
 action={name,start:performance.now()};showAction(name);
}

function updateAction(t){
 const dt=Math.min(.05,Math.max(0,(t-lastMotionTime)/1000));lastMotionTime=t;
 let targetNod=0,targetLook=0,targetJoy=0;
 if(action){
  const u=Math.max(0,(t-action.start)/2400);
  if(u>=1){action=null;showAction(null);}
  else{
   const envelope=Math.sin(Math.PI*u)**2;
   if(action.name==='nod')targetNod=(.22-.75*Math.cos(u*Math.PI*6))*12*envelope;
   if(action.name==='up')targetNod=-12*envelope;
   if(action.name==='shake')targetLook=Math.sin(u*Math.PI*4)*8*envelope;
   if(action.name==='bow')targetNod=12*envelope;
   if(action.name==='look')targetLook=Math.sin(u*Math.PI*2)*10*envelope;
   if(action.name==='happy')targetJoy=envelope;
  }
 }
 emotion+=((expression==='smile'?0:1)-emotion)*(1-Math.exp(-dt*5));
 const blend=1-Math.exp(-dt*9);
 nod+=(targetNod-nod)*blend;look+=(targetLook-look)*blend;joy+=(targetJoy-joy)*blend;
 shoulder+=(look*.24-shoulder)*(1-Math.exp(-dt*3));
 gaze+=(targetLook*.28-gaze)*(1-Math.exp(-dt*16));
}
// Render a single surface: no triangle seams or bent neck warp.
function presentFrame(){display.clearRect(0,0,1024,1536);display.drawImage(frame,0,0)}
let layers=[],speaking=false,analyser,stream,audio,buffer,level=0;
const isObs=new URLSearchParams(location.search).has('obs');
if(new URLSearchParams(location.search).has('obs'))document.body.classList.add('clean');
let utterance, anchor=0, syllableMs=205, boundaryIndex=0, boundaryTime=0;
function onBoundary(event){
 const now=performance.now(), index=event.charIndex;
 if(index<boundaryIndex)return;
 const steps=index-boundaryIndex;
 if(steps>0){
  const measured=(now-boundaryTime)/steps;
  if(measured>=95&&measured<=400)syllableMs=.45*syllableMs+.55*measured;
 }
 boundaryIndex=index;boundaryTime=now;
 anchor=now;
}
function audioMouth(t,dt){
 let volume=0;
 if(analyser){
  analyser.getFloatTimeDomainData(buffer);
  let sum=0;
  for(const x of buffer)sum+=x*x;
  const rms=Math.sqrt(sum/buffer.length);
  volume=clamp((rms-.009)*Number($('#gain').value)*1.85,0,1);
 }
 level+=(volume-level)*(1-Math.exp(-dt/(volume>level?9:30)));
 if(speaking&&!speechSynthesis.paused){
  // Some browser voices only report sentence boundaries. Estimate intervening syllables.
  const elapsed=Math.max(0,t-anchor)/syllableMs;
  const n=Math.floor(elapsed),phase=elapsed-n;
  const ch=utterance.text[boundaryIndex+n];
  if(ch&&/[，。！？、,.!?；]/.test(ch))return 0;
  const peak=[.86,.64,.93,.7,.78][(boundaryIndex+n)%5];
  return peak*Math.sin(Math.PI*Math.min(1,phase/0.87))**.85;
 }
 return Math.max(rig.jaw,level);
}
function stopSpeech(){
 utterance=null;speaking=false;$('#caption').textContent='';
 if('speechSynthesis' in window)speechSynthesis.cancel();
}
$('#speak').onclick=()=>{
 if(!('speechSynthesis'in window))return $('#status').textContent='浏览器不支持朗读';
 stopSpeech();
 const u=new SpeechSynthesisUtterance($('#script').value.trim());
 utterance=u;u.lang='zh-CN';u.rate=.95;
 u.voice=speechSynthesis.getVoices().find(v=>v.lang.startsWith('zh'))||null;
 u.onstart=()=>{
  if(u!==utterance)return;
  speaking=true;$('#caption').textContent=u.text;
  boundaryIndex=0;anchor=boundaryTime=performance.now();syllableMs=205;
 };
 u.onboundary=e=>{if(u===utterance)onBoundary(e)};
 u.onend=u.onerror=()=>{if(u===utterance){speaking=false;utterance=null;$('#caption').textContent=''}};
 speechSynthesis.speak(u);
};
$('#stop').onclick=stopSpeech;
let holding=false;
let lean=0,talk=0,slide=0,rise=0;
let leftSleeve=0,rightSleeve=0,clothLag=0;
const sway=$('#sway');
function showSway(){$('#swayValue').textContent=sway.value+'%'}
sway.value=localStorage.getItem('xc-sway')??135;
showSway();
sway.oninput=()=>{showSway();localStorage.setItem('xc-sway',sway.value)};
$('#copy').onclick=async()=>{
 const url=new URL('?obs=1',location.href).href;
 try{await navigator.clipboard.writeText(url);$('#copy').textContent='已复制透明画面地址'}
 catch{$('#copy').textContent=url}
};
function bodyMotion(t,dt,mouth){
 const strength=Number(sway.value)/100;
 const {side,roll,lift,left=0,right=0}=bodyInput(t);
 // Mirror lateral travel around the hips and let the shoulders settle smoothly.
 const k=1-Math.exp(-dt/145);
 lean+=(clamp((side*.061+roll*.052+shoulder*.01)*strength,-.092,.092)-lean)*k;
 slide+=(clamp(side*13*strength,-19,19)-slide)*k;
 rise+=(clamp(lift*22*strength,-28,28)-rise)*k;
 talk+=(mouth-talk)*(1-Math.exp(-dt/230));
 // Slightly shorter inhale, slower release. No idle lateral oscillation.
 const phase=t/710+.12*Math.sin(t/2870);
 const breath=.011*Math.sin(phase-.18*Math.cos(phase))+talk*.003;
 // Upper-arm tracking when visible, plus delayed fabric motion when cropped.
 clothLag+=(lean-clothLag)*(1-Math.exp(-dt/320));
 const swing=clamp((lean-clothLag)*.6+look*.002,-.036,.036);
 const drape=breath*.48+talk*.009+Math.abs(nod)*.0009;
 const ease=1-Math.exp(-dt/135);
 leftSleeve+=(clamp(drape+swing+left*.064,-.036,.072)-leftSleeve)*ease;
 rightSleeve+=(clamp(drape-swing+right*.064,-.036,.072)-rightSleeve)*ease;
 return {tilt:lean,shift:slide,bob:rise,breath,leftSleeve,rightSleeve};
}
// Draw the actual lashes and whites at full opacity. Move the lid over the iris
// instead of fading all three layers independently and showing skin through the eye.
async function stopMic(){
 stream?.getTracks().forEach(t=>t.stop());stream=null;analyser=null;level=0;
 micSelect.disabled=false;$('#mic').textContent='启用麦克风口型';
 $('#status').textContent='口型麦克风已关闭';
 const old=audio;audio=null;await old?.close();
}
$('#mic').onclick=async()=>{
 if(stream)return stopMic();
 $('#mic').disabled=true;
 try{
  stream=await capture('audio',micSelect);
  stream.getAudioTracks()[0].onended=stopMic;
  audio=new AudioContext();await audio.resume();
  analyser=audio.createAnalyser();analyser.fftSize=512;
  buffer=new Float32Array(analyser.fftSize);
  audio.createMediaStreamSource(stream).connect(analyser);
  $('#mic').textContent='关闭麦克风';$('#status').textContent='口型麦克风已开启 · 直播人声由 OBS 单独采集';
 }catch(e){await stopMic();$('#status').textContent='麦克风无法开启：'+e.message}
 finally{$('#mic').disabled=false}
};
$('#bg').onchange=e=>$('section').style.background=e.target.value||'';$('#clean').onclick=()=>window.open('?obs=1','_blank');initAvatar().catch(e=>$("#status").textContent=e.message);

document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>triggerAction(b.dataset.action));

document.querySelectorAll('[data-expression]').forEach(b=>b.onclick=()=>{expression=b.dataset.expression;document.querySelectorAll('[data-expression]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
