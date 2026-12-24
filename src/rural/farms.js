// Built farms: shared low-poly kit, real planted fields, fenced paddocks and shallow dams.
import * as THREE from 'three';
import { PALETTE as P } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { on } from '../art/surfaces.js';
import { paint,painted,merge } from '../utils/geom.js';
import { makeRng } from '../utils/rng.js';
import { ModelSet,place,lodMesh } from '../world/scatter.js';
import { treeColours } from '../world/plants.js';
import { makeChunk,frame,createSignAtlas } from '../town/townKit.js';
import { buildHouses } from '../world/houses.js';
import { FARM } from './farmConfig.js';
import { FARM_NIGHT as NIGHT } from '../audio/farmAudioConfig.js';
import { buildFarmShop } from './farmShop.js';

const CROP={wheat:{crop:P.town.yellow,ear:P.ground.grassDry},maize:{crop:P.ground.grassDark,ear:P.town.yellow},vegetables:{crop:P.tree.leaves[1],ear:P.tree.leaves[4]}};

/** Ploughed ground: one rounded ridge under every planted row, so the soil catches light and shade. */
function furrows(b,rows,y){
  const H=FARM.ridge,n=rows*H.length+1,pos=[],index=[],step=(b.x1-b.x0)/(n-1);
  for(const z of [b.z0,b.z1])for(let i=0;i<n;i++)pos.push(b.x0+i*step,y+H[i%H.length],z);
  for(let i=0;i<n-1;i++)index.push(i,i+n,i+1,i+1,i+n,i+n+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();
  return painted(g,on(P.ground.soil,'soil'),0,0,0,.03);
}

const SIZE={silo:[4.2,12],tank:[3,3.5]}; // radius and wall height the round models were built at
export function buildFarms({parent,terrain,hooks={}}){
  const out={farms:[],chunks:[],colliders:[],trunks:[],places:[],updaters:[],cultivated:[],water:[],npcSpots:[],shops:[],doors:[],toggles:[],targets:[]},staff=[];
  const rng=makeRng(FARM.seed),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),Y=new THREE.Vector3(0,1,0),position=new THREE.Vector3();
  for(const [fi,cfg] of FARM.farms.entries()){
    const r=rng.fork(fi+1),group=new THREE.Group();group.name=`farm-${cfg.id}`;parent.add(group);
    const ch=makeChunk(`farm-${cfg.id}`),features=[],fields=[],paddocks=cfg.paddocks.map(b=>({...b})),atlas=createSignAtlas();
    const feature=(kind,p)=>features.push({kind,x:p.x,z:p.z});
    const tagSince=(start,kind)=>{for(let i=start;i<ch.colliders.length;i++){ch.colliders[i].tag='farm';ch.colliders[i].owner=`${cfg.id}:${kind}:${i}`;}};
    const F=(x,z,rot=0)=>frame(x,z,Math.sin(rot),Math.cos(rot),terrain.getHeight(x,z));
    const block=(kind,f,w,h,d,lx=0,ly=0,lz=0,colour=P.town.wood)=>{const start=ch.colliders.length;ch.block(f,w,h,d,lx,ly,lz,colour);tagSince(start,kind);};
    // Blender models (tools/blender/works.py) stand on solids of the same size.
    const solid=(kind,f,w,h,d,lx=0,ly=0,lz=0)=>{const start=ch.colliders.length;ch.collide(f,w,h,d,lx,ly,lz);tagSince(start,kind);};
    const model=(id,p,y,colours={},scale=1,rot=0)=>place(id,p.x,y,p.z,{colours,scale,rot,group});
    const h=cfg.house,house=buildHouses([{...h,h:terrain.getHeight(h.x,h.z),flip:false,wallColor:fi*2,roofColor:fi+2}]);
    group.add(house.group);for(const c of house.colliders){c.tag='farm';c.owner=`${cfg.id}:farmhouse`;ch.colliders.push(c);}feature('farmhouse',h);

    // Pitched working barn, braced timber doors, corrugated cladding and ventilated gables.
    {const b=cfg.barn,f=F(b.x,b.z),wall=P.walls[(fi+3)%P.walls.length],roof=P.roofs[(fi+1)%P.roofs.length],height=fi===2?4.6:6;
      solid('barn',f,b.w,height,b.d);model(`farm.barn${fi}`,b,f.y,{wall,roof,door:P.ground.mulch});
      const pitch=25*Math.PI/180,halfD=b.d/2+.5,rise=halfD*Math.tan(pitch);
      for(const side of [-1,1])ch.colliders.push({x:b.x,y:f.y+height+rise/2,z:b.z+side*halfD/2,hx:(b.w+1)/2,hy:.04,hz:halfD/Math.cos(pitch)/2,rot:0,rotX:side*pitch,tag:'farm',owner:`${cfg.id}:barn-roof`});
      feature('barn',b);
    }
    // Open machinery shed: separate side/back walls and roof keep its front enterable.
    {const b=cfg.shed,f=F(b.x,b.z),height=4.2;
      for(const side of [-1,1])solid('shed',f,.16,height,b.d,side*b.w/2,0,0);
      solid('shed',f,b.w,height,.16,0,0,-b.d/2);solid('shed',f,b.w+.7,.2,b.d+.8,0,height,0);
      for(const side of [-1,1])solid('shed',f,.18,height,.18,side*b.w/2,0,b.d/2);
      model(`farm.shed${fi}`,b,f.y,{wall:P.town.concrete,roof:P.roofs[2]});
      feature('shed',b);
    }
    const round=(kind,b)=>{
      const y=terrain.getHeight(b.x,b.z);model(`farm.${kind}`,b,y,{paint:P.tree.leaves[3]},[b.r/SIZE[kind][0],b.h/SIZE[kind][1],b.r/SIZE[kind][0]]);
      ch.colliders.push({x:b.x,y:y+b.h/2,z:b.z,hx:b.r,hy:b.h/2,hz:b.r,rot:0,shape:'cylinder',radius:b.r,tag:'farm',owner:`${cfg.id}:${kind}`});

      ch.colliders.push({x:b.x,y:y+b.h+b.r*.225,z:b.z,hx:b.r+.1,hy:b.r*.225,hz:b.r+.1,rot:0,shape:'cone',radius:b.r+.1,tag:'farm',owner:`${cfg.id}:${kind}-roof`});

      feature(kind,b);
    };
    round('silo',cfg.silo);round('tank',cfg.tank);

    const pump=cfg.pump,pf=F(pump.x,pump.z),s=pump.s;
    for(const x of [-1,1])for(const z of [-1,1])solid('windmill',pf,.12*s,8*s,.12*s,x*s,0,z*s);
    model('farm.windmill',pump,pf.y,{},s);
    const rotor=lodMesh('farm.fan',{},MAT.solid,[30,90]);rotor.position.set(pump.x,pf.y+8*s,pump.z+1.1*s);rotor.scale.setScalar(s);rotor.rotation.z=r.range(0,6.28);group.add(rotor);feature('windmill',pump);
    out.updaters.push(dt=>{if(group.visible)rotor.rotation.z+=dt*FARM.pumpSpeed;});

    function fence(ax,az,bx,bz){
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz),f=frame((ax+bx)/2,(az+bz)/2,-dz/len,dx/len,terrain.getHeight((ax+bx)/2,(az+bz)/2));
      const start=ch.colliders.length;ch.collide(f,len,1.35,.16,0,0,0);tagSince(start,'fence');
      for(const y of [.5,1.05])ch.box(f,len,.12,.1,0,y,0,P.hero.fence);
      const n=Math.ceil(len/FARM.fenceStep);for(let i=0;i<=n;i++)ch.box(f,.16,1.45,.16,-len/2+len*i/n,0,0,P.hero.fencePost);
    }
    for(const b of paddocks){const mid=(b.x0+b.x1)/2,gap=Math.min(5,(b.x1-b.x0)/4);
      fence(b.x0,b.z0,b.x1,b.z0);fence(b.x0,b.z0,b.x0,b.z1);fence(b.x1,b.z0,b.x1,b.z1);
      fence(b.x0,b.z1,mid-gap,b.z1);fence(mid+gap,b.z1,b.x1,b.z1);feature('paddock',{x:mid,z:(b.z0+b.z1)/2});
    }
    for(const b of cfg.fields){
      const countX=Math.floor((b.x1-b.x0)/FARM.rowStep),countZ=Math.floor((b.z1-b.z0)/FARM.plantStep),cr=makeRng(FARM.seed+fi*17+Math.round(b.x0));
      const mesh=new ModelSet(`crop.${b.kind}`,CROP[b.kind],{shadow:false,group});
      for(let iz=0;iz<countZ;iz++)for(let ix=0;ix<countX;ix++){
        const x=b.x0+(ix+.5)*(b.x1-b.x0)/countX+cr.range(-.08,.08),z=b.z0+(iz+.5)*(b.z1-b.z0)/countZ+cr.range(-.18,.18);
        position.set(x,terrain.getHeight(x,z),z);q.setFromAxisAngle(Y,cr.range(0,6.28));scale.set(cr.range(.85,1.15),cr.range(.8,b.kind==='maize'?1.7:1.15),cr.range(.85,1.15));if(b.kind==='vegetables')scale.multiplyScalar(1.15);matrix.compose(position,q,scale);mesh.add(matrix);
      }fields.push({mesh,bounds:{...b},kind:b.kind});
      const f=F((b.x0+b.x1)/2,(b.z0+b.z1)/2);ch.solid.push(furrows(b,countX,f.y));feature('crop',{x:f.cx,z:f.cz});out.cultivated.push({...b});
    }
    const orchardSpots=[],o=cfg.orchard;
    for(let z=o.z0+2;z<=o.z1-2;z+=o.step)for(let x=o.x0+2;x<=o.x1-2;x+=o.step)orchardSpots.push({x,z});
    const orchardMesh=new ModelSet('tree.fruit',treeColours('tree.fruit'),{group}),trunks=[];
    orchardSpots.forEach((p,i)=>{const y=terrain.getHeight(p.x,p.z),s=r.range(.88,1.12);position.set(p.x,y,p.z);q.setFromAxisAngle(Y,r.range(0,6.28));scale.setScalar(s);matrix.compose(position,q,scale);orchardMesh.add(matrix,P.tree.leaves[i%3]);trunks.push({x:p.x,y,z:p.z,r:.22*s,h:1.8*s});});out.trunks.push(...trunks);feature('orchard',{x:(o.x0+o.x1)/2,z:(o.z0+o.z1)/2});

    for(let k=0;k<9;k++){const lift=k>5?1:0,x=cfg.hay.x+(k%3)*1.6+(lift?.2:0),z=cfg.hay.z+(lift?.75:Math.floor(k/3)*1.5),f=F(x,z);if(!lift)solid('hay',f,1.2,.9,1.1);else solid('hay',f,1.2,.9,1.1,0,.9,0);model('farm.hay',{x,z},f.y+lift*.9,{},1,r.range(-.06,.06));}feature('hay',cfg.hay);
    {const p=cfg.scarecrow,f=F(p.x,p.z);solid('scarecrow',f,.1,2.5,.1);model('farm.scarecrow',p,f.y);feature('scarecrow',p);}
    const dam=cfg.dam,waterY=terrain.getHeight(cfg.x,cfg.z)-.08,waterGeo=new THREE.CircleGeometry(dam.r,24).rotateX(-Math.PI/2).scale(1,1,.72).translate(dam.x,waterY,dam.z);
    const water=new THREE.Mesh(paint(waterGeo,P.town.water,.025),MAT.solid);water.name=`dam-${cfg.id}`;group.add(water);feature('dam',dam);
    out.water.push({x0:dam.x-dam.r,x1:dam.x+dam.r,z0:dam.z-dam.r*.72,z1:dam.z+dam.r*.72,x:dam.x,z:dam.z,rx:dam.r,rz:dam.r*.72,y:waterY});
    for(let i=1;i<cfg.track.length;i++){const [ax,az]=cfg.track[i-1],[bx,bz]=cfg.track[i],len=Math.hypot(bx-ax,bz-az),f=F((ax+bx)/2,(az+bz)/2,-Math.atan2(bz-az,bx-ax));ch.box(f,len,.004,4.5,0,.002,0,P.town.gravel);}feature('track',cfg.access);
    const sf=F(cfg.access.x-7,cfg.access.z+9,fi===0?Math.PI/2:Math.PI);block('sign',sf,.12,2.4,.12,0,0,0,P.road.signPole);ch.box(sf,5,.8,.1,0,1.6,0,P.road.signBlade);atlas.sign(sf,atlas.row(cfg.label,P.road.signBlade,P.road.signText),4.8,.65,0,2,.06);const sign=atlas.mesh();group.add(sign);
    const heads=[],pools=[],lampSpots=[{x:cfg.barn.x-cfg.barn.w*NIGHT.barnInset,z:cfg.barn.z+cfg.barn.d/2+NIGHT.wallOffset,h:NIGHT.barnHeight},{x:cfg.shed.x+cfg.shed.w/2,z:cfg.shed.z+cfg.shed.d/2+NIGHT.wallOffset,h:NIGHT.shedHeight}];
    for(const p of lampSpots){const f=F(p.x,p.z);block('lamp',f,NIGHT.housingW,NIGHT.housingH,NIGHT.housingD,0,p.h-NIGHT.housingH/2,0,P.cars.trim);const c=ch.colliders[ch.colliders.length-1];c.hz+=NIGHT.headD/4;c.z+=NIGHT.headD/4;heads.push(new THREE.BoxGeometry(NIGHT.headW,NIGHT.headH,NIGHT.headD).translate(p.x,f.y+p.h,p.z+NIGHT.housingD/2));pools.push(new THREE.CircleGeometry(NIGHT.poolRadius,20).rotateX(-Math.PI/2).translate(p.x,terrain.getHeight(p.x,p.z+1)+NIGHT.poolLift,p.z+1));}
    const lampHeads=new THREE.Mesh(merge(heads),MAT.lamp),lampPools=new THREE.Mesh(merge(pools),MAT.pool);lampHeads.name=`farm-${cfg.id}-lamps`;lampPools.name=`farm-${cfg.id}-light-pools`;lampPools.renderOrder=4;group.add(lampHeads,lampPools);
    ch.finish(group);out.colliders.push(...ch.colliders);
    const farm={id:cfg.id,label:cfg.label,group,features,fields,paddocks,orchard:{mesh:orchardMesh,trunks},windmill:{rotor},sign:{mesh:sign,x:sf.cx,z:sf.cz},nightFixtures:{count:lampSpots.length,heads:lampHeads,pools:lampPools,spots:lampSpots},access:cfg.access,config:cfg};out.farms.push(farm);
    for(const points of cfg.workers){const route=points.map(([x,z])=>({x,z,y:terrain.getHeight(x,z)+.05}));out.npcSpots.push({role:'farmer',area:'farm',farmId:cfg.id,...route[0],yaw:0,route,speed:FARM.workerSpeed,workTime:FARM.workTime,workAction:'farmWork',idlePhase:r.range(0,10)});}
    if(cfg.shop){const s=buildFarmShop({parent:group,terrain,site:cfg.shop,farmId:cfg.id,hooks});out.shops.push(s.shop);out.doors.push(s.shop.door);out.colliders.push(...s.colliders);out.toggles.push(...s.toggles);out.targets.push(...s.targets);out.places.push(s.place);out.updaters.push(s.update);staff.push(s.staff);}
    out.chunks.push({group,x:cfg.x,z:cfg.z,r:Math.hypot(cfg.hw,cfg.hd)+10});out.places.push({kind:'farm',x:cfg.access.x,z:cfg.access.z,label:cfg.label});
  }
  out.npcSpots.push(...staff); // Append new staff after all existing seeded farmers.
  return out;
}
