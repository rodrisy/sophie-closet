import { chromium } from 'playwright'; import fs from 'fs';
// Turns the descriptions in words.json into the WORDS table in index.html (the look model's text half, run once here so the page never downloads it).
// Needs a server on 8070 and Playwright, like drive.mjs. Prints nothing private: it only reads words.json.
const D=new URL('.',import.meta.url).pathname, W=JSON.parse(fs.readFileSync(D+'words.json')), t0=Date.now();
const ctx=await chromium.launch(), pg=await ctx.newPage(); await pg.goto('http://localhost:8070/index.html');
const out=await pg.evaluate(async W=>{
  const T=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1'); T.env.allowLocalModels=false; const m='Xenova/mobileclip_s0';
  const tok=await T.AutoTokenizer.from_pretrained(m), txt=await T.CLIPTextModelWithProjection.from_pretrained(m,{dtype:'fp16',device:'wasm'}), res={};
  for(const k in W){ const lines=W[k].flatMap(s=>['a photo of a woman wearing '+s,s]), v=new Float64Array(512);
    const o=await txt(tok(lines,{padding:'max_length',truncation:true})), d=o.text_embeds.normalize().data; for(let i=0;i<d.length;i++) v[i%512]+=d[i];
    const mx=Math.max(...Array.from(v,Math.abs)), q=Int8Array.from(v,x=>Math.round(x/mx*127)); res[k]=btoa(String.fromCharCode(...new Uint8Array(q.buffer))); }
  return res; },W);
const page=D+'../index.html', html=fs.readFileSync(page,'utf8'), a=html.indexOf('const WORDS'), b=html.indexOf('\n};',a)+3;
if(a<0||b<a) throw new Error('no WORDS table in index.html');
fs.writeFileSync(page,html.slice(0,a)+'const WORDS = {\n'+Object.entries(out).map(([k,v])=>`${k}:'${v}'`).join(',\n')+'\n};'+html.slice(b)); console.log(Object.keys(out).length,'words',(Date.now()-t0)/1000,'s'); await ctx.close();
