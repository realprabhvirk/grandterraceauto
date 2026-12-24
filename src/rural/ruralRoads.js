// Gravel without kerbs: worn wheel lines, a ridge of stones (or grass on the lanes) between them and an uneven edge.
// Every country road lies on one flat corridor, so the strips can be cut wherever the surface changes.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { on } from '../art/surfaces.js';
import { paint } from '../utils/geom.js';
import { fbm } from '../utils/noise.js';
import { T } from '../town/townPlan.js';

export function buildRuralRoads(rural,terrain,parent) {
  const C=(h)=>new THREE.Color(h),TONE={stone:C(PALETTE.town.gravel),worn:C(PALETTE.rural.worn),ridge:C(PALETTE.rural.ridge),edge:C(PALETTE.rural.verge),grass:C(PALETTE.ground.grassDark)},_t=new THREE.Color();
  const ends=(r)=>[r.samples[0],r.samples[r.samples.length-1]],bump=(d,at,w)=>Math.max(0,1-Math.abs(d-at)/w);
  /** Colour at `lat` metres from the centre line. */
  const tone=(road,lat,x,z,open)=>{
    const d=Math.abs(lat),wet=fbm(x/9+3,z/9-7,2,91),lane=road.halfW/2;_t.copy(TONE.stone);
    if(!open){_t.lerp(TONE.worn,.5*Math.max(bump(d,lane-.8,.55),bump(d,lane+.8,.55))+.25*Math.max(0,wet));_t.lerp(TONE.ridge,.6*bump(d,0,.55));if(road.track)_t.lerp(TONE.grass,.55*bump(d,0,.5)*(wet>-.25?1:.2));if(d>road.halfW-.7)_t.lerp(TONE.edge,Math.min(1,(d-road.halfW+.7)/1.1));}
    else _t.lerp(TONE.worn,.3);
    return _t.multiplyScalar(.96+wet*.16);
  };
  for(const road of rural.roads){
    const [a,b]=ends(road),up=a.x===b.x,s0=Math.min(up?a.z:a.x,up?b.z:b.x),s1=Math.max(up?a.z:a.x,up?b.z:b.x),mid=up?a.x:a.z,lane=road.halfW/2,h=road.halfW;
    // Crossings: both roads show the same plain, driven-over gravel there.
    const cross=rural.roads.filter((o)=>{const [c,d]=ends(o);if((c.x===d.x)===up)return false;const at=up?c.z:c.x,l0=Math.min(up?c.x:c.z,up?d.x:d.z),l1=Math.max(up?c.x:c.z,up?d.x:d.z);return at>s0-o.halfW&&at<s1+o.halfW&&mid>l0-h&&mid<l1+h;}).map((o)=>{const c=ends(o)[0];return{at:up?c.z:c.x,h:o.halfW};});
    const cuts=new Set([s0,s1]);for(let s=s0+3;s<s1;s+=3)cuts.add(s);for(const c of cross)for(const e of [-c.h-2,-c.h,c.h,c.h+2])if(c.at+e>s0&&c.at+e<s1)cuts.add(c.at+e);
    const S=[...cuts].sort((p,q)=>p-q),half=[0,.5,lane-1.35,lane-.8,lane-.25,lane+.25,lane+.8,lane+1.35,h-.7,h,h+1].filter((v,i,l)=>!i||v>l[i-1]+.05),L=[...half.slice(1).reverse().map((v)=>-v),...half];
    const pos=[],col=[],open=(s)=>cross.some((c)=>Math.abs(s-c.at)<=c.h+.01);
    const put=(s,k)=>{let lat=L[k];const x0=up?mid+lat:s,z0=up?s:mid+lat;if(k===0||k===L.length-1)lat+=Math.sign(lat)*.55*fbm(x0/3.1,z0/3.1,2,92);const x=up?mid+lat:s,z=up?s:mid+lat;pos.push(x,terrain.getHeight(x,z)+(up?.007:.005),z);const c=tone(road,lat,x,z,open(s));col.push(c.r,c.g,c.b);};
    for(let i=1;i<S.length;i++)for(let k=1;k<L.length;k++){const p=S[i-1],q=S[i];if(up){put(p,k-1);put(q,k-1);put(p,k);put(p,k);put(q,k-1);put(q,k);}else{put(p,k-1);put(p,k);put(q,k-1);put(q,k-1);put(p,k);put(q,k);}}
    let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.computeVertexNormals();geo=paint(geo,on(PALETTE.town.gravel,'gravel'),0);geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeBoundingSphere();
    const mesh=new THREE.Mesh(geo,MAT.decal);mesh.name=`gravel-${road.name}`;mesh.receiveShadow=true;parent.add(mesh);
    rural.chunks.push({group:mesh,x:(a.x+b.x)/2,z:(a.z+b.z)/2,r:road.length/2+h+1});
  }
  const shoulder=(ax,az,bx,bz,side,width)=>{
    const length=Math.hypot(bx-ax,bz-az),dx=(bx-ax)/length,dz=(bz-az)/length,n=Math.ceil(length/2.5),line=[];
    for(let i=0;i<=n;i++){const x=ax+(bx-ax)*i/n-dz*width*side,z=az+(bz-az)*i/n+dx*width*side;line.push({x,z,y:terrain.getHeight(x,z)+.005,ox:-dz*side,oz:dx*side,detour:null});}
    line.rural=true;rural.pedLines.push(line);
  };
  // Pedestrians choose links only at line ends: split at the actual road junctions.
  for(const {a,b,road} of rural.edges)for(const side of [-1,1])shoulder(a.x,a.z,b.x,b.z,side,road.halfW+.6);
  // The existing west ramp connects the new gravel verge to the civilian footpaths.
  const zs=[-215,-252,-290],width=T.hw+T.kerb+T.path/2;
  for(let i=1;i<zs.length;i++)for(const side of [-1,1])shoulder(330,zs[i-1],330,zs[i],side,width);
}
