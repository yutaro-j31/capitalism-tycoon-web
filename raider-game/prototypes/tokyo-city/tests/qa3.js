const {chromium}=require('playwright'); const fs=require('fs');
const URL=process.env.URL||'file://'+require('path').resolve(__dirname,'../dist/tokyo-city.html');
const OUT=process.env.OUT||'/home/user/capitalism-tycoon-web/raider-game/prototypes/tokyo-city/shots/v3/'; fs.mkdirSync(OUT,{recursive:true});
const only=process.argv[2]||'all'; const rep={}; const net=[];
const ok=(k,v,d)=>{rep[k]={result:v===null?'未検証':v?'成功':'失敗',detail:d};console.log((v===null?'UNVERIFIED ':v?'PASS ':'FAIL ')+k+(d!==undefined?' '+JSON.stringify(d).slice(0,300):''));};
(async()=>{
 const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--js-flags=--expose-gc','--enable-precise-memory-info']});
 const open=async(hash,ctxo)=>{const ctx=await b.newContext(ctxo||{viewport:{width:1280,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'||(m.type()==='warning'&&!/GPU stall|ReadPixels|WEBGL_debug/.test(m.text())))errs.push(m.type()+': '+m.text())});p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))net.push(r.url())});
   await p.addInitScript(()=>{window.__keepBuffer=true;});await p.goto(URL+'#qa&'+(hash||'style=B'),{timeout:300000});await p.waitForFunction(()=>(window.__city&&window.__city.ready&&window.__mock)||!document.getElementById('fatal').hidden,null,{timeout:400000});
   await p.evaluate(()=>{try{localStorage.removeItem('cityproto-state-test');localStorage.removeItem('cityproto-fav-test');}catch(e){} const C=window.__city;C.st.anim=false;C.rt.animate=false;window.CityMap.resetState();});return {ctx,p,errs};};
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const settle=async(p,ms)=>{await wait(ms||150);await p.waitForFunction(()=>!window.__city.tw,null,{timeout:60000});await wait(150);}; /* wait for the camera tween to finish (software rendering is slow) */
 /* ---------- 1. determinism: two independent generations, three seeds; interference ---------- */
 if(only==='all'||only==='gen'){
  const {ctx,p,errs}=await open('style=B');
  const g=await p.evaluate(async()=>{const C=window.__city,P0=CE.PROFILES.tokyo,out={};
   const norm=G=>JSON.stringify({parcels:G.lots.map(l=>[l.id,l.type,l.floors,+l.cx.toFixed(2),+l.cz.toFixed(2),+l.w.toFixed(2),+l.d.toFixed(2),+l.rot.toFixed(4)]),buildings:G.buildings.map(b=>[b.buildingId,b.modelId,b.kind]),facilities:G.defaultFacilities});
   for(const seed of [1868,7,424242]){const prof=Object.assign({},P0,{seed});const a=CE.generate(prof,'B',{renderer:C.renderer}),na=norm(a),ca=a.check();CE.disposeTree(a.root);const b=CE.generate(prof,'B',{renderer:C.renderer}),nb=norm(b);CE.disposeTree(b.root);out[seed]={same:na===nb,lots:a.lots.length,buildings:a.buildings.length,check:ca,len:na.length};}
   return out;});
  for(const [s,v] of Object.entries(g)){ok(`determinism seed ${s}: two generations identical (parcels/buildings/facilities normalised)`,v.same,{lots:v.lots,buildings:v.buildings});ok(`interference seed ${s}: 0`,Object.values(v.check).every(x=>x===0),v.check);}
  ok('seed changes the city (1868 vs 7 differ)',g[1868].len!==g[7].len||g[1868].lots!==g[7].lots);
  /* intentional crossings: report heights */
  const ex=await p.evaluate(()=>{const P=CE.PROFILES.tokyo;return {rails:P.rails.map(r=>({id:r.id,deck:r.deck,why:'高架鉄道（道路・建物の上を通過、橋脚は車道を避ける）'})),expressway:{y:P.expressway.y,why:'首都高（河川上・護岸沖の橋脚）'},decks:P.decks.map(d=>({name:d.name,y:d.y,why:'歩行者デッキ（車道の上 6.5 m、足元の敷地は予約済み）'})),bridges:'道路が水面を渡る区間は橋（桁と欄干、長い区間は橋脚）'};});
  rep.crossings=ex; ok('intentional bridges/viaducts recorded with heights',true,ex);
  const uv=await p.evaluate(()=>{const C=window.__city;let wu=0,wv=0,n=0;for(const gr of C.gen.groups.values())for(const L of [1,2])for(const m of gr.meshes[L]){if(m.userData.slot!=='f')continue;const P=m.geometry.attributes.position.array,U=m.geometry.attributes.uv.array;for(let i=0;i<P.length/3;i+=3){for(const [a,b] of [[i,i+1],[i+1,i+2]]){const len=Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]),du=Math.abs(U[a*2]-U[b*2]),dv=Math.abs(U[a*2+1]-U[b*2+1]);if(len<1)continue;if(du>0.01&&dv<0.01)wu=Math.max(wu,len/du);if(dv>0.01&&du<0.01)wv=Math.max(wv,len/dv);n++;}}}return {maxBayM:+wu.toFixed(2),maxFloorM:+wv.toFixed(2),edges:n};});
  ok('facade UV not stretched (window bay ≤ 6 m, floor ≤ 5 m)',uv.maxBayM<=6&&uv.maxFloorM<=5,uv);
  ok('gen no JS errors',errs.length===0,errs.slice(0,3));await ctx.close();
 }
 /* ---------- 2. navigation: 5 systems by real clicks, back/close, search, notifications, locks ---------- */
 if(only==='all'||only==='nav'){
  for(const vp of [['desktop',{viewport:{width:1280,height:800}}],['iphone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
   const {ctx,p,errs}=await open('style=B',vp[1]);const tag=vp[0];
   const camEq=(a,b)=>Math.abs(a.tx-b.tx)<1&&Math.abs(a.tz-b.tz)<1&&Math.abs(a.span-b.span)<1&&Math.abs(a.yaw-b.yaw)<1e-3;
   const round=async(fac,fn,extra)=>{
     await settle(p);const cam0=await p.evaluate(()=>window.CityMap.camera());
     await p.evaluate(f=>window.CityMap.focus(f),fac);await settle(p);
     const panel=await p.evaluate(()=>!document.getElementById('panel').hidden);
     await p.click(`.p-acts .btn[data-fn="${fn}"]`);await settle(p,400);
     const fsOpen=await p.evaluate(()=>!document.getElementById('fs').hidden&&document.querySelector('.fs-title').textContent);
     const sel=await p.evaluate(()=>window.CityMap.selected&&window.CityMap.selected.parcelId);
     if(extra)await extra();
     await p.click('#fs-back');await settle(p,400);const backPanel=await p.evaluate(()=>!document.getElementById('panel').hidden&&document.getElementById('fs').hidden);const sel2=await p.evaluate(()=>window.CityMap.selected&&window.CityMap.selected.parcelId);
     await p.click(`.p-acts .btn[data-fn="${fn}"]`);await settle(p,400);await p.click('#fs-close');await settle(p,400);
     const cam1=await p.evaluate(()=>window.CityMap.camera()),closed=await p.evaluate(()=>document.getElementById('panel').hidden&&document.getElementById('fs').hidden);
     return {panel,fsOpen,backPanel,sameSel:sel===sel2,closed,camRestored:camEq(cam0,cam1)};};
   const R={};
   R.hq=await round('hq','hq.grp');
   R.exchange=await round('exchange','ex.trade',async()=>{await p.click('.fs-body [data-a="buy"]');await wait(300);});
   R.bank=await round('bank','bank.loan',async()=>{await p.click('.fs-body [data-a="borrow"]');await wait(300);});
   R.company=await round('rival2','co.detail');
   R.realestate=await round('re','re.list');
   for(const [k,v] of Object.entries(R))ok(`nav[${tag}] ${k}: building→panel→function→back→close restores camera & selection`,v.panel&&!!v.fsOpen&&v.backPanel&&v.sameSel&&v.closed&&v.camRestored,v);
   if(tag==='iphone'){await p.evaluate(()=>window.CityMap.focus('exchange'));await wait(800);await p.click('.p-acts .btn[data-fn="ex.list"]');await wait(900);
     const vis=await p.evaluate(()=>{const C=window.__city,r=C.sel,v=new THREE.Vector3(r.top[0],r.top[1]-6,r.top[2]).project(C.cam),y=(1-v.y)/2*innerHeight,top=document.getElementById('fs').getBoundingClientRect().top;return {buildingY:Math.round(y),sheetTop:Math.round(top)};});
     await p.screenshot({path:OUT+'nav-iphone-sheet.jpg',quality:82});ok('nav[iphone] selected building stays visible above the bottom sheet',vis.buildingY<vis.sheetTop,vis);await p.click('#fs-close');await wait(800);}
   /* search -> facility; notification -> facility; favourites */
   await p.click('#searchbtn');await p.fill('#search input','証券');await wait(200);await p.click('#search [data-go="fac:exchange"]');await wait(900);
   ok(`nav[${tag}] search → facility`,await p.evaluate(()=>{const s=window.CityMap.selected;return !!s&&s.facilityId==='exchange';}));
   await p.click('.p-acts .btn.fav');await p.click('#panel-close');await wait(700);await p.click('#searchbtn');await wait(200);
   const favOk=await p.evaluate(()=>[...document.querySelectorAll('#search .row')].some(r=>/★/.test(r.textContent)));ok(`nav[${tag}] favourite listed in search`,favOk);
   await p.click('#search [data-close]');await p.click('#bell');await wait(200);await p.click('#notes [data-go="fac:bank"]');await wait(900);
   ok(`nav[${tag}] notification → facility`,await p.evaluate(()=>{const s=window.CityMap.selected;return !!s&&s.facilityId==='bank';}));await p.click('#panel-close');await wait(700);
   /* function search goes through the same gate */
   await p.evaluate(()=>{window.__mock.s.stage=1;});await p.click('#searchbtn');await p.fill('#search input','TOB');await wait(200);
   const lockedRow=await p.evaluate(()=>[...document.querySelectorAll('#search .row')].map(r=>r.textContent).join('|'));await p.click('#search [data-go="fn:co.tob"]');
   /* the screen opens after the camera flies to the company (slower on desktop since 5C); wait for it (max 6 s) instead of a fixed 1.7 s, and record the time */
   const t0=Date.now();const lockShown=await p.waitForFunction(()=>!document.getElementById('fs').hidden&&!!document.querySelector('.fs-body .lockbox'),null,{timeout:6000}).then(()=>true,()=>false);ok(`nav[${tag}] locked function via search shows the unlock condition (no bypass)`,/🔒/.test(lockedRow)&&lockShown,{lockedRow,ms:Date.now()-t0});
   const bypass=await p.evaluate(()=>window.__bridge.request({kind:'tob',companyId:'c2'}));ok(`nav[${tag}] intent sent directly is refused by the economy gate`,!bypass.ok&&/大株主/.test(bypass.error),bypass.error);
   await p.click('#fs-close');await wait(600);await p.evaluate(()=>{window.__mock.s.stage=3;});
   /* world map round trip keeps camera */
   await settle(p);const c0=await p.evaluate(()=>window.CityMap.camera());await p.click('#world');await wait(500);const wOpen=await p.evaluate(()=>!document.getElementById('worldmap').hidden);
   await p.evaluate(()=>document.querySelector('[data-city="lon"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));await wait(200);const stillWorld=await p.evaluate(()=>!document.getElementById('worldmap').hidden);
   await p.evaluate(()=>document.querySelector('[data-city="tyo"]').dispatchEvent(new MouseEvent('click',{bubbles:true})));await wait(600);const c1=await p.evaluate(()=>window.CityMap.camera());
   if(tag==='desktop'){await p.click('#world');await wait(500);await p.screenshot({path:OUT+'nav-world.jpg',quality:82});await p.click('#world-back');await wait(500);}
   ok(`nav[${tag}] world map → (London not built: stays) → Tokyo, camera restored`,wOpen&&stillWorld&&camEq(c0,c1));
   ok(`nav[${tag}] no JS errors`,errs.length===0,errs.slice(0,3));await ctx.close();}
 }
 /* ---------- 3. economy ↔ map: events, failure, duplicates, restore ---------- */
 if(only==='all'||only==='econ'){
  const {ctx,p,errs}=await open('style=B');
  const r=await p.evaluate(async()=>{const M=window.CityMap,B=window.__bridge,G=window.__mock,o={};try{
   const hq0=M.findFacilities({cat:'own'})[0].parcelId;
   /* acquisition -> logo/parent */
   const shBefore=M.getParcels({owner:'ent.rival.shinjuku'}).map(q=>q.parcelId);
   const t=B.request({kind:'tob',companyId:'c1'});o.tob={ok:t.ok,applied:t.applied.length,parent:M.getEntity('ent.rival.shinjuku').parent,logo:M.state.logoOf('ent.rival.shinjuku')};
   /* the sign geometry of an owned tower changed colour */
   /* property: success then failure */
   const ps=M.getParcels({districtId:'tokyo:nihonbashi',type:'office'});const a=ps[2];const buy=B.request({kind:'buyProperty',parcelId:a.parcelId,value:8e8,name:'x'});o.buy={ok:buy.ok,owner:M.getBuilding(a.parcelId).owner};
   const before=JSON.stringify(M.getParcels({}));const cash0=G.s.cash;const fail=B.request({kind:'buyProperty',parcelId:ps[3].parcelId,value:1e13,name:'too expensive'});o.fail={ok:fail.ok,error:fail.error,unchanged:JSON.stringify(M.getParcels({}))===before&&G.s.cash===cash0};
   /* duplicate events: replay the purchase */
   const dup=B.replay(buy.events);o.dup={reapplied:dup.length};const fake=[{eventId:'mock-x1',type:'ownerChanged',parcelId:ps[4].parcelId,to:'ent.player'}];const d1=B.replay(fake),d2=B.replay(fake);o.dup2=[d1.length,d2.length];
   /* store open/close, hq move, rebuild via construction, sale */
   const g=M.getParcels({districtId:'tokyo:ginza',type:'commercial'})[3];const so=B.request({kind:'openStore',parcelId:g.parcelId});o.cashAtStore=G.s.cash;const fid=M.findFacilities({cat:'store'})[0];if(!fid)return Object.assign(o,{err:'store failed '+so.error});o.store={ok:so.ok,fid:fid&&fid.facilityId,brand:M.getBuilding(g.parcelId).store};
   const sc=B.request({kind:'closeStore',facilityId:fid.facilityId});o.close={ok:sc.ok,open:M.getBuilding(g.parcelId).store.open,listed:M.findFacilities({cat:'store'}).length};
   const tw=M.getParcels({districtId:'tokyo:shinjuku',type:'tower'}).find(q=>!q.facilityId);const mv=B.request({kind:'moveHQ',parcelId:tw.parcelId});o.hq={ok:mv.ok,from:hq0,to:M.findFacilities({cat:'own'})[0].parcelId};
   const rd=B.request({kind:'redevelop',parcelId:a.parcelId,type:'tower',floors:30});const bid1=M.getBuilding(a.parcelId);B.request({kind:'nextWeek'});B.request({kind:'nextWeek'});const bid2=M.getBuilding(a.parcelId);o.rebuild={ok:rd.ok,during:bid1.status+'/'+bid1.type,after:bid2.status+'/'+bid2.type+'/'+bid2.floors,sameBuildingIdDuringAndAfter:bid1.buildingId===bid2.buildingId,parcelKept:bid2.parcelId===a.parcelId,owner:bid2.owner};
   const sell=B.request({kind:'sellProperty',parcelId:a.parcelId,buyer:'ent.re.kyobashi'});o.sell={ok:sell.ok,owner:M.getBuilding(a.parcelId).owner};
   o.vac=M.setVacancy(M.getParcels({districtId:'tokyo:shibuya',type:'office'})[1].parcelId,0.3);
   o.snap=JSON.stringify(M.getParcels({}).filter(q=>q.owner||q.status||q.vacancy||q.store).map(q=>[q.parcelId,q.buildingId,q.type,q.owner,q.status,q.vacancy,q.store&&q.store.open]))+JSON.stringify(M.findFacilities().map(f=>f.facilityId+'@'+f.parcelId))+JSON.stringify(M.getEntity('ent.rival.shinjuku'));
   }catch(e){o.exc=String(e.stack).slice(0,400);}return o;});
  if(r.exc)console.log('EXC',r.exc,JSON.stringify(r).slice(0,800));
  ok('econ: acquisition (TOB) → owner group, logo becomes the group sign',r.tob.ok&&r.tob.parent==='ent.player'&&r.tob.logo&&r.tob.logo.color==='#c9a227',r.tob);
  ok('econ: property purchase → owner changes',r.buy.ok&&r.buy.owner==='ent.player',r.buy);
  ok('econ: failed purchase changes nothing (map and cash)',!r.fail.ok&&r.fail.unchanged,r.fail);
  ok('econ: duplicate events are applied once',r.dup.reapplied===0&&r.dup2[0]===1&&r.dup2[1]===0,{dup:r.dup,dup2:r.dup2});
  ok('econ: store open / close',r.store.ok&&!!r.store.fid&&r.close.ok&&r.close.open===false&&r.close.listed===0,{store:r.store,close:r.close});
  ok('econ: HQ relocation',r.hq.ok&&r.hq.from!==r.hq.to,r.hq);
  ok('econ: construction → completion after 2 weeks (same parcel)',r.rebuild.ok&&/construction\/construction/.test(r.rebuild.during)&&/null\/tower\/30/.test(r.rebuild.after)&&r.rebuild.parcelKept,r.rebuild);
  ok('econ: sale → owner changes away from player',r.sell.ok&&r.sell.owner==='ent.re.kyobashi',r.sell);
  const stA=await p.evaluate(async()=>{const C=window.__city;await C.style('A');await C.style('C');await C.style('B');for(const t of ['night','dusk','day'])C.time(t);for(const q of ['low','high','auto'])document.querySelector(`[data-quality="${q}"]`).click();await new Promise(r=>setTimeout(r,400));const M=window.CityMap;return JSON.stringify(M.getParcels({}).filter(q=>q.owner||q.status||q.vacancy||q.store).map(q=>[q.parcelId,q.buildingId,q.type,q.owner,q.status,q.vacancy,q.store&&q.store.open]))+JSON.stringify(M.findFacilities().map(f=>f.facilityId+'@'+f.parcelId))+JSON.stringify(M.getEntity('ent.rival.shinjuku'));});
  ok('econ: state survives style / time / quality changes',stA===r.snap);
  await p.click('#world');await wait(400);await p.click('#world-back');await wait(500);
  const stW=await p.evaluate(()=>{const M=window.CityMap;return JSON.stringify(M.getParcels({}).filter(q=>q.owner||q.status||q.vacancy||q.store).map(q=>[q.parcelId,q.buildingId,q.type,q.owner,q.status,q.vacancy,q.store&&q.store.open]))+JSON.stringify(M.findFacilities().map(f=>f.facilityId+'@'+f.parcelId))+JSON.stringify(M.getEntity('ent.rival.shinjuku'));});
  ok('econ: state survives city re-entry from the world map',stW===r.snap);
  const stL=await p.evaluate(async()=>{const C=window.__city;const ext=C.renderer.getContext().getExtension('WEBGL_lose_context');C.ready=false;ext.loseContext();await new Promise(r=>setTimeout(r,300));ext.restoreContext();for(let i=0;i<600&&!window.__city.ready;i++)await new Promise(r=>setTimeout(r,200));const M=window.CityMap;return JSON.stringify(M.getParcels({}).filter(q=>q.owner||q.status||q.vacancy||q.store).map(q=>[q.parcelId,q.buildingId,q.type,q.owner,q.status,q.vacancy,q.store&&q.store.open]))+JSON.stringify(M.findFacilities().map(f=>f.facilityId+'@'+f.parcelId))+JSON.stringify(M.getEntity('ent.rival.shinjuku'));});
  ok('econ: state survives WebGL context loss',stL===r.snap);
  const iso=await p.evaluate(()=>({test:!!localStorage.getItem('cityproto-state-test'),normal:localStorage.getItem('cityproto-state')}));ok('test state isolated from normal play (separate storage key)',iso.test&&!iso.normal,iso.normal?'normal key written':'ok');
  ok('econ no JS errors',errs.length===0,errs.slice(0,3));await ctx.close();
 }
 /* ---------- 4. visual matrix: styles x times x views, districts, landmarks, outskirts, portrait ---------- */
 if(only==='all'||only==='vis'){
  const {ctx,p,errs}=await open('style=B');const perf={};
  const shot=async(name,js)=>{const r=await p.evaluate(async js=>{const C=window.__city;eval(js);C.render();C.render();const R=C.renderer.info.render;return {tris:R.triangles,calls:R.calls};},js);perf[name]=r;await p.screenshot({path:OUT+name+'.jpg',quality:84});};
  const ISO='yaw:Math.PI/4,pitch:Math.atan(1/Math.SQRT2)';
  for(const s of ['A','B','C']){await p.evaluate(s=>window.__city.style(s),s);await p.evaluate(()=>{window.__city.st.anim=false;window.__city.rt.animate=false;});
   for(const t of (s==='B'?['day','dusk','night']:['day'])){await p.evaluate(t=>window.__city.time(t),t);
    await shot(`v-${s}-${t}-overview`,"C.view('overview')");await shot(`v-${s}-${t}-mid`,`C.set({tx:-60,tz:-40,span:260,${ISO}})`);await shot(`v-${s}-${t}-max`,`C.set({tx:-50,tz:-10,span:60,${ISO}})`);}}
  await p.evaluate(()=>window.__city.time('day'));
  const D={marunouchi:[-90,-20,300],nihonbashi:[120,-90,280],ginza:[120,85,230],shibuya:[-290,230,300],shinjuku:[-400,-30,380],bay:[480,-20,420],tama:[-650,150,420]};
  for(const [k,[tx,tz,sp]] of Object.entries(D))await shot('d-'+k,`C.set({tx:${tx},tz:${tz},span:${sp},${ISO}})`);
  for(const lm of ['tokyoTower','skytree','tocho','tokyoStation','rainbow']){await p.evaluate(id=>window.CityMap.focus(id),lm);await wait(900);await shot('lm-'+lm,'');await p.evaluate(()=>window.__city.close());await wait(700);}
  await shot('edge-west',`C.set({tx:-760,tz:320,span:500,${ISO}})`);await shot('edge-north',`C.set({tx:100,tz:-330,span:520,${ISO}})`);
  rep.perf=perf;const bad=Object.entries(perf).filter(([k,v])=>v.calls>150||(/overview|-mid/.test(k)&&v.tris>300000)||v.tris>500000);
  ok('visual matrix rendered (A/B/C, day/dusk/night, overview/mid/max, 7 districts, 5 landmarks, edges)',Object.keys(perf).length>=29,Object.keys(perf).length);
  ok('budgets in every captured view (overview/mid ≤300k, all ≤500k, calls ≤150)',bad.length===0,bad.slice(0,5));
  ok('vis no JS errors',errs.length===0,errs.slice(0,3));await ctx.close();
  for(const [n,o] of [['portrait-iphone',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['landscape-iphone',{viewport:{width:844,height:390},isMobile:true,hasTouch:true}],['ipad',{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}]]){
   const {ctx:c2,p:q,errs:e2}=await open('style=B',o);await q.evaluate(()=>{window.__city.view('overview');window.__city.render();});await q.screenshot({path:OUT+'ui-'+n+'.jpg',quality:82});
   const w=await q.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));ok('no horizontal overflow '+n,w.sw<=w.cw,w);
   if(n==='portrait-iphone'){const cover=await q.evaluate(()=>{const C=window.__city,g=C.gen;let inside=0,n2=0;const v=new THREE.Vector3();for(const b of g.buildings){if(b.h<60)continue;n2++;v.set(b.top[0],b.top[1],b.top[2]).project(C.cam);if(Math.abs(v.x)<1&&Math.abs(v.y)<1)inside++;}return {tall:n2,onScreen:inside};});ok('portrait overview frames the city (most towers on screen, not a small diamond)',cover.onScreen/cover.tall>0.6,cover);
     await q.evaluate(()=>{document.getElementById('app').classList.add('noui');});}
   await c2.close();}
 }
 /* ---------- 5. long use: 100 facility selections, 20 style/quality changes, re-entry ---------- */
 if(only==='all'||only==='res'){
  const {ctx,p,errs}=await open('style=B');
  const mem=()=>p.evaluate(()=>{const C=window.__city;C.close();C.time('day');C.set({tx:-60,tz:-40,span:260,yaw:Math.PI/4,pitch:Math.atan(1/Math.SQRT2)});C.render();C.render();if(window.gc)window.gc();const m=C.renderer.info.memory;return {geo:m.geometries,tex:m.textures,prog:C.renderer.info.programs.length,heapMB:performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null};});
  await p.evaluate(()=>{const ids=['hq','bank','exchange','ib','pe','vc','re','rival1','rival2','news'];for(const id of ids){window.CityMap.focus(id);window.__city.render();window.__city.close();}const C=window.__city;for(let i=0;i<60;i++){C.set({span:60+(i%10)*90,yaw:i*0.3,tx:-300+(i%7)*90,tz:-100+(i%5)*60});C.render();}});
  const r={start:await mem()};
  for(let i=0;i<100;i++){const id=['hq','bank','exchange','rival1','re'][i%5];await p.evaluate(id=>window.CityMap.focus(id),id);if(i%10===0){await wait(50);}await p.evaluate(()=>window.__city.close());}
  r.afterSelect100=await mem();
  await p.evaluate(async()=>{const C=window.__city;for(let i=0;i<20;i++){if(i%2)await C.style(['A','C','B'][i%3]);else document.querySelector(`[data-quality="${['low','high','auto'][i%3]}"]`).click();}await C.style('B');});r.afterStyle20=await mem();
  for(let i=0;i<5;i++){await p.click('#world');await wait(350);await p.click('#world-back');await wait(350);}r.afterReentry5=await mem();
  rep.resources=r;ok('resources: no growth after 100 selections, 20 style/quality changes, 5 re-entries',['afterSelect100','afterStyle20','afterReentry5'].every(k=>r[k].geo<=r.start.geo+2&&r[k].tex<=r.start.tex+1),r);
  ok('res no JS errors',errs.length===0,errs.slice(0,3));await ctx.close();
 }
 /* ---------- 6. bench ---------- */
 if(only==='all'||only==='bench'){
  const {ctx,p,errs}=await open('style=B');
  const r=await p.evaluate(async()=>{const R=await CE.Bench.run({dur:1.2,warm:0.3});return {R,txt:CE.Bench.toText(R)};});
  const act=r.R.results.filter(x=>!x.idle),idle=r.R.results.find(x=>x.idle);
  const P3=['全景表示','中距離表示','最大ズーム','都市内の連続移動','カメラの連続回転','ランドマークへのフォーカス','建物の選択と解除','昼夜の切り替え']; /* Phase 4 added 2 cases (vacant / construction); the 8 Phase 3 cases must all still be there */
  ok('bench: 8 active tests with avg/1% low/min FPS, P95, tris, calls, geometry/texture counts',P3.every(n=>act.some(x=>x.name===n))&&act.length>=8&&act.every(x=>x.frames>0&&x.low1Fps>0&&x.p95Ms>0&&x.trisMax>0&&x.callsMax>0&&x.geometries>0),act.map(x=>x.name+':'+x.avgFps+'/'+x.low1Fps));
  ok('bench: idle test shows render suppression (few renders while idle)',!!idle&&idle.rendersPerSec<2,idle);
  ok('bench: no estimated temperature / GPU memory',r.R.notMeasured.length===2&&/温度/.test(r.txt));
  fs.writeFileSync(OUT+'bench-headless-sample.txt',r.txt+'\n\n(注) 開発環境のヘッドレスブラウザ（CPU描画）での動作確認。実機のFPSではありません。\n');
  ok('bench no JS errors',errs.length===0,errs.slice(0,3));await ctx.close();
 }
 ok('no network requests (offline single file)',net.length===0,net.slice(0,3));
 ok('iPhone / iPad on-device FPS, heat, memory',null,'実機が使えないため未検証（実機検証モードで計測できる）');
 fs.writeFileSync(OUT+'qa-report'+(only==='all'?'':'-'+only)+'.json',JSON.stringify(rep,null,1));await b.close();})();
