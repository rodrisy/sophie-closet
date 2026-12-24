/* The cloud, on two devices: a laptop and a phone, against a stand-in for Firebase that keeps to the same rules
   (database.rules.json). Changes go up by themselves; nothing comes down until Backup from cloud is pressed.
   Nothing here goes online. Needs Playwright; it serves the page itself.
     node test/cloud.mjs [a closet file, to time it and take pictures] */
import { chromium } from 'playwright'; import http from 'http'; import fs from 'fs';
const F=new URL('./fixtures/four-pieces.json',import.meta.url).pathname, PORT=8071, HERE='http://localhost:'+PORT, REAL=process.argv[2];
let bad=0; const ok=(n,c,x='')=>{ if(!c) bad++; console.log(c?'ok  ':'FAIL',n,c?'':x); };

/* ---- the stand-in ---- */
let db={}, down=false, log=[];
const at=(o,p)=>p.reduce((a,k)=>a?.[k],o), put=(o,p,v)=>{ const l=p.pop(); let a=o; for(const k of p) a=a[k]??={}; if(v===null) delete a[l]; else a[l]=v; };
const server=http.createServer((q,s)=>{
  let body=''; q.on('data',d=>body+=d).on('end',()=>{
    const u=new URL(q.url,HERE), H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'*','Access-Control-Allow-Headers':'*'};
    const say=(c,o)=>{ s.writeHead(c,{...H,'Content-Type':'application/json'}); s.end(JSON.stringify(o)); };
    if(q.method==='OPTIONS') return say(200,{});
    if(down) return q.socket.destroy();
    const path=u.pathname.replace(/\.json$/,'').split('/').filter(Boolean);
    if(path[0]!=='closets' || path[1]!=='lucyrules') return say(401,{error:'Permission denied'});
    if(q.method==='GET'){ let v=at(db,path)??null; log.push('GET '+path.slice(2).join('/')); if(u.searchParams.get('shallow') && v && typeof v==='object') v=Object.fromEntries(Object.keys(v).map(k=>[k,true])); return say(200,v); }
    if(q.method==='PATCH'){
      const sets=Object.entries(JSON.parse(body)).map(([k,v])=>[[...path,...k.split('/')],v]); log.push(`PATCH ${path.slice(2).join('/')} ${sets.length} ${body.length}`);
      if(sets.some(([p])=>/[.$#\[\]]/.test(p.join('')))) return say(400,{error:'Invalid key'});
      for(const [p,v] of sets){ if(!['rec','pic'].includes(p[2])) return say(401,{error:'Permission denied'}); if(p[2]==='rec' && v){ const was=at(db,p); if(v.r!==(was ? was.r+1 : 1)) return say(401,{error:'Permission denied'}); } }      // the revision rule
      for(const [p,v] of sets) put(db,[...p],v);
      s.writeHead(204,H); return s.end();
    }
    say(405,{});
  });
}).listen(PORT);

/* ---- two devices ---- */
const page=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'), plain=page.replace(/const CLOUD = '.*?';/,"const CLOUD = '';"), online=page.replace(/const CLOUD = '.*?';/,`const CLOUD = '${HERE}';`);
const web=http.createServer((q,s)=>{ s.writeHead(200,{'Content-Type':'text/html'}); s.end(q.url.startsWith('/plain') ? plain : online); }).listen(PORT+1);
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist']});
const PHONE={viewport:{width:390,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true};
const device=async(name,opt={},file='index.html')=>{
  const cx=await br.newContext(opt); await cx.addInitScript(()=>{ sessionStorage.setItem('sc-in','1'); localStorage.setItem('sc-been','done'); });
  const open=async()=>{ const pg=await cx.newPage(); pg.setDefaultTimeout(12000); pg.on('pageerror',e=>ok(name+': no page error',false,e.message)); await pg.goto(`http://localhost:${PORT+1}/${file}`); await pg.waitForSelector('#closet .empty,#closet .thumb'); return pg; };
  return {cx,open,pg:await open()};
};
const until=(pg,fn,ms=12000)=>pg.waitForFunction(fn,null,{timeout:ms}).then(()=>true,()=>false);
const sent=pg=>until(pg,()=>!waiting&&!busy), pull=async(pg,ms)=>{ await pg.evaluate(()=>{ closePops(); }); await pg.click('#menuBtn'); await pg.click('#fromCloud'); await until(pg,()=>!busy,ms); };
const names=pg=>pg.evaluate(()=>state.items.map(i=>nameOf(i)).sort().join('|')), toast=pg=>pg.evaluate(()=>document.querySelector('#toast').textContent);
const same=async(a,b)=>{ const f=()=>{ const tidy=(_,v)=>v && typeof v==='object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v; return state.items.map(({worn,dx,dy,scale,rot,...r})=>JSON.stringify(r,tidy)).sort().join()+state.looks.map(l=>JSON.stringify(l,tidy)).sort().join(); }; return await a.evaluate(f)===await b.evaluate(f); };
const edit=(pg,id,o)=>pg.evaluate(([id,o])=>{ Object.assign(state.items.find(i=>i.id===id),o); renderAll(); return save(); },[id,o]);
const has=(pg,t)=>pg.evaluate(t=>state.items.some(i=>i.title===t),t), rec=k=>db.closets?.lucyrules?.rec?.[k], cloud=()=>db.closets?.lucyrules||{};

try{
 if(REAL){
  const S=process.env.SHOTS, L=await device('laptop',{viewport:{width:1360,height:820}}), a=L.pg; if(S) await a.screenshot({path:S+'d0.png'});
  let t=Date.now(); await a.setInputFiles('#restoreFile',REAL); await until(a,()=>state.items.length>60); await a.evaluate(()=>teach(-1)); ok('all of it goes up',await sent(a)); console.log('  up after',Date.now()-t,'ms,',(JSON.stringify(db).length/1048576).toFixed(1),'MB,',Object.keys(cloud().pic).length,'pictures');
  const P=await device('phone',PHONE), b=P.pg, cdp=await P.cx.newCDPSession(b); if(S) await b.screenshot({path:S+'m0.png'});
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:10e6/8,uploadThroughput:3e6/8}); await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  t=Date.now(); await b.click('#closet .empty .btn.go'); await b.waitForTimeout(1500); if(S) await b.screenshot({path:S+'m1.png'}); ok('and comes down on a slow phone',await until(b,()=>state.items.length>60&&!busy,50000)); console.log('  down after',Date.now()-t,'ms'); await b.waitForTimeout(2500); if(S) await b.screenshot({path:S+'m2.png'});
  ok('piece for piece the same',await same(a,b)); ok('with her face',await b.evaluate(()=>faces.length===10&&who()==='real')); ok('every outfit whole',await b.evaluate(()=>state.looks.every(l=>lookItems(l).length===l.items.length)));
  await b.evaluate(()=>teach(-1)); await b.click('#menuBtn'); await b.waitForTimeout(300); if(S) await b.screenshot({path:S+'m3.png'});
 }else{
  const L=await device('laptop',{viewport:{width:1360,height:820}}); let a=L.pg;
  await pull(a); ok('an empty cloud says so',/Nothing is in the cloud yet/.test(await toast(a)),await toast(a));
  await a.setInputFiles('#restoreFile',F); await until(a,()=>state.items.length===4);
  await a.evaluate(()=>{ teach(-1); state.items.forEach((i,k)=>{ i.id='mine.'+k+'/x'; i.even=true; }); state.items[0].worn=true; state.looks.push({id:'look1',name:'Sunday',pose:'stand',backdrop:0,thumb:state.items[0].src,items:[{id:state.items[0].id,dx:0,dy:0,scale:1,rot:0,cat:'top',shape:'hoodie',color:'#ffffff'}]}); renderAll(); renderLooks(); return save(); });
  ok('adding clothes puts them in the cloud by itself',await sent(a) && Object.keys(cloud().rec||{}).length===5,Object.keys(cloud().rec||{}).join());
  ok('each picture once',Object.keys(cloud().pic).length===new Set(await a.evaluate(()=>[...state.items.flatMap(i=>[i.src,i.orig]),state.looks[0].thumb].filter(v=>v?.startsWith('data:')&&v.length>200))).size);

  const P=await device('phone',PHONE); let b=P.pg; log=[]; await b.waitForTimeout(2500);
  ok('a phone asks for nothing by itself',!log.length && await b.evaluate(()=>state.items.length)===0,log.join()); await b.evaluate(()=>teach(STOPS.findIndex(x=>x.id==='cloud'))); await b.waitForTimeout(300); ok('the tour points at the button',/Press Backup from cloud/.test(await b.textContent('#coach p'))); await b.click('#closet .empty .btn.go');
  ok('Backup from cloud brings the closet',await until(b,()=>state.items.length===4&&state.looks.length===1&&!busy)); ok('piece for piece the same',await same(a,b)); ok('with nothing on yet',await b.evaluate(()=>state.items.every(i=>!i.worn))); ok('and the tour says what came',await until(b,()=>/^4 pieces and 1 outfit, all hung up/.test(document.querySelector('#coach p').textContent)),await b.textContent('#coach p')); await b.evaluate(()=>teach(-1)); await sent(b);

  log=[]; await edit(a,'mine.0/x',{title:'Favourite hoodie'}); await sent(a); ok('a new name goes up without any picture',log.length===1 && /^PATCH  1 /.test(log[0]) && +log[0].split(' ').pop()<3000,log.join('; '));
  await b.bringToFront(); await b.waitForTimeout(2500); ok('and does not come down by itself',!await has(b,'Favourite hoodie')); await pull(b); ok('until she presses the button',await has(b,'Favourite hoodie') && /1 updated/.test(await toast(b)) && (await b.locator('.tag').allTextContents()).includes('Favourite hoodie'),await toast(b));
  await pull(b); ok('pressed again, it says there is nothing new',/already have everything/.test(await toast(b)),await toast(b));
  log=[]; await b.evaluate(()=>document.querySelectorAll('.thumb .wear')[1].click()); await b.waitForTimeout(2500); ok('trying things on sends nothing',!log.length,log.join('; ')); await sent(a); await sent(b);

  // both change things before either presses the button
  await edit(a,'mine.1/x',{title:'From the laptop'}); await sent(a); await edit(b,'mine.1/x',{color:'#123456'}); await b.evaluate(()=>{ state.items.push({...state.items[0],id:'new-b',title:'Bought on the phone',worn:false}); renderAll(); return save(); }); await sent(b);
  ok('two changes to one piece are both in the cloud',/From the laptop/.test(rec('i_mine~2e1~2fx').j) && /#123456/.test(rec('i_mine~2e1~2fx').j),rec('i_mine~2e1~2fx').j); ok('and neither screen moved by itself',!await has(b,'From the laptop') && !await has(a,'Bought on the phone'));
  await edit(b,'mine.1/x',{accent:'#abcdef'}); await sent(b); ok('changing it again keeps the other change',/From the laptop/.test(rec('i_mine~2e1~2fx').j) && /#abcdef/.test(rec('i_mine~2e1~2fx').j));
  await pull(a); await pull(b); await sent(a); await sent(b); ok('after the button, both have it all',await has(a,'Bought on the phone') && await has(b,'From the laptop') && await same(a,b),await names(a)+' / '+await names(b));

  // no internet
  down=true; await edit(b,'mine.0/x',{title:'Changed on the train'}); await until(b,()=>waiting&&tries>0); await b.click('#menuBtn'); ok('no internet: it says it will send it later',/Waiting for the internet/.test(await b.textContent('#cloudSay')),await b.textContent('#cloudSay')); await b.click('#fromCloud'); await until(b,()=>!busy); ok('and the button says why nothing came',/can’t be reached/.test(await toast(b)),await toast(b));
  down=false; await b.evaluate(()=>dispatchEvent(new Event('online'))); await sent(b); ok('back online, it goes up',/Changed on the train/.test(rec('i_mine~2e0~2fx').j)); await pull(a);

  // deleting, and changing your mind
  await sent(a); const pics=Object.keys(cloud().pic).length; await a.evaluate(()=>{ window.gone=state.items.find(i=>i.id==='mine.2/x'); state.items=state.items.filter(i=>i!==gone); renderAll(); return save(); }); await sent(a);
  ok('a deleted piece leaves the cloud, picture and all',rec('i_mine~2e2~2fx').gone && !rec('i_mine~2e2~2fx').j && Object.keys(cloud().pic).length<pics); ok('and stays on the phone for now',await b.evaluate(()=>state.items.some(i=>i.id==='mine.2/x'))); await pull(b); ok('until the button',!await b.evaluate(()=>state.items.some(i=>i.id==='mine.2/x')) && /1 taken out/.test(await toast(b)),await toast(b));
  await b.click('#toast button'); await sent(b); ok('Undo keeps it, and puts it back in the cloud',await b.evaluate(()=>state.items.some(i=>i.id==='mine.2/x')) && !!rec('i_mine~2e2~2fx').j); await pull(a); ok('and it is back on the laptop',await a.evaluate(()=>state.items.find(i=>i.id==='mine.2/x')?.src.length>200)); await sent(a);
  await edit(b,'mine.3/x',{title:'Still love these'}); await sent(b); await a.evaluate(()=>{ state.items=state.items.filter(i=>i.id!=='mine.3/x'); renderAll(); return save(); }); await sent(a); ok('deleted on one but changed on the other: it stays',/Still love these/.test(rec('i_mine~2e3~2fx').j||'')); await pull(a); ok('and comes back with the button',await has(a,'Still love these'));

  // the phone loses everything; the cloud is emptied; two tabs
  await sent(a); await pull(b); await sent(b); const before=await names(a); await b.evaluate(async()=>{ clearTimeout(sendTimer); link=null; await DB.go('readwrite',s=>s.clear()); }); await b.close(); b=await P.open(); await b.waitForTimeout(2200);
  ok('a phone that lost its closet deletes nothing',Object.values(cloud().rec).filter(r=>!r.gone).length===6,Object.values(cloud().rec).filter(r=>!r.gone).length); await b.click('#closet .empty .btn.go'); await until(b,()=>state.items.length===5&&!busy); ok('and gets it all back',await names(b)===before && await same(a,b),await names(b)); await b.evaluate(()=>teach(-1)); await sent(b);
  const O=await device('opened the file twice'); await O.pg.evaluate(x=>{ Object.assign(state,JSON.parse(x)); state.welcomed=true; renderAll(); renderLooks(); return save(); },await a.evaluate(()=>JSON.stringify(state))); log=[]; await sent(O.pg); ok('the same closet opened from a file sends nothing twice',!log.some(l=>/^PATCH/.test(l)),log.join('; '));
  const a2=await L.open(); await a2.evaluate(()=>{ state.items[0].title='From the second tab'; renderAll(); return save(); }); await sent(a2); await a.evaluate(()=>{ state.items[1].title='From the first tab'; }); await a2.close(); await a.bringToFront(); await a.waitForTimeout(600); await edit(a,'mine.1/x',{title:'From the first tab'}); await sent(a); ok('two open tabs both get through',/From the second tab/.test(JSON.stringify(cloud().rec)) && /From the first tab/.test(JSON.stringify(cloud().rec)));
  db={}; await edit(a,'mine.1/x',{title:'After the cloud was emptied'}); await sent(a); ok('an emptied cloud is filled again',Object.values(cloud().rec||{}).filter(r=>!r.gone).length===6,Object.keys(cloud().rec||{}).length);

  const off=await device('no address',{},'plain.html'), out=[]; off.cx.on('request',r=>/firebase|8071/.test(r.url())&&out.push(r.url())); await off.pg.setInputFiles('#restoreFile',F); await until(off.pg,()=>state.items.length===4); await off.pg.waitForTimeout(2000); ok('without an address, nothing shows and nothing is sent',!out.length && await off.pg.evaluate(()=>document.querySelector('#fromCloud').hidden),out.join());
 }
}catch(e){ ok('ran to the end',false,e.message.split('\n')[0]); }
console.log(bad?bad+' FAILED':'ALL CLEAN'); await br.close(); server.closeAllConnections(); server.close(); web.close(); process.exit(bad?1:0);
