// Photo -> generic garment matching: the words, the outline, the colour.
import fs from 'fs';
const src = fs.readFileSync(new URL('../index.html', import.meta.url).pathname,'utf8').match(/<script>([\s\S]*)<\/script>/)[1];
const grab = re => { const m = src.match(re); if(!m) throw new Error('not found in index.html: '+re); return m[0]; };
const fn = name => grab(new RegExp('function '+name+'\\([\\s\\S]*?\\n\\}'));
const lib = new Function([
  grab(/const SHAPES = \{[\s\S]*?\n\};/), grab(/const words = .*/),
  grab(/const LIN = .*/), grab(/const rgbOf = .*/), grab(/const hexOf = .*/), grab(/const labOf = .*/), grab(/const COLOURS = \{[\s\S]*?\};/), 'let named=null;',
  ...['shapeFromName','shopShape','askedFor','wordColour','classifySilhouette','toLab','labHex','apart','coloursIn','trueTone','agree','dominantColor','lightOn','colorName','pageTitle'].map(fn),
  'return {SHAPES, LIN, shapeFromName, shopShape, askedFor, wordColour, classifySilhouette, dominantColor, coloursIn, lightOn, apart, colorName, pageTitle};'].join('\n'))();

let bad = 0;
const is = (label, got, want) => {
  const ok = got===want; if(!ok) bad++;
  console.log((ok?'PASS  ':'FAIL  ')+label+(ok?'':`  got ${got}, wanted ${want}`));
};

for(const [name,want] of Object.entries({
  'Denim Jacket':'jacket', 'Wide Leg Jeans':'wide', 'Bootcut jeans':'wide', 'black_skinny-jeans.png':'skinny',
  'jeans.png':'straight', 'coat.png':'coat', 'Short Sleeve T-Shirt':'tee', 'Linen Shorts':'shorts',
  'Dress Shirt':'shirt', 'Shirt Dress':'dress', 'Cropped Hoodie':'hoodie', 'Pleated Mini Skirt':'mini', 'Short Skirt':'short', 'Denim Mini Skirt':'short', 'Black Leather Miniskirt':'short', 'Short Sleeve Shirt':'tee',
  'Pleated Skirt':'midi', 'Baggy Jeans':'wide', 'Leather ankle boots':'boots', 'Strappy Heels':'heels', 'Pointed Pumps':'heels', 'Lace-up Sandals':'sandals', 'Tan shoulder bag':'shoulderbag', 'Crossbody bag':'shoulderbag', 'Canvas tote bag':'bag', 'Ribbed Tank Top':'tank', 'Satin Cami Top':'cami', 'Halter Neck Top':'halter', 'Vest Top':'tank', 'Satin Slip Dress':'slip', 'Mini Dress':'minidress', 'Bodycon Dress':'slimdress', 'Fitted midi dress':'slimdress', 'Ribbed Knit Dress':'slimdress', 'Slim Fit Dress Shirt':'shirt', 'Slim dress pants':'skinny', 'Floral Dress':'dress',
  'Peplum Blouse':'blouse',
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

// close enough: colours that an eye would call the same
const near = (label, got, want, most=6) => { const d=lib.apart(got,want); is(`${label} (${got}, off by ${d.toFixed(1)})`, d<=most, true); };
near('the same cloth, half of it in shade, is one colour', (()=>{
  const [p,w,h]=tee, q=new Uint8ClampedArray(p);
  for(let i=0;i<w*h;i++) if(q[i*4+3] && i%w<45) for(let c=0;c<3;c++) q[i*4+c]*=.62;
  return lib.dominantColor(q,w,h);
})(), '#b42832', 7);
// a warm bulb: skin says how far off the light is, and the cloth is corrected by as much
{
  const lamp=[1.0,.70,.38], srgb=v=>Math.round(255*(v<=.0031308 ? 12.92*v : 1.055*v**(1/2.4)-.055)), through=c=>c.map((v,k)=>srgb(lib.LIN[v]*lamp[k]*.7));
  const n=4000, face=new Float32Array(n).fill(1), skin=new Uint8ClampedArray(n*4), s=through([214,164,138]); for(let i=0;i<n;i++) skin.set([...s,255],i*4);
  const light=lib.lightOn(skin,face,face), cloth=new Uint8ClampedArray(tee[0]), c=through([70,96,150]); for(let i=0;i<cloth.length;i+=4) if(cloth[i+3]) cloth.set(c,i);
  const raw=lib.dominantColor(cloth,tee[1],tee[2]), put=lib.dominantColor(cloth,tee[1],tee[2],light);
  is('light: blue cloth under a warm bulb gets closer to blue', lib.apart(put,'#466096') < lib.apart(raw,'#466096')*.6, true);
}
for(const [hex,want] of Object.entries({'#0b0b0c':'Black','#1f232f':'Navy','#f5efe0':'Cream','#ffffff':'White','#b42832':'Red','#2852a1':'Blue','#54382b':'Brown','#d3c9c6':'Grey','#d8cdca':'Grey','#e0c9c6':'Pink','#ead3d0':'Pink','#ebeef2':'White'})) is('colour name: '+hex, lib.colorName(hex), want);

is('title: og wins, shop tail dropped',
  lib.pageTitle(`<meta property="og:title" content="Women's Wide Leg Jeans | Dresses & more">`,'https://s.com/p/1'), "Women's Wide Leg Jeans");
is('title: falls back to the address',
  lib.shapeFromName(lib.pageTitle('<title>Shop</title>','https://s.com/denim-jacket-p12.html')), 'jacket');

// what a shop calls a piece, when its title doesn't say
for(const [title,type,want] of [["Women's Wool Cruiser - Natural Black",'Shoes','shoes'],['Alya Skirt','Mini Skirts','mini'],['Alya Skirt','Skirts','midi'],
  ['Rose Mini Denim Skirt','Skirts','short'],['Natalie','Mini Dresses','minidress'],['Denim Jacket','Coats & Jackets','jacket'],['Jenna','Tops',null],['White shirt',undefined,'shirt']])
  is('shop label: '+title+' / '+type, lib.shopShape(title,type), want);
for(const [q,title,type,want] of [['black mini skirt',"Women's Wool Cruiser",'Shoes',false],['black mini skirt','Jenna Lace Top','Tops',false],['black mini skirt','Meadow Dress Black',"Women's Clothing",false],
  ['black mini skirt','Mini Skort','Skort',true],['black mini skirt','Something','',true],['white shirt','Perfect Basic T Shirt','Tops',true],['black satin','Lola Heel','Shoes',true]])
  is('search "'+q+'" shows '+title, lib.askedFor(q,title,type), want);

for(const [title,hex,want] of [["Wool Cruiser - Natural Grey (Natural White Sole)",'#6a6b6e','Grey'],['Cruiser - Heather Gray (Black Sole)','#ffffff','Grey'],['Selby Mini Skirt Black','#bd8e70','Black'],['Midi Skirt, Optic White / Black','#101010','White'],['Lola Top','#b42832','Red']])
  is('colour said: '+title, lib.colorName(lib.wordColour(title,hex)), want);

console.log(bad ? bad+' FAILED' : 'all good');
process.exit(bad?1:0);
