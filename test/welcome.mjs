/* The first visit: the present, then the tour, done the way she would (mouse, finger, keyboard), and the ways out of both.
   Needs a server (python3 -m http.server 8070) and Playwright. SHOTS=folder/ keeps a picture of every stop. */
import { chromium } from 'playwright';
const U='http://localhost:8070/index.html', F=new URL('./fixtures/four-pieces.json',import.meta.url).pathname, S=process.env.SHOTS;
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']}), PHONE={viewport:{width:390,height:780},deviceScaleFactor:2,isMobile:true,hasTouch:true};
let bad=0; const ok=(n,c,x='')=>{ if(!c) bad++; console.log(c?'ok  ':'FAIL',n,c?'':JSON.stringify(x)); };
const open=async(n,o={},init)=>{ const cx=await br.newContext(o), pg=await cx.newPage(); pg.setDefaultTimeout(9000); pg.on('pageerror',e=>ok(n+': no page error',false,e.message)); if(init) await cx.addInitScript(init); await pg.goto(U); return pg; };
const IN=()=>sessionStorage.setItem('sc-in','1');
const at=pg=>pg.evaluate(()=>({id:STOPS[lesson]?.id, key:tour.hold ? 'well' : (tour.key||'').slice((STOPS[lesson]?.id||'').length), text:$('#coach p').textContent, coach:$('#coach').classList.contains('on'), nose:$('#nose').classList.contains('on'), gift:$('#gift').classList.contains('on'),
  photo:$('#print1').classList.contains('on'), inert:$('#app').inert, been:localStorage['sc-been'], welcomed:!!state.welcomed, n:state.items.length, touring:document.body.classList.contains('touring')}));
const clean=s=>!s.id && !s.coach && !s.nose && !s.gift && !s.photo && !s.inert && !s.touring;
const unwrap=async pg=>{                                    // tap it along, open it, and wait for the buttons
  for(let i=0;i<60 && await pg.evaluate(()=>$('#present')?.disabled!==false);i++){ await pg.mouse.click(40,300); await pg.waitForTimeout(130); }
  await pg.click('#present'); await pg.waitForTimeout(300); for(let i=0;i<14 && !await pg.locator('#giftRow .btn').count();i++){ await pg.mouse.click(40,300); await pg.waitForTimeout(200); }
};
await Promise.all(Object.entries({
  async laptop(){                                            // all of it, with a mouse, and a closet file on the way
    const pg=await open('laptop',{viewport:{width:1360,height:820}}); let k=0; const shot=async n=>S && await pg.screenshot({path:`${S}w${String(k++).padStart(2,'0')}-${n.replace('/','-')}.png`});
    ok('the passcode comes first',await pg.locator('#code').isVisible() && !await pg.locator('#gift.on').count());
    await pg.evaluate(()=>{ window.__said=[]; new MutationObserver(()=>{ const t=[...document.querySelectorAll('#giftSay p')].map(p=>p.textContent).join(' / '); if(t && __said.at(-1)!==t) __said.push(t); }).observe($('#gift'),{subtree:true,childList:true}); });
    await pg.fill('#code','lucyrules'); await pg.press('#code','Enter'); await unwrap(pg); await shot('present');
    const said=await pg.evaluate(()=>__said); ok('the message, line by line',said.join('|')===['Hi Sophie','So I was gonna hold your presents until we saw each other back in uni,','but I figured that’s too far away.','So I decided to give you a little something now.','The closet','The closet / Merry Christmas!'].join('|'),said);
    ok('her clothes are on the line',await pg.locator('#gift .rag').count()===8); await pg.click('#giftRow .btn'); await pg.waitForTimeout(500); ok('then the tour',(await at(pg)).id==='hello',await at(pg));
    await pg.setInputFiles('#restoreFile',F); await pg.waitForFunction(()=>state.items.length===4); const seen=[], texts=[]; let last='', same=0;
    for(const t0=Date.now();Date.now()-t0<55000;){
      const s=await at(pg), w=s.id+'/'+s.key; if(s.gift) break; if(!s.id){ ok('the tour gets to the end',false,last); break; }
      if(w===last){ if(++same>45){ ok('the tour moves on',false,w); break; } await pg.waitForTimeout(110); continue; }
      same=0; last=w; if(seen.at(-1)!==s.id) seen.push(s.id); texts.push(s.text); if(/well|cut/.test(s.key)) continue; await pg.waitForTimeout(S ? 900 : 350); await shot(w);
      if(w==='add/open') await pg.click('#addBtn');
      else if(w==='add/drag'){ await pg.waitForTimeout(500); const a=await pg.locator('#print1').boundingBox(), b=await pg.locator('#drop').boundingBox(); await pg.mouse.move(a.x+a.width/2,a.y+a.height/2); await pg.mouse.down(); await pg.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:8}); ok('the box lights up under the photo',await pg.evaluate(()=>$('#drop').classList.contains('drag') && $('#drop').getBoundingClientRect().width<500)); await pg.mouse.up(); }
      else if(w==='add/look') await pg.click('#askYes'); else if(w==='wear/') await pg.evaluate(()=>tiles.get(tour.pick).querySelector('.wear').click());
      else if(w==='spin/'){ const a=await pg.locator('#stageWrap').boundingBox(); await pg.mouse.move(a.x+a.width/2,a.y+a.height/2); await pg.mouse.down(); await pg.mouse.move(a.x+a.width/2+140,a.y+a.height/2,{steps:8}); await pg.mouse.up(); }
      else if(s.key==='open' && s.id!=='outfits') await pg.click('#sceneBtn'); else if(w==='dance/pick') await pg.click('#moves .btn:nth-child(2)'); else if(w==='us/pick') await pg.click('#figures .btn:nth-child(3)'); else if(w==='place/pick') await pg.click('#backdrops .place');
      else if(w==='flat/press') await pg.click('#views .btn:nth-child(2)'); else if(w==='save/save'){ ok('back to her in 3D after the reindeer and the collage',await pg.evaluate(()=>state.figure==='sophie' && state.view==='3d')); await pg.click('#saveLook'); } else if(w==='save/name'){ await pg.fill('#lookName','First one'); await pg.click('#nameOk'); }
      else if(w==='outfits/tab') await pg.click('#tabLooks'); else if(w==='outfits/open') await pg.locator('#looks .look .open').first().click(); else if(w==='find/') await pg.fill('#find','red'); else await pg.click('#coach .btn.go');
    }
    ok('every stop, in order',seen.join(' ')==='hello hung add wear spin dance us place flat save outfits find view worn shop safe',seen.join(' '));
    ok('they talk to her, not about her',!texts.some(t=>/\b(she|her|hers|she's)\b/i.test(t)),texts); ok('it says what came in',texts.some(t=>/^4 pieces?/.test(t)),texts);
    const e=await pg.evaluate(()=>({w:state.items.some(i=>i.id==='practice-jumper'&&i.name==='Christmas jumper'&&i.shape==='long'), l:state.looks.length, f:state.figure, m:state.move, b:!!BACKDROPS[state.backdrop].photo||state.looks.at(-1).backdrop>0, s:$('#giftSay').textContent})); ok('what she did is kept',e.w&&e.l===1&&e.f==='sophie'&&!!e.m,e); ok('Merry Christmas again at the end',/Merry Christmas/.test(e.s),e.s);
    await pg.waitForTimeout(300); await shot('end'); await pg.click('#giftRow .btn'); await pg.waitForTimeout(700); const z=await at(pg); ok('and then the closet is hers',clean(z)&&z.welcomed&&z.been==='done',z);
    await pg.reload(); await pg.waitForSelector('#closet .thumb'); await pg.waitForTimeout(600); ok('next time there is neither',clean(await at(pg)),await at(pg)); await pg.context().close();
  },
  async phone(){                                             // with a finger, and closing it halfway
    const pg=await open('phone',PHONE,IN); await pg.waitForSelector('#present',{state:'attached'}); await unwrap(pg); await pg.locator('#giftRow .btn').tap(); await pg.waitForTimeout(400); await pg.locator('#coach .btn.go').tap(); await pg.waitForTimeout(300); await pg.locator('#addBtn').tap(); await pg.waitForTimeout(1100);
    const a=await pg.locator('#print1').boundingBox(), b=await pg.locator('#drop').boundingBox(), c=await pg.context().newCDPSession(pg), T=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd' ? [] : [{x,y}]}), x0=a.x+a.width/2, y0=a.y+a.height/2, x1=b.x+b.width/2, y1=b.y+b.height/2;
    ok('the photo covers neither the words nor the box',a.y>(await pg.locator('#coach').boundingBox()).height-8 && a.y+a.height<b.y+4,{a,b});
    await T('touchStart',x0,y0); await T('touchMove',x0+5,y0+50); await T('touchEnd'); await pg.waitForTimeout(600); const h=await pg.locator('#print1').boundingBox(); ok('let go too early and it goes back',Math.abs(h.y-a.y)<14 && (await at(pg)).n===0,h);
    await T('touchStart',x0,y0); for(let i=1;i<=8;i++) await T('touchMove',x0+(x1-x0)*i/8,y0+(y1-y0)*i/8); await T('touchEnd'); await pg.waitForSelector('#askYes',{state:'visible'}); await pg.waitForTimeout(700);
    const box=await pg.locator('#askYes').boundingBox(), co=await pg.locator('#coach').boundingBox(), sh=await pg.locator('#sheet .box, .veil.on .box').first().boundingBox(); ok('the review is not hidden behind them',box.y>co.y+co.height && sh.y>=co.y+co.height-1,{box,co,sh});
    ok('the practice jumper stays out of the cloud',await pg.evaluate(()=>state.items[0].id==='practice-jumper' && shelf().size===0));
    ok('its reindeer is not cut out with the background',await pg.evaluate(async()=>{ const im=new Image(); im.src=state.items[0].src; await im.decode(); const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d'); x.drawImage(im,0,0); const w=Math.round(im.width*.3), h=Math.round(im.height*.5), d=x.getImageData(Math.round(im.width*.35),Math.round(im.height*.25),w,h).data; for(let i=3;i<d.length;i+=4) if(d[i]<200) return false; return true; }));
    await pg.locator('#askYes').tap(); await pg.waitForFunction(()=>STOPS[lesson]?.id==='spin' && !tour.hold); await pg.waitForTimeout(500); await pg.reload(); await pg.waitForFunction(()=>lesson>=0); const s=await at(pg); ok('closed halfway, it carries on from there',s.id==='spin' && !s.gift && s.n===1,s);
    const wide=await pg.evaluate(()=>document.documentElement.scrollWidth-innerWidth); ok('nothing sticks out of the screen',wide<=0,wide); await pg.context().close();
  },
  async out(){                                               // the ways out, and back in
    const pg=await open('out',PHONE,IN); await pg.waitForSelector('#giftSkip'); await pg.waitForTimeout(500); await pg.click('#giftSkip'); await pg.waitForTimeout(700); let s=await at(pg); ok('Skip goes to the closet, without the tour',clean(s) && s.been==='done',s);
    await pg.reload(); await pg.waitForSelector('#closet .empty'); await pg.waitForTimeout(600); ok('and it does not come back',clean(await at(pg)),await at(pg));
    await pg.click('#menuBtn'); await pg.click('#giftBtn'); await pg.waitForTimeout(400); s=await at(pg); ok('More has the present again',s.gift && s.inert,s); await pg.keyboard.press('Escape'); await pg.waitForTimeout(700); ok('Escape puts it away',clean(await at(pg)),await at(pg));
    await pg.click('#menuBtn'); await pg.click('#helloBtn'); await pg.waitForTimeout(300); ok('More has the tour again',(await at(pg)).id==='hello'); await pg.click('#coach button:has-text("End tour")'); await pg.waitForTimeout(300); ok('End tour leaves nothing behind',clean(await at(pg)),await at(pg));
    await pg.click('#menuBtn'); await pg.click('#helloBtn'); await pg.waitForTimeout(200); for(let i=0;i<30 && (await at(pg)).id;i++){ await pg.locator('#coach .row button').last().click(); await pg.waitForTimeout(250); } await pg.waitForTimeout(300); ok('skipping every step of it, with nothing in the closet, still ends well',/That’s everything/.test(await pg.textContent('#giftSay')),await at(pg)); await pg.context().close();
  },
  async calm(){                                              // less motion, and only the keyboard
    const pg=await open('calm',{viewport:{width:1100,height:700},reducedMotion:'reduce'},IN); await pg.waitForSelector('#present:not([disabled])',{timeout:30000}); await pg.keyboard.press('Enter'); await pg.waitForSelector('#giftRow .btn:has-text("Show")'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(500); ok('with less motion, by keyboard alone',(await at(pg)).id==='hello',await at(pg)); await pg.context().close();
  }
}).map(([n,f])=>f().catch(e=>ok(n+' ran',false,e.message.split('\n').slice(0,3).join(' ')))));
console.log(bad ? bad+' FAILED' : 'all good'); await br.close(); process.exit(bad ? 1 : 0);
