// Finds the face in each photo, on this computer. First of two steps to a face for the mannequin:
//   node test/face.mjs assets/sophie/found.json straight-on.png other.png ...
//   python3 test/face.py assets/sophie/found.json assets/sophie/your-face.json
// The first photo should be sharp, straight on, mouth closed: it gives the skin, eyes and lips. The rest only give the shape.
// Photos and results stay in assets/, which git ignores. Needs Playwright.
import { chromium } from 'playwright'; import fs from 'fs';
const [out,...files]=process.argv.slice(2); if(files.length<1){ console.log('node test/face.mjs out.json photo...'); process.exit(1); }
const br=await chromium.launch(), pg=await br.newPage(); pg.on('pageerror',e=>console.log('ERR',e.message));
await pg.route('http://face.localhost/',r=>r.fulfill({contentType:'text/html',body:'<!DOCTYPE html>'})); await pg.goto('http://face.localhost/');
await pg.evaluate(async()=>{
  const lib='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'; const v=await import(lib+'/vision_bundle.mjs'), fs=await v.FilesetResolver.forVisionTasks(lib+'/wasm');
  window.F=await v.FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:'CPU'},runningMode:'IMAGE',numFaces:3,outputFaceBlendshapes:true,outputFacialTransformationMatrixes:true});
  const T=v.FaceLandmarker.FACE_LANDMARKS_TESSELATION; window.TRI=T.map(e=>e.start); });
const res={photos:[]};
for(const f of files){
  const url='data:image/'+(/png$/i.test(f)?'png':'jpeg')+';base64,'+fs.readFileSync(f).toString('base64');
  const r=await pg.evaluate(async url=>{
    const im=new Image(); im.src=url; await im.decode();
    const run=(x,y,w,h,out)=>{ const c=document.createElement('canvas'); c.width=out; c.height=Math.round(out*h/w); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(im,x,y,w,h,0,0,c.width,c.height); const r=F.detect(c); return r.faceLandmarks.map((L,i)=>({p:L.map(q=>[x+q.x*w,y+q.y*h,q.z*w]),b:Object.fromEntries(r.faceBlendshapes[i].categories.map(k=>[k.categoryName,k.score])),m:r.facialTransformationMatrixes[i].data})); };
    const W=im.width,H=im.height, wide=f=>Math.max(...f.p.map(q=>q[0]))-Math.min(...f.p.map(q=>q[0]));
    let fs=run(0,0,W,H,1024); if(!fs.length) for(const y of [0,.12,.25]){ fs=run(W*.1,H*y,W*.8,W*.8,1024); if(fs.length) break; }
    if(!fs.length) return null;
    let f=fs.sort((a,b)=>wide(b)-wide(a))[0]; const xs=f.p.map(q=>q[0]), ys=f.p.map(q=>q[1]), cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2, s=Math.max(...ys)-Math.min(...ys);
    const again=run(cx-s,cy-s,2*s,2*s,1024); if(again.length) f=again.sort((a,b)=>wide(b)-wide(a))[0];
    return f; },url);
  if(!r){ console.log(f,'no face'); continue; }
  res.photos.push({file:f,...r}); const m=r.m, yaw=Math.asin(Math.max(-1,Math.min(1,m[8])))*57.3, pitch=Math.atan2(-m[9],m[10])*57.3, roll=Math.atan2(m[1],m[0])*57.3, w=Math.max(...r.p.map(q=>q[0]))-Math.min(...r.p.map(q=>q[0])), b=r.b;
  console.log(f.split('/').pop(),'width',w.toFixed(0),'yaw',yaw.toFixed(0),'pitch',pitch.toFixed(0),'roll',roll.toFixed(0),'| pucker',b.mouthPucker.toFixed(2),'smile',((b.mouthSmileLeft+b.mouthSmileRight)/2).toFixed(2),'open',b.jawOpen.toFixed(2),'blink',((b.eyeBlinkLeft+b.eyeBlinkRight)/2).toFixed(2));
}
res.tri=await pg.evaluate(()=>TRI); fs.writeFileSync(out,JSON.stringify(res)); await br.close();
