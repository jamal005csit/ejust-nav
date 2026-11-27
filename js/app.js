import {STR,floorName} from './i18n.js';
import {loadBuildings,loadBuilding,validateGraph,getRoomRect} from './data.js';
import {findRoute,generateInstructions} from './routing.js';
import {searchPlaces} from './search.js';
import {QRPositionProvider,ManualPositionProvider} from './position.js';
/* Skin names ONLY (colors live in character.js) — keeps this file three-free */
const SKINS=[{id:'blue',name_en:'Blue',name_ar:'أزرق'},{id:'red',name_en:'Red',name_ar:'أحمر'},{id:'green',name_en:'Green / Hijab',name_ar:'أخضر / حجاب'}];
const ENABLE_SW=false; /* keep OFF until everything works; offline is optional */
const FORCE2D=new URLSearchParams(location.search).has('2d');

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let lang=localStorage.getItem('ejust-lang')||'en', theme=localStorage.getItem('ejust-theme')||'dark';
let data=null, view=null, route=null, mode='shortest', picking=false;
const manual=new ManualPositionProvider();
const state={from:'ENTRANCE_MAIN',to:null};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600);};
function applyLang(){ document.documentElement.lang=lang; document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  $$('[data-i18n]').forEach(e=>e.textContent=STR[lang][e.dataset.i18n]||e.textContent);
  $$('[data-i18n-ph]').forEach(e=>e.placeholder=STR[lang][e.dataset.i18nPh]||'');
  $('#langBtn').textContent=lang==='ar'?'English':'عربي'; if(route) renderSteps(); }
function applyTheme(){ document.documentElement.dataset.theme=theme; }
$('#langBtn').onclick=()=>{lang=lang==='ar'?'en':'ar';localStorage.setItem('ejust-lang',lang);applyLang();};
$('#themeBtn').onclick=()=>{theme=theme==='dark'?'light':'dark';localStorage.setItem('ejust-theme',theme);applyTheme();};
function bindAutocomplete(input,ac,onPick){
  const show=()=>{ const q=input.value.trim(); if(!q||!data){ac.hidden=true;return;}
    const items=searchPlaces(data,q,lang,8); ac.innerHTML='';
    items.forEach(it=>{const b=document.createElement('button'); b.innerHTML=`${it.label}<small>${it.sub} · ${floorName(it.floor,lang)}</small>`;
      b.onclick=()=>{input.value=it.label; input.dataset.node=it.id; ac.hidden=true; onPick(it.id);}; ac.appendChild(b);});
    ac.hidden=!items.length; };
  input.addEventListener('input',()=>{delete input.dataset.node; show();});
  input.addEventListener('focus',show); input.addEventListener('blur',()=>setTimeout(()=>ac.hidden=true,150));
  input.addEventListener('keydown',e=>{ if(e.key==='Enter'){ac.querySelector('button')?.click();} if(e.key==='Escape') ac.hidden=true; });
}
function resolve(input){ if(input.dataset.node) return input.dataset.node; const best=data?searchPlaces(data,input.value,lang,1)[0]:null; return best?.id||null; }
function doRoute(){
  const from=resolve($('#fromInput'))||state.from, to=resolve($('#toInput'))||state.to;
  if(!from||!to){ toast(STR[lang].emptyRoute); return; }
  state.from=from; state.to=to; route=findRoute(data,from,to,mode);
  if(!route){ $('#summary').innerHTML=`<p class="empty">${STR[lang].noRoute}</p>`; $('#steps').innerHTML=''; return; }
  view?.setRoute(route.path, route.edges);
  $('#playBtn').disabled=$('#replayBtn').disabled=$('#progress').disabled=!view; $('#playBtn').textContent='▶';
  const floors=[...new Set(route.path.map(n=>n.floor))];
  $('#summary').innerHTML=`<span>${STR[lang].distance}: <b>${route.distanceM.toFixed(0)} m</b></span><span>${STR[lang].time}: <b>${Math.max(1,Math.round(route.timeSec/60))} min</b> (${Math.round(route.timeSec)} s)</span><span>${STR[lang].floors}: <b>${floors.map(f=>floorName(f,lang)).join(' → ')}</b></span>`;
  renderSteps(); drawMini(); if(view){ view.play(); $('#playBtn').textContent='⏸'; }
}
function renderSteps(){ if(!route) return; const ins=generateInstructions(route,data,lang); const ol=$('#steps'); ol.innerHTML='';
  ins.forEach(s=>{ const li=document.createElement('li'); li.textContent=s.text;
    const seg=route.path[s.segmentIndex]; const sm=document.createElement('small'); sm.textContent=floorName(seg.floor,lang); li.appendChild(sm);
    li.onclick=()=>{ view?.setProgress01((view.cum?.[s.segmentIndex]||0)/(view.total||1)); view?.focusNode(seg); markStep(s.segmentIndex); };
    li.dataset.seg=s.segmentIndex; ol.appendChild(li); });
  $('#nowStep').textContent=ins[0]?.text||''; }
function markStep(idx){ $$('#steps li').forEach(li=>li.classList.toggle('cur',Number(li.dataset.seg)===idx));
  if(!route) return; const ins=generateInstructions(route,data,lang); const cur=[...ins].reverse().find(s=>s.segmentIndex<=idx);
  if(cur) $('#nowStep').textContent=cur.text; }
function drawMini(){ const cv=$('#miniMap'); if(cv.hidden||!data) return; const x=cv.getContext('2d'); const S=cv.width/1000;
  x.clearRect(0,0,cv.width,cv.height); x.fillStyle='#fff'; x.fillRect(0,0,cv.width,cv.height);
  const fv=$('#floorSel').value; const fl=fv==='all'?(route?.path[0]?.floor||0):Number(fv);
  const img=miniImgs[fl]; if(img&&img.complete&&img.naturalWidth) x.drawImage(img,0,0,cv.width,cv.height);
  x.fillStyle='rgba(59,130,246,.25)'; for(const r of data.rooms.filter(r=>r.floor===fl)){const[a,b,c,d]=getRoomRect(r); x.fillRect(a*S,b*S,(c-a)*S,(d-b)*S);}
  if(route){ x.strokeStyle='#f59e0b'; x.lineWidth=4; x.beginPath(); let started=false;
    for(const n of route.path){ if(n.floor!==fl){started=false;continue;} if(!started){x.moveTo(n.x*S,n.y*S);started=true;} else x.lineTo(n.x*S,n.y*S);} x.stroke();
    for(const n of [route.path[0],route.path.at(-1)]) if(n.floor===fl){x.fillStyle='#ef4444';x.beginPath();x.arc(n.x*S,n.y*S,7,0,7);x.fill();} }
}
const miniImgs={};
$('#miniMap').addEventListener('click',e=>{ if(!picking||!data) return; const r=e.target.getBoundingClientRect();
  const px=(e.clientX-r.left)/r.width*1000, py=(e.clientY-r.top)/r.height*1000; const fv=$('#floorSel').value; const fl=fv==='all'?0:Number(fv);
  let best=null,bd=1e18; for(const n of data.nodes.filter(n=>n.floor===fl&&n.type!=='room_center')){const d=(n.x-px)**2+(n.y-py)**2; if(d<bd){bd=d;best=n;}}
  if(best){ state.from=best.id; $('#fromInput').value=best.id; $('#fromInput').dataset.node=best.id; manual.set({nodeId:best.id,floor:fl}); picking=false; toast(best.id); if(state.to) doRoute(); } });
async function init(){
  applyLang(); applyTheme();
  const buildings=await loadBuildings();
  $('#buildingSel').innerHTML=buildings.map(b=>`<option value="${b.file}">${lang==='ar'?b.name_ar:b.name_en}</option>`).join('');
  data=await loadBuilding(buildings[0].file);
  console.info('Graph validation',validateGraph(data));
  data.floors.forEach(f=>{const i=new Image(); i.onload=()=>drawMini(); i.src=f.image; miniImgs[f.level]=i;});
  if(FORCE2D){ $('#miniMap').hidden=false; }
  else try{ const {View3D}=await import('./view3d.js'); view=new View3D($('#view3d')); view.loadBuilding(data);
    view.onSegment=markStep; view.onProgress=v=>{$('#progress').value=Math.round(v*1000);};
    view.onArrive=()=>{$('#nowStep').textContent=STR[lang].arrived; toast(STR[lang].arrived); $('#playBtn').textContent='▶';};
  }catch(e){ console.warn('3D unavailable, 2D fallback',e); view=null; $('#miniMap').hidden=false; toast('3D failed — using 2D map'); }
  $('#skinSel').innerHTML=SKINS.map(s=>`<option value="${s.id}">${lang==='ar'?s.name_ar:s.name_en}</option>`).join('');
  $('#skinSel').value=localStorage.getItem('ejust-skin')||'blue';
  bindAutocomplete($('#fromInput'),$('#fromAc'),id=>state.from=id);
  bindAutocomplete($('#toInput'),$('#toAc'),id=>state.to=id);
  const qr=await new QRPositionProvider().getPosition();
  if(qr&&data.nodesById[qr.nodeId]){ state.from=qr.nodeId; $('#floorSel').value=String(qr.floor); view?.setFloor(qr.floor); }
  $('#fromInput').value=state.from==='ENTRANCE_MAIN'?(lang==='ar'?'المدخل الرئيسي':'Main Entrance'):state.from;
  $('#fromInput').dataset.node=state.from;
  window.__EJUST_READY=true; const _l=document.getElementById('loading'); if(_l) _l.remove();
}
$('#routeBtn').onclick=doRoute;
$('#swapBtn').onclick=()=>{ const a=$('#fromInput'),b=$('#toInput'); [a.value,b.value]=[b.value,a.value]; [a.dataset.node,b.dataset.node]=[b.dataset.node,a.dataset.node]; [state.from,state.to]=[state.to,state.from]; };
$$('.mode').forEach(b=>b.onclick=()=>{mode=b.dataset.mode; $$('.mode').forEach(x=>x.classList.toggle('active',x===b)); if(state.to) doRoute();});
$$('[data-pop]').forEach(b=>b.onclick=()=>{ const type=b.dataset.pop;
  if(type==='entrance'){ state.to='ENTRANCE_MAIN'; $('#toInput').value='Main Entrance'; $('#toInput').dataset.node='ENTRANCE_MAIN'; }
  else { const from=resolve($('#fromInput'))||state.from; let best=null,bd=1e18;
    for(const r of data.rooms.filter(r=>r.type===type)){ const rt=findRoute(data,from,r.centerNodeId,mode); if(rt&&rt.distanceM<bd){bd=rt.distanceM;best=r;} }
    if(!best) return; state.to=best.centerNodeId; $('#toInput').value=`${best.roomNumber} · ${lang==='ar'?best.name_ar:best.name_en}`; $('#toInput').dataset.node=best.centerNodeId; }
  doRoute(); });
$('#locateBtn').onclick=()=>{ picking=true; $('#miniMap').hidden=false; $('#miniBtn').classList.add('active'); drawMini(); toast(STR[lang].pickStart); };
$('#floorSel').onchange=e=>{view?.setFloor(e.target.value); drawMini();};
$('#explode').oninput=e=>view?.setExplode(e.target.value);
$('#topBtn').onclick=()=>view?.setCameraMode('top'); $('#perspBtn').onclick=()=>view?.setCameraMode('persp');
$('#followBtn').onclick=e=>{ if(view){view.follow=!view.follow; e.target.classList.toggle('active',view.follow); e.target.setAttribute('aria-pressed',view.follow);} };
$('#miniBtn').onclick=e=>{ const cv=$('#miniMap'); cv.hidden=!cv.hidden; e.target.classList.toggle('active',!cv.hidden); drawMini(); };
$('#playBtn').onclick=e=>{ if(!view) return; if(view.playing){view.pause(); e.target.textContent='▶';} else {view.play(); e.target.textContent='⏸';} };
$('#replayBtn').onclick=()=>{view?.replay(); $('#playBtn').textContent='⏸';};
$('#speedSel').onchange=e=>{ if(view) view.speed=Number(e.target.value); };
$('#progress').oninput=e=>view?.setProgress01(e.target.value/1000);
$('#skinSel').onchange=e=>{ localStorage.setItem('ejust-skin',e.target.value); view?.character.setSkin(e.target.value); };
$('#sheetHandle').onclick=e=>{ const s=$('#sheet'); s.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded',s.classList.contains('open')); };
$('#buildingSel').onchange=async e=>{ data=await loadBuilding(e.target.value); view?.loadBuilding(data); route=null; $('#steps').innerHTML=''; };
if(ENABLE_SW&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
if(!ENABLE_SW&&'serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs=>rs.forEach(r=>r.unregister())).catch(()=>{});
init().catch(e=>{ const l=document.getElementById('loading'); if(l){ l.style.display='grid'; l.innerHTML=`<p style="color:#f87171;white-space:pre-wrap">${e.stack||e.message}</p>`; } console.error(e); });