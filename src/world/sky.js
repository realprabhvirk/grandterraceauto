// The sky: one shader for the dome you see and for the light it throws on everything (image-based
// lighting is baked from the same shader, so reflections always match the sky overhead).
import * as THREE from 'three';
import { makeRng } from '../utils/rng.js';

/** Seeded tileable fractal noise, 256 x 256: r = billowy cloud shape, g = finer detail. */
function cloudNoise() {
  const N = 256, out = new Uint8Array(N * N * 4), rng = makeRng(6262);
  const lattice = Array.from({ length: 8 }, () => Float32Array.from({ length: 4096 }, () => rng.next()));
  const at = (l, p, x, y) => lattice[l][(((y % p) + p) % p) * p % 4096 + (((x % p) + p) % p)];
  const val = (l, p, x, y) => {
    const fx = (x / N) * p, fy = (y / N) * p, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = at(l, p, ix, iy), b = at(l, p, ix + 1, iy), c = at(l, p, ix, iy + 1), d = at(l, p, ix + 1, iy + 1);
    return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let r = 0, g = 0;
    for (let o = 0; o < 4; o++) { r += val(o, 4 << o, x, y) * 0.5 ** (o + 1); g += val(o + 4, 8 << o > 64 ? 64 : 8 << o, x, y) * 0.5 ** (o + 1); }
    const k = (y * N + x) * 4;
    out[k] = Math.min(255, r * 272); out[k + 1] = Math.min(255, g * 272); out[k + 3] = 255;
  }
  const t = new THREE.DataTexture(out, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createSky() {
  const uniforms = {
    uZenith: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
    uCloudLit: { value: new THREE.Color() }, uCloudDark: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uTime: { value: 0 }, uNight: { value: 0 }, uDisc: { value: 1 }, uBake: { value: 0 }, uOver: { value: 0 }, uFlash: { value: 0 }, // uOver: how much cloud (weather.js)
    uNoise: { value: cloudNoise() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 uZenith, uMid, uHorizon, uFog, uGround, uSunCol, uCloudLit, uCloudDark, uSunDir;
      uniform float uTime, uNight, uDisc, uBake, uOver, uFlash;
      uniform sampler2D uNoise;
      float hash( vec3 p ) { p = fract( p * vec3( 443.897, 441.423, 437.195 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
      float cover( vec2 p ) {
        float a = texture2D( uNoise, p * 0.055 + uTime * vec2( 0.0011, 0.0004 ) ).r;
        float b = texture2D( uNoise, p * 0.21 - uTime * vec2( 0.0016, 0.0006 ) ).g;
        return a * 0.72 + b * 0.28;
      }
      void main() {
        vec3 d = normalize( vDir );
        float y = d.y;
        float s = max( dot( d, uSunDir ), 0.0 );
        vec3 c = mix( uHorizon, uMid, smoothstep( 0.0, 0.24, y ) );
        c = mix( c, uZenith, smoothstep( 0.14, 0.85, y ) );
        // Light scattered around the sun, widest and warmest near the horizon.
        float low = 1.0 - smoothstep( 0.0, 0.5, y );
        c += uSunCol * ( pow( s, 6.0 ) * 0.10 * ( 0.35 + low ) + pow( s, 40.0 ) * 0.22 + pow( s, 400.0 ) * 0.6 * uDisc );
        c += uSunCol * smoothstep( 0.99985, 0.99996, s ) * 14.0 * uDisc;
        // Stars.
        if ( uNight > 0.01 && y > 0.0 ) {
          vec3 g = floor( d * 190.0 );
          float h = hash( g ), r = length( fract( d * 190.0 ) - 0.5 );
          c += vec3( 0.85, 0.9, 1.0 ) * ( 1.0 - uOver ) * step( 0.9965, h ) * smoothstep( 0.34, 0.0, r ) * uNight * smoothstep( 0.02, 0.3, y ) * ( 0.5 + fract( h * 917.0 ) );
        }
        // Fair-weather cumulus on a flat layer; the second tap toward the sun shades their undersides.
        if ( y > 0.015 ) {
          vec2 p = d.xz / ( y + 0.09 ) * 1.6;
          float a = cover( p ), lit = cover( p + uSunDir.xz * 0.24 );
          float m = smoothstep( 0.55 - uOver * 0.5, 0.72 - uOver * 0.42, a ) * smoothstep( 0.015, 0.16 - uOver * 0.12, y );
          float shade = clamp( 0.62 + ( a - lit ) * 3.4 + ( 0.62 - a ) * 1.3, 0.0, 1.0 );
          vec3 cl = mix( uCloudDark, uCloudLit, shade ) + uSunCol * pow( s, 12.0 ) * 0.28 * ( 1.0 - m * 0.55 );
          c = mix( c, cl, m * ( 0.88 + uOver * 0.1 ) ); c += vec3( 0.55, 0.62, 0.8 ) * uFlash * ( 0.35 + smoothstep( 0.45, 0.75, a ) );
        }
        // Haze where the far ground fades out, and lit ground below for the light bake.
        c = mix( uFog + uSunCol * pow( s, 5.0 ) * 0.10, c, smoothstep( -0.01, 0.085, y ) );
        if ( uBake > 0.5 ) { // the light in the shade: not pure sky blue, some of it has bounced off pale ground and walls first
          c = mix( c, uGround, smoothstep( 0.02, -0.12, y ) ); c = mix( c, dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) * mix( vec3( 1.06, 1.0, 0.93 ), vec3( 0.95, 1.0, 1.06 ), uOver ), 0.62 - 0.27 * uNight );
        }
        gl_FragColor = vec4( c, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5; // after everything solid: hidden sky pixels cost nothing
  return { mesh, uniforms };
}

/** Light probes baked from the sky at a few times of day, made once each and kept. */
export function createSkyProbes(renderer, sky, STEPS = 6) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(sky.mesh.geometry, sky.mesh.material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const cache = new Array(STEPS + 1).fill(null);
  return {
    STEPS,
    /** Probe for step i; the caller has already set the sky uniforms to that time of day. */
    get(i) {
      if (!cache[i]) {
        const u = sky.uniforms, disc = u.uDisc.value;
        u.uDisc.value = 0; u.uBake.value = 1;
        cache[i] = pmrem.fromScene(scene, 0, 1, 2000, { size: 128 }).texture;
        u.uDisc.value = disc; u.uBake.value = 0;
      }
      return cache[i];
    },
    has: (i) => !!cache[i],
  };
}
