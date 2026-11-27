import {findRoute,generateInstructions} from './routing.js';
import {validateGraph} from './data.js';
import {normalizeText,fuzzyScore,searchRooms,searchPlaces} from './search.js';

export function runAllTests(data){
  const out=[]; const t=(name,fn)=>{ try{ const r=fn(); out.push({name,pass:!!r,detail:typeof r==='string'?r:''}); }catch(e){ out.push({name,pass:false,detail:e.message}); } };
  t('normalize: أ/إ/آ → ا',()=>normalizeText('أإآ')==='ااا');
  t('normalize: ة→ه, ى→ي',()=>normalizeText('سكرتارية كبرى')==='سكرتاريه كبري');
  t('normalize: strips diacritics',()=>normalizeText('مَرحَبًا')==='مرحبا');
  t('fuzzy: exact > prefix',()=>fuzzyScore('faculty','faculty')===100 && fuzzyScore('fac','faculty')===85);
  t('search: هيئه (ه variant) finds faculty',()=>searchRooms(data.rooms,'هيئه التدريس','ar',3).length>0);
  t('search: B10-2-09 finds F2 faculty',()=>searchRooms(data.rooms,'B10-2-09','en',1)[0]?.id==='F2-FAC-N01');
  t('searchPlaces: entrance found',()=>searchPlaces(data,'ENTRANCE','en',5).some(x=>x.id==='ENTRANCE_MAIN'));
  t('expand: every room has door + center nodes',()=>data.rooms.every(r=>data.nodesById[r.doorNodeId]&&data.nodesById[r.centerNodeId]));
  t('expand: every room has polygon after expand',()=>data.rooms.every(r=>Array.isArray(r.polygon)&&r.polygon.length>=4));
  t('expand: every edge weight is positive number',()=>data.edges.every(e=>typeof e.weight==='number'&&e.weight>0));
  t('validate: no disconnected nodes',()=>validateGraph(data).disconnected.length===0);
  t('validate: no rooms without door',()=>validateGraph(data).roomsWithoutDoor.length===0);
  t('validate: floors linked 0-1 and 1-2',()=>validateGraph(data).floorsLinked.every(f=>f.ok));
  t('ACCEPTANCE 1: Entrance → F2 faculty + vertical core',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','shortest'); return r&&r.edges.some(e=>e.type==='stairs'||e.type==='elevator'); });
  t('ACCEPTANCE 2: Accessible never uses stairs, uses elevator',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','accessible'); return r&&r.edges.every(e=>e.type!=='stairs')&&r.edges.some(e=>e.type==='elevator'); });
  t('Avoid-stairs: no stairs edge',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F1-CLS-01_CENTER','avoidStairs'); return r&&r.edges.every(e=>e.type!=='stairs'); });
  t('ACCEPTANCE 3: Every room reachable from entrance',()=>validateGraph(data).unreachableRooms.length===0);
  t('Same-floor route has only walk edges',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','G-LEC-01_CENTER','shortest'); return r&&r.edges.every(e=>e.type==='walk'); });
  t('Route start/end are correct',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','G-LEC-01_CENTER','shortest'); return r.nodeIds[0]==='ENTRANCE_MAIN'&&r.nodeIds.at(-1)==='G-LEC-01_CENTER'; });
  t('Distance/time: timeSec = distance/1.3',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-W01_CENTER','shortest'); return r.distanceM>0&&Math.abs(r.timeSec-r.distanceM/1.3)<.01; });
  t('Accessible distance >= shortest distance',()=>{ const a=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','shortest'); const b=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','accessible'); return b.distanceM>=a.distanceM-0.001; });
  t('Invalid node returns null, not crash',()=>findRoute(data,'NOPE','G-LEC-01_CENTER','shortest')===null);
  t('Same start=end returns zero route',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','ENTRANCE_MAIN','shortest'); return r&&r.distanceM===0; });
  t('Instructions EN: vertical + arrival',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','shortest'); const txt=generateInstructions(r,data,'en').map(x=>x.text).join(' | '); return /stairs|elevator/i.test(txt)&&/arrived/i.test(txt); });
  t('Instructions AR: مصعد + وصلت',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','accessible'); const txt=generateInstructions(r,data,'ar').map(x=>x.text).join(' | '); return /مصعد/.test(txt)&&/وصلت/.test(txt); });
  t('Instructions AR accessible never instructs stairs',()=>{ const r=findRoute(data,'ENTRANCE_MAIN','F2-FAC-N01_CENTER','accessible'); const txt=generateInstructions(r,data,'ar').map(x=>x.text).join(' '); return !/اصعد السلم|انزل السلم/.test(txt); });
  t('All floors present 0,1,2',()=>[0,1,2].every(l=>data.floorsByLevel[l]));
  t('Stairs accessible:false, elevator true',()=>data.edges.filter(e=>e.type==='stairs').every(e=>e.accessible===false)&&data.edges.filter(e=>e.type==='elevator').every(e=>e.accessible===true));
  return out;
}
export const runRoutingTests=runAllTests;