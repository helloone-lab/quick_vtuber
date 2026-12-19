(()=>{
 const section=document.querySelector('main>section'),select=document.querySelector('#bg'),upload=document.querySelector('#stageFile'),feedback=document.querySelector('#stageFeedback');
 let latest=0;
 function apply(s){
  if((s.rev||0)<latest)return;latest=s.rev||0;
  select.querySelector('option[value="image"]').disabled=!s.hasImage;
  select.value=s.mode;
  section.style.background=s.mode==='image'?'center / cover no-repeat url("/stage-image?v='+latest+'")':({green:'#00ff00',light:'#eee9f5'})[s.mode]||'';
 }
 fetch('/stage').then(r=>{if(!r.ok)throw Error();return r.json()}).then(apply).catch(()=>{feedback.textContent='背景服务未就绪，请重新启动直播间。'});
 const updates=new EventSource('/events');
 updates.addEventListener('stage',e=>apply(JSON.parse(e.data)));
 async function save(mode,image){
  const res=await fetch('/stage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode,image})});
  if(!res.ok)throw Error('保存失败，请检查本机服务');
  apply(await res.json());feedback.textContent='背景已保存，OBS 已同步';
 }
 async function change(fn){
  select.disabled=upload.disabled=true;
  try{await fn()}catch(e){feedback.textContent=e.message;await fetch('/stage').then(r=>r.json()).then(apply).catch(()=>{})}
  finally{select.disabled=upload.disabled=false;upload.value=''}
 }
 select.onchange=()=>change(()=>save(select.value));
 upload.onchange=()=>change(async()=>{
  const f=upload.files[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>20*1024*1024)throw Error('请选择 20 MB 以内的 JPG、PNG 或 WebP 图片');
  const bitmap=await createImageBitmap(f),factor=Math.min(1,1920/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));
  const g=canvas.getContext('2d');g.fillStyle='#202638';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
  await save('image',canvas.toDataURL('image/jpeg',.84).split(',')[1])
 });
})();
