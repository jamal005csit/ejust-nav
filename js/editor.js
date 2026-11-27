import {expandGraph,validateGraph,loadBuilding} from './data.js';
const cv=document.getElementById('edCanvas'), ctx=cv.getContext('2d');
let data=null, img=null, floor=0, mode='select', view={s:.72,ox:30,oy:20}, sel=null, selEdge=null, connectFirst=null, poly=[], cal=[], drag=null, pan=null;
const $=id=>document.getElementById(id);
const W2S=p=>({x:p.x*view.s+view.ox,y:p.y*view.s+view.oy});
const S2W=p=>({x:(p.x-view.ox)/view.s,y:(p.y-view.oy)/view.s});
function autosave(){ try{localStorage.setItem('b10-editor-autosave',JSON.stringify(data));}catch{} }
function draw(){ ctx.clearRect(0,0,cv.width,cv.height); ctx.fillStyle='#0f172a'; ctx.fillRect(0,0,cv.width,cv.height);
  if(img) ctx.drawImage(img,view.ox,view.oy,1000*view.s,1000*view.s);
  ctx.strokeStyle='rgba(255,255,255,.15)'; ctx.strokeRect(view.ox,view.oy,1000*view.s,1000*view.s);
  if(!data) return;
  for(const r of data.rooms.filter(r=>r.floor===floor)){ const pts=(r.polygon||[]).map(p=>W2S({x:p[0],y:p[1]})); if(pts.length<3) continue;
    ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath();
    ctx.fillStyle=r.uncertain?'rgba(248,113,113,.30)':'rgba(59,130,246,.28)'; ctx.fill(); ctx.strokeStyle='#93c5fd'; ctx.stroke();
    const c=W2S({x:r.center[0],y:r.center[1]}); ctx.fillStyle='#fff'; ctx.font='10px system-ui'; ctx.textAlign='center'; ctx.fillText(r.roomNumber,c.x,c.y); }
  ctx.lineWidth=2; for(const e of data.edges){ const a=data.nodesById[e.from],b=data.nodesById[e.to]; if(!a||!b||a.floor!==floor||b.floor!==floor) continue;
    const pa=W2S(a),pb=W2S(b); ctx.strokeStyle=(selEdge===e)?'#facc15':'rgba(125,211,252,.8)';
    ctx.beginPath(); ctx.moveTo(pa.x,pa.y); ctx.lineTo(pb.x,pb.y); ctx.stroke(); }
  const colors={door:'#22c55e',junction:'#facc15',corridor:'#38bdf8',stairs:'#fb923c',elevator:'#a78bfa',entrance:'#ef4444',room_center:'#fff'};
  for(const n of data.nodes.filter(n=>n.floor===floor)){ const p=W2S(n); ctx.fillStyle=colors[n.type]||'#fff';
    ctx.beginPath(); ctx.arc(p.x,p.y,sel===n?8:5,0,7); ctx.fill(); if(sel===n){ctx.strokeStyle='#fff';ctx.stroke();}
    ctx.fillStyle='#e2e8f0'; ctx.font='9px system-ui'; ctx.fillText(n.id,p.x,p.y-8); }
  if(poly.length){ ctx.strokeStyle='#facc15'; ctx.beginPath(); poly.forEach((p,i)=>{const s=W2S(p); i?ctx.lineTo(s.x,s.y):ctx.moveTo(s.x,s.y);}); ctx.stroke(); }
}
function refreshRooms(){ const opts=data.rooms.map(r=>`<option value="${r.id}">${r.roomNumber} · ${r.name_en}</option>`).join('');
  $('roomSel').innerHTML=opts; $('nodeRoom').innerHTML='<option value="">—</option>'+opts; }
function pickNode(p){ let best=null,bd=15/view.s; for(const n of data.nodes.filter(n=>n.floor===floor)){const d=Math.hypot(n.x-p.x,n.y-p.y); if(d<bd){bd=d;best=n;}} return best; }
function pickEdge(p){ for(const e of data.edges){const a=data.nodesById[e.from],b=data.nodesById[e.to]; if(!a||!b||a.floor!==floor) continue;
  const d=Math.abs((b.y-a.y)*p.x-(b.x-a.x)*p.y+b.x*a.y-b.y*a.x)/Math.max(1,Math.hypot(b.y-a.y,b.x-a.x)); if(d<8/view.s) return e;} return null; }
cv.addEventListener('pointerdown',e=>{ const r=cv.getBoundingClientRect(); const sp={x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}; const p=S2W(sp);
  if(mode==='add'){ const id='N'+Date.now().toString(36).toUpperCase(); const n={id,floor,x:Math.round(p.x),y:Math.round(p.y),type:$('nodeType').value,roomId:$('nodeRoom').value||undefined};
    data.nodes.push(n); data.nodesById[id]=n; sel=n; autosave(); draw(); return; }
  if(mode==='polygon'){ poly.push([Math.round(p.x),Math.round(p.y)]); draw(); return; }
  if(mode==='calibrate'){ cal.push(p); if(cal.length===2){ const px=Math.hypot(cal[0].x-cal[1].x,cal[0].y-cal[1].y); const m=Number($('calDist').value)/px;
      data.floorsByLevel[floor].metersPerPixel=m; data.floors.find(f=>f.level===floor).metersPerPixel=m;
      $('calOut').textContent=`metersPerPixel = ${m.toFixed(5)} (${px.toFixed(0)} px)`; cal=[]; autosave(); } draw(); return; }
  const n=pickNode(p);
  if(mode==='connect'&&n){ if(!connectFirst) connectFirst=n; else if(connectFirst!==n){ data.edges.push({from:connectFirst.id,to:n.id,type:'walk',accessible:true,weight:null}); connectFirst=null; autosave(); } draw(); return; }
  if(n){ sel=n; drag={n,dx:n.x-p.x,dy:n.y-p.y}; const room=data.roomsById[n.roomId]; if(room){$('roomSel').value=room.id; fillRoom(room);} }
  else { selEdge=pickEdge(p); pan={sp,ox:view.ox,oy:view.oy}; }
  draw(); });
cv.addEventListener('pointermove',e=>{ if(!drag&&!pan) return; const r=cv.getBoundingClientRect(); const sp={x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height}; const p=S2W(sp);
  if(drag){ drag.n.x=Math.round(p.x+drag.dx); drag.n.y=Math.round(p.y+drag.dy); const room=data.roomsById[drag.n.roomId];
    if(room&&drag.n.type==='door'){room.door=[drag.n.x,drag.n.y];} if(room&&drag.n.type==='room_center'){room.center=[drag.n.x,drag.n.y];} }
  if(pan){ view.ox=pan.ox+(sp.x-pan.sp.x); view.oy=pan.oy+(sp.y-pan.sp.y); } draw(); });
addEventListener('pointerup',()=>{ if(drag) autosave(); drag=null; pan=null; });
cv.addEventListener('wheel',e=>{ e.preventDefault(); view.s=Math.min(3,Math.max(.2,view.s*(e.deltaY<0?1.1:.9))); draw(); },{passive:false});
document.querySelectorAll('.mbtn').forEach(b=>b.onclick=()=>{mode=b.dataset.m; document.querySelectorAll('.mbtn').forEach(x=>x.classList.toggle('sel',x===b)); poly=[]; connectFirst=null;});
$('edFloor').onchange=e=>{floor=Number(e.target.value); loadFloorImg(); draw();};
function loadFloorImg(){ const f=data?.floorsByLevel[floor]; if(!f) return; const i=new Image(); i.onload=()=>{img=i;draw();}; i.onerror=()=>{img=null;draw();}; i.src=f.image; }
$('imgIn').onchange=e=>{ const f=e.target.files[0]; if(!f) return; const i=new Image(); i.onload=()=>{img=i;draw();}; i.src=URL.createObjectURL(f); };
$('fileIn').onchange=async e=>{ const f=e.target.files[0]; if(!f) return; data=expandGraph(JSON.parse(await f.text())); refreshRooms(); loadFloorImg(); draw(); };
function fillRoom(r){ $('rNum').value=r.roomNumber; $('rAr').value=r.name_ar; $('rEn').value=r.name_en; $('rType').value=r.type; }
$('roomSel').onchange=e=>fillRoom(data.roomsById[e.target.value]);
$('roomSave').onclick=()=>{ let r=data.roomsById[$('roomSel').value];
  if(!r){ r={id:'R'+Date.now().toString(36).toUpperCase(),floor,rect:[400,400,460,460],door:[430,460],center:[430,430],keywords:[]}; r.doorNodeId='D_'+r.id; r.centerNodeId=r.id+'_CENTER'; r.accessNodeId=data.nodes.find(n=>n.floor===floor&&n.type==='junction')?.id; data.rooms.push(r); data=expandGraph(data); }
  Object.assign(r,{roomNumber:$('rNum').value,name_ar:$('rAr').value,name_en:$('rEn').value,type:$('rType').value});
  refreshRooms(); $('roomSel').value=r.id; autosave(); draw(); };
$('polyDone').onclick=()=>{ const r=data.roomsById[$('roomSel').value]; if(r&&poly.length>2){ r.polygon=poly; const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]);
  r.rect=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]; r.center=[Math.round(xs.reduce((a,b)=>a+b,0)/xs.length),Math.round(ys.reduce((a,b)=>a+b,0)/ys.length)]; }
  poly=[]; autosave(); draw(); };
$('delBtn').onclick=()=>{ if(sel){ data.edges=data.edges.filter(e=>e.from!==sel.id&&e.to!==sel.id); data.nodes=data.nodes.filter(n=>n!==sel); data.nodesById=Object.fromEntries(data.nodes.map(n=>[n.id,n])); sel=null; }
  else if(selEdge){ data.edges=data.edges.filter(e=>e!==selEdge); selEdge=null; } autosave(); draw(); };
$('valBtn').onclick=()=>{ const v=validateGraph(data); $('valOut').textContent=
  `Disconnected nodes (${v.disconnected.length}): ${v.disconnected.join(', ')||'none'}\nRooms without door: ${v.roomsWithoutDoor.join(', ')||'none'}\nUnreachable rooms: ${v.unreachableRooms.join(', ')||'none'}\nFloor links: ${v.floorsLinked.map(f=>`${f.between.join('→')}:${f.ok?'OK':'MISSING'}`).join('  ')}`; };
$('expBtn').onclick=()=>{ const blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='building10.json'; a.click(); };
$('clearAuto').onclick=()=>localStorage.removeItem('b10-editor-autosave');
(async()=>{ const saved=localStorage.getItem('b10-editor-autosave');
  try{ data=saved?expandGraph(JSON.parse(saved)):await loadBuilding('data/building10.json'); }catch{ data=await loadBuilding('data/building10.json'); }
  refreshRooms(); const first=data.rooms[0]; if(first) fillRoom(first); loadFloorImg(); draw(); })();