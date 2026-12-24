export const WIND={
  id:'westbank-wind',label:'Westbank Ridge Wind Farm',seed:82327,
  access:{x:-1420,z:-65},yard:{x:-1434,z:-65,hw:10,hd:24,h:-4.4,fall:4},
  turbines:[{x:-1453,z:-510,h:11.55},{x:-1453,z:-320,h:7.4},{x:-1453,z:-120,h:9.05}],
  padHalf:3.2,padFall:2.5,foundationH:.24,foundationR:2.7,mastH:30,mastBottom:1.45,mastTop:.65,segments:24,hub:{x:4.5,y:30.84},spin:.9,
  nacelle:{w:5,h:2.2,d:2.4,xOffset:1.7,y:29.5},trailWidth:1,
  office:{x:-1442,z:-65,w:4,h:3.5,d:12},panels:[{x:-1439.94,z:-69},{x:-1439.94,z:-61}],
  lamps:[{x:-1439.9,z:-69,h:3.2},{x:-1439.9,z:-61,h:3.2}],
  spools:[{x:-1442,z:-82},{x:-1442,z:-49}],
  sign:{x:-1427,z:-41,w:5.2,h:.8,y:2.2,rot:Math.PI/2},
  paving:{x0:-1445,x1:-1425,z0:-90,z1:-40},apron:{x0:-1425,x1:-1422.5,z0:-72.5,z1:-57.5},
};
export function windPads(){return [...WIND.turbines.map(t=>({x:t.x,z:t.z,hw:WIND.padHalf,hd:WIND.padHalf,h:t.h,fall:WIND.padFall,rot:0})),{...WIND.yard,rot:0}];}
export function windGrades(){return WIND.turbines.map(t=>({x0:-1450,x1:-1427.5,z0:t.z-2.5,z1:t.z+2.5,h0:t.h,h1:WIND.yard.h,fall:5}));}
