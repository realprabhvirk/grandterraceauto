// Adult farm animals from Blender (tools/blender/movers.py). Body and four trotting legs are instanced.
import * as THREE from 'three';
import { PALETTE as P } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';

const MODEL={cow:'cow',sheep:'sheep',dog:'kelpie'};
const COLOURS={cow:{coat:P.animals.cowPatch,cream:P.animals.cowCream},sheep:{coat:P.animals.sheepFace,cream:P.animals.wool},dog:{coat:P.animals.kelpie,patch:P.animals.kelpieTan,collar:P.town.fuelRed}};

export function animalInstances(parent,kind,c,count){
  const id=MODEL[kind],leg=kind==='dog'?'dog.leg':`${id}.leg`;
  const body=new THREE.InstancedMesh(modelGeometry(`${id}.body`,COLOURS[kind]),MAT.instancedColor,count),legs=new THREE.InstancedMesh(modelGeometry(leg,COLOURS[kind]),MAT.instancedColor,count*4);
  for(const m of [body,legs]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.visible=false;parent.add(m);}body.name=`farm-${kind}-bodies`;legs.name=`farm-${kind}-legs`;
  return {kind,body,legs,list:[]};
}
