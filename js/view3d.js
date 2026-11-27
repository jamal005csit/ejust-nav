import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {Character} from './character.js';
import {getRoomRect,getRoomCenter} from './data.js';
const TYPE_COLOR={lab:0x8b9cf9,lecture_hall:0x6366f1,faculty:0xfb923c,secretary:0x60a5fa,meeting:0x818cf8,study:0x38bdf8,classroom:0x6366f1,restroom:0x94a3b8,storage:0xa8a29e,ac:0x7dd3fc,electrical:0xfacc15,comms:0xfde047,admin:0x818cf8,prayer:0xf97316,graduates:0x6366f1};
export class View3D{
  constructor(el){ this.el=el; this.explode=0; this.floorFilter='all'; this.follow=false; this.mode='persp';
    /* FIX: initialise ALL state here — tick() runs immediately, before loadBuilding() */
    this.data=null; this.labels=[]; this.floorGroups={}; this.routeNodes=null; this.routeEdges=[];
    this.cum=[0]; this.total=0; this.routeLine=null; this.glow=null;
    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(50,1,.1,500); this.camera.position.set(38,42,38);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,2)); el.appendChild(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement); this.controls.enableDamping=true; this.controls.maxPolarAngle=Math.PI*.49;
    this.scene.add(new THREE.AmbientLight(0xffffff,.85)); const d=new THREE.DirectionalLight(0xffffff,.7); d.position.set(20,40,10); this.scene.add(d);
    this.root=new THREE.Group(); this.scene.add(this.root);
    this.character=new Character(localStorage.getItem('ejust-skin')||'blue'); this.scene.add(this.character.group); this.character.group.visible=false;
    this.routeGroup=new THREE.Group(); this.scene.add(this.routeGroup);
    this.playing=false; this.speed=1; this.progressM=0; this.segIdx=-1; this.celebrateUntil=0;
    this.clock=new THREE.Clock(); this.resize(); addEventListener('resize',()=>this.resize());
    this.renderer.setAnimationLoop(()=>this.tick());
  }
  resize(){ const w=this.el.clientWidth||innerWidth,h=this.el.clientHeight||innerHeight; this.camera.aspect=w/h; this.camera.updateProjectionMatrix(); this.renderer.setSize(w,h); }
  floorY(l){ return l*((this.data?.building.floorHeightM||3.6)+this.explode); }
  nodeToWorld(n){ const f=this.data.floorsByLevel[n.floor]; const s=f?.metersPerPixel||.06;
    return new THREE.Vector3((n.x-500)*s,this.floorY(n.floor),(n.y-500)*s); }
  loadBuilding(data){ this.data=data; this.root.clear(); this.floorGroups={}; this.labels=[];
    const texLoader=new THREE.TextureLoader();
    for(const f of data.floors){ const g=new THREE.Group(); this.root.add(g); this.floorGroups[f.level]=g; const s=f.metersPerPixel,W=1000*s,D=1000*s; g.userData.mats=[];
      const slabMat=new THREE.MeshStandardMaterial({color:0xdbeafe,roughness:.9,transparent:true});
      const slab=new THREE.Mesh(new THREE.BoxGeometry(W,.18,D),slabMat); slab.position.y=-.09; g.add(slab); g.userData.mats.push({m:slabMat,base:.95});
      texLoader.load(f.image,t=>{t.colorSpace=THREE.SRGBColorSpace; const pm=new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:.30}); const p=new THREE.Mesh(new THREE.PlaneGeometry(W,D),pm); p.rotation.x=-Math.PI/2;p.position.y=.02;g.add(p); g.userData.mats.push({m:pm,base:.30}); this.applyFloorFilter();},undefined,()=>{});
      for(const v of f.voids||[]){ const[a,b,c,d]=v; const vm=new THREE.MeshBasicMaterial({color:0x0f172a,transparent:true,opacity:.55});
        const p=new THREE.Mesh(new THREE.PlaneGeometry((c-a)*s,(d-b)*s),vm); p.rotation.x=-Math.PI/2; p.position.set(((a+c)/2-500)*s,.04,((b+d)/2-500)*s); g.add(p); g.userData.mats.push({m:vm,base:.55}); }
      const rooms=data.rooms.filter(r=>r.floor===f.level);
      const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.8,transparent:true}),Math.max(1,rooms.length));
      const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),col=new THREE.Color();
      rooms.forEach((r,i)=>{const[a,b,c,d]=getRoomRect(r); m4.compose(new THREE.Vector3(((a+c)/2-500)*s,1.15,((b+d)/2-500)*s),q,new THREE.Vector3(Math.max(1,(c-a)*s),2.3,Math.max(1,(d-b)*s))); inst.setMatrixAt(i,m4); inst.setColorAt(i,col.set(TYPE_COLOR[r.type]||0x93c5fd));});
      inst.count=rooms.length; inst.instanceMatrix.needsUpdate=true; if(inst.instanceColor) inst.instanceColor.needsUpdate=true; g.add(inst); g.userData.mats.push({m:inst.material,base:.92});
      for(const r of rooms){ const sp=this.makeLabel(r); const cen=getRoomCenter(r); sp.position.set((cen[0]-500)*s,3.1,(cen[1]-500)*s); g.add(sp); this.labels.push(sp); }
      g.position.y=this.floorY(f.level);
    } this.applyFloorFilter(); }
  makeLabel(r){ const cv=document.createElement('canvas'); cv.width=256; cv.height=64; const x=cv.getContext('2d');
    x.fillStyle='rgba(10,18,35,.78)'; if(x.roundRect){x.beginPath();x.roundRect(0,6,256,52,12);x.fill();}else x.fillRect(0,6,256,52);
    x.fillStyle='#fff'; x.font='bold 21px system-ui'; x.textAlign='center'; x.fillText(`${r.roomNumber}`,128,30); x.font='17px system-ui'; x.fillText(r.name_ar,128,52);
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthTest:false})); sp.scale.set(7,1.75,1); sp.userData.room=r; return sp; }
  applyFloorFilter(){ if(!this.data) return; for(const f of this.data.floors){ const g=this.floorGroups[f.level]; if(!g) continue;
      const active=this.floorFilter==='all'||this.floorFilter===f.level; const mult=active?1:.15;
      (g.userData.mats||[]).forEach(o=>{o.m.transparent=true;o.m.opacity=o.base*mult;}); }
    this.labels.forEach(sp=>{ sp.visible=this.floorFilter==='all'||this.floorFilter===sp.userData.room.floor; }); }
  setFloor(v){ this.floorFilter=v==='all'?'all':Number(v); this.applyFloorFilter(); }
  setExplode(v){ this.explode=Number(v); if(!this.data) return; for(const f of this.data.floors){ const g=this.floorGroups[f.level]; if(g) g.position.y=this.floorY(f.level); } this.buildRouteLine(); if(this.routeNodes) this.placeCharacter(this.progressM,.016); }
  /* FIX: edges passed WITH the route, so segment 0 already knows stairs/elevator */
  setRoute(nodes,edges=[]){ this.routeNodes=nodes; this.routeEdges=edges; this.progressM=0; this.segIdx=-1; this.playing=false;
    this.cum=[0]; for(let i=1;i<nodes.length;i++) this.cum.push(this.cum[i-1]+this.nodeToWorld(nodes[i-1]).distanceTo(this.nodeToWorld(nodes[i])));
    this.total=this.cum.at(-1)||0; this.buildRouteLine();
    if(nodes.length){ this.character.group.visible=true; this.placeCharacter(0,.016); } }
  setRouteEdges(edges){ this.routeEdges=edges||[]; }
  buildRouteLine(){ this.routeGroup.clear(); this.glow=null; if(!this.routeNodes?.length) return;
    const pts=this.routeNodes.map(n=>{const p=this.nodeToWorld(n); p.y+=.25; return p;});
    this.routeLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xfacc15,transparent:true,opacity:.95})); this.routeGroup.add(this.routeLine);
    this.glow=new THREE.Mesh(new THREE.SphereGeometry(.32,14,10),new THREE.MeshBasicMaterial({color:0xfde047})); this.routeGroup.add(this.glow);
    const mk=(p,c)=>{const s=new THREE.Mesh(new THREE.SphereGeometry(.42,14,10),new THREE.MeshBasicMaterial({color:c})); s.position.copy(p); this.routeGroup.add(s);};
    mk(pts[0],0x22c55e); mk(pts.at(-1),0xef4444); }
  segmentAt(dist){ if(!this.cum||this.cum.length<2) return 0; let i=1; while(i<this.cum.length-1&&this.cum[i]<dist) i++; return Math.max(0,i-1); }
  placeCharacter(dist,dt=.016){ const P=this.routeNodes; if(!P?.length) return; const i=this.segmentAt(dist), a=P[i], b=P[i+1]||a;
    const segLen=(this.cum[i+1]??this.cum[i])-this.cum[i]||1, f=THREE.MathUtils.clamp((dist-this.cum[i])/segLen,0,1);
    const pa=this.nodeToWorld(a),pb=this.nodeToWorld(b); const pos=pa.clone().lerp(pb,f); this.character.group.position.copy(pos);
    if(this.glow) this.glow.position.copy(pos).y+=.3;
    if(b!==a){ const target=Math.atan2(pb.x-pa.x,pb.z-pa.z); let cur=this.character.group.rotation.y;
      let diff=((target-cur+Math.PI*3)%(Math.PI*2))-Math.PI; this.character.group.rotation.y=cur+diff*.18; }
    const edge=this.routeEdges?.[i]; const vertical=edge?(edge.type==='stairs'?'stairs':edge.type==='elevator'?'elevator':null):(a.floor!==b.floor?'stairs':null);
    this.character.pose(dt,this.playing&&dist<this.total,vertical,performance.now()<this.celebrateUntil);
    if(i!==this.segIdx){ this.segIdx=i; this.onSegment?.(i); }
    if(this.follow){ const cp=this.character.group.position; this.controls.target.lerp(cp,.12); this.camera.position.lerp(cp.clone().add(new THREE.Vector3(10,13,10)),.06); }
  }
  play(){ if(this.total){ this.playing=true; if(this.progressM>=this.total) this.progressM=0; } }
  pause(){ this.playing=false; } replay(){ this.progressM=0; this.playing=true; }
  setProgress01(v){ this.progressM=(this.total||0)*THREE.MathUtils.clamp(v,0,1); this.placeCharacter(this.progressM,.016); }
  get progress01(){ return this.total?this.progressM/this.total:0; }
  focusNode(n){ if(!this.data) return; const p=this.nodeToWorld(n); this.controls.target.copy(p); if(this.mode==='top'){this.camera.position.set(p.x,55,p.z+.01);} else this.camera.position.copy(p).add(new THREE.Vector3(12,14,12)); }
  setCameraMode(m){ this.mode=m; if(m==='top') this.camera.position.set(0,70,.01); else this.camera.position.set(38,42,38); this.controls.target.set(0,0,0); }
  tick(){ const dt=Math.min(this.clock.getDelta(),.05);
    if(this.playing&&this.routeNodes&&this.total>0){ this.progressM+=dt*5*this.speed;
      if(this.progressM>=this.total){ this.progressM=this.total; this.playing=false; this.celebrateUntil=performance.now()+2600; this.onArrive?.(); }
      this.placeCharacter(this.progressM,dt); this.onProgress?.(this.progress01); }
    else if(this.character.group.visible&&this.routeNodes) this.character.pose(dt,false,null,performance.now()<this.celebrateUntil);
    /* FIX: labels guarded — this no longer throws before loadBuilding() */
    if(this.labels.length){ const dist=this.camera.position.distanceTo(this.controls.target); this.labels.forEach(sp=>{ if(sp.visible) sp.material.opacity=dist<95?1:0; }); }
    this.controls.update(); this.renderer.render(this.scene,this.camera); }
}