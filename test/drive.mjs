import { chromium } from 'playwright';
const D = new URL('.', import.meta.url).pathname + 'fixtures';
const errs = [];
process.on('uncaughtException', e=>{ console.log('STOPPED: '+(e.stack||e).split('\n').filter((l,i)=>!i||/drive\.mjs/.test(l)).join(' ')+'\nISSUES:\n'+errs.join('\n')); process.exit(1); });
const browser = await chromium.launch(process.platform==='darwin' ? {args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']} : {});     // the Mac's own GPU: twice as quick
// ---- phone pass, at the same time as the desktop one ----
const phone = (async()=>{
const ph = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const pp = await ph.newPage();
pp.on('pageerror', e => errs.push('phone pageerror: '+e.message));
await pp.goto('http://localhost:8070/index.html');
await pp.fill('#code','lucyrules'); await pp.press('#code','Enter');
await pp.waitForSelector('#closet .empty'); await pp.waitForTimeout(400); await pp.screenshot({path:D+'/shots/08a-phone-empty.png'});
if(await pp.locator('#coach.on').count() || await pp.evaluate(()=>state.items.length+state.looks.length)) errs.push('phone: a new closet is not empty');
await pp.setInputFiles('#restoreFile', D+'/four-pieces.json');
await pp.waitForSelector('#coach.on'); await pp.waitForTimeout(700);
await pp.screenshot({path:D+'/shots/08b-phone-welcome.png'});
await pp.click('#coach .row button'); await pp.waitForTimeout(500);          // Skip
if(await pp.locator('#coach.on').count()) errs.push('phone: Skip did not end the lesson');
await pp.screenshot({path:D+'/shots/09-phone.png'});
if(await pp.locator('#mirror').isVisible()) errs.push('phone: the closet should have the page to itself at first');
if(!await pp.locator('#peek').isVisible()) errs.push('phone: no way to the mirror');
await pp.locator('#closet .thumb .wear').nth(1).tap(); await pp.waitForTimeout(400);
if(!await pp.locator('#mirror').isVisible() || !await pp.locator('#closet .thumb.worn').nth(1).isVisible()) errs.push('phone: trying a piece on did not show her above the closet');
await pp.tap('#mirrorX');
await pp.locator('#closet .thumb .wear').nth(0).tap(); await pp.waitForTimeout(400);
if(await pp.locator('#mirror').isVisible()) errs.push('phone: the mirror came back after being put away');
if(await pp.evaluate(()=>document.documentElement.scrollWidth>innerWidth || $$('.top button').filter(b=>b.offsetParent).some(b=>{ const q=b.getBoundingClientRect(); return q.left<0||q.right>innerWidth; }))) errs.push('phone: something runs off the side');
await pp.setInputFiles('#file', D+'/garments/coat.png');
await pp.waitForSelector('#modal.on',{timeout:8000}); await pp.waitForTimeout(600);
await pp.screenshot({path:D+'/shots/10-phone-review.png'});
await pp.click('#askNo'); await pp.waitForTimeout(500);
await pp.screenshot({path:D+'/shots/11-phone-editor.png'});
await pp.click('#finDone'); await pp.waitForTimeout(400);
await pp.tap('#peek');
await pp.click('#views [data-view="flat"]'); await pp.waitForTimeout(300);
await pp.screenshot({path:D+'/shots/12-phone-collage.png'});
// Settings: nothing that hides its edges may hold the panel (an iPhone cut it off there), and every background can be tapped
await pp.tap('#sceneBtn');
if(await pp.evaluate(()=>{ for(let e=document.querySelector('#scene').parentElement;e!==document.body;e=e.parentElement) if(getComputedStyle(e).overflow!=='visible') return true; return false; })) errs.push('phone: the settings sit inside something that cuts them off');
for(const n of [3,await pp.locator('#backdrops button').count()-1,0]){ await pp.locator('#backdrops button').nth(n).tap(); if(await pp.evaluate(()=>state.backdrop)!==n) errs.push('phone: background '+n+' did not change'); }
await pp.touchscreen.tap(195,150); if(await pp.locator('#scene').isVisible()) errs.push('phone: tapping her did not close the settings');
if(await pp.evaluate(()=>{ const b=[...document.querySelectorAll('.over.tl > *')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()); return b.some(q=>q.right>innerWidth-4||q.left<4) || b.some((q,i)=>b.some((o,j)=>j>i && q.left<o.right&&o.left<q.right&&q.top<o.bottom&&o.top<q.bottom)); })) errs.push('phone: the collage buttons overlap or run off the screen');
await ph.close();
})().catch(e=>errs.push('phone: '+e.message));

const ctx = await browser.newContext({viewport:{width:1440,height:900}});
const page = await ctx.newPage(); page.setDefaultTimeout(12000);
page.on('console', m => { if(m.type()==='error') errs.push('console: '+m.text()); });
page.on('pageerror', e => errs.push('pageerror: '+e.message));

await page.goto('http://localhost:8070/index.html');
await page.screenshot({path:D+'/shots/01-gate.png'});

// wrong passcode is refused, right one enters
await page.fill('#code','nope'); await page.press('#code','Enter');
await page.waitForTimeout(300);
if(await page.locator('#app.on').count()) errs.push('wrong passcode let us in!');
await page.fill('#code','lucyrules'); await page.press('#code','Enter');
await page.waitForSelector('#app.on');
// a new closet is empty, and the first thing it offers is opening a file
await page.waitForSelector('#closet .empty'); await page.waitForTimeout(400);
await page.screenshot({path:D+'/shots/01b-empty.png'});
if(await page.locator('#coach.on').count() || await page.evaluate(()=>state.items.length+state.looks.length)) errs.push('a new closet is not empty');
const [picker]=await Promise.all([page.waitForEvent('filechooser',{timeout:5000}),page.click('#closet .empty .btn.go')]);
await picker.setFiles(D+'/four-pieces.json');
// then a new visitor learns by doing: put a piece on, see it on her, then bring in your own
await page.waitForSelector('#coach.on'); await page.waitForTimeout(600);
await page.screenshot({path:D+'/shots/02-welcome.png'});
const first=await page.locator('#closet .thumb.here').getAttribute('data-id');
await page.click('.thumb.here .wear'); await page.waitForTimeout(500);
if(!await page.evaluate(id=>state.items.find(i=>i.id===id).worn,first)) errs.push('welcome: the piece it points at did not go on');
if(!/on you\./.test(await page.textContent('#coach p'))) errs.push('welcome: trying a piece on did not move it along');
await page.click('#coach .btn');                                            // Next
await page.screenshot({path:D+'/shots/02b-welcome-last.png'});
await page.click('#coach .btn');                                            // Add clothes
if(!await page.locator('#add.on').isVisible() || await page.locator('#coach.on').count()) errs.push('welcome: did not lead to adding clothes');
await page.click('#addClose');
await page.waitForTimeout(300);
await page.screenshot({path:D+'/shots/02c-first-visit.png'});
await page.waitForFunction(()=>document.querySelectorAll('#closet .thumb').length===4,null,{timeout:15000});   // the four pieces in that file
const base = await page.locator('#closet .thumb').count();
if(await page.evaluate(()=>$$('.rack').map(r=>r.dataset.rack+$$(`[data-rack=${r.dataset.rack}] .thumb`).length).join())!=='top2,bottom1,shoes1') errs.push('pieces are not on their own rails');
// closets from before came with these as examples, which can be cleared away in one go, and put back
await page.click('#sampleOff');
if(await page.locator('#closet .thumb').count() || !await page.locator('#closet .empty').isVisible()) errs.push('examples were not removed');
await page.click('#toast button');
if(await page.locator('#closet .thumb').count()!==base) errs.push('undo did not bring the examples back');

// import the coat -> compact review
await page.setInputFiles('#file', D+'/garments/coat.png');
await page.waitForSelector('#modal.on', {timeout:8000});
await page.waitForTimeout(700);
await page.screenshot({path:D+'/shots/03-review.png'});

// expand to editor
await page.click('#askNo');
await page.waitForTimeout(400);
await page.screenshot({path:D+'/shots/04-editor.png'});

// 3D is up, and picking another shape sticks
if(!await page.locator('body.is3d').count()) errs.push('3D view did not load');
await page.selectOption('#shape','jacket');
await page.waitForTimeout(300);
if(await page.inputValue('#shape')!=='jacket') errs.push('shape change did not stick');

// poke a slider (Collage only) then done
await page.evaluate(()=>setView('flat'));
await page.fill('#rScale','120');
await page.dispatchEvent('#rScale','input');
await page.waitForTimeout(300);
await page.click('#finDone');
await page.waitForTimeout(400);

await page.click('#views [data-view="3d"]');

// jeans -> accept straight away (Enter = looks good)
await page.setInputFiles('#file', D+'/garments/jeans.png');
await page.waitForSelector('#modal.on', {timeout:8000});
await page.waitForTimeout(600);
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
await page.screenshot({path:D+'/shots/05-dressed.png'});

// save a look
await page.click('#saveLook');
await page.fill('#lookName','fit check');
await page.press('#lookName','Enter');
await page.waitForTimeout(800);
if(!await page.locator('#looks .look').count()) errs.push('look did not save');
if(!await page.locator('#paneCloset').isVisible()) errs.push('saving an outfit left the closet');
await page.click('#toast button');                                          // See it
if(!await page.locator('#paneLooks').isVisible() || !await page.locator('.look.on').count()) errs.push('See it did not open the outfit');
await page.click('#fitWear');                                               // Change pieces
if(!await page.locator('#paneCloset').isVisible() || !await page.locator('#mirror').isVisible()) errs.push('Change pieces did not go back to the closet');
// the app talks to Sophie, not about her
const about = await page.evaluate(()=>{
  const all=[], w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT); while(w.nextNode()) if(!/^(SCRIPT|STYLE)$/.test(w.currentNode.parentElement.tagName)) all.push(w.currentNode.data);
  document.querySelectorAll('[title],[aria-label],[placeholder]').forEach(e=>all.push(e.title,e.getAttribute('aria-label')||'',e.placeholder||''));
  return all.filter(t=>/\b(she|her|hers|my|mine)\b/i.test(t));
});
if(about.length) errs.push('words about her instead of to her: '+about.join(' | '));
// her name fills the page and is never cut off
for(const t of ['looks','closet']){
  await page.click(`[data-tab=${t}]`);
  if(await page.evaluate(t=>{ const h=$(t==='looks'?'#paneLooks h1':'#paneCloset h1'), r=document.createRange(); r.selectNodeContents(h); const w=r.getBoundingClientRect().width, p=h.parentNode.clientWidth-48; return w>p+4 || w<p*.9; },t)) errs.push('the title does not fit: '+t);
}

// finding things: by word, by colour, by kind
await page.fill('#find','jeans');
if(await page.evaluate(()=>$$('#closet .thumb').length!==state.items.filter(i=>/jeans/i.test(nameOf(i))||i.shape==='straight').length || !$$('#closet .thumb').length)) errs.push('search found the wrong pieces');
await page.fill('#find','zebra');
if(!await page.locator('#closet .empty').isVisible()) errs.push('a search with no result says nothing');
await page.click('#closet .empty button');
// everything at one scale: a coat is much bigger than a pair of shoes
if(await page.evaluate(()=>{ const a=sizeOf({cat:'outerwear',shape:'coat'},{w:300,h:500}), b=sizeOf({cat:'shoes',shape:'shoes'},{w:300,h:200}); return a[0]*a[1]<b[0]*b[1]*3; })) errs.push('pieces are not to scale');
await page.click('#rackBtn'); await page.click('[data-opt=by] [data-v=color]');
if(await page.evaluate(()=>$$('.rack').map(r=>r.dataset.rack).join()+$$('#closet .thumb').length)!=='clothes,rest'+(base+2)) errs.push('arranging by colour lost pieces');
await page.waitForTimeout(900); await page.screenshot({path:D+'/shots/05b-by-colour.png'});
await page.click('[data-opt=pics] [data-v=model]');
await page.waitForFunction(()=>$$('#closet .thumb').every(d=>d.querySelector('img').src!==state.items.find(i=>i.id===d.dataset.id).src),null,{timeout:15000}).catch(()=>errs.push('closet did not switch to 3D models'));
await page.click('[data-opt=pics] [data-v=photo]'); await page.click('[data-opt=by] [data-v=type]'); await page.keyboard.press('Escape');
await page.click('#filters [data-k=shoes]');
if(await page.evaluate(()=>$$('.rack').map(r=>r.dataset.rack).join())!=='shoes') errs.push('filter did not leave just the shoes');
await page.click('#filters [data-k=all]');
// trying things on only touches up the tiles, and the mirror can be put away
const tile = await page.locator('#closet .thumb').nth(1).elementHandle(), was = await tile.evaluate(e=>e.classList.contains('worn'));
await page.locator('#closet .thumb .wear').nth(1).click();
if(await tile.evaluate(e=>!e.isConnected || e.classList.contains('worn'))===was) errs.push('putting a piece on rebuilt the closet or did not mark it');
await page.locator('#closet .thumb .wear').nth(1).click();
await page.click('#mirrorX');
if(await page.locator('#mirror').isVisible() || !await page.locator('#peek').isVisible()) errs.push('the mirror was not put away');
await page.screenshot({path:D+'/shots/05c-whole-page.png'});
await page.click('#peek');
if(!await page.locator('#mirror').isVisible()) errs.push('the mirror did not come back');
await page.evaluate(()=>applyLook(state.looks[0]));

// wide screen: the settings are docked beside her, no button needed
if(!await page.locator('#app.docked #dock #scene').isVisible()) errs.push('settings not docked on a wide screen');

// pose change keeps clothes on
if(await page.locator('#sceneBtn').isVisible()) await page.click('#sceneBtn');   // wide screens keep the settings open beside her
await page.click('#poses .btn:nth-child(3)');
await page.waitForTimeout(600);
await page.screenshot({path:D+'/shots/06-walk.png'});

// collage: pieces can be dragged, and stay where they were put
await page.click('#views [data-view="flat"]');
await page.waitForTimeout(300);
const piece = page.locator('#stage .item').last(), b0 = await piece.boundingBox();
await page.mouse.move(b0.x+b0.width/2, b0.y+b0.height/2); await page.mouse.down();
await page.mouse.move(b0.x+b0.width/2+50, b0.y+b0.height/2+20, {steps:4}); await page.mouse.up();
const b1 = await page.locator('#stage .item').last().boundingBox();
if(Math.abs(b1.x-b0.x-50)>2) errs.push('collage drag moved '+(b1.x-b0.x)+'px, not 50');
await page.screenshot({path:D+'/shots/06b-collage.png'});
// it shows her photos, until she asks for the 3D models; the closet keeps the photos either way
const pics = () => page.evaluate(()=>[...document.querySelectorAll('#stage .item')].map(e=>e.src===state.items.find(i=>i.id===e.dataset.id).src));
if((await pics()).includes(false)) errs.push('collage is not showing the photos');
await page.click('#pics [data-pics="model"]');
await page.waitForFunction(()=>[...document.querySelectorAll('#stage .item')].every(e=>e.src!==state.items.find(i=>i.id===e.dataset.id).src),null,{timeout:15000}).catch(()=>errs.push('collage did not switch to 3D models'));
await page.screenshot({path:D+'/shots/06b2-collage-models.png'});
if(await page.evaluate(()=>$$('#closet .thumb').some(d=>d.querySelector('img').src!==state.items.find(i=>i.id===d.dataset.id).src))) errs.push('closet tiles lost their photos');
await page.click('#pics [data-pics="photo"]');
if((await pics()).includes(false)) errs.push('collage did not go back to photos');
await page.click('#views [data-view="3d"]');

// dragging right on her turns her, without tilting
const yaw = () => page.evaluate(()=>[v3.yaw, v3.pitch]), y0 = await yaw();
const room = await page.locator('#stageWrap').boundingBox(), cx = room.x+room.width/2, cy = room.y+room.height/2;
await page.mouse.move(cx,cy); await page.mouse.down();
await page.mouse.move(cx+150,cy+30,{steps:8}); await page.waitForTimeout(250); await page.mouse.up();
await page.waitForTimeout(400);
const y1 = await yaw();
if(Math.abs(y1[0]-y0[0]-1.575)>.1 || Math.abs(y1[1]-y0[1])>.01) errs.push('drag turned her '+(y1[0]-y0[0])+', tilt '+(y1[1]-y0[1]));

// the other mannequin, and back
await page.click('#figures .btn:nth-child(2)'); await page.waitForTimeout(900);
if(await page.evaluate(()=>state.figure+Object.keys(v3.bodies).filter(k=>v3.bodies[k].visible).sort().join())!=='foxfox,foxwalk') errs.push('Nieve the fox did not come: '+await page.evaluate(()=>Object.keys(v3.bodies).filter(k=>v3.bodies[k].visible).join()));
await page.screenshot({path:D+'/shots/06b3-fox.png'});
await page.click('#figures .btn:nth-child(1)');
// her own faces come in a closet file, never with the page (plain circles stand in for the masks here)
if(await page.locator('#faceRow').isVisible()) errs.push('a face is offered before one was brought');
const oval=await page.evaluate(()=>{
  const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d');
  const tex=['#e8bfa5','#d8a58a','#f0ccb4'].map(f=>{ x.clearRect(0,0,64,64); x.fillStyle=f; x.beginPath(); x.arc(32,32,20,0,7); x.fill(); return c.toDataURL(); });
  return JSON.stringify({app:'sophie-closet',v:1,state:{face:{v:3,w:.18,h:.23,eye:.098,tex}}});
});
const clothes=await page.evaluate(()=>state.items.length);
await page.setInputFiles('#restoreFile', {name:'old.json',mimeType:'application/json',buffer:Buffer.from(oval.replace('"v":3','"v":2'))}); await page.waitForTimeout(500);
if(await page.evaluate(()=>faces.length || state.face || document.querySelector('#toast').textContent!=='Everything in that file is already here')) errs.push('a face from an old file was not left alone');
await page.setInputFiles('#restoreFile', {name:'face.json',mimeType:'application/json',buffer:Buffer.from(oval)});
await page.waitForFunction(()=>v3.bodies.real?.visible,null,{timeout:8000}).catch(()=>errs.push('her own face did not go on the mannequin'));
if(await page.evaluate(()=>document.querySelector('#figures .on').textContent+document.querySelector('#faceOpts .on').textContent+state.items.length)!=='YouPhotos of you'+clothes) errs.push('her own face: wrong setting marked, or it touched the clothes');
const shown=await page.evaluate(async()=>{ const r=[]; for(let i=0;i<34;i++){ const n=v3.faceMat.userData.now; if(r[r.length-1]!==n) r.push(n); await new Promise(q=>setTimeout(q,100)); } return r; });
if(new Set(shown).size!==3 || shown.length<6 || shown.length>9) errs.push('the faces do not change every half second: '+shown);
await page.click('#faceOpts .btn:nth-child(2)'); await page.waitForTimeout(300);
if(await page.evaluate(()=>!v3.bodies.sophie.visible || v3.bodies.real.visible || !state.face)) errs.push('taking the face off did not bring back the drawn one, or lost the photos');
await page.click('#figures .btn:nth-child(2)'); if(await page.locator('#faceRow').isVisible()) errs.push('Nieve was offered her face');
await page.click('#figures .btn:nth-child(1)'); await page.click('#faceOpts .btn:nth-child(1)'); await page.waitForTimeout(300);
if(await page.evaluate(()=>!v3.bodies.real.visible)) errs.push('the face did not go back on');
await page.click('#figures .btn:nth-child(1)');

// Señorita the reindeer, and everybody moving: walking, dancing, the minion dance
const upright=()=>page.evaluate(()=>Object.keys(v3.bodies).filter(k=>v3.bodies[k].visible).sort().join()), clock=()=>page.evaluate(()=>v3.clock);
await page.click('#poses .btn:nth-child(1)'); await page.click('#figures .btn:nth-child(3)'); await page.waitForTimeout(900);
if(await upright()!=='senorita,senoritastand') errs.push('Señorita did not come: '+await upright());
await page.screenshot({path:D+'/shots/06b4-senorita.png'});
const c0=await clock(); await page.waitForTimeout(300); if(await clock()!==c0) errs.push('she moves while standing still');
const knee=()=>page.evaluate(()=>v3.root.getObjectByProperty('isSkinnedMesh',true)?.skeleton.bones.map(b=>b.matrixWorld.elements.slice(12,15).map(n=>n.toFixed(3))).join());
for(const n of [1,2,3]){ await page.click(`#moves .btn:nth-child(${n})`); await page.waitForTimeout(700); const a=[await clock(),await knee()]; await page.waitForTimeout(350); const b=[await clock(),await knee()]; if(!(b[0]>a[0])||!a[1]||a[1]===b[1]) errs.push('move '+n+' does not move her'); await page.screenshot({path:D+`/shots/06b5-move${n}.png`}); }
await page.click('#figures .btn:nth-child(1)'); await page.waitForTimeout(700); if(!(await upright()).includes('move')&&!(await upright()).includes('real')) errs.push('changing the mannequin stopped the dance: '+await upright());
await page.click('#mirrorX'); await page.waitForTimeout(300); const c1=await clock(); await page.waitForTimeout(400); if(await clock()!==c1) errs.push('she dances on behind a closed mirror');
await page.click('#peek'); await page.waitForTimeout(600); if(!(await clock()>c1)) errs.push('she did not dance on when the mirror came back');
// places: the photo loads, is credited, and is in the picture she saves
await page.click('#backdrops .place:nth-of-type(12)'); await page.waitForTimeout(700);
const place=await page.evaluate(async()=>{ const bad=[]; for(const b of BACKDROPS.filter(b=>b.photo)){ const r=await fetch(b.photo); if(!r.ok||!b.by||!b.lic||!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(b.page)) bad.push(b.name); } const c=await exportStage(.5), d=c.getContext('2d').getImageData(0,0,c.width,40).data, s=new Set(); for(let i=0;i<d.length;i+=40) s.add(d[i]>>4|(d[i+2]>>4)<<4); return {bad:bad.join(),name:BACKDROPS[state.backdrop].name,colours:s.size,credit:$('#photoBy').offsetParent?$('#photoBy').textContent:''}; });
if(place.bad) errs.push('places with no photo or credit: '+place.bad);
if(place.name!=='Barcelona'||!/^Photo: Magnificus/.test(place.credit)) errs.push('Barcelona was not picked or credited: '+JSON.stringify(place));
if(place.colours<6) errs.push('the place is not in the saved picture ('+place.colours+' colours)');
await page.click('#moves .btn.on'); await page.waitForTimeout(600); if(await page.evaluate(()=>state.move||state.pose!=='stand')) errs.push('pressing the move again did not stop it');
await page.click('#moves .btn:nth-child(2)'); await page.click('#poses .btn:nth-child(3)'); await page.waitForTimeout(500); if(await page.evaluate(()=>state.move||state.pose!=='walk')) errs.push('a pose did not stop the dance');
await page.click('#backdrops button:nth-of-type(1)'); if(await page.locator('#photoBy').isVisible()) errs.push('a photo credit stayed behind');

// themes
if(await page.locator('#sceneBtn').isVisible()) await page.click('#sceneBtn');   // wide screens keep the settings open beside her
await page.click('#themes button:nth-child(2)');
if(await page.evaluate(()=>document.documentElement.dataset.theme)!=='deer') errs.push('theme did not change');
await page.waitForTimeout(300);
await page.screenshot({path:D+'/shots/06c-deer.png'});
await page.keyboard.press('Escape');

// a shop that answers with a robot check: say so, and offer pasting
const wall = r => r.fulfill({contentType:'text/html', headers:{'access-control-allow-origin':'*'}, body:'<meta http-equiv="refresh" content="5; URL=/x?bm-verify=1">'});
for(const host of ['api.allorigins.win','api.codetabs.com','r.jina.ai']) await page.route('https://'+host+'/**', wall);
await page.click('#addBtn');
await page.fill('#url','https://www.zara.com/es/en/cardigan-with-faux-fur-trims-p05755128.html');
await page.click('#grab');
await page.waitForSelector('#blocked:not([hidden])',{timeout:8000}).catch(()=>errs.push('blocked shop was not explained'));
await page.fill('#url','https://www.someshop.com/red-cardigan-p123456.html'); await page.click('#grab');
await page.waitForFunction(()=>!document.querySelector('#blocked').hidden && /Someshop/.test(document.querySelector('#blocked').textContent),null,{timeout:12000}).catch(()=>errs.push('robot check was not noticed'));

// words instead of a link: the shops are searched (stand-ins here; one of them doesn't answer)
const open = {'access-control-allow-origin':'*','access-control-allow-headers':'*'};
await page.unroute('https://r.jina.ai/**');
await page.route('https://cdn.stand-in.test/**', r=>r.fulfill({contentType:'image/svg+xml',headers:open,body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="#fff"/><rect x="80" y="90" width="140" height="200" fill="#a33"/></svg>'}));
await page.route('https://r.jina.ai/**', r=>{
  const u=r.request().url();
  if(/allbirds/.test(u)) return r.fulfill({contentType:'text/plain',headers:open,body:'slow down'});
  if(/\.js$/.test(u)) return r.fulfill({contentType:'text/plain',headers:open,body:JSON.stringify({title:'Red Tee | Cherry',images:['//cdn.stand-in.test/a.svg','//cdn.stand-in.test/b.svg']})});
  r.fulfill({contentType:'text/plain',headers:open,body:JSON.stringify({resources:{results:{products:[{title:'Red Tee | Cherry',image:'https://cdn.stand-in.test/a.svg',url:'/products/red-tee?_pos=1'},{title:"Men's Red Tee",image:'https://cdn.stand-in.test/a.svg',url:'/products/m'},{title:'Red Cruiser',type:'Shoes',image:'https://cdn.stand-in.test/a.svg',url:'/products/c'}]}}})});
});
await page.fill('#url','red tee'); await page.press('#url','Enter');
await page.waitForFunction(()=>document.querySelector('#shop').classList.contains('on') && document.querySelector('#shopBar').hidden && document.querySelector('.hit'),null,{timeout:15000}).catch(()=>errs.push('shop search never finished'));
const seen = await page.evaluate(()=>({hits:document.querySelectorAll('.hit').length, name:document.querySelector('.hit b')?.textContent, say:document.querySelector('#shopSay').textContent, own:document.querySelectorAll('#shopMore a[target=_blank]').length}));
if(seen.hits!==6 || seen.name!=='Red Tee, Cherry' || !/Try again/.test(seen.say) || seen.own!==3) errs.push('shop search showed '+JSON.stringify(seen));
await page.screenshot({path:D+'/shots/06d-shops.png'});
await page.locator('#shopTabs button').nth(1).click();
if(await page.locator('.hit:visible').count()!==1) errs.push('choosing one shop did not narrow the results');
await page.locator('.hit:visible').click(); await page.waitForSelector('#pick.on',{timeout:8000}).catch(()=>errs.push('a result did not open its photos'));
if(await page.locator('.cand').count()!==2) errs.push('not every photo of the piece was offered');
await page.keyboard.press('Escape');
if(!await page.evaluate(()=>document.querySelector('#shop').classList.contains('on'))) errs.push('Esc did not go back to the results');
await page.keyboard.press('Escape');
if(await page.evaluate(()=>!!document.querySelector('.veil.on'))) errs.push('Esc did not close the shop search');

// an outfit photo: pieces reviewed, one left out, one already owned (the models are stubbed: 100 MB)
await page.evaluate(()=>{
  window.realFind = findOutfit;
  const own = state.items.find(i=>i.shape && i.color), src = own.src;
  findOutfit = async () => [
    {src, cat:own.cat, shape:own.shape, color:own.color, title:'Twin'},
    {src, cat:'shoes', shape:'boots', color:'#aa2211', title:'Red boots'},
    {src, cat:'accessory', shape:null, color:'#222222', title:'Charcoal tights'},
    (()=>{ // a "dress" that is a grey top over navy trousers: the split button should find the join
      const w=60,h=200,d=new Uint8ClampedArray(w*h*4);
      for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const i=(y*w+x)*4, up=y<80; d[i]=up?170:30; d[i+1]=up?165:40; d[i+2]=up?170:90; d[i+3]=255; }
      return {src, rgba:d, w, h, cat:'top', shape:'dress', color:'#444444', title:'Charcoal dress'};
    })()];
});
const had = await page.evaluate(()=>[state.items.length, state.looks.length]);
await page.click('#addBtn');
await page.setInputFiles('#fileFit', D+'/garments/coat.png');
await page.waitForSelector('#fit.on:not(.busy) .piece',{timeout:8000});
await page.locator('.piece').nth(0).locator('.twin input').check();
await page.locator('.piece').nth(2).locator('.wear').click();
await page.locator('.piece').nth(3).locator('.split').click();
const two = await page.evaluate(()=>fitNow.pieces.slice(3).map(p=>p.cat+':'+Math.round(p.h)));
if(two.length!==2 || two[0].split(':')[0]!=='top' || Math.abs(two[0].split(':')[1]-80)>8) errs.push('split dress: '+two);
await page.locator('.piece').nth(3).locator('.wear').click(); await page.locator('.piece').nth(4).locator('.wear').click();
await page.locator('.piece').nth(1).locator('input').first().fill('My red boots');
await page.fill('#fitName','From a photo');
await page.screenshot({path:D+'/shots/06d-outfit-photo.png'});
await page.click('#fitSave');
await page.waitForSelector('#fit:not(.on)',{state:'attached'}); await page.waitForTimeout(400);
const got = await page.evaluate(()=>{ findOutfit = window.realFind; const l=state.looks.at(-1);
  return [state.items.length, state.looks.length, l.name, l.items.length, state.items.at(-1).title, state.items.filter(i=>i.worn).length]; });
if(JSON.stringify(got)!==JSON.stringify([had[0]+1,had[1]+1,'From a photo',2,'My red boots',2])) errs.push('outfit photo: '+had+' -> '+got);
const kept = await page.evaluate(()=>{ const l=state.looks.at(-1); return [!!l.photo, state.items.at(-1).seen?.[0]===l.id, !!document.querySelector('#looks .snap')]; });
if(kept.join()!=='true,true,true') errs.push('photo kept with outfit: '+kept);
await page.click('#looks .snap'); await page.waitForSelector('#snap.on');
await page.keyboard.press('Escape'); await page.waitForSelector('#snap:not(.on)',{state:'attached'});
// leave things as the rest of the run expects them
if(!await page.locator('.look.on').count() || !await page.locator('#mirror').isVisible()) errs.push('a new outfit photo did not open its outfit');
await page.evaluate(()=>{ state.looks.pop(); state.items.pop(); renderLooks(); renderAll(); save(); showTab('closet'); });

// a piece cut out before edges were evened gets tidied once, and keeps its original
const tidy = await page.evaluate(async()=>{ const it=state.items.at(-1), keep={src:it.src,cutMode:it.cutMode}; it.cutMode='outfit'; await evenAll();
  const r=[it.even===true, it.src!==keep.src, !!it.orig, it.src]; await evenAll(); r[3]=r[3]===it.src; Object.assign(it,keep); delete it.even; renderAll(); return r.join(); });
if(tidy!=='true,true,true,true') errs.push('tidying old cut-outs: '+tidy);

// shuffle
await page.click('#shuffle');
await page.waitForTimeout(600);

// export -> a real download
const dl = page.waitForEvent('download',{timeout:8000});
await page.click('#export');
const d1 = await dl;
if(!(await d1.path())) errs.push('export produced no file');

// backup -> download, then restore it back in (merge should add nothing)
const dl2 = page.waitForEvent('download',{timeout:8000});
await page.click('#menuBtn');
await page.click('#backup');
const d2 = await dl2;
const bak = D+'/backup.json';
await d2.saveAs(bak);
await page.setInputFiles('#restoreFile', bak);
await page.waitForTimeout(800);
const n = await page.locator('#closet .thumb').count();
if(n!==base+2) errs.push('restore-merge duplicated items: closet has '+n);

// a corrected file takes the place of older pieces, keeps outfits working, and can be undone
await page.evaluate(()=>{ window.b4=[state.items.map(i=>i.id).join(),JSON.stringify(state.looks)]; const old=state.items.at(-1);
  const f=new File([JSON.stringify({app:'sophie-closet',v:1,replaces:{[old.id]:'fixed-1'},state:{items:[{...old,id:'fixed-1',title:'Corrected',cutSrc:old.src,src:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',clean:true,even:true}],looks:[]}})],'x.json');
  const t=new DataTransfer(); t.items.add(f); const i=document.querySelector('#restoreFile'); i.files=t.files; i.dispatchEvent(new Event('change')); window.oldSrc=old.src; window.oldId=old.id; });
await page.waitForSelector('#toast.act');
const fixed = await page.evaluate(()=>{ const n=state.items.find(i=>i.id==='fixed-1'); return [!!n, n?.src===oldSrc, !n?.cutSrc, state.items.some(i=>i.id===oldId), state.looks.some(l=>l.items.some(x=>x.id===oldId))].join(); });
if(fixed!=='true,true,true,false,false') errs.push('corrected file: '+fixed);
await page.click('#toast button');
if(await page.evaluate(()=>b4[0]!==state.items.map(i=>i.id).join() || b4[1]!==JSON.stringify(state.looks))) errs.push('undoing a corrected file did not put things back');

// every outfit on one page: looking changes nothing, choosing puts the mirror beside the grid
const wearing = ()=>page.evaluate(()=>JSON.stringify([state.items.map(i=>[i.id,i.worn,i.dx,i.dy]),state.pose,state.backdrop,state.view]));
const wore = await wearing();
await page.click('[data-tab="looks"]');
await page.waitForFunction(()=>document.querySelector('.look') && !document.querySelector('#looks .wait'),null,{timeout:30000});
if(await page.evaluate(()=>$$('.look').length!==state.looks.length || $$('.look').some(c=>c.querySelectorAll('[data-view] img').length!==2))) errs.push('outfits: a picture is missing');
if(await wearing()!==wore) errs.push('outfits: looking changed what she wears');
if(await page.locator('#mirror').isVisible()) errs.push('outfits: do not fill the page');
await page.click('.look [data-view=flat]');
if(!await page.locator('#mirror').isVisible() || await page.evaluate(()=>state.view)!=='flat') errs.push('outfits: the pieces did not open the collage');
await page.click('.look [data-view="3d"]');
if(await page.evaluate(()=>state.view+is3D())!=='3dtrue') errs.push('outfits: the figure did not open in 3D');
await page.waitForTimeout(300);
await page.screenshot({path:D+'/shots/13-all-outfits.png'});
await page.fill('#fitName2','Sunday'); await page.keyboard.press('Enter');
if(await page.evaluate(()=>state.looks[0].name+$('.look .cap b').textContent)!=='SundaySunday') errs.push('outfits: renaming did not stick');
await page.keyboard.press('Escape');
if(await page.locator('#mirror').isVisible() || !await page.locator('#paneLooks').isVisible()) errs.push('outfits: Escape should close the outfit');
// a deleted outfit comes back with Undo
await page.hover('.look'); await page.click('.look .x');
if(await page.locator('.look').count()) errs.push('outfits: not deleted');
await page.click('#toast button');
if(await page.locator('.look').count()!==1) errs.push('outfits: undo did not bring it back');

// pencil opens editor; Escape closes it
await page.click('[data-tab="closet"]');
await page.hover('#closet .thumb');
await page.click('#closet .thumb .edit');
await page.waitForSelector('#modal.wide');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
if(await page.locator('#modal.on').count()) errs.push('Escape did not close the sheet');

// reload: everything persisted?
await page.reload(); await page.waitForSelector('#app.on');
await page.waitForTimeout(600);
const persist = await page.evaluate(()=>({items:document.querySelectorAll('#closet .thumb').length, looks:document.querySelectorAll('#looks .look').length}));
if(!await page.evaluate(()=>faces.length===3 && who()==='real')) errs.push('her own face was forgotten');
if(persist.items!==base+2||persist.looks!==1) errs.push('persistence broken: '+JSON.stringify(persist));
if(await page.locator('#coach.on').count()) errs.push('the welcome came back on the second visit');
await page.click('#menuBtn'); await page.click('#helloBtn');
if(!await page.locator('#coach.on').count()) errs.push('How it works did not start the lesson');
await page.keyboard.press('Escape');
if(await page.locator('#coach.on').count()) errs.push('Escape did not end the lesson');
await page.screenshot({path:D+'/shots/08-reloaded.png'});
await ctx.close();

await phone;
await browser.close();

console.log(errs.length ? 'ISSUES:\n'+errs.join('\n') : 'ALL CLEAN');
process.exitCode = errs.length ? 1 : 0;
