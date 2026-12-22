/* Minimal software canvas so the page's real cutout code can run in node. */
const log=console.log; console.log=(...a)=>{ if(/FAIL/.test(a.join(' '))) process.exitCode=1; log(...a); };      // a FAIL line fails the run
const store = new Map();
let uid = 0;

class Img {
  constructor(w,h,data){ this.width=w; this.height=h; this.data=data; }
}
function blank(w,h){ return new Uint8ClampedArray(w*h*4); }

function makeCtx(cv){
  return {
    canvas: cv,
    globalCompositeOperation:'source-over',
    fillStyle:null,
    drawImage(src, ...a){
      const sd = src.data, sw = src.width, sh = src.height;
      let sx=0,sy=0,sW=sw,sH=sh,dx=0,dy=0,dW=sw,dH=sh;
      if(a.length===2){ [dx,dy]=a; }
      else if(a.length===4){ [dx,dy,dW,dH]=a; }
      else if(a.length===8){ [sx,sy,sW,sH,dx,dy,dW,dH]=a; }
      for(let y=0;y<Math.round(dH);y++){
        for(let x=0;x<Math.round(dW);x++){
          const tx=Math.round(dx+x), ty=Math.round(dy+y);
          if(tx<0||ty<0||tx>=cv.width||ty>=cv.height) continue;
          const ux=Math.min(sW-1,Math.floor(x*sW/dW)), uy=Math.min(sH-1,Math.floor(y*sH/dH));
          const si=((sy+uy)*sw+(sx+ux))*4, ti=(ty*cv.width+tx)*4;
          if(sd[si+3]===0) continue;
          cv.data[ti]=sd[si]; cv.data[ti+1]=sd[si+1];
          cv.data[ti+2]=sd[si+2]; cv.data[ti+3]=sd[si+3];
        }
      }
    },
    getImageData(x,y,w,h){ return {data:cv.data, width:w, height:h}; },
    putImageData(d){ cv.data = d.data; },
    createLinearGradient(){ return {addColorStop(){}}; },
    fillRect(){},
  };
}
function makeCanvas(){
  const cv = { width:0, height:0, _d:null,
    get data(){ if(!this._d||this._d.length!==this.width*this.height*4) this._d=blank(this.width,this.height); return this._d; },
    set data(v){ this._d=v; },
    getContext(){ return makeCtx(this); },
    toDataURL(){ const k='mem://'+(++uid); store.set(k,new Img(this.width,this.height,this.data.slice())); return k; }
  };
  return cv;
}
global.document = { createElement:()=>makeCanvas() };
global.Image = class { set src(v){ const im=store.get(v); if(!im){ this.onerror&&this.onerror(); return; } this.width=im.width; this.height=im.height; this.data=im.data; queueMicrotask(()=>this.onload&&this.onload()); } };
global.register = (w,h,data)=>{ const k='mem://'+(++uid); store.set(k,new Img(w,h,data)); return k; };
global.fetchImg = k => store.get(k);

/* the page's real code, minus DOM wiring */
import fs from 'fs';
let src = fs.readFileSync(new URL('../index.html', import.meta.url).pathname,'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const grab = name => {
  const i = src.indexOf('async function '+name) >= 0 ? src.indexOf('async function '+name) : src.indexOf('function '+name);
  let d=0, j=src.indexOf('{', i);
  for(let k=j;k<src.length;k++){ if(src[k]==='{')d++; else if(src[k]==='}'){d--; if(!d){ return src.slice(i,k+1); }} }
};
const prelude = `
const loadImg = s => new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=rej; i.src=s; });
${grab('autoCrop')}
${grab('quickCut')}
${grab('measure')}
${grab('evenEdges')}
${grab('torn')}
const CATS = ${src.match(/const CATS = (\{[\s\S]*?\n\});/)[1]};
${grab('autoFit')}
export {quickCut, measure, autoFit, evenEdges, torn, loadImg, CATS};
`;
fs.writeFileSync(new URL('./.lib.generated.mjs', import.meta.url).pathname, prelude);
const L = await import(new URL('./.lib.generated.mjs', import.meta.url).pathname);

/* ---- TEST 1: a 'coat' on white, with an enclosed neck hole ---- */
const W=120,H=120, d=blank(W,H);
for(let y=0;y<H;y++) for(let x=0;x<W;x++){
  const i=(y*W+x)*4;
  const inCoat = x>=30&&x<90&&y>=20&&y<100;
  const inNeck = x>=52&&x<68&&y>=20&&y<34;   // enclosed white neckline
  const c = (inCoat&&!inNeck) ? 70 : 255;
  d[i]=d[i+1]=d[i+2]=c; d[i+3]=255;
}
const key = register(W,H,d);
const cut = await L.quickCut(key, 32);
const out = fetchImg(cut.src);
const at = (im,x,y)=>im.data[(y*im.width+x)*4+3];
// cut image is cropped to the coat bbox (+2px pad), so map coords
console.log('cut size', out.width+'x'+out.height, 'removed', (cut.ratio*100).toFixed(1)+'%');
const neckX = 60-28, neckY = 26-18;      // crop origin ~ (28,18)
const bodyX = 60-28, bodyY = 70-18;
console.log('T1 neck hole transparent :', at(out,neckX,neckY)===0 ? 'PASS' : 'FAIL alpha='+at(out,neckX,neckY));
console.log('T1 garment body kept     :', at(out,bodyX,bodyY)>200 ? 'PASS' : 'FAIL alpha='+at(out,bodyX,bodyY));
console.log('T1 outer bg gone         :', at(out,1,1)===0 ? 'PASS' : 'FAIL alpha='+at(out,1,1));

/* ---- TEST 2: auto-sizing goes by the median row, not the bounding box ---- */
const m = await L.measure(cut.src);
console.log('T2 median width measured :', m ? 'PASS ('+m.median+'px)' : 'FAIL');
const it = { cat:'top', natW:out.width, natH:out.height };
L.autoFit(it, m);
console.log('T2 sized to the category :', Math.abs(it.base*m.median - L.CATS.top.fit) < .5 ? 'PASS' : 'FAIL base='+it.base);

/* ---- TEST 3: a ragged, smoky edge is evened out; cloth, colour and size stay ---- */
{
  const N=200, p=new Uint8ClampedArray(N*N*4);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const i=(y*N+x)*4, r=Math.sqrt((x-100)**2+(y-100)**2), crumb=x>4&&x<10&&y>4&&y<10;
    const a = r<60 ? 255 : r<63 ? ((x*7+y*13)%5<2 ? 255 : 40) : r<80 && x<100 ? 70 : crumb ? 255 : 0;       // a red disc, a nibbled rim, haze, a crumb
    p[i]=r<60?180:240; p[i+1]=r<60?20:240; p[i+2]=r<60?30:240; p[i+3]=a;                                   // the background is pale
  }
  const done=L.evenEdges(p,N,N), px=(x,y)=>[...p.slice((y*N+x)*4,(y*N+x)*4+4)];
  let edge=0, pale=0;
  for(let i=0;i<N*N;i++) if(p[i*4+3]>60){ edge++; if(p[i*4+1]>110) pale++; }
  console.log('T3 cloth untouched       :', done && px(100,100).join()==='180,20,30,255' ? 'PASS' : 'FAIL '+px(100,100));
  console.log('T3 haze and crumb gone   :', px(28,100)[3]===0 && px(7,7)[3]===0 ? 'PASS' : 'FAIL '+px(28,100)+' '+px(7,7));
  console.log('T3 same size             :', Math.abs(edge/(Math.PI*61*61)-1)<.06 ? 'PASS' : 'FAIL '+edge);
  console.log('T3 no background on edge :', pale===0 ? 'PASS' : 'FAIL '+pale);
}

/* ---- TEST 4: a coat worn open leaves two strips, and shows as its 3D picture; a whole piece, or trousers, don't ---- */
{
  const piece = inside => { const c=document.createElement('canvas'); c.width=c.height=100; const p=blank(100,100);
    for(let y=0;y<100;y++) for(let x=0;x<100;x++) if(inside(x,y)) p[(y*100+x)*4+3]=255; c.data=p; return L.torn(c); };
  console.log('T4 open coat is torn     :', piece((x,y)=>y>5&&y<95&&((x>5&&x<25)||(x>75&&x<95))) ? 'PASS' : 'FAIL');
  console.log('T4 whole top is not      :', !piece((x,y)=>x>20&&x<80&&y>20&&y<85) ? 'PASS' : 'FAIL');
  console.log('T4 trousers are not      :', !piece((x,y)=>x>25&&x<75&&y>5&&y<95&&!(y>40&&x>45&&x<55)) ? 'PASS' : 'FAIL');
}
