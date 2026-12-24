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
  uWet: { value: 0 }, uRain: { value: 0 },         // wet ground 0..1, falling rain 0..1 (world/weather.js)
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },  // world space, towards the sun
  uSunFog: { value: new THREE.Color(0, 0, 0) },    // added to the fog when looking at the sun
  uRoomSky: { value: new THREE.Color(1, 1, 1) },   // daylight falling into rooms behind windows
  uRoomLamp: { value: 0 },                         // 0 = day, 1 = night: how much the rooms' own lamps count
};

const VERT_PARS = /* glsl */`
attribute vec4 surf;
#ifdef TWO_TINTS
attribute vec3 tintB;
#endif
uniform vec4 uTile[${LAYERS.length}];
uniform float uMacro[${LAYERS.length}];
uniform float uTime, uWind;
varying vec3 vSurfUv;
varying vec4 vSurfP;
varying vec3 vSurfW;
#ifdef ROOMS
flat varying vec2 vRoom;
#endif
#ifdef TERRAIN
varying vec2 vSoil;
varying vec3 vLand;
#endif
#include <common>`;
const VERT_BEGIN = /* glsl */`#include <begin_vertex>
#ifdef TERRAIN
  vSurfUv = vec3( position.x, -position.z, 0.0 );
  vSoil = surf.xy / 255.0;
  vLand = normal; // the land never turns: its own normal is the world normal
  vSurfP = vec4( 0.0, 1.0, 1.0, 0.3 );
#else
  int sl = int( surf.x + 0.5 );
  vec4 st = uTile[ sl ];
  vSurfUv = vec3( uv * st.xy, surf.x );
  vSurfP = vec4( st.z, st.w, 1.0 - surf.y / 255.0, uMacro[ sl ] );
  bool pane = surf.w > 0.5 && surf.w < 9.5;   // window glass with a room behind it: surf.z is its random seed
  #ifdef ROOMS
    vRoom = vec2( pane ? surf.w : 0.0, surf.z * 0.137 );
    #ifdef USE_INSTANCING
      vRoom.y += fract( dot( instanceMatrix[ 3 ].xyz, vec3( 0.3713, 0.7919, 0.5431 ) ) ) * 40.0;
    #endif
  #endif
  if ( surf.z > 0.5 && ! pane ) {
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
uniform float uWet, uRain, uTime;
varying vec3 vSurfUv;
varying vec4 vSurfP;
varying vec3 vSurfW;
#ifdef ROOMS
flat varying vec2 vRoom;
uniform vec3 uRoomSky;
uniform float uRoomLamp;
#endif
#ifdef TERRAIN
varying vec2 vSoil;
varying vec3 vLand;
#endif
#include <common>`;
/** Where water stands (0..1), the same for the ground and for the mirror pass in render/pipeline.js. Needs uAlbedo and uWet. */
export const PUDDLE = /* glsl */`
float puddleAt( vec2 p ) {
  float pool = texture( uAlbedo, vec3( p * 0.0137, 4.0 ) ).g + texture( uAlbedo, vec3( p.yx * 0.0083 + 0.3, 2.0 ) ).g * 0.8 + texture( uAlbedo, vec3( p * 0.061, 2.0 ) ).g * 0.25 - 1.025;
  return smoothstep( 0.034, 0.066, pool + ( uWet - 1.0 ) * 0.12 ) * uWet;
}`;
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
  // Banks are seen from the side: there the map runs along the slope and up it, so nothing stretches.
  vec3 land = abs( normalize( vLand ) );
  float steep = smoothstep( 0.10, 0.22, 1.0 - land.y + sMacro * 0.12 ), alongZ = step( land.z, land.x );
  vec2 flatUv = vSurfUv.xy, sideUv = vec2( mix( vSurfW.x, vSurfW.z, alongZ ), vSurfW.y * 1.05 );
  vec2 oUv = ( steep > 0.5 ? sideUv : flatUv ) * oS;
  vec2 ogx = ( steep > 0.5 ? dFdx( sideUv ) : dFdx( flatUv ) ) * oS, ogy = ( steep > 0.5 ? dFdy( sideUv ) : dFdy( flatUv ) ) * oS;
  ogx = clamp( ogx, -0.5, 0.5 ); ogy = clamp( ogy, -0.5, 0.5 );
  vec4 oA = textureGrad( uAlbedo, vec3( oUv, oL ), ogx, ogy );
  float sMix = smoothstep( 0.32, 0.68, other + ( oA.g - gA.g ) * 0.55 * ( 1.0 - abs( other * 2.0 - 1.0 ) ) );
  vec3 sGrass = gA.rgb * mix( 1.0, gB.g * 2.0, 0.6 );
  vec3 sCol = mix( sGrass, oA.rgb, sMix ) * 2.0;
  vec3 sDet = mix( texture( uDetail, vec3( vSurfUv.xy * 0.66, 3.0 ) ).xyz, textureGrad( uDetail, vec3( oUv, oL ), ogx, ogy ).xyz, sMix );
  // Bare rock and earth in uneven layers on the steepest faces.
  float cliff = smoothstep( 0.27, 0.42, 1.0 - land.y + sMacro * 0.16 + ( oA.g - 0.5 ) * 0.10 ) * ( 1.0 - isSand * vSoil.y );
  // (Three sizes of the same stone, none a multiple of another, so a whole hillside never shows a repeat; small tiles fade out far away.)
  float farOff = smoothstep( 25.0, 120.0, distance( vSurfW, cameraPosition ) );
  float hill1 = texture( uAlbedo, vec3( sideUv * vec2( 0.0071, 0.0113 ) + 0.3, 2.0 ) ).g - 0.5, hill2 = texture( uAlbedo, vec3( sideUv.yx * vec2( 0.031, 0.0193 ), 4.0 ) ).g - 0.5;
  float bed1 = texture( uAlbedo, vec3( vSurfW.y * 0.083 + hill1 * 1.6, sideUv.x * 0.0047 + hill2 * 0.4, 2.0 ) ).g - 0.5, bed2 = texture( uAlbedo, vec3( sideUv * vec2( 0.043, 0.171 ), 2.0 ) ).g - 0.5;
  float layerTone = 1.0 + bed1 * 1.5 + bed2 * 1.2 * ( 1.0 - farOff ) + hill1 * 2.2 + hill2 * 1.6;
  float scrub = smoothstep( 0.02, 0.10, hill2 + hill1 * 0.8 ) * 0.62;   // dry bush holds on in patches
  sCol = mix( sCol, vec3( 1.0 ), farOff * 0.92 * max( steep, other ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, mix( vec3( 0.420, 0.335, 0.232 ), vec3( 0.205, 0.225, 0.098 ), scrub ) * layerTone, cliff * 0.88 );
  // Sand: long soft ripples and trodden patches.
  float sandy = isSand * vSoil.y, dune = texture( uAlbedo, vec3( vSurfUv.xy * vec2( 0.045, 0.16 ), 5.0 ) ).g + texture( uAlbedo, vec3( vSurfUv.yx * 0.23 + 0.4, 4.0 ) ).g - 1.0;
  float ripA = dot( vSurfUv.xy, vec2( 0.9, 5.3 ) ) + sMacro * 34.0, ripple = sin( ripA ) * ( 1.0 - smoothstep( 0.35, 1.6, fwidth( ripA ) ) ) * smoothstep( -0.05, 0.12, sMacro );
  sCol *= 1.0 - sandy * ( 0.13 - dune * 1.4 - ripple * 0.055 + sMacro * 0.9 );
#else
  vec3 sCol = texture( uAlbedo, vSurfUv ).rgb * 2.0;
  vec3 sDet = texture( uDetail, vSurfUv ).xyz;
#endif
  diffuseColor.rgb *= sCol * ( 1.0 + sMacro * vSurfP.w * 6.0 );
  // Rain: everything that faces the sky turns darker and shiny, low spots fill up and mirror the sky, drops draw rings on them.
  float wetK = 0.0, puddle = 0.0; vec2 rings = vec2( 0.0 );
  if ( uWet > 0.001 ) {
    vec3 wN = normalize( cross( dFdx( vSurfW ), dFdy( vSurfW ) ) ); float flatK = abs( wN.y ), sky = smoothstep( 0.5, 0.9, flatK );
    #ifdef TERRAIN
      float hard = 0.25;
    #else
      float hard = 1.0;
    #endif
    wetK = uWet * ( 0.3 + 0.7 * sky );
    puddle = hard * smoothstep( 0.985, 0.999, flatK ) * puddleAt( vSurfW.xz );
    diffuseColor.rgb *= mix( 1.0, mix( 0.80, 0.58, hard ), wetK ) * mix( 1.0, 0.55, puddle );
    float near = 1.0 - smoothstep( 10.0, 34.0, distance( vSurfW, cameraPosition ) );
    if ( uRain > 0.01 && near > 0.0 && sky > 0.5 ) {
      for ( int k = 0; k < 2; k ++ ) {
        vec2 p = vSurfW.xz * ( k == 0 ? 2.6 : 3.7 ) + float( k ) * 17.3, c = floor( p ); float h1 = fract( sin( dot( c, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ), h2 = fract( h1 * 91.37 ), t = fract( uTime * 1.25 + h1 );
        vec2 q = fract( p ) - 0.5 - vec2( h1 - 0.5, h2 - 0.5 ) * 0.45; float d = length( q ), w = d - t * 0.46; rings += q / max( d, 0.02 ) * sin( w * 62.0 ) * smoothstep( 0.055, 0.0, abs( w ) ) * ( 1.0 - t ) * step( h2, 0.35 + uRain * 0.65 );
      }
      rings *= near * uRain * ( 0.18 + 0.62 * puddle ) * hard;
    }
  }`;
const FRAG_NORMAL = /* glsl */`
  {
    vec2 sN = ( sDet.xy * 2.0 - 1.0 ) * vSurfP.y;
    vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
    vec2 s0 = dFdx( vSurfUv.xy ), s1 = dFdy( vSurfUv.xy );
    vec3 qa = cross( q1, normal ), qb = cross( normal, q0 );
    vec3 sT = qa * s0.x + qb * s1.x, sB = qa * s0.y + qb * s1.y;
    float sDt = max( dot( sT, sT ), dot( sB, sB ) );
    float sSc = sDt == 0.0 ? 0.0 : inversesqrt( sDt );
    normal = normalize( ( sT * sN.x + sB * sN.y ) * sSc * ( 1.0 - puddle * 0.92 ) + normal + ( viewMatrix * vec4( rings.x, 0.0, rings.y, 0.0 ) ).xyz );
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

// Windows show a room: the view ray is followed into a box as wide as the pane's u cell, 3 m high (v = metres
// above that floor / 3), past curtains, furniture or shelves to the walls. vRoom = (1 home, 2 office, 3 shop; seed).
const FRAG_ROOM_FN = /* glsl */`
#ifdef ROOMS
float rH( float n ) { n = fract( n * 0.1031 + 0.137 ); n *= n + 33.33; return fract( ( n + n ) * n ); }
float rBox( vec2 p, vec2 a, vec2 b ) { return step( a.x, p.x ) * step( p.x, b.x ) * step( a.y, p.y ) * step( p.y, b.y ); }
vec3 roomView( vec2 c, vec3 V, vec3 N, float W, float px ) {
  float style = vRoom.x;
  bool home = style < 1.5, shop = style > 2.5;
  vec3 T = normalize( vec3( N.z, 0.0, - N.x ) + 1e-5 );
  vec2 cell = floor( c ), f = c - cell;
  float s = vRoom.y + cell.x * 7.13 + cell.y * 3.71;
  float h1 = rH( s ), h2 = rH( s + 1.7 ), h3 = rH( s + 3.1 ), h4 = rH( s + 5.3 );
  bool close = px < 0.13; // further away only the box itself, its lamps and curtains
  vec3 p = vec3( f.x * W, f.y * 3.0, 0.0 ), d = vec3( dot( V, T ), V.y, max( - dot( V, N ), 1e-3 ) );
  d.xy += vec2( abs( d.x ) < 1e-4 ? 1e-4 : 0.0, abs( d.y ) < 1e-4 ? 1e-4 : 0.0 );
  float D = home ? 4.0 : shop ? 6.0 : 6.5;
  // Rooms are a little wider than their window.
  float side = home ? 0.7 : 0.0;
  vec3 t3 = vec3( ( ( d.x > 0.0 ? W + side : - side ) - p.x ) / d.x, ( ( d.y > 0.0 ? 2.85 : 0.0 ) - p.y ) / d.y, D / d.z );
  float t = min( t3.x, min( t3.y, t3.z ) );
  vec3 q = p + d * t;
  vec3 wall = h2 < 0.3 ? vec3( 0.72, 0.66, 0.56 ) : h2 < 0.55 ? vec3( 0.55, 0.61, 0.62 ) : h2 < 0.8 ? vec3( 0.75, 0.73, 0.69 ) : vec3( 0.62, 0.48, 0.38 );
  if ( ! home ) wall = mix( wall, vec3( 0.75, 0.75, 0.72 ), 0.65 );
  vec3 col, glow = vec3( 0.0 );
  float on = step( h4, home ? 0.55 : shop ? 0.92 : 0.42 );
  float lamps = on * ( home ? uRoomLamp : max( uRoomLamp, shop ? 0.32 : 0.12 ) );
  if ( t == t3.y ) {
    if ( d.y > 0.0 ) {
      col = vec3( 0.8 );
      if ( ! home ) glow = vec3( 1.0, 0.95, 0.84 ) * rBox( fract( vec2( q.x / 2.6 + h1, q.z / 2.2 ) ), vec2( 0.3, 0.36 ), vec2( 0.7, 0.6 ) ) * 2.2;
    } else col = home ? vec3( 0.34, 0.21, 0.12 ) * ( 0.85 + 0.3 * rH( floor( q.x / 0.14 ) ) ) : shop ? vec3( 0.62, 0.58, 0.52 ) : vec3( 0.23, 0.26, 0.30 );
  } else if ( t == t3.z ) {
    col = wall;
    if ( close ) {
    float door = W * ( 0.15 + 0.7 * h3 );
    col = mix( col, home ? vec3( 0.5, 0.36, 0.25 ) : vec3( 0.32, 0.35, 0.37 ), rBox( q.xy, vec2( door - 0.42, 0.0 ), vec2( door + 0.42, 2.05 ) ) );
    float art = W * fract( 0.55 + 0.7 * h3 );
    col = mix( col, vec3( h1, h2, h3 ) * 0.5 + 0.15, rBox( q.xy, vec2( art - 0.4, 1.25 ), vec2( art + 0.4, 1.85 ) ) );
    }
  } else col = wall * 0.86;
  // Something standing between the window and the back wall.
  float zm = home ? 1.3 + h1 : shop ? 1.0 : 1.5, tm = zm / d.z;
  if ( close && tm < t ) {
    vec3 m = p + d * tm; vec3 mc = col; float hit = 0.0;
    if ( home ) {
      float x0 = W * ( h3 * 0.5 - 0.1 );
      hit = max( rBox( m.xy, vec2( x0, 0.0 ), vec2( x0 + 1.9, 0.44 ) ), rBox( m.xy, vec2( x0 + 0.05, 0.4 ), vec2( x0 + 1.85, 0.86 ) ) );
      mc = mix( vec3( 0.20, 0.27, 0.34 ), vec3( 0.52, 0.42, 0.32 ), step( 0.5, h4 ) ) * ( m.y > 0.42 ? 1.0 : 0.8 );
      float shade = rBox( m.xy, vec2( x0 + 2.05, 1.25 ), vec2( x0 + 2.4, 1.6 ) );
      if ( shade > 0.5 ) { hit = 1.0; mc = vec3( 0.8, 0.7, 0.5 ); glow = vec3( 1.0, 0.72, 0.4 ) * 2.5; }
      hit = max( hit, rBox( m.xy, vec2( x0 + 2.21, 0.0 ), vec2( x0 + 2.24, 1.25 ) ) );
    } else if ( shop ) {
      float bay = m.x / 1.5 + h2, bi = floor( bay ), bf = fract( bay );
      if ( rH( bi + s ) < 0.72 && m.y < 1.95 && bf > 0.05 && bf < 0.95 ) {
        float row = m.y / 0.46, ri = floor( row ), rf = fract( row ), n = floor( m.x / 0.19 );
        float k = rH( n + ri * 17.0 + s );
        if ( rf < 0.09 ) { hit = 1.0; mc = vec3( 0.55, 0.5, 0.43 ); }
        else if ( rf < 0.45 + 0.42 * k && fract( m.x / 0.19 ) > 0.1 ) { hit = 1.0; float g = rH( floor( n / 3.0 ) + ri * 5.0 + s ); mc = g < 0.2 ? vec3( 0.46, 0.13, 0.08 ) : g < 0.38 ? vec3( 0.72, 0.62, 0.42 ) : g < 0.54 ? vec3( 0.14, 0.25, 0.36 ) : g < 0.7 ? vec3( 0.62, 0.6, 0.55 ) : g < 0.84 ? vec3( 0.2, 0.32, 0.17 ) : vec3( 0.58, 0.34, 0.1 ); mc *= 0.8 + 0.4 * k; }
      }
    } else {
      float k = fract( m.x / 1.7 + h3 );
      hit = max( rBox( m.xy, vec2( -9.0, 0.68 ), vec2( 99.0, 0.74 ) ), rBox( vec2( k, m.y ), vec2( 0.02, 0.0 ), vec2( 0.05, 0.7 ) ) );
      mc = vec3( 0.55, 0.45, 0.34 );
      if ( rBox( vec2( k, m.y ), vec2( 0.3, 0.86 ), vec2( 0.62, 1.2 ) ) > 0.5 ) { hit = 1.0; mc = vec3( 0.05 ); glow = vec3( 0.25, 0.42, 0.6 ) * on; }
      if ( rBox( vec2( k, m.y ), vec2( 0.36, 0.3 ), vec2( 0.6, 1.02 ) ) > 0.5 && m.y < 0.68 ) { hit = 1.0; mc = vec3( 0.09, 0.1, 0.12 ); }
    }
    if ( hit > 0.5 ) { col = mc; q = m; } else if ( home ) glow *= step( 2.85 - 1e-3, q.y );
  }
  float sky = ( shop ? 0.6 : 0.42 ) * exp( ( shop ? -0.36 : -0.55 ) * q.z ) + 0.03;
  vec3 warm = home ? vec3( 1.0, 0.66, 0.34 ) : vec3( 1.0, 0.86, 0.66 );
  vec2 toLamp = vec2( q.z - D * 0.45, q.y - 2.4 );
  col = col * ( uRoomSky * sky + warm * lamps * 1.5 / ( 1.0 + 0.22 * dot( toLamp, toLamp ) ) ) + glow * lamps;
  // Curtains and blinds right behind the glass.
  float fade = smoothstep( 0.05, 0.012, px );
  if ( ! shop ) {
    float cw = home && h1 > 0.3 ? 0.07 + 0.15 * h3 : 0.0, bl = h1 < ( home ? 0.3 : 0.45 ) ? 0.15 + 0.8 * h3 : 0.0;
    float slat = mix( 0.75, smoothstep( 0.15, 0.3, fract( p.y / 0.055 ) ), fade );
    if ( f.x < cw || f.x > 1.0 - cw ) col = mix( vec3( 0.82, 0.77, 0.67 ), vec3( 0.42, 0.5, 0.55 ), step( 0.7, h2 ) ) * mix( 0.85, 0.72 + 0.28 * sin( p.x * 48.0 ), fade ) * ( uRoomSky * 0.4 + warm * lamps * 0.55 );
    else if ( f.y * 3.0 > 2.45 - bl * 1.7 && bl > 0.0 ) col = mix( col, vec3( 0.8, 0.78, 0.72 ) * ( uRoomSky * 0.34 + warm * lamps * 0.6 ), slat );
  }
  return col;
}
#endif
`;
const FRAG_ROOM = /* glsl */`#include <lights_physical_fragment>
#ifdef ROOMS
  // Derivatives stay outside the branch, or the compiler runs the whole room for every wall and road pixel.
  vec2 rUx = dFdx( vSurfUv.xy ), rUy = dFdy( vSurfUv.xy );
  vec3 rPx = dFdx( vSurfW ), rPy = dFdy( vSurfW );
  if ( vRoom.x > 0.5 ) {
    vec3 rN = inverseTransformDirection( nonPerturbedNormal, viewMatrix );
    vec3 rV = normalize( vSurfW - cameraPosition );
    float rF0 = vRoom.x < 1.5 ? 0.07 : vRoom.x < 2.5 ? 0.17 : 0.05;
    float rF = rF0 + ( 1.0 - rF0 ) * pow( 1.0 - saturate( - dot( rN, rV ) ), 5.0 );
    vec3 rTint = mix( vec3( 1.0 ), saturate( vColor.rgb * 3.2 ), vRoom.x > 2.5 ? 0.12 : vRoom.x > 1.5 ? 0.8 : 0.4 );
    material.diffuseColor *= 0.05; material.diffuseContribution *= 0.05; material.metalness = 0.0;
    material.specularColor = material.specularColorBlended = mix( vec3( rF0 ), rF0 * rTint * 1.4, 0.7 );
    vec2 rT = normalize( vec2( rN.z, - rN.x ) + 1e-5 );
    float rW = clamp( length( vec2( dot( rPx.xz, rT ), dot( rPy.xz, rT ) ) ) / max( length( vec2( rUx.x, rUy.x ) ), 1e-6 ), 0.6, 12.0 );
    totalEmissiveRadiance = roomView( vSurfUv.xy, rV, rN, rW, ( abs( rUx.y ) + abs( rUy.y ) ) * 3.0 + ( abs( rUx.x ) + abs( rUy.x ) ) * rW ) * rTint * ( 1.0 - rF );
  }
#endif`;

const WET_ROUGH = /* glsl */`float roughnessFactor = clamp( roughness * sDet.z, 0.045, 1.0 );
#ifdef TERRAIN
  roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.78, wetK );
#else
  roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.42 + 0.03, wetK );
#endif
  roughnessFactor = mix( roughnessFactor, 0.05, puddle );`;

function patch(shader) {
  Object.assign(shader.uniforms, SURF);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', VERT_PARS)
    .replace('#include <begin_vertex>', VERT_BEGIN)
    .replace('#include <project_vertex>', VERT_WORLD);
  // Instanced models with a paint mask (surf.w): the instance colour only tints painted panels.
  if (shader.defines?.TINT_MASK !== undefined || this.defines?.TINT_MASK !== undefined) shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', THREE.ShaderChunk.color_vertex.replace(/instanceColor(\.\w+)?/g, 'mix( vec3( 1.0 ), instanceColor.rgb, step( 199.5, surf.w ) )') + '\n#ifdef TWO_TINTS\n  if ( surf.w > 99.5 && surf.w < 199.5 ) vColor.rgb *= tintB;\n#endif');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', FRAG_PARS + PUDDLE)
    .replace('void main() {', FRAG_ROOM_FN + 'void main() {')
    .replace('#include <lights_physical_fragment>', FRAG_ROOM)
    .replace('#include <map_fragment>', FRAG_MAP)
    .replace('#include <roughnessmap_fragment>', WET_ROUGH)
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
