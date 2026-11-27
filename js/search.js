export const normalizeText=s=>String(s||'').toLowerCase()
 .replace(/[\u064B-\u0652\u0670]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي')
 .replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/[^\p{L}\p{N} ]/gu,' ').replace(/\s+/g,' ').trim();
function subseq(q,t){let i=0;for(const ch of t) if(ch===q[i]) i++; return i===q.length;}
export function fuzzyScore(query,target){ const q=normalizeText(query),t=normalizeText(target); if(!q||!t) return 0;
  if(t===q) return 100; if(t.startsWith(q)) return 85; if(t.includes(q)) return 70; if(subseq(q,t)) return 40; return 0; }
export function searchRooms(rooms,query,lang='en',limit=8){
  return rooms.map(r=>({room:r,score:Math.max(fuzzyScore(query,r.roomNumber),fuzzyScore(query,r.name_ar),fuzzyScore(query,r.name_en),...(r.keywords||[]).map(k=>fuzzyScore(query,k)))}))
   .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.room);
}
export function searchPlaces(data,query,lang='en',limit=8){
  const rooms=searchRooms(data.rooms,query,lang,limit).map(r=>({kind:'room',id:r.centerNodeId,label:`${r.roomNumber} · ${lang==='ar'?r.name_ar:r.name_en}`,sub:lang==='ar'?r.name_en:r.name_ar,floor:r.floor}));
  const nodes=data.nodes.filter(n=>['entrance','stairs','elevator'].includes(n.type))
    .map(n=>({kind:'node',id:n.id,label:n.id.replaceAll('_',' '),sub:n.type,floor:n.floor,score:fuzzyScore(query,n.id)}))
    .filter(x=>x.score>0).map(({score,...x})=>x);
  return [...rooms,...nodes].slice(0,limit);
}