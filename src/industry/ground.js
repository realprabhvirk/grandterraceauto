// Visible surfaces use the heightfield's full grid triangles, including its anti-diagonal.
import * as THREE from 'three';
import {MAP} from '../world/terrain.js';
import {MAT} from '../art/materials.js';
import {paint} from '../utils/geom.js';
export function buildIndustryGround(terrain,rects,color,seed,name='industry-paving'){
  const positions=[];
  for(const b of rects){
    for(const n of [b.x0,b.x1])if(Math.abs((n-MAP.x0)/MAP.cell-Math.round((n-MAP.x0)/MAP.cell))>.00001)throw Error('Industry paving must align to terrain grid');
    for(const n of [b.z0,b.z1])if(Math.abs((n-MAP.z0)/MAP.cell-Math.round((n-MAP.z0)/MAP.cell))>.00001)throw Error('Industry paving must align to terrain grid');
    const put=(x,z)=>positions.push(x,terrain.getHeight(x,z)+.005,z);
    for(let z=b.z0;z<b.z1;z+=MAP.cell)for(let x=b.x0;x<b.x1;x+=MAP.cell){const nx=x+MAP.cell,nz=z+MAP.cell;put(x,z);put(x,nz);put(nx,z);put(nx,z);put(x,nz);put(nx,nz);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(paint(geo,color,.025,seed),MAT.decal);mesh.name=name;mesh.receiveShadow=true;return mesh;
}

// Select actual trail cells once; the same rectangles feed rendered geometry and coverage.
export function industryTrailCells(points,width){
  const cells=new Map(),c=MAP.cell;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;
    for(let iz=Math.floor((Math.min(a.z,b.z)-width-c-MAP.z0)/c);iz<=Math.floor((Math.max(a.z,b.z)+width+c-MAP.z0)/c);iz++)for(let ix=Math.floor((Math.min(a.x,b.x)-width-c-MAP.x0)/c);ix<=Math.floor((Math.max(a.x,b.x)+width+c-MAP.x0)/c);ix++){
      const x0=MAP.x0+ix*c,z0=MAP.z0+iz*c,x=x0+c/2,z=z0+c/2,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l2));
      if(Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<=width+c*Math.SQRT1_2)cells.set(ix+':'+iz,{x0,x1:x0+c,z0,z1:z0+c});
    }
  }return [...cells.values()];
}
