// Water: the ordinary lit material (so it takes the sun, shadows, fog and the sky reflection) with moving ripples, colour and
// clearness by depth, and foam along the shore. Geometry carries `depth` (metres of water below each corner).
import * as THREE from 'three';
import { SURF } from './surfaceMaterial.js';

const RIPPLES = /* glsl */`
  varying vec3 vWater; varying float vDepth; uniform float uTime, uCalm;
  uniform vec3 uShallow, uDeep; uniform float uClear;
  float wHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float wNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( wHash( i ), wHash( i + vec2( 1, 0 ) ), f.x ), mix( wHash( i + vec2( 0, 1 ) ), wHash( i + 1.0 ), f.x ), f.y ); }
  float wHeight( vec2 p ) { float t = uTime; return wNoise( p * 0.55 + vec2( t * 0.35, t * 0.22 ) ) * 0.9 + wNoise( p * 1.35 - vec2( t * 0.5, -t * 0.3 ) ) * 0.42 + wNoise( p * 3.4 + vec2( -t * 0.8, t * 0.9 ) ) * 0.15; }`;

export function waterMaterial({ shallow, deep, clear = 0.6, calm = 1 }) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, roughness: 0.09, metalness: 0, envMapIntensity: 1.25 });
  const own = { uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uClear: { value: clear }, uCalm: { value: calm } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own, { uTime: SURF.uTime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float depth; varying vec3 vWater; varying float vDepth;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWater = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vDepth = depth;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${RIPPLES}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wd = vDepth + ( wNoise( vWater.xz * 0.8 + uTime * 0.25 ) - 0.5 ) * 0.35;
        diffuseColor.rgb = mix( uShallow, uDeep, smoothstep( 0.0, 3.6, wd ) ); diffuseColor.a = mix( 1.0 - uClear, 0.97, smoothstep( 0.0, 2.4, wd ) );
        float wFoam = smoothstep( 0.34, 0.06, abs( wd - 0.16 - 0.10 * sin( uTime * 0.8 + vWater.x * 0.15 + vWater.z * 0.12 ) ) ) * ( 0.35 + 0.65 * wNoise( vWater.xz * 2.6 - uTime * 0.2 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.93, 0.97, 0.96 ), wFoam * 0.75 ); diffuseColor.a = max( diffuseColor.a, wFoam * 0.8 );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float e = 0.12, fade = 1.0 / ( 1.0 + length( vViewPosition ) * 0.02 ), h0 = wHeight( vWater.xz ), hx = wHeight( vWater.xz + vec2( e, 0.0 ) ), hz = wHeight( vWater.xz + vec2( 0.0, e ) );
          vec3 wn = normalize( vec3( ( h0 - hx ) / e * 0.34 * uCalm * fade, 1.0, ( h0 - hz ) / e * 0.34 * uCalm * fade ) ); normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ); }`);
  };
  m.customProgramCacheKey = () => 'terrace-water';
  return m;
}
