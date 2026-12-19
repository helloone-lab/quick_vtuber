// Run shoulder detection away from the animation and lip tracking thread.
async function start(){
 const {FilesetResolver,PoseLandmarker}=await import('/package/vision_bundle.mjs');
 const wasm=await FilesetResolver.forVisionTasks(location.origin+'/package/wasm');
 const detector=await PoseLandmarker.createFromOptions(wasm,{
  baseOptions:{modelAssetPath:location.origin+'/package/pose-lite.task'},
  runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:false
 });
 self.onmessage=({data:{frame,time}})=>{
  try{
   const points=detector.detectForVideo(frame,time).landmarks[0];
   // Shoulder, elbow and wrist pairs. The video frame stays in this worker.
   self.postMessage({time,points:points?points.slice(11,17):null});
  }catch(e){self.postMessage({error:e.message})}
  finally{frame.close()}
 };
 self.postMessage({ready:true});
}
start().catch(e=>self.postMessage({error:e.message}));
