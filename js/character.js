import * as THREE from 'three';
export const SKINS=[
 {id:'blue',name_en:'Blue',name_ar:'أزرق',shirt:0x2563eb,pants:0x1e293b,skin:0xf2c79b,hair:0x2b2118},
 {id:'red',name_en:'Red',name_ar:'أحمر',shirt:0xdc2626,pants:0x334155,skin:0xc68863,hair:0x111111},
 {id:'green',name_en:'Green / Hijab',name_ar:'أخضر / حجاب',shirt:0x059669,pants:0x475569,skin:0xf2c79b,hair:0x7c3aed}];
export class Character{
  constructor(skinId='blue'){ this.skin=SKINS.find(s=>s.id===skinId)||SKINS[0]; this.t=0;
    this.group=new THREE.Group(); this.inner=new THREE.Group(); this.group.add(this.inner); this.mats=[];
    const M=(c,r=.65)=>{const m=new THREE.MeshStandardMaterial({color:c,roughness:r});this.mats.push(m);return m;};
    const box=(w,h,d,m)=>new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    this.body=new THREE.Mesh(new THREE.CapsuleGeometry(.27,.62,4,10),M(this.skin.shirt)); this.body.position.y=1.12; this.inner.add(this.body);
    this.head=new THREE.Mesh(new THREE.SphereGeometry(.235,18,14),M(this.skin.skin,.5)); this.head.position.y=1.72; this.inner.add(this.head);
    this.hair=new THREE.Mesh(new THREE.SphereGeometry(.245,18,12,0,Math.PI*2,0,Math.PI*.55),M(this.skin.hair,.8)); this.hair.position.y=1.76; this.inner.add(this.hair);
    const mkLimb=(x,y,len,w,m)=>{const g=new THREE.Group();g.position.set(x,y,0);const mesh=box(w,len,w,m);mesh.position.y=-len/2;g.add(mesh);this.inner.add(g);return g;};
    this.armL=mkLimb(-.36,1.38,.62,.15,M(this.skin.shirt)); this.armR=mkLimb(.36,1.38,.62,.15,M(this.skin.shirt));
    this.legL=mkLimb(-.13,.82,.8,.17,M(this.skin.pants)); this.legR=mkLimb(.13,.82,.8,.17,M(this.skin.pants));
  }
  setSkin(id){ const s=SKINS.find(x=>x.id===id); if(!s) return; this.skin=s;
    this.body.material.color.set(s.shirt); this.armL.children[0].material.color.set(s.shirt); this.armR.children[0].material.color.set(s.shirt);
    this.legL.children[0].material.color.set(s.pants); this.legR.children[0].material.color.set(s.pants); this.head.material.color.set(s.skin); this.hair.material.color.set(s.hair); }
  pose(dt,moving=false,vertical=null,celebrate=false){
    this.t+=dt; const swing=moving?Math.sin(this.t*9)*.65:0;
    this.legL.rotation.x=swing; this.legR.rotation.x=-swing;
    this.armL.rotation.x=-swing*.8; this.armR.rotation.x=swing*.8;
    this.inner.position.y=moving?Math.abs(Math.sin(this.t*9))*.05:Math.sin(this.t*2)*.015;
    if(vertical==='stairs') this.inner.position.y=Math.abs(Math.sin(this.t*10))*.09;
    const op=vertical==='elevator'?.45+.2*Math.sin(this.t*3):1;
    this.mats.forEach(m=>{m.transparent=op<1;m.opacity=op;});
    if(celebrate){ this.armR.rotation.x=Math.PI+Math.sin(this.t*10)*.35; this.armL.rotation.x=.3; this.inner.position.y=Math.abs(Math.sin(this.t*6))*.16; }
  }
}