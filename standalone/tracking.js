const neutral=()=>({x:0,y:0,z:0,eye:0,brow:0,jaw:0,gx:0,gy:0,sm:0});
let rig=neutral(),target=neutral(),seen=-Infinity,remote=null,sendTime=0,busy=false;
const clamp=(x,a=-1,b=1)=>Math.max(a,Math.min(b,x));
if(isObs)new EventSource('/events').onmessage=e=>{
 const pose=JSON.parse(e.data),now=performance.now();
 // An idle second control tab must not interleave its auto blinks with live tracking.
 if(remote?.camera&&!pose.camera&&now-seen<350)return;
 remote=pose;seen=now;
};
let previousTick=0,lastSent=-Infinity,lastReport=-Infinity;
function drive(t,auto){
 const dt=Math.max(0,t-previousTick);previousTick=t;
 if(isObs&&remote&&t-seen<600){
  ({rig,expression,joy,nod,look,shoulder,gaze,level,emotion}=remote);
  return remote;
 }
 if(t-seen>450){target=neutral();if(isObs){level=0;expression='smile'}}
 for(const k in rig){
  const tau=k==='eye'?(target.eye?25:36):k==='jaw'?12:k==='gx'||k==='gy'?105:78;
  rig[k]+=(target[k]-rig[k])*(1-Math.exp(-dt/tau));
 }
 const eye=rig.eye<.025?0:rig.eye>.94?1:rig.eye;
 const closed=t-seen<1100?eye:auto;
 const mouth=audioMouth(t,dt);
 const pose={camera:!!video.srcObject,rig,expression,joy,nod,look,shoulder,gaze,level,emotion,closed,mouth,gamepad:holding,...bodyMotion(t,dt,mouth)};
 if(!isObs&&!busy&&t-sendTime>=15){
  busy=true;sendTime=t;
  fetch('/pose',{method:'POST',body:JSON.stringify(pose)}).then(r=>{
   if(r.ok)lastSent=performance.now();
  }).catch(()=>{}).finally(()=>busy=false);
 }
 return pose;
}
const video=document.createElement('video'),cam=$('#cam'),msg=$('#tracking');video.muted=true;video.playsInline=true;
let detector,base,last,loop,lastVideo=-1;
let lastFrameAt=-Infinity;
const lightProbe=document.createElement('canvas');
lightProbe.width=16;lightProbe.height=12;
const lightCtx=lightProbe.getContext('2d',{willReadFrequently:true});
function frameHint(now){
 if(now-lastFrameAt>1200)return '等待摄像头更新画面 · 请检查 DroidCam 连接';
 lightCtx.drawImage(video,0,0,16,12);
 const rgba=lightCtx.getImageData(0,0,16,12).data;
 let bright=0;
 for(let i=0;i<rgba.length;i+=4)if(Math.max(rgba[i],rgba[i+1],rgba[i+2])>24)bright++;
 return bright<4?'输入画面接近全黑 · 请查看手机镜头和 DroidCam 预览':'已收到画面 · 请让整张脸正向入镜并靠近镜头';
}
function stopCamera(){
 cameraSelect.disabled=false;resetShoulders();resetEyes();lastVideo=-1;clearTimeout(loop);
 video.srcObject?.getTracks().forEach(t=>t.stop());video.srcObject=null;
 video.hidden=true;lastFrameAt=-Infinity;
 last=base=null;seen=-Infinity;cam.textContent='开启摄像头面捕';
 $('#detectPhone').textContent='用 iPhone 开始面捕';
 $('#motionState').textContent='面捕已停止';
 msg.textContent='摄像头关闭 · 自动待机';
}
$('#zero').onclick=()=>{if(last&&performance.now()-seen<400){base=last;bodyBase=performance.now()-bodySeen<500?bodySample:null;resetEyes();msg.textContent='已校准'}};
let worker=null,pending=false,poseTime=-Infinity,bodySeen=-Infinity,bodyBase=null,bodySample=null;
const bodyInfo=$('#bodyInfo');
function resetShoulders(){
 worker?.terminate();worker=null;pending=false;poseTime=bodySeen=-Infinity;
 bodyBase=bodySample=null;
}
function shoulderSample([a,b,leftElbow,rightElbow,leftWrist,rightWrist],time,aspect){
 const width=Math.abs(a.x-b.x);
 if(Math.min(a.visibility,b.visibility)<.65||width<.14||
    [a,b].some(p=>p.x<0||p.x>1||p.y<0||p.y>1))return;
 const angle=-Math.atan((a.y-b.y)*aspect/(a.x-b.x));
 if(Math.abs(angle)>.7)return;
 function arm(point,elbow,wrist,sign){
  if(!elbow||elbow.visibility<.6||elbow.y>1)return 0;
  const side=(elbow.x-point.x)*sign/width;
  const bent=wrist?.visibility>.6?clamp((elbow.y-wrist.y)*aspect/width,0,1):0;
  return clamp(deadZone(side,.075)*2.5+bent*.45,-.4,1);
 }
 bodySample={x:(a.x+b.x)/2,y:(a.y+b.y)*.5*aspect,width,angle,
  left:arm(a,leftElbow,leftWrist,1),right:arm(b,rightElbow,rightWrist,-1)};
 bodyBase??=bodySample;
 bodySeen=time;
}
function startShoulders(){
 resetShoulders();
 const w=worker=new Worker('/shoulders.js');
 pending=true;
 const unavailable=()=>{
  if(w!==worker)return;
  resetShoulders();
  bodyInfo.textContent='肩部追踪不可用 · 改用面部位移';
 };
 w.onerror=unavailable;
 w.onmessage=({data})=>{
  if(w!==worker)return;
  if(data.error)return unavailable();
  pending=false;
  if(data.points)shoulderSample(data.points,data.time,video.videoHeight/video.videoWidth);
 };
}
async function trackShoulders(time){
 const w=worker;
 if(!w||pending||time-poseTime<70)return;
 pending=true;poseTime=time;
 try{
  const frame=await createImageBitmap(video);
  if(w!==worker){frame.close();return}
  w.postMessage({frame,time},[frame]);
 }catch{if(w===worker)pending=false}
}
function deadZone(v,threshold){
 return Math.sign(v)*Math.max(0,Math.abs(v)-threshold);
}
function bodyInput(t){
 const tracked=t-bodySeen<500, face=t-seen<450&&base&&last;
 const label=tracked?'双肩跟随中':!video.srcObject?'待机 · 自然呼吸':!worker?'肩部追踪不可用 · 改用面部位移':face?'面部位移跟随 · 请让双肩入镜':'等待双肩入镜';
 if(bodyInfo.textContent!==label)bodyInfo.textContent=label;
 if(tracked){
  const dx=(bodyBase.x-bodySample.x)/bodyBase.width;
  const dy=(bodySample.y-bodyBase.y)/bodyBase.width;
  return {side:clamp(deadZone(dx,.022)*4),roll:clamp(deadZone(bodySample.angle-bodyBase.angle,.035)*4),
          lift:clamp(deadZone(dy,.027)*5),left:bodySample.left,right:bodySample.right};
 }
 if(face){
  const dx=(base.cx-last.cx)/base.width;
  return {side:clamp(deadZone(dx,.05)*1.45),roll:0,lift:0};
 }
 return {side:0,roll:0,lift:0};
}
// Reject isolated blink spikes. Use separate close/reopen thresholds so slight squints
// never keep switching the eyelids. A confirmed blink lasts at least 74 ms.
let shut=false,highFrames=0,holdUntil=0;
function resetEyes(){
 shut=false;highFrames=0;holdUntil=0;
}
function blinkSample(score,baseline,now){
 const rest=Math.min(.32,baseline);
 const value=(score-rest)/(1-rest);
 if(shut){
  if(value<.26&&now>=holdUntil)resetEyes();
 }else{
  highFrames=value>.47?highFrames+1:0;
  if(highFrames>=2){shut=true;holdUntil=now+74}
 }
 return shut?1:0;
}
// Positive pitch means chin down. Project the nose on the eye-line normal
// to reject head roll and camera translation, then blend with 3D rotation.
function facePitch(points,m,width,height){
 const a=points[33],b=points[263],nose=points[1];
 const dx=(b.x-a.x)*width,dy=(b.y-a.y)*height;
 const x=(nose.x-(a.x+b.x)*.5)*width,y=(nose.y-(a.y+b.y)*.5)*height;
 return {nose:(dx*y-dy*x)/Math.max(1,dx*dx+dy*dy),rotation:-Math.atan2(m[9],Math.hypot(m[8],m[10]))};
}
function calibratedPitch(current,origin){
 const nose=(current.nose-origin.nose)*6;
 const angle=(current.rotation-origin.rotation)*3.6;
 const value=angle*nose<0&&Math.abs(nose)>.14?nose:nose*.38+angle*.62;
 return clamp(deadZone(value,.045)*1.15);
}
function sample(){try{
 const start=performance.now();
 if(video.readyState>=2&&video.currentTime!==lastVideo){lastVideo=video.currentTime;const now=performance.now();lastFrameAt=now;trackShoulders(now);const out=detector.detectForVideo(video,now),m=out.facialTransformationMatrixes[0]?.data;
 if(m){const b=Object.fromEntries(out.faceBlendshapes[0].categories.map(c=>[c.categoryName,c.score]));
 const points=out.faceLandmarks[0];
 const distance=(i,j)=>Math.hypot((points[i].x-points[j].x)*video.videoWidth,(points[i].y-points[j].y)*video.videoHeight);
 const gap=distance(13,14)/Math.max(1,distance(61,291));
 if(now-seen>300)resetEyes();
 last={pitch:facePitch(points,m,video.videoWidth,video.videoHeight),cx:(points[234].x+points[454].x)*.5,width:Math.max(.1,Math.abs(points[234].x-points[454].x)),
 blink:(b.eyeBlinkLeft+b.eyeBlinkRight)*.5,x:Math.atan2(m[8],m[10]),z:Math.atan2(m[1],m[0]),gap,jaw:b.jawOpen,brow:b.browInnerUp-b.browDownLeft,gx:(b.eyeLookOutLeft-b.eyeLookInLeft+b.eyeLookInRight-b.eyeLookOutRight)*.5,gy:(b.eyeLookDownLeft-b.eyeLookUpLeft+b.eyeLookDownRight-b.eyeLookUpRight)*.5};base??=last;
 const d=k=>last[k]-base[k];
 // Inner lip separation reacts to short syllables and closes before the chin settles.
 const lips=clamp((d('gap')-.012)*3.6,0,1);
 const jaw=lips<.035?0:clamp(.76*lips+.24*clamp((d('jaw')-.015)*3,0,1),0,1);
 const eye=blinkSample(last.blink,base.blink,now);
 const freeze=eye||highFrames||rig.eye>.15;
 target={x:clamp(-d('x')*2),y:calibratedPitch(last.pitch,base.pitch),z:clamp(d('z')*2),eye,jaw,brow:clamp(d('brow')*2),gx:freeze?target.gx:clamp(deadZone(d('gx'),.045)*3),gy:freeze?target.gy:clamp(deadZone(d('gy'),.05)*3),sm:(b.mouthSmileLeft+b.mouthSmileRight)/2};seen=now;msg.textContent='面捕中 · 本机处理'}else msg.textContent='未检测到脸 · 自动待机'}
 // Background tabs may not receive animation frames. Send from the camera
 // loop in that case, without doing a second full canvas render.
 const tick=performance.now();
 if(tick-previousTick>55){updateAction(tick);drive(tick,0)}
 if(tick-lastReport>250){
  lastReport=tick;
  const link=tick-lastSent<900?'动作传输正常':'等待本机服务';
  $('#motionState').textContent=tick-seen<450?
   link+' · 转头 '+Math.round(rig.x*100)+' · 张嘴 '+Math.round(rig.jaw*100)+'%':
   frameHint(tick);
 }
 loop=setTimeout(sample,Math.max(4,33-(performance.now()-start)))
 }catch(e){stopCamera();msg.textContent=e.message}}
async function loadTracker(){const {FilesetResolver,FaceLandmarker}=await import('./package/vision_bundle.mjs');return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks('/package/wasm'),{baseOptions:{modelAssetPath:'/face.task'},runningMode:'VIDEO',outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true})}

const cameraSelect=$('#cameraSelect'),micSelect=$('#micSelect');
function phoneDevice(list){
 const matches=list.filter(d=>/droidcam/i.test(d.label));
 return matches.find(d=>!['default','communications'].includes(d.deviceId))||matches[0];
}
let inputVersion=0;
async function inputs(preferPhone=false){
 if(isObs)return;
 const version=++inputVersion;
 const devices=await navigator.mediaDevices?.enumerateDevices().catch(()=>[])||[];
 if(version!==inputVersion)return;
 const summary=[];
 for(const [select,kind,name] of [[cameraSelect,'videoinput','摄像头'],[micSelect,'audioinput','麦克风']]){
  const list=devices.filter(d=>d.kind===kind&&d.deviceId);
  const phone=phoneDevice(list);
  if(preferPhone===true&&phone&&!select.disabled)localStorage.setItem(select.id,phone.deviceId);
  const current=select.disabled?select.value:localStorage.getItem(select.id);
  select.replaceChildren(new Option('系统默认'+name,''));
  list.forEach((d,i)=>select.add(new Option(d.label||name+' '+(i+1),d.deviceId)));
  select.value=list.some(d=>d.deviceId===current)||current===''?current:(phone?.deviceId||'');
  summary.push(phone?'DroidCam '+name+'已识别':name+(list.some(d=>d.label)?'未找到 DroidCam':'待授权'));
  select.onchange=()=>localStorage.setItem(select.id,select.value);
 }
 $('#deviceStatus').textContent=summary.join(' · ');
}
if(!isObs){
 cameraSelect.closest('label').before($('#phonePanel').content.cloneNode(true));
 video.hidden=true;
 video.setAttribute('aria-label','当前面捕输入预览');
 video.style.cssText='width:100%;max-height:168px;object-fit:contain;background:#111;transform:scaleX(-1)';
 $('#motionState').after(video);
 const detect=$('#detectPhone'),status=$('#deviceStatus');
 detect.onclick=async()=>{
  if(video.srcObject)return stopCamera();
  if(cam.disabled)return;
  detect.disabled=cam.disabled=$('#mic').disabled=true;
  const errors=[];
  try{
   status.textContent='请允许摄像头和麦克风权限，检测后会立即释放设备。';
   for(const [type,kind,name] of [['video','videoinput','摄像头']]){
    try{
     const devices=await navigator.mediaDevices.enumerateDevices();
     if(phoneDevice(devices.filter(d=>d.kind===kind)))continue;
     const probe=await navigator.mediaDevices.getUserMedia({[type]:true});
     probe.getTracks().forEach(t=>t.stop());
    }catch(e){errors.push(name+(e.name==='NotAllowedError'?'权限被拒绝，请在地址栏网站设置中允许':'不可用，请用 Edge 打开控制台重试'))}
   }
   await inputs(true);
   if(errors.length)status.textContent+='。'+errors.join('；');
   else if(/droidcam/i.test(cameraSelect.selectedOptions[0]?.text||'')){
    await startCamera();
   }else status.textContent='未发现 DroidCam Video，请检查客户端后重新检测。';
  }finally{detect.disabled=cam.disabled=$('#mic').disabled=false}
 };
 inputs();
 navigator.mediaDevices?.addEventListener('devicechange',inputs);
}
async function capture(type,select){
 const open=id=>navigator.mediaDevices.getUserMedia({[type]:{...(type==='video'?{width:640,height:480}:{}),...(id?{deviceId:{exact:id}}:{})}});
 const id=select.value;
 let media=await open(id);
 try{
  await inputs();
  if(!id&&select.value&&media.getTracks()[0].getSettings().deviceId!==select.value){
   media.getTracks().forEach(t=>t.stop());
   media=await open(select.value);
  }
  select.disabled=true;
  return media;
 }catch(e){media.getTracks().forEach(t=>t.stop());throw e}
}
async function startCamera(){
 cam.disabled=true;msg.textContent='加载面捕模型…';
 try{
  detector??=await loadTracker();
  video.srcObject=await capture('video',cameraSelect);
  video.hidden=false;
  video.srcObject.getVideoTracks()[0].onended=stopCamera;
  await video.play();startShoulders();cam.textContent='关闭摄像头';
  $('#detectPhone').textContent='停止面捕';
  sample();
 }catch(e){stopCamera();msg.textContent='面捕开启失败：'+e.message}
 finally{cam.disabled=false}
}
cam.onclick=()=>video.srcObject?stopCamera():startCamera();
