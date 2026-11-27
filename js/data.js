export async function loadBuildings(){ const r=await fetch('data/buildings.json'); if(!r.ok) throw new Error('buildings.json missing'); return (await r.json()).buildings; }
export async function loadBuilding(url){ const r=await fetch(url); if(!r.ok) throw new Error('Cannot load '+url); return expandGraph(await r.json()); }
export function getRoomRect(r){ if(r.rect) return r.rect; const xs=r.polygon.map(p=>p[0]),ys=r.polygon.map(p=>p[1]); return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]; }
export function getRoomCenter(r){ if(r.center) return r.center; const rc=getRoomRect(r); return [(rc[0]+rc[2])/2,(rc[1]+rc[3])/2]; }
export function expandGraph(raw){
  const data=structuredClone(raw);
  data.floorsByLevel=Object.fromEntries(data.floors.map(f=>[f.level,f]));
  const nodeById=new Map(data.nodes.map(n=>[n.id,n]));
  const seen=new Set(data.edges.map(e=>[e.from,e.to,e.type].sort().join('|')));
  const addEdge=(from,to,type='walk',accessible=true,weight=null)=>{ const e={from,to,type,accessible,weight}; const k=[from,to,type].sort().join('|'); if(!seen.has(k)&&nodeById.has(from)&&nodeById.has(to)){seen.add(k);data.edges.push(e);} };
  for(const room of data.rooms){
    if(!room.polygon&&room.rect){const[a,b,c,d]=room.rect; room.polygon=[[a,b],[c,b],[c,d],[a,d]];}
    room.center=getRoomCenter(room); room.rect=getRoomRect(room);
    room.centerNodeId=room.centerNodeId||room.id+'_CENTER';
    if(room.door&&!nodeById.has(room.doorNodeId)){const n={id:room.doorNodeId,floor:room.floor,x:room.door[0],y:room.door[1],type:'door',roomId:room.id};data.nodes.push(n);nodeById.set(n.id,n);}
    if(!nodeById.has(room.centerNodeId)){const n={id:room.centerNodeId,floor:room.floor,x:room.center[0],y:room.center[1],type:'room_center',roomId:room.id};data.nodes.push(n);nodeById.set(n.id,n);}
    addEdge(room.doorNodeId,room.centerNodeId); addEdge(room.doorNodeId,room.accessNodeId);
  }
  data.nodesById=Object.fromEntries(data.nodes.map(n=>[n.id,n]));
  data.roomsById=Object.fromEntries(data.rooms.map(r=>[r.id,r]));
  for(const e of data.edges){ if(e.weight==null){const a=data.nodesById[e.from],b=data.nodesById[e.to];
    e.weight=(a&&b&&a.floor===b.floor)?Math.hypot(a.x-b.x,a.y-b.y)*(data.floorsByLevel[a.floor]?.metersPerPixel??0.06):(data.building.floorHeightM*4);} }
  return data;
}
export function validateGraph(data){
  const adj=new Map(data.nodes.map(n=>[n.id,[]])); for(const e of data.edges){adj.get(e.from)?.push(e.to);adj.get(e.to)?.push(e.from);}
  const seen=new Set(['ENTRANCE_MAIN']),q=['ENTRANCE_MAIN']; while(q.length){const c=q.pop(); for(const n of adj.get(c)||[]) if(!seen.has(n)){seen.add(n);q.push(n);}}
  const floorsLinked=[]; for(let l=0;l<data.floors.length-1;l++){const ok=data.edges.some(e=>{if(e.type==='walk')return false;const a=data.nodesById[e.from]?.floor,b=data.nodesById[e.to]?.floor;return (a===l&&b===l+1)||(a===l+1&&b===l);}); floorsLinked.push({between:[l,l+1],ok});}
  return {disconnected:data.nodes.filter(n=>!seen.has(n.id)).map(n=>n.id),
    roomsWithoutDoor:data.rooms.filter(r=>!r.doorNodeId||!data.nodesById[r.doorNodeId]).map(r=>r.id),
    unreachableRooms:data.rooms.filter(r=>!seen.has(r.centerNodeId)).map(r=>r.id), floorsLinked};
}