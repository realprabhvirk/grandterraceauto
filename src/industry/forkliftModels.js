// +Z forward, with a visible and native loaded fork assembly driven by the same dimensions.
import * as THREE from 'three';
import {PALETTE as P} from '../art/palette.js';
import {MAT} from '../art/materials.js';
import {CAR_MAT} from '../vehicles/carMaterials.js';
import {lodMesh} from '../world/scatter.js';
import {createCharacter} from '../player/character.js';
import {roleOutfit} from '../npc/outfits.js';

export function buildForkliftModel(kind,c,colour,rng){
  const root=new THREE.Group(),paint={paint:colour,lamp:P.cars.head};root.name='yard-forklift';
  const add=(part,mat,shadow=true)=>{const m=lodMesh(`forklift.${part}`,paint,mat,[18,60]);m.castShadow=shadow;root.add(m);return m;};
  add('body',MAT.solid);const load=add('load',MAT.solid);load.name='carried-pallet-crate';
  const lamps=add('lamps',CAR_MAT.headOff,false);
  const driver=createCharacter(roleOutfit('worker',rng),{name:'yard operator',idlePhase:rng.range(0,10)});driver.root.position.set(0,c.seatY,c.seatZ);driver.animate({dt:1,speed:0,grounded:true,action:'seated',steer:0});root.add(driver.root);
  const wheels=[];for(const side of [-1,1])for(const front of [false,true])wheels.push({x:side*c.track/2,y:front?c.frontRadius:c.rearRadius,z:(front?1:-1)*c.axle/2,r:front?c.frontRadius:c.rearRadius,front,side});
  return {root,lamps,load,header:null,driver,wheels,solids:c.load};
}
