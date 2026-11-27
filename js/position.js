export class PositionProvider{ async getPosition(){ throw new Error('not implemented'); } subscribe(cb){ return ()=>{}; } }
export class QRPositionProvider extends PositionProvider{
  async getPosition(){ const p=new URLSearchParams(location.search); const node=p.get('node');
    return node?{buildingId:p.get('b')||'10',floor:Number(p.get('f')||0),nodeId:node,source:'qr'}:null; } }
export class ManualPositionProvider extends PositionProvider{
  constructor(){ super(); this.pos=null; this.cbs=new Set(); }
  set(pos){ this.pos={...pos,source:'manual'}; this.cbs.forEach(c=>c(this.pos)); }
  async getPosition(){ return this.pos; }
  subscribe(cb){ this.cbs.add(cb); return ()=>this.cbs.delete(cb); } }