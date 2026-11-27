export function buildGraph(data,mode='shortest'){
    const adj=new Map(data.nodes.map(n=>[n.id,[]]));
    for(const e of data.edges){
      if(mode==='accessible'&&e.accessible!==true) continue;
      if(mode==='avoidStairs'&&e.type==='stairs') continue;
      adj.get(e.from)?.push({to:e.to,edge:e}); adj.get(e.to)?.push({to:e.from,edge:e});
    } return adj;
  }
  function heuristic(a,b,data){ if(!a||!b) return 0; const s=data.floorsByLevel?.[a.floor]?.metersPerPixel??0.06;
    return Math.hypot(a.x-b.x,a.y-b.y)*s + Math.abs(a.floor-b.floor)*(data.building.floorHeightM*1.6); }
  export function findRoute(data,startId,endId,mode='shortest'){
    if(!data.nodesById[startId]||!data.nodesById[endId]) return null;
    if(startId===endId) return {nodeIds:[startId],path:[data.nodesById[startId]],edges:[],distanceM:0,timeSec:0,mode};
    const adj=buildGraph(data,mode), g=new Map([[startId,0]]), came=new Map(), edgeUsed=new Map(), closed=new Set();
    const open=[{id:startId,f:heuristic(data.nodesById[startId],data.nodesById[endId],data)}];
    while(open.length){ open.sort((a,b)=>a.f-b.f); const cur=open.shift().id; if(cur===endId) break; if(closed.has(cur)) continue; closed.add(cur);
      for(const {to,edge} of adj.get(cur)||[]){ const ng=(g.get(cur)??Infinity)+edge.weight;
        if(ng<(g.get(to)??Infinity)){ g.set(to,ng); came.set(to,cur); edgeUsed.set(to,edge);
          open.push({id:to,f:ng+heuristic(data.nodesById[to],data.nodesById[endId],data)}); } } }
    if(!came.has(endId)) return null;
    const ids=[endId]; let c=endId; while(c!==startId){ c=came.get(c); if(c==null) return null; ids.unshift(c); }
    const distanceM=g.get(endId)??0;
    return {nodeIds:ids,path:ids.map(id=>data.nodesById[id]),edges:ids.slice(1).map(id=>edgeUsed.get(id)),distanceM,timeSec:distanceM/1.3,mode};
  }
  const T={en:{start:'Start at',right:'Turn right',left:'Turn left',back:'Turn back',upStairs:'Take the stairs up to',upElev:'Take the elevator up to',downStairs:'Take the stairs down to',downElev:'Take the elevator down to',atCourt:' at the courtyard',arrive:'You have arrived — the room is on your',sideR:'right',sideL:'left'},
  ar:{start:'ابدأ من',right:'انعطف يمينًا',left:'انعطف يسارًا',back:'استدر للخلف',upStairs:'اصعد السلم إلى',upElev:'استخدم المصعد صعودًا إلى',downStairs:'انزل السلم إلى',downElev:'استخدم المصعد نزولًا إلى',atCourt:' عند الفناء الداخلي',arrive:'لقد وصلت — الغرفة على',sideR:'يمينك',sideL:'يسارك'}};
  const fname=(l,lang)=>lang==='ar'?['الأرضي','الدور الأول','الدور الثاني'][l]||('الدور '+l):['Ground','Floor 1','Floor 2'][l]||('Floor '+l);
  export function generateInstructions(route,data,lang='en'){
    const t=T[lang]||T.en, P=route.path, out=[];
    const name=n=>{const r=n.roomId?data.roomsById[n.roomId]:null; return r?(lang==='ar'?r.name_ar:r.name_en):(n.type==='entrance'?(lang==='ar'?'المدخل الرئيسي':'Main Entrance'):n.id);};
    out.push({segmentIndex:0,text:`${t.start} ${name(P[0])}`});
    for(let i=1;i<P.length-1;i++){ const a=P[i-1],b=P[i],c=P[i+1], e=route.edges[i];
      if(e&&(e.type==='stairs'||e.type==='elevator')){ const up=c.floor>b.floor;
        out.push({segmentIndex:i,text:`${e.type==='stairs'?(up?t.upStairs:t.downStairs):(up?t.upElev:t.downElev)} ${fname(c.floor,lang)}`}); continue; }
      if(b.floor!==c.floor||a.floor!==b.floor) continue;
      const v1={x:b.x-a.x,y:b.y-a.y},v2={x:c.x-b.x,y:c.y-b.y};
      const ang=Math.atan2(v1.x*v2.y-v1.y*v2.x,v1.x*v2.x+v1.y*v2.y)*180/Math.PI;
      const court=b.landmark==='courtyard'?t.atCourt:'';
      if(Math.abs(ang)>150) out.push({segmentIndex:i,text:`${t.back}${court}`});
      else if(ang>25) out.push({segmentIndex:i,text:`${t.right}${court}`});
      else if(ang<-25) out.push({segmentIndex:i,text:`${t.left}${court}`});
    }
    const n=P.length, a=P[n-3]||P[n-2]||P[0], b=P[n-2]||P[0], c=P[n-1];
    const side=(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x)>=0?t.sideR:t.sideL;
    out.push({segmentIndex:Math.max(0,n-2),text:`${t.arrive} ${side}: ${name(c)}`});
    return out;
  }