// The game's one physically based surface shader: MeshStandardMaterial plus the texture layers.
// Geometry carries uv (metres) and surf (layer, 1-occlusion, wind sway, spare); anything without those
// attributes simply reads layer 0. Colours stay in the vertex colours, so the palette still rules.
import * as THREE from 'three';
import { LAYERS, SPEC } from './surfaces.js';

const blank = (v) => {
  const t = new THREE.DataArrayTexture(new Uint8Array(v), 1, 1, 1);
  t.needsUpdate = true;
  return t;
};
/** Shared by every surface material; set once per frame (time, sun) or once at load (textures). */
export const SURF = {
  uAlbedo: { value: blank([128, 128, 128, 255]) },
  uDetail: { value: blank([128, 128, 200, 255]) },
  uTile: { value: LAYERS.map((n) => { const s = SPEC[n]; return new THREE.Vector4(1 / s[0], 1 / s[1], s[2], s[3]); }) },
  uMacro: { value: LAYERS.map((n) => SPEC[n][4]) },
  uTime: { value: 0 },
  uWind: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },  // world space, towards the sun
  uSunFog: { value: new THREE.Color(0, 0, 0) },    // added to the fog when looking at the sun
};

const VERT_PARS = /* glsl */`
attribute vec4 surf;
uniform vec4 uTile[${LAYERS.length}];
uniform float uMacro[${LAYERS.length}];
uniform float uTime, uWind;
varying vec3 vSurfUv;
varying vec4 vSurfP;
varying vec3 vSurfW;
#ifdef TERRAIN
varying vec2 vSoil;
#endif
#include <common>`;
const VERT_BEGIN = /* glsl */`#include <begin_vertex>
#ifdef TERRAIN
  vSurfUv = vec3( position.x, -position.z, 0.0 );
  vSoil = surf.xy / 255.0;
  vSurfP = vec4( 0.0, 1.0, 1.0, 0.3 );
#else
  int sl = int( surf.x + 0.5 );
  vec4 st = uTile[ sl ];
  vSurfUv = vec3( uv * st.xy, surf.x );
  vSurfP = vec4( st.z, st.w, 1.0 - surf.y / 255.0, uMacro[ sl ] );
  if ( surf.z > 0.5 ) {
    vec3 o = modelMatrix[ 3 ].xyz;
    #ifdef USE_INSTANCING
      o += instanceMatrix[ 3 ].xyz;
    #endif
    float ph = dot( o.xz + position.xz * 0.35, vec2( 0.31, 0.47 ) );
    float gust = sin( uTime * 1.3 + ph ) + 0.5 * sin( uTime * 3.1 + ph * 2.3 + position.y );
    transformed.xz += vec2( 1.0, 0.6 ) * gust * uWind * surf.z / 255.0 * 0.16;
  }
#endif`;
const VERT_WORLD = /* glsl */`#include <project_vertex>
  vec4 sw = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    sw = instanceMatrix * sw;
  #endif
  vSurfW = ( modelMatrix * sw ).xyz;`;

const FRAG_PARS = /* glsl */`
uniform highp sampler2DArray uAlbedo;
uniform highp sampler2DArray uDetail;
uniform vec3 uSunDir, uSunFog;
varying vec3 vSurfUv;
varying vec4 vSurfP;
varying vec3 vSurfW;
#ifdef TERRAIN
varying vec2 vSoil;
#endif
#include <common>`;
// Albedo multiplier (0.5 = palette colour), broken up by a slow second sample so tiles never read as tiles.
const FRAG_MAP = /* glsl */`
  float sMacro = texture( uAlbedo, vec3( ( vSurfW.xz + vSurfW.y * 0.7 ) * 0.041, 0.0 ) ).g
    + texture( uAlbedo, vec3( ( vSurfW.zx - vSurfW.y * 0.5 ) * 0.0113, 2.0 ) ).g - 1.0;
#ifdef TERRAIN
  // Grass, with soil (banks) or sand (beach) wherever the ground says so; the taller texture wins the edge.
  float isSand = step( vSoil.x, vSoil.y );
  float other = max( vSoil.x, vSoil.y );
  float oL = mix( 4.0, 5.0, isSand ), oS = mix( 0.62, 0.55, isSand );
  vec4 gA = texture( uAlbedo, vec3( vSurfUv.xy * 0.66, 3.0 ) );
  vec4 gB = texture( uAlbedo, vec3( vSurfUv.yx * 0.171 + 0.37, 3.0 ) );
  vec2 oUv = ( vSurfUv.xy + vSurfW.y * vec2( 0.7, 0.55 ) ) * oS;   // leaning the map keeps steep banks from stretching
  vec4 oA = texture( uAlbedo, vec3( oUv, oL ) );
  float sMix = smoothstep( 0.32, 0.68, other + ( oA.g - gA.g ) * 0.55 * ( 1.0 - abs( other * 2.0 - 1.0 ) ) );
  vec3 sGrass = gA.rgb * mix( 1.0, gB.g * 2.0, 0.6 );
  vec3 sCol = mix( sGrass, oA.rgb, sMix ) * 2.0;
  vec3 sDet = mix( texture( uDetail, vec3( vSurfUv.xy * 0.66, 3.0 ) ).xyz, texture( uDetail, vec3( oUv, oL ) ).xyz, sMix );
#else
  vec3 sCol = texture( uAlbedo, vSurfUv ).rgb * 2.0;
  vec3 sDet = texture( uDetail, vSurfUv ).xyz;
#endif
  diffuseColor.rgb *= sCol * ( 1.0 + sMacro * vSurfP.w * 6.0 );`;
const FRAG_NORMAL = /* glsl */`
  {
    vec2 sN = ( sDet.xy * 2.0 - 1.0 ) * vSurfP.y;
    vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
    vec2 s0 = dFdx( vSurfUv.xy ), s1 = dFdy( vSurfUv.xy );
    vec3 qa = cross( q1, normal ), qb = cross( normal, q0 );
    vec3 sT = qa * s0.x + qb * s1.x, sB = qa * s0.y + qb * s1.y;
    float sDt = max( dot( sT, sT ), dot( sB, sB ) );
    float sSc = sDt == 0.0 ? 0.0 : inversesqrt( sDt );
    normal = normalize( ( sT * sN.x + sB * sN.y ) * sSc + normal );
  }`;
const FRAG_AO = /* glsl */`
  reflectedLight.indirectDiffuse *= vSurfP.z;
  reflectedLight.indirectSpecular *= vSurfP.z * vSurfP.z;
  reflectedLight.directSpecular *= smoothstep( 0.0, 0.6, vSurfP.z );`;
const FRAG_FOG = /* glsl */`
#ifdef USE_FOG
  float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  vec3 fogDir = normalize( vSurfW - cameraPosition );
  float fogSun = pow( max( dot( fogDir, uSunDir ), 0.0 ), 5.0 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + uSunFog * fogSun, fogFactor );
#endif`;

function patch(shader) {
  Object.assign(shader.uniforms, SURF);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', VERT_PARS)
    .replace('#include <begin_vertex>', VERT_BEGIN)
    .replace('#include <project_vertex>', VERT_WORLD);
  // Instanced models with a paint mask (surf.w): the instance colour only tints painted panels.
  if (shader.defines?.TINT_MASK !== undefined || this.defines?.TINT_MASK !== undefined) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace(/instanceColor(\.\w+)?/g, 'mix( vec3( 1.0 ), instanceColor.rgb, step( 0.5, surf.w ) )'));
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', FRAG_PARS)
    .replace('#include <map_fragment>', FRAG_MAP)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( roughness * sDet.z, 0.045, 1.0 );')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max( metalness, vSurfP.x );')
    .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
    .replace('#include <aomap_fragment>', FRAG_AO)
    .replace('#include <fog_fragment>', FRAG_FOG);
}

export class SurfaceMaterial extends THREE.MeshStandardMaterial {
  constructor(params) {
    super();
    this.roughness = 1;
    this.metalness = 0;
    this.vertexColors = true;
    this.onBeforeCompile = patch;
    if (params) this.setValues(params);
  }
  customProgramCacheKey() { return 'surface'; }
}
