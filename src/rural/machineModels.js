// Blender tractor and harvester (tools/blender/movers.py), +Z forward. Wheels come from the shared pool.
import * as THREE from 'three';
import { PALETTE as P } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { CAR_MAT } from '../vehicles/carMaterials.js';
import { registerContact } from '../vehicles/contactShadow.js';
import { lodMesh } from '../world/scatter.js';
import { createCharacter } from '../player/character.js';
import { roleOutfit } from '../npc/outfits.js';

const FAR=[24,80];
export function buildMachineModel(kind,c,colour,rng){
  const root=new THREE.Group(),paint={paint:colour,pane:P.cars.glassLight,lamp:P.cars.head};root.name=`field-${kind}`;
  const add=(part,mat,shadow=true)=>{const m=lodMesh(`${kind}.${part}`,paint,mat,FAR);m.castShadow=shadow;root.add(m);return m;};
  add('body',MAT.solid);add('glass',CAR_MAT.glass,false);const lamps=add('lamps',CAR_MAT.headOff,false);
  const header=c.header?add('header',MAT.solid):null;if(header)header.position.set(0,c.header.y,c.header.z+.15);
  const driver=createCharacter(roleOutfit('farmer',rng),{name:'field operator',idlePhase:rng.range(0,10)});
  driver.root.position.set(0,c.seatY,c.seatZ);driver.animate({dt:1,speed:0,grounded:true,action:'seated',steer:0});root.add(driver.root);
  const wheels=[];for(const side of [-1,1])for(const front of [false,true])wheels.push({x:side*c.track/2,y:front?c.frontRadius:c.rearRadius,z:(front?1:-1)*c.axle/2,r:front?c.frontRadius:c.rearRadius,front,side});
  registerContact(root,c.w/2,c.l/2,0,()=>root.parent&&root.visible);
  return {root,lamps,header,driver,wheels};
}
