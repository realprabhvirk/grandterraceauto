// Adult farm animals from Blender (tools/blender/animals.py). Body, front legs and hind legs are instanced.
import * as THREE from 'three';
import { PALETTE as P } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';

const MODEL={cow:'cow',sheep:'sheep',dog:'kelpie'};
const COLOURS={cow:{coat:P.animals.cowPatch,cream:P.animals.cowCream},sheep:{coat:P.animals.sheepFace,cream:P.animals.wool},dog:{coat:P.animals.kelpie,patch:P.animals.kelpieTan,collar:P.town.fuelRed}};

export function animalInstances(parent,kind,c,count){
  const id=MODEL[kind],leg=kind==='dog'?'dog':id;
  const body=new THREE.InstancedMesh(modelGeometry(`${id}.body`,COLOURS[kind]),MAT.instancedColor,count),legs=new THREE.InstancedMesh(modelGeometry(`${leg}.leg`,COLOURS[kind]),MAT.instancedColor,count*2),hind=new THREE.InstancedMesh(modelGeometry(`${leg}.hind`,COLOURS[kind]),MAT.instancedColor,count*2);
  for(const m of [body,legs,hind]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;m.visible=false;parent.add(m);}body.name=`farm-${kind}-bodies`;legs.name=`farm-${kind}-legs`;hind.name=`farm-${kind}-hind-legs`;
  return {kind,body,legs,hind,list:[]};
}
