// Photo -> generic garment matching: the words, the outline, the colour.
import fs from 'fs';
const src = fs.readFileSync(new URL('../index.html', import.meta.url).pathname,'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const grab = re => { const m = src.match(re); if(!m) throw new Error('not found in index.html: '+re); return m[0]; };
const fn = name => grab(new RegExp('function '+name+'\\([\\s\\S]*?\\n\\}'));
const lib = new Function([
  grab(/const SHAPES = \{[\s\S]*?\n\};/), grab(/const words = .*/),
  fn('shapeFromName'), fn('classifySilhouette'), fn('dominantColor'), fn('pageTitle'),
  'return {SHAPES, shapeFromName, classifySilhouette, dominantColor, pageTitle};'].join('\n'))();

let bad = 0;
const is = (label, got, want) => {
  const ok = got===want; if(!ok) bad++;
  console.log((ok?'PASS  ':'FAIL  ')+label+(ok?'':`  got ${got}, wanted ${want}`));
};

for(const [name,want] of Object.entries({
  'Denim Jacket':'jacket', 'Wide Leg Jeans':'wide', 'Bootcut jeans':'wide', 'black_skinny-jeans.png':'skinny',
  'jeans.png':'straight', 'coat.png':'coat', 'Short Sleeve T-Shirt':'tee', 'Linen Shorts':'shorts',
  'Dress Shirt':'shirt', 'Shirt Dress':'dress', 'Cropped Hoodie':'hoodie', 'Pleated Mini Skirt':'mini',
  'Pleated Skirt':'midi', 'Baggy Jeans':'wide', 'Leather ankle boots':'boots', 'Ribbed Tank Top':'tank',
  'Crew Neck Sweater':'long', 'WhatsApp Image 2026.jpg':null, 'IMG_2041.HEIC':null, 'landscape.png':null
})) is('words: '+name, lib.shapeFromName(name), want);

// outlines, drawn as filled polygons on a 100x? grid
function draw(h, ...polys){
  const w=100, p=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) for(const poly of polys){
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [xi,yi]=poly[i],[xj,yj]=poly[j];
      if((yi>y+.5)!==(yj>y+.5) && x+.5<(xj-xi)*(y+.5-yi)/(yj-yi)+xi) inside=!inside;
    }
    if(inside) p.set([180,40,50,255],(y*w+x)*4);
  }
  return [p,w,h];
}
const trousers = (h,crotch,hem) => draw(h,[[25,0],[75,0],[80,crotch],[80,h],[80-hem,h],[51,crotch],[49,crotch],[20+hem,h],[20,h],[20,crotch]]);
const outlines = {
  straight: trousers(170,50,24),
  skinny:   trousers(170,50,14),
  shorts:   trousers(62,34,27),
  wide:     draw(170,[[28,0],[72,0],[78,50],[95,170],[55,170],[51,50],[49,50],[45,170],[5,170],[22,50]]),
  tee:      draw(95,[[35,0],[65,0],[98,25],[86,42],[74,33],[74,95],[26,95],[26,33],[14,42],[2,25]]),
  long:     draw(95,[[35,0],[65,0],[82,15],[99,78],[89,82],[77,40],[77,88],[23,88],[23,40],[11,82],[1,78],[18,15]]),
  mini:     draw(60,[[25,0],[75,0],[95,60],[5,60]]),
  midi:     draw(150,[[30,0],[70,0],[95,150],[5,150]]),
  tank:     draw(110,[[22,0],[32,0],[36,25],[64,25],[68,0],[78,0],[85,40],[85,110],[15,110],[15,40]])
};
for(const [want,px] of Object.entries(outlines)) is('outline: '+want, lib.classifySilhouette(...px), want);

// colour: majority wins, transparent and uncut backdrop are ignored
const tee = outlines.tee;
is('colour from a cut-out', lib.dominantColor(...tee), '#b42832');
const uncut = new Uint8ClampedArray(tee[0]);
for(let i=0;i<uncut.length;i+=4) if(!uncut[i+3]) uncut.set([250,250,250,255],i);
is('colour ignores an uncut backdrop', lib.dominantColor(uncut,tee[1],tee[2]), '#b42832');

is('title: og wins, shop tail dropped',
  lib.pageTitle(`<meta property="og:title" content="Women's Wide Leg Jeans | Dresses & more">`,'https://s.com/p/1'), "Women's Wide Leg Jeans");
is('title: falls back to the address',
  lib.shapeFromName(lib.pageTitle('<title>Shop</title>','https://s.com/denim-jacket-p12.html')), 'jacket');

console.log(bad ? bad+' FAILED' : 'all good');
process.exit(bad?1:0);
