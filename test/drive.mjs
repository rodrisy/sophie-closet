import { chromium } from 'playwright';
const D = new URL('.', import.meta.url).pathname + 'fixtures';
const errs = [];
const browser = await chromium.launch();
// ---- phone pass, at the same time as the desktop one ----
const phone = (async()=>{
const ph = await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const pp = await ph.newPage();
pp.on('pageerror', e => errs.push('phone pageerror: '+e.message));
await pp.goto('http://localhost:8070/index.html');
await pp.fill('#code','waterlady'); await pp.press('#code','Enter');
await pp.waitForSelector('#app.on'); await pp.waitForTimeout(500);
await pp.screenshot({path:D+'/shots/09-phone.png'});
await pp.setInputFiles('#file', D+'/garments/coat.png');
await pp.waitForSelector('#modal.on',{timeout:8000}); await pp.waitForTimeout(600);
await pp.screenshot({path:D+'/shots/10-phone-review.png'});
await pp.click('#askNo'); await pp.waitForTimeout(500);
await pp.screenshot({path:D+'/shots/11-phone-editor.png'});
await pp.click('#finDone'); await pp.waitForTimeout(400);
await pp.click('#views [data-view="flat"]'); await pp.waitForTimeout(300);
await pp.screenshot({path:D+'/shots/12-phone-collage.png'});
if(await pp.evaluate(()=>{ const b=[...document.querySelectorAll('.over.tl > *')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()); return b.some(q=>q.right>innerWidth-4||q.left<4) || b.some((q,i)=>b.some((o,j)=>j>i && q.left<o.right&&o.left<q.right&&q.top<o.bottom&&o.top<q.bottom)); })) errs.push('phone: the collage buttons overlap or run off the screen');
await ph.close();
})().catch(e=>errs.push('phone: '+e.message));

const ctx = await browser.newContext({viewport:{width:1440,height:900}});
const page = await ctx.newPage();
page.on('console', m => { if(m.type()==='error') errs.push('console: '+m.text()); });
page.on('pageerror', e => errs.push('pageerror: '+e.message));

await page.goto('http://localhost:8070/index.html');
await page.screenshot({path:D+'/shots/01-gate.png'});

// wrong passcode is refused, right one enters
await page.fill('#code','nope'); await page.press('#code','Enter');
await page.waitForTimeout(300);
if(await page.locator('#app.on').count()) errs.push('wrong passcode let us in!');
await page.fill('#code','waterlady'); await page.press('#code','Enter');
await page.waitForSelector('#app.on');
await page.waitForTimeout(400);
await page.screenshot({path:D+'/shots/02-empty.png'});
await page.waitForFunction(()=>document.querySelectorAll('#closet .thumb').length===4,null,{timeout:15000});   // the starters
const base = await page.locator('#closet .thumb').count();   // starter pieces ship with the app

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
if(!await page.locator('#paneLooks').isVisible()) errs.push('saving did not show the Outfits tab');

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
if(await page.evaluate(()=>[...document.querySelectorAll('#closet .thumb img')].some((e,n)=>e.src!==state.items[n].src))) errs.push('closet tiles lost their photos');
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
if(await page.evaluate(()=>state.figure+Object.keys(v3.bodies).filter(k=>v3.bodies[k].visible).join())!=='foxfoxwalk,fox') errs.push('Juno the fox did not come: '+await page.evaluate(()=>Object.keys(v3.bodies).filter(k=>v3.bodies[k].visible).join()));
await page.screenshot({path:D+'/shots/06b3-fox.png'});
await page.click('#figures .btn:nth-child(1)');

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
await page.click('#addClose');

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
await page.evaluate(()=>{ state.looks.pop(); state.items.pop(); renderLooks(); renderAll(); save(); });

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
  const f=new File([JSON.stringify({app:'sophie-closet',v:1,replaces:{[old.id]:'fixed-1'},state:{items:[{...old,id:'fixed-1',title:'Corrected',cutSrc:old.src,src:'data:image/gif;base64,R0lGODlhAQABAAAAACw=',clean:true}],looks:[]}})],'x.json');
  const t=new DataTransfer(); t.items.add(f); const i=document.querySelector('#restoreFile'); i.files=t.files; i.dispatchEvent(new Event('change')); window.oldSrc=old.src; window.oldId=old.id; });
await page.waitForSelector('#toast.act');
const fixed = await page.evaluate(()=>{ const n=state.items.find(i=>i.id==='fixed-1'); return [!!n, n?.src===oldSrc, !n?.cutSrc, state.items.some(i=>i.id===oldId), state.looks.some(l=>l.items.some(x=>x.id===oldId))].join(); });
if(fixed!=='true,true,true,false,false') errs.push('corrected file: '+fixed);
await page.click('#toast button');
if(await page.evaluate(()=>b4[0]!==state.items.map(i=>i.id).join() || b4[1]!==JSON.stringify(state.looks))) errs.push('undoing a corrected file did not put things back');

// apply the saved look
await page.click('#looks .look .open');
await page.waitForTimeout(800);
await page.screenshot({path:D+'/shots/07-look-applied.png'});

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
if(persist.items!==base+2||persist.looks!==1) errs.push('persistence broken: '+JSON.stringify(persist));
await page.screenshot({path:D+'/shots/08-reloaded.png'});
await ctx.close();

await phone;
await browser.close();

console.log(errs.length ? 'ISSUES:\n'+errs.join('\n') : 'ALL CLEAN');
