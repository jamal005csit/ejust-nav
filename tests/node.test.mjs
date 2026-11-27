// Node 18+ required (structuredClone, fetch not used here)
import {readFile} from 'node:fs/promises';
import {expandGraph} from '../js/data.js';
import {runAllTests} from '../js/tests.js';

const raw=JSON.parse(await readFile(new URL('../data/building10.json',import.meta.url),'utf8'));
const data=expandGraph(raw);
const res=runAllTests(data);
let fails=0;
for(const t of res){ console.log(`${t.pass?'✅ PASS':'❌ FAIL'} ${t.name}${t.detail?' — '+t.detail:''}`); if(!t.pass) fails++; }
console.log(`\n${res.length-fails}/${res.length} passed`);
if(fails){ console.log('FAIL'); process.exit(1); } else console.log('ALL PASS');