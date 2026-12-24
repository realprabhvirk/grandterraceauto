// Fire, smoke, dust, flashes and vapour: one instanced billboard pool, one draw call. Each puff is shaded in the
// fragment shader (rolling noise eaten away with age, lit by the sun like a ball), so nothing is drawn from pictures.
// Colour is premultiplied: fire adds light, smoke covers what is behind it.
import * as THREE from 'three';

export const PUFF = { fire: 0, smoke: 1, flash: 2, dust: 3, trail: 4, black: 5 };
const N = 420;
const VERT = /* glsl */`
attribute vec4 aPos;   // xyz, size
attribute vec4 aLook;  // age 0..1, kind, seed, spin
attribute vec3 aMore;  // height of the ground under it, density, brightness
varying vec3 vMore;    // metres above that ground / size, density, brightness
varying vec2 vP; varying vec4 vLook; varying vec3 vSun; varying float vFog;
uniform vec3 uSunDir;
void main() {
  vLook = aLook; vP = position.xy * 2.0;
  float c = cos( aLook.w ), s = sin( aLook.w );
  vec4 mv = viewMatrix * vec4( aPos.xyz, 1.0 );
  vec2 off = mat2( c, s, -s, c ) * position.xy * aPos.w; mv.xy += off;
  vMore = vec3( ( aPos.y + dot( viewMatrix[ 1 ].xy, off ) - aMore.x ) / aPos.w, aMore.yz );
  vec3 sun = ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz;
  vSun = vec3( mat2( c, -s, s, c ) * sun.xy, sun.z );
  vFog = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */`
varying vec2 vP; varying vec4 vLook; varying vec3 vSun, vMore; varying float vFog;
uniform sampler2D uNoise; uniform vec3 uSunCol, uSky, uFogCol; uniform vec2 uFog; 
void main() {
  float age = vLook.x, kind = vLook.y, r = length( vP );
  if ( r > 1.0 ) discard;
  vec2 o = vec2( vLook.z * 7.13, vLook.z * 3.71 );
  float a = texture2D( uNoise, vP * 0.16 + o + age * vec2( 0.05, -0.09 ) ).r;
  float b = texture2D( uNoise, vP * 0.42 - o + age * vec2( -0.12, 0.05 ) ).g;
  float n = a * 0.62 + b * 0.38;
  float body = ( 1.0 - r * r ) * 1.25 + ( n - 0.5 ) * 1.5;
  vec3 nrm = normalize( vec3( vP * 0.9 + ( vec2( a, b ) - 0.5 ) * 1.1, sqrt( max( 0.0, 1.0 - r * r ) ) + 0.25 ) );
  float lit = clamp( dot( nrm, vSun ) * 0.6 + 0.45, 0.0, 1.0 );
  vec3 col; float al; vec3 glow = vec3( 0.0 );
  if ( kind < 0.5 ) {                                   // fire that cools into black smoke
    al = smoothstep( 0.12 + age * 0.75, 0.55 + age * 0.75, body );
    float heat = clamp( body * 1.15 - age * 2.3, 0.0, 1.0 );
    glow = mix( vec3( 0.9, 0.13, 0.02 ), vec3( 1.0, 0.62, 0.2 ), heat ) * heat * ( 7.0 - 5.0 * age ) * al;
    col = vec3( 0.045, 0.04, 0.038 ) * ( uSunCol * lit * 0.35 + uSky );
    al *= 1.0 - smoothstep( 0.72, 1.0, age );
  } else if ( kind > 1.5 && kind < 2.5 ) {              // flash
    float f = pow( 1.0 - r, 2.0 ) * ( 1.0 - age ); glow = vec3( 1.0, 0.72, 0.4 ) * f * 9.0; col = vec3( 0.0 ); al = 0.0;
  } else {
    vec3 tone = kind < 1.5 ? vec3( 0.34, 0.32, 0.31 ) : kind < 3.5 ? vec3( 0.63, 0.465, 0.275 ) : kind < 4.5 ? vec3( 0.86, 0.87, 0.9 ) : vec3( 0.05, 0.047, 0.045 );
    al = smoothstep( 0.15 + age * 0.5, 0.75 + age * 0.35, body ) * smoothstep( 0.0, 0.06, age ) * ( 1.0 - smoothstep( 0.45, 1.0, age ) );
    al *= ( kind > 3.5 && kind < 4.5 ? 0.55 : 0.85 ) * vMore.y * smoothstep( 0.0, 0.42, vMore.x ); tone *= vMore.z; // no hard line where it meets the ground
    col = tone * ( uSunCol * lit * 0.42 + uSky * 0.95 );
  }
  float fog = smoothstep( uFog.x, uFog.y, vFog );
  col = mix( col, uFogCol, fog ); glow *= 1.0 - fog * 0.6;
  gl_FragColor = vec4( col * al + glow, al );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPuffs(scene, sky) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage), look = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPos', pos); g.setAttribute('aLook', look); g.setAttribute('aMore', more); g.instanceCount = 0;
  const U = { uNoise: sky.uNoise, uSunDir: sky.uSunDir, uSunCol: sky.uSunCol, uSky: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFog: { value: new THREE.Vector2(90, 700) } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.name = 'puffs'; scene.add(mesh);
  const P = Array.from({ length: N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 0, drag: 0, rise: 0, kind: 0, seed: 0, rot: 0, spin: 0, d: 0 }));
  const order = []; let next = 0;
  const light = new THREE.PointLight('#ffb066', 0, 90, 1.6); light.castShadow = false; scene.add(light); let lightT = 0, lightMax = 1, lightI = 0;
  const rnd = (a) => (Math.random() - 0.5) * 2 * a;
  function emit(kind, p, vx, vy, vz, life, size, grow, { drag = 0.8, rise = 0, spin = 0.5, ground = -1e4, thick = 1, tone = 1 } = {}) {
    const q = P[next]; next = (next + 1) % N;
    q.x = p.x; q.y = p.y; q.z = p.z; q.vx = vx; q.vy = vy; q.vz = vz; q.life = q.max = life; q.size = size; q.grow = grow; q.drag = drag; q.rise = rise; q.kind = kind; q.seed = Math.random(); q.rot = Math.random() * 6.28; q.spin = rnd(spin); q.ground = ground; q.thick = thick; q.tone = tone;
  }
  return {
    mesh, light, emit,
    /** Fireball with a flash, rolling smoke and ground dust. s = radius in metres. */
    blast(p, s = 6, ground = true) {
      emit(PUFF.flash, p, 0, 0, 0, 0.13, s * 3.2, 0.4);
      for (let i = 0; i < 12; i++) emit(PUFF.fire, { x: p.x + rnd(s * 0.25), y: p.y + Math.random() * s * 0.3, z: p.z + rnd(s * 0.25) }, rnd(s * 1.5), Math.random() * s * 1.5, rnd(s * 1.5), 0.9 + Math.random() * 0.7, s * (0.6 + Math.random() * 0.5), 1.1, { drag: 2.6, rise: 2 });
      for (let i = 0; i < 7; i++) emit(PUFF.black, { x: p.x + rnd(s * 0.4), y: p.y + s * 0.3, z: p.z + rnd(s * 0.4) }, rnd(s * 0.5), s * 0.5 + Math.random() * s * 0.5, rnd(s * 0.5), 3 + Math.random() * 2.5, s * 0.8, 1.6, { drag: 1.1, rise: 1.8, spin: 0.25 });
      if (ground) for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28 + rnd(0.3); emit(PUFF.dust, p, Math.cos(a) * s * 2.6, 0.6, Math.sin(a) * s * 2.6, 1.6 + Math.random(), s * 0.5, 1.6, { drag: 2.4 }); }
      light.position.set(p.x, p.y + 2, p.z); lightT = lightMax = 0.55; lightI = 26 * s;
    },
    smoke(p, dark = false, s = 1) { emit(dark ? PUFF.black : PUFF.smoke, p, rnd(0.3), 1.1 + Math.random() * 0.5, rnd(0.3), 2.4, 0.8 * s, 1.9, { rise: 0.6 }); },
    flame(p, s = 1) { emit(PUFF.fire, p, rnd(0.4), 1.6 * s, rnd(0.4), 0.55 + Math.random() * 0.3, 1.1 * s, 0.3, { rise: 3 }); },
    /** White water: bow waves, wakes, splashes. */
    spray(p, s = 1, life = 1) { emit(PUFF.trail, p, rnd(0.9), 0.9 + Math.random() * s, rnd(0.9), life, s * 0.8, 1.6, { drag: 1.6, rise: -1.6 }); },
    dust(p, s = 1) { emit(PUFF.dust, p, rnd(1.5), 0.5, rnd(1.5), 1.4, s, 1.5, { drag: 1.5 }); },
    trail(p, s = 0.7, life = 2.2) { emit(PUFF.trail, p, rnd(0.3), 0.1, rnd(0.3), life, s, 2.2); },
    get alive() { return g.instanceCount; },
    update(dt, camera, fog, hemi) {
      if (lightT > 0) { lightT -= dt; light.intensity = Math.max(0, lightT / lightMax) ** 2 * lightI; }
      order.length = 0;
      for (const q of P) {
        if (q.life <= 0) continue;
        q.life -= dt; if (q.life <= 0) continue;
        const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k + q.rise * dt; q.vz *= k;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.spin * dt;
        const c = camera.position; q.d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2; order.push(q);
      }
      if (!order.length) { if (g.instanceCount) g.instanceCount = 0; mesh.visible = false; return; }
      mesh.visible = true; order.sort((a, b) => b.d - a.d); // far ones first
      for (let i = 0; i < order.length; i++) { const q = order[i], a = 1 - q.life / q.max; pos.setXYZW(i, q.x, q.y, q.z, q.size * (1 + q.grow * Math.sqrt(a))); look.setXYZW(i, a, q.kind, q.seed, q.rot); more.setXYZ(i, q.ground, q.thick, q.tone); }
      pos.needsUpdate = look.needsUpdate = more.needsUpdate = true; g.instanceCount = order.length;
      U.uFogCol.value.copy(fog.color); U.uFog.value.set(fog.near, fog.far); U.uSky.value.copy(hemi.color).multiplyScalar(0.55 + hemi.intensity * 0.4);
    },
  };
}
