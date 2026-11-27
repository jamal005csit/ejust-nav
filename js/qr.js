import {loadBuilding} from './data.js';
const data=await loadBuilding('data/building10.json');
const grid=document.getElementById('qrGrid');
const key=data.nodes.filter(n=>['entrance','stairs','elevator','junction'].includes(n.type));
for(const n of key){ const url=new URL('index.html',location.href); url.searchParams.set('b','10'); url.searchParams.set('f',n.floor); url.searchParams.set('node',n.id);
  const card=document.createElement('div'); card.className='qrcard';
  card.innerHTML=`<div class="qr"></div><strong>${n.id}</strong><br>Floor ${n.floor} · ${n.type}<br><small>${url.href}</small>`;
  grid.appendChild(card);
  if(window.QRCode) new QRCode(card.querySelector('.qr'),{text:url.href,width:150,height:150});
  else card.querySelector('.qr').textContent='QR library offline — use the link below.'; }