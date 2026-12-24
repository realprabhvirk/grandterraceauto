// Lower western ridge: separate culled turbine chunks and an accessible maintenance yard.
import * as THREE from 'three';
import {PALETTE as P} from '../art/palette.js';
import {MAT} from '../art/materials.js';
import {painted,merge} from '../utils/geom.js';
import {place,lodMesh} from '../world/scatter.js';
import {frame,makeChunk,createSignAtlas} from '../town/townKit.js';
import {buildIndustryGround,industryTrailCells} from './ground.js';
import {WIND as C} from './windConfig.js';
import {FARM_NIGHT as NIGHT} from '../audio/farmAudioConfig.js';

export function buildWindFarm({parent,terrain}){
  const group=new THREE.Group();group.name=C.id;parent.add(group);
  const rotors=[],chunks=[],colliders=[],surfaces=[],turbines=[],ch=makeChunk(C.id),atlas=createSignAtlas(),y=C.yard.h,F=(x,z,rot=0)=>frame(x,z,Math.sin(rot),Math.cos(rot),y);
  const tag=(kit,start,owner)=>{for(let j=start;j<kit.colliders.length;j++){kit.colliders[j].tag='wind farm';kit.colliders[j].owner=owner;}};
  const block=(owner,x,z,w,h,d,ly=0,color=P.industry.steel,rot=0)=>{const start=ch.colliders.length;ch.block(F(x,z,rot),w,h,d,0,ly,0,color);tag(ch,start,C.id+':'+owner);};
  const solid=(owner,x,z,w,h,d,ly=0,rot=0)=>{const start=ch.colliders.length;ch.collide(F(x,z,rot),w,h,d,0,ly,0);tag(ch,start,C.id+':'+owner);};
  for(const [i,s]of C.turbines.entries()){
    const tg=new THREE.Group();tg.name=C.id+'-turbine-'+i;parent.add(tg);const kit=makeChunk(tg.name),base=terrain.getHeight(s.x,s.z);
    function solidCylinder(kind,rt,rb,h,cy,color){const geo=new THREE.CylinderGeometry(rt,rb,h,C.segments),vertices=new Float32Array(geo.attributes.position.array);kit.solid.push(painted(geo,color,s.x,cy,s.z));kit.colliders.push({x:s.x,y:cy,z:s.z,hx:Math.max(rt,rb),hy:h/2,hz:Math.max(rt,rb),rot:0,shape:'convex',vertices,tag:'wind farm',owner:`${C.id}:${kind}:${i}`});}
    solidCylinder('foundation',C.foundationR,C.foundationR,C.foundationH,base+C.foundationH/2,P.industry.concrete);
    solidCylinder('mast',C.mastTop,C.mastBottom,C.mastH,base+C.foundationH+C.mastH/2,P.house.frameLight);
    const n=C.nacelle,start=kit.colliders.length;kit.collide(frame(s.x+n.xOffset,s.z,0,1,base),n.w,n.h,n.d,0,n.y+C.foundationH,0);place('works.nacelle',s.x,base,s.z,{group:tg});
    const rotor=lodMesh('works.rotor',{},MAT.solid,[60,220]);rotor.position.set(s.x+C.hub.x,base+C.hub.y,s.z);rotor.rotation.x=i*.7;tg.add(rotor);rotors.push({rotor,speed:C.spin*(1+(i-1)*.12),group:tg});tag(kit,start,`${C.id}:nacelle:${i}`);
    const finished=kit.finish(tg),mastMesh=finished.group.children.find(m=>m.material===MAT.solid),path=[{x:C.access.x-4.5,z:s.z},{x:-1430,z:s.z},{x:-1442.5,z:s.z},{x:s.x+2.1,z:s.z}],cells=industryTrailCells(path,C.trailWidth),trail=buildIndustryGround(terrain,cells,P.town.gravel,C.seed+i,'turbine-approach-'+i);tg.add(trail);surfaces.push(...cells);
    turbines.push({...s,y:base,mastH:C.mastH,group:tg,mastMesh,trail,path});chunks.push({group:tg,x:s.x+10,z:s.z+8,r:35});colliders.push(...kit.colliders);
  }
  const b=C.office;solid('office',b.x,b.z,b.w,b.h,b.d);solid('office-roof',b.x,b.z,b.w+.4,.22,b.d+.4,b.h);place('works.ridge',b.x,y,b.z,{rot:Math.PI/2,group,colours:{wall:P.industry.wall,roof:P.roofs[2],trim:P.industry.steel,door:P.road.signBlade}});
  for(const p of C.panels){solid('panel',p.x,p.z,.6,.7,.12,.95,Math.PI/2);place('works.panel',p.x,y+1.05,p.z,{rot:Math.PI/2,group});}
  for(const [i,s]of C.spools.entries()){
    block('spool-stand:'+i,s.x,s.z,1.8,.2,1.5,0,P.town.wood);place('works.spool',s.x,y+1.1,s.z,{group});
    for(const [k,r,h,dz]of [[0,.7,1,0],[1,.9,.12,-.56],[2,.9,.12,.56]]){ch.colliders.push({x:s.x,y:y+1.1,z:s.z+dz,hx:r,hy:h/2,hz:r,rot:0,rotX:Math.PI/2,shape:'cylinder',radius:r,tag:'wind farm',owner:`${C.id}:spool:${i}:${k}`});}
  }
  const heads=[],pools=[];
  for(const [i,p]of C.lamps.entries()){block('lamp:'+i,p.x,p.z,NIGHT.housingW,NIGHT.housingH,NIGHT.housingD,p.h-NIGHT.housingH/2,P.cars.trim,Math.PI/2);const col=ch.colliders.at(-1);col.hz+=NIGHT.headD/4;col.x+=NIGHT.headD/4;heads.push(new THREE.BoxGeometry(NIGHT.headW,NIGHT.headH,NIGHT.headD).rotateY(Math.PI/2).translate(p.x+NIGHT.housingD/2,y+p.h,p.z));pools.push(new THREE.CircleGeometry(NIGHT.poolRadius,20).rotateX(-Math.PI/2).translate(p.x+1,terrain.getHeight(p.x+1,p.z)+NIGHT.poolLift,p.z));}
  const lampHeads=new THREE.Mesh(merge(heads),MAT.lamp),lampPools=new THREE.Mesh(merge(pools),MAT.pool);lampPools.renderOrder=4;group.add(lampHeads,lampPools);
  const s=C.sign,sf=F(s.x,s.z,s.rot);block('sign',s.x,s.z,s.w,s.h,.12,s.y,P.road.signBlade,s.rot);for(const x of [-s.w*.42,s.w*.42]){const p=sf.toW(x,0);block('sign-post',p.x,p.z,.12,s.y+s.h/2,.12,0,P.road.signPole);}atlas.sign(sf,atlas.row(C.label,P.road.signBlade,P.road.signText),s.w-.3,s.h-.12,0,s.y+s.h/2,.07);const sign=atlas.mesh();group.add(sign);
  ch.finish(group);colliders.push(...ch.colliders);const paving=buildIndustryGround(terrain,[C.paving],P.town.carpark,C.seed),apron=buildIndustryGround(terrain,[C.apron],P.town.gravel,C.seed);group.add(paving,apron);surfaces.push(C.paving,C.apron);chunks.push({group,x:C.yard.x,z:C.yard.z,r:35});
  return {site:{id:C.id,label:C.label,config:C,group,turbines,paving,apron,sign:{mesh:sign},rotors,nightFixtures:{count:C.lamps.length,heads:lampHeads,pools:lampPools,spots:C.lamps}},chunks,colliders,surfaces:surfaces.map(b=>({...b,owner:C.id})),places:[{kind:'wind',x:C.access.x,z:C.access.z,label:C.label}],updaters:[(dt,{dusk})=>{atlas.mat.emissiveIntensity=.15+dusk*1.1;for(const r of rotors)if(r.group.visible)r.rotor.rotation.x+=dt*r.speed;}]};
}
