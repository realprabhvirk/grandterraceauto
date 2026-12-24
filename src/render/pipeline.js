// Draws the frame: scene into a multisampled HDR target, contact shading from its depth (half size),
// bloom from its highlights, then one pass that tone-maps, grades and scales the result onto the canvas.
// 'Low' skips all of it and draws straight to the canvas.
import * as THREE from 'three';
import { VIDEO } from './videoConfig.js';
import { SURF, PUDDLE } from '../art/surfaceMaterial.js';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const pass = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });

const AO_FRAG = /* glsl */`
varying vec2 vUv;
uniform highp sampler2D tDepth;
uniform vec2 uTexel, uProj;      // 1 / size, tan(half fov) x / y
uniform vec4 uCam;               // near, far, radius, max distance
float viewZ( vec2 uv ) { float d = textureLod( tDepth, uv, 0.0 ).r; return uCam.x * uCam.y / ( uCam.y - d * ( uCam.y - uCam.x ) ); }
vec3 at( vec2 uv ) { float z = viewZ( uv ); return vec3( ( uv * 2.0 - 1.0 ) * uProj * z, -z ); }
void main() {
  vec3 p = at( vUv );
  float dist = -p.z;
  if ( dist > uCam.w ) { gl_FragColor = vec4( 1.0, clamp( dist / 200.0, 0.0, 1.0 ), 0.0, 1.0 ); return; }
  vec3 l = at( vUv - vec2( uTexel.x, 0.0 ) ), r = at( vUv + vec2( uTexel.x, 0.0 ) );
  vec3 b = at( vUv - vec2( 0.0, uTexel.y ) ), t = at( vUv + vec2( 0.0, uTexel.y ) );
  vec3 dx = abs( l.z - p.z ) < abs( r.z - p.z ) ? p - l : r - p;
  vec3 dy = abs( b.z - p.z ) < abs( t.z - p.z ) ? p - b : t - p;
  vec3 n = normalize( cross( dx, dy ) );
  // Radius shrinks with distance on screen; interleaved noise is cleaned up by the 4x4 blur.
  float rad = min( uCam.z / ( uProj.y * dist ) * 0.5, 0.16 );
  vec2 px = floor( gl_FragCoord.xy );
  float cell = mod( px.x, 4.0 ) + 4.0 * mod( px.y, 4.0 );  // 16 distinct rotations, averaged out exactly by the blur
  float a = 6.2831853 * fract( cell * 0.4375 ), jit = fract( cell * 0.6875 );
  float occ = 0.0;
  for ( int i = 0; i < 10; i ++ ) {
    float f = ( float( i ) + jit ) / 10.0 + 0.02;
    float an = a + float( i ) * 2.3999632;
    vec2 o = vec2( cos( an ) * uProj.y / uProj.x, sin( an ) ) * rad * sqrt( f );
    vec3 v = at( vUv + o ) - p;
    float d2 = dot( v, v );
    float fall = max( 0.0, 1.0 - d2 / ( uCam.z * uCam.z * 1.6 ) );
    occ += max( 0.0, dot( v, n ) - 0.02 - dist * 0.0012 ) / ( sqrt( d2 ) + 0.02 ) * fall;
  }
  float ao = 1.0 - occ / 10.0 * 2.0;
  ao = mix( clamp( ao, 0.0, 1.0 ), 1.0, smoothstep( uCam.w * 0.55, uCam.w, dist ) );
  gl_FragColor = vec4( ao, clamp( dist / 200.0, 0.0, 1.0 ), 0.0, 1.0 );
}`;
const BLUR_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel;
void main() {
  vec2 c = texture2D( tMap, vUv ).rg;
  float sum = 0.0, w = 0.0;
  for ( int y = -1; y <= 2; y ++ ) for ( int x = -1; x <= 2; x ++ ) {
    vec2 s = texture2D( tMap, vUv + ( vec2( float( x ), float( y ) ) - 0.0 ) * uTexel ).rg;
    float k = max( 0.0, 1.0 - abs( s.g - c.g ) * 200.0 / ( 0.25 + c.g * 10.0 ) );
    sum += s.r * k; w += k;
  }
  gl_FragColor = vec4( w > 0.0 ? sum / w : c.r, c.g, 0.0, 1.0 );
}`;
const BRIGHT_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uTexel, uKnee;
void main() {
  // Karis-weighted 2x2 so single bright pixels do not flicker.
  vec3 sum = vec3( 0.0 ); float w = 0.0;
  for ( int i = 0; i < 4; i ++ ) {
    vec2 o = vec2( float( i & 1 ), float( i >> 1 ) ) * 2.0 - 1.0;
    vec3 c = min( texture2D( tMap, vUv + o * uTexel ).rgb, vec3( 24.0 ) );
    float m = max( c.r, max( c.g, c.b ) );
    float s = clamp( m - uKnee.x + uKnee.y, 0.0, 2.0 * uKnee.y );
    c *= max( s * s / ( 4.0 * uKnee.y + 1e-4 ), m - uKnee.x ) / max( m, 1e-4 );
    float k = 1.0 / ( 1.0 + m );
    sum += c * k; w += k;
  }
  gl_FragColor = vec4( sum / w, 1.0 );
}`;
const DOWN_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
  vec3 s = texture2D( tMap, vUv ).rgb * 4.0;
  s += texture2D( tMap, vUv + uTexel * vec2( -1.0, -1.0 ) ).rgb + texture2D( tMap, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb;
  s += texture2D( tMap, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb + texture2D( tMap, vUv + uTexel ).rgb;
  gl_FragColor = vec4( s / 8.0, 1.0 );
}`;
const UP_FRAG = /* glsl */`
varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uTexel;
void main() {
  vec3 s = vec3( 0.0 );
  s += texture2D( tMap, vUv + uTexel * vec2( -2.0, 0.0 ) ).rgb + texture2D( tMap, vUv + uTexel * vec2( 2.0, 0.0 ) ).rgb;
  s += texture2D( tMap, vUv + uTexel * vec2( 0.0, -2.0 ) ).rgb + texture2D( tMap, vUv + uTexel * vec2( 0.0, 2.0 ) ).rgb;
  s += 2.0 * ( texture2D( tMap, vUv + uTexel * vec2( -1.0, 1.0 ) ).rgb + texture2D( tMap, vUv + uTexel ).rgb + texture2D( tMap, vUv - uTexel ).rgb + texture2D( tMap, vUv + uTexel * vec2( 1.0, -1.0 ) ).rgb );
  gl_FragColor = vec4( s / 12.0, 1.0 );
}`;
/** Wet ground mirrors the picture: from the depth alone it finds flat ground, asks where the puddles are and follows the mirrored ray. */
const WET_FRAG = /* glsl */`
varying vec2 vUv;
uniform highp sampler2D tDepth; uniform sampler2D tScene, tGlow; uniform highp sampler2DArray uAlbedo;
uniform vec2 uTexel, uProj; uniform vec4 uCam; uniform float uWet, uRain, uTime; uniform vec3 uUp, uSky; uniform mat4 uWorld;
${PUDDLE}
float viewZ( vec2 uv ) { float d = textureLod( tDepth, uv, 0.0 ).r; return uCam.x * uCam.y / ( uCam.y - d * ( uCam.y - uCam.x ) ); }
vec3 at( vec2 uv ) { float z = viewZ( uv ); return vec3( ( uv * 2.0 - 1.0 ) * uProj * z, -z ); }
void main() {
  gl_FragColor = vec4( 0.0 ); vec3 p = at( vUv ); if ( -p.z > 110.0 ) return;
  vec3 l = at( vUv - vec2( uTexel.x, 0.0 ) ), r = at( vUv + vec2( uTexel.x, 0.0 ) ), b = at( vUv - vec2( 0.0, uTexel.y ) ), t = at( vUv + vec2( 0.0, uTexel.y ) );
  vec3 dx = abs( l.z - p.z ) < abs( r.z - p.z ) ? p - l : r - p, dy = abs( b.z - p.z ) < abs( t.z - p.z ) ? p - b : t - p, n = normalize( cross( dx, dy ) );
  float flatK = smoothstep( 0.95, 0.992, dot( n, uUp ) ); if ( flatK <= 0.0 ) return;
  vec3 here = texture2D( tScene, vUv ).rgb; float green = smoothstep( 0.94, 1.0, here.g / max( here.r, 1e-3 ) ) * smoothstep( 1.10, 1.24, here.g / max( here.b, 1e-3 ) ); if ( green > 0.98 ) return;   // lawns drink it
  vec2 w = ( uWorld * vec4( p, 1.0 ) ).xz; float pool = puddleAt( w );
  vec2 wob = vec2( sin( w.x * 9.0 + uTime * 7.0 ) + sin( w.y * 13.0 - uTime * 9.0 ), cos( w.y * 8.0 + uTime * 8.0 ) + cos( w.x * 11.0 - uTime * 6.0 ) ) * ( 0.0025 + 0.011 * uRain );
  vec3 m = normalize( uUp + vec3( wob.x, 0.0, wob.y ) ), v = normalize( p ), d = reflect( v, m ); if ( d.z > 0.35 ) return;
  float F = 0.10 + 0.90 * pow( 1.0 - max( 0.0, dot( -v, m ) ), 3.0 ), noise = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  float s = 0.25 + 0.012 * -p.z, last = 0.0, found = -1.0; vec2 uv = vUv;
  for ( int i = 0; i < 20; i ++ ) {
    float k = last + s * ( 0.75 + 0.5 * noise ); vec3 q = p + d * k; if ( q.z > -uCam.x ) break; uv = q.xy / ( -q.z * uProj ) * 0.5 + 0.5; if ( uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0 ) break;
    float gap = -q.z - viewZ( uv ); if ( gap > 0.02 && gap < s * 1.6 + 0.6 ) { found = k; break; } last = k; s *= 1.34;
  }
  float base = ( 1.0 - green ) * flatK * smoothstep( 110.0, 70.0, -p.z );
  if ( found < 0.0 ) { float k = min( 1.0, F * 1.15 ) * base * pool; gl_FragColor = vec4( uSky * k, k ); return; }   // nothing in the way: the sky
  float lo = last, hi = found;
  for ( int i = 0; i < 4; i ++ ) { float k = ( lo + hi ) * 0.5; vec3 q = p + d * k; vec2 u = q.xy / ( -q.z * uProj ) * 0.5 + 0.5; if ( -q.z - viewZ( u ) > 0.0 ) { hi = k; uv = u; } else lo = k; }
  vec2 e = smoothstep( vec2( 0.0 ), vec2( 0.08 ), uv ) * smoothstep( vec2( 0.0 ), vec2( 0.08 ), 1.0 - uv ); float fade = e.x * e.y;
  // Still water gives the picture itself; merely wet ground only the glow of bright things, smeared.
  float a = min( 1.0, F * 1.15 ) * base; vec3 clear = mix( uSky, min( texture2D( tScene, uv ).rgb, vec3( 6.0 ) ), fade ), glow = texture2D( tGlow, uv ).rgb;
  gl_FragColor = vec4( clear * a * pool + glow * 2.4 * fade * a * ( 1.0 - pool ) * uWet, a * pool );
}`;
const FINAL_FRAG = /* glsl */`
varying vec2 vUv;
uniform sampler2D tScene, tAo, tBloom, tWet;
uniform vec2 uTexel; uniform float uMirror;
uniform vec4 uGrade;             // saturation, contrast, vignette, sharpen
uniform vec2 uMix;               // ao strength, bloom strength
void main() {
  vec3 c = texture2D( tScene, vUv ).rgb;
  if ( uGrade.w > 0.0 ) {        // the picture was drawn smaller than the window: restore some bite
    vec3 n = texture2D( tScene, vUv + vec2( 0.0, uTexel.y ) ).rgb, s = texture2D( tScene, vUv - vec2( 0.0, uTexel.y ) ).rgb;
    vec3 e = texture2D( tScene, vUv + vec2( uTexel.x, 0.0 ) ).rgb, w = texture2D( tScene, vUv - vec2( uTexel.x, 0.0 ) ).rgb;
    vec3 lo = min( c, min( min( n, s ), min( e, w ) ) ), hi = max( c, max( max( n, s ), max( e, w ) ) );
    c = clamp( c + ( c * 4.0 - n - s - e - w ) * uGrade.w, lo, hi );
  }
  #ifdef AO
    float ao = pow( texture2D( tAo, vUv ).r, uMix.x );
    // Bright, sunlit pixels keep most of their light: contact shading is about the missing sky.
    float lum = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c *= mix( ao, 1.0, 0.45 * smoothstep( 0.35, 1.4, lum ) );
  #endif
  if ( uMirror > 0.0 ) { vec4 w = texture2D( tWet, vUv ); c = c * ( 1.0 - w.a ) + w.rgb; }
  #ifdef BLOOM
    c += texture2D( tBloom, vUv ).rgb * uMix.y;
  #endif
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  float g = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  gl_FragColor.rgb = max( mix( vec3( g ), gl_FragColor.rgb, uGrade.x ), 0.0 );
  gl_FragColor.rgb *= pow( max( g, 1e-4 ) / 0.18, uGrade.y - 1.0 );
  vec2 q = vUv - 0.5;
  gl_FragColor.rgb *= 1.0 - uGrade.z * smoothstep( 0.18, 0.72, dot( q, q ) * 1.6 );
  gl_FragColor.rgb = max( gl_FragColor.rgb, 0.0 );
  #include <colorspace_fragment>
  gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
}`;

export function createPipeline(renderer, { sun, lighting } = {}) {
  const V = VIDEO;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene(); quadScene.add(quad);
  quadScene.matrixWorldAutoUpdate = false;
  const st = { level: V.defaultLevel, auto: true, scale: 1, cap: 1, capT: 0, slow: 0, fast: 0, fps: 60, w: 0, h: 0 };

  const hdr = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type, depthBuffer: false, ...extra });
  let main = null, ao = null, ao2 = null, wet = null, bloom = [];
  const v2 = () => ({ value: new THREE.Vector2() });
  const tex = () => ({ value: null });
  const M = {
    ao: pass({ tDepth: tex(), uTexel: v2(), uProj: v2(), uCam: { value: new THREE.Vector4() } }, AO_FRAG),
    blur: pass({ tMap: tex(), uTexel: v2() }, BLUR_FRAG),
    bright: pass({ tMap: tex(), uTexel: v2(), uKnee: { value: new THREE.Vector2(V.bloom.threshold, V.bloom.knee) } }, BRIGHT_FRAG),
    down: pass({ tMap: tex(), uTexel: v2() }, DOWN_FRAG),
    up: pass({ tMap: tex(), uTexel: v2() }, UP_FRAG),
    wet: pass({ tDepth: tex(), tScene: tex(), tGlow: tex(), uTexel: v2(), uProj: v2(), uCam: { value: new THREE.Vector4() }, uUp: { value: new THREE.Vector3() }, uSky: { value: new THREE.Color() }, uWorld: { value: new THREE.Matrix4() }, uAlbedo: SURF.uAlbedo, uWet: SURF.uWet, uRain: SURF.uRain, uTime: SURF.uTime }, WET_FRAG),
    final: pass({ tScene: tex(), tAo: tex(), tBloom: tex(), tWet: tex(), uMirror: { value: 0 }, uTexel: v2(), uGrade: { value: new THREE.Vector4() }, uMix: { value: new THREE.Vector2() } }, FINAL_FRAG, { AO: '', BLOOM: '' }),
  };
  M.final.toneMapped = true;
  M.up.blending = THREE.CustomBlending; M.up.blendSrc = THREE.OneFactor; M.up.blendDst = THREE.OneFactor; M.up.blendEquation = THREE.AddEquation;

  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, cam); };
  const free = () => { for (const t of [main, ao, ao2, wet, ...bloom]) { t?.depthTexture?.dispose(); t?.dispose(); } main = ao = ao2 = wet = null; bloom = []; };
  const size = new THREE.Vector2();

  function allocate() {
    const L = V.levels[st.level];
    renderer.getDrawingBufferSize(size);
    const w = Math.max(2, Math.round(size.x * st.scale)), h = Math.max(2, Math.round(size.y * st.scale));
    if (main && st.w === w && st.h === h && main.samples === L.samples) return;
    free();
    st.w = w; st.h = h;
    main = hdr(w, h, { depthBuffer: true, samples: L.samples });
    main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1);
    const aoOpt = { format: THREE.RGFormat, type: THREE.UnsignedByteType, depthBuffer: false };
    ao = new THREE.WebGLRenderTarget(hw, hh, { ...aoOpt, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    ao2 = new THREE.WebGLRenderTarget(hw, hh, aoOpt);
    for (let i = 0; i < 4; i++) bloom.push(hdr(Math.max(1, w >> (i + 2)), Math.max(1, h >> (i + 2))));
  }

  function autoScale(dt) {
    const A = V.auto;
    if (!st.auto || dt <= 0) return;
    st.fps += (1 / dt - st.fps) * Math.min(1, dt * 3);
    st.capT -= dt; if (st.capT <= 0) st.cap = 1;
    st.slow = st.fps < A.low ? st.slow + dt : 0;
    st.fast = st.fps > A.high ? st.fast + dt : 0;
    renderer.getDrawingBufferSize(size);
    const floor = Math.min(1, Math.max(A.minScale, Math.sqrt(A.minPixels / Math.max(1, size.x * size.y))));
    if (st.slow > A.dropAfter && st.scale > floor + 1e-3) {
      st.cap = Math.max(floor, st.scale - A.step); st.capT = A.retry; // this scale was too much: do not come back for a while
      st.scale = st.cap; st.slow = 0;
    } else if (st.fast > A.raiseAfter && st.scale < st.cap - 1e-3) { st.scale = Math.min(st.cap, st.scale + A.step); st.fast = 0; }
  }

  const api = {
    state: st, get target() { return main; }, targets: () => ({ main, ao, ao2, bloom }),
    get level() { return st.level; },
    setQuality(level) {
      if (!V.levels[level]) return;
      st.level = level;
      const L = V.levels[level];
      if (!L.post) free();
      if (sun && sun.shadow.mapSize.x !== L.shadow) { sun.shadow.mapSize.set(L.shadow, L.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
      if (lighting) lighting.shadowRange = L.range;
    },
    setAuto(on) { st.auto = on; if (!on) { st.scale = 1; st.cap = 1; } },
    render(scene, camera, dt = 0) {
      const L = V.levels[st.level];
      if (!L.post) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      autoScale(dt);
      allocate();
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      const shadowAuto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
      if (L.ao) {
        const u = M.ao.uniforms, ty = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / camera.zoom;
        u.tDepth.value = main.depthTexture; u.uTexel.value.set(1 / ao.width, 1 / ao.height); u.uProj.value.set(ty * camera.aspect, ty);
        u.uCam.value.set(camera.near, camera.far, V.ao.radius, V.ao.maxDistance);
        draw(M.ao, ao);
        M.blur.uniforms.tMap.value = ao.texture; M.blur.uniforms.uTexel.value.set(1 / ao.width, 1 / ao.height);
        draw(M.blur, ao2);
      }
      if (L.bloom) {
        M.bright.uniforms.tMap.value = main.texture; M.bright.uniforms.uTexel.value.set(1 / main.width, 1 / main.height);
        draw(M.bright, bloom[0]);
        for (let i = 1; i < bloom.length; i++) { const s = bloom[i - 1]; M.down.uniforms.tMap.value = s.texture; M.down.uniforms.uTexel.value.set(1 / s.width, 1 / s.height); draw(M.down, bloom[i]); }
        for (let i = bloom.length - 1; i > 0; i--) { const s = bloom[i]; M.up.uniforms.tMap.value = s.texture; M.up.uniforms.uTexel.value.set(0.5 / s.width, 0.5 / s.height); draw(M.up, bloom[i - 1]); }
      }
      const mirror = L.mirror && SURF.uWet.value > 0.03; // only while the ground is wet
      if (mirror) {
        wet ??= new THREE.WebGLRenderTarget(ao.width, ao.height, { type: THREE.HalfFloatType, depthBuffer: false }); const u = M.wet.uniforms;
        u.tDepth.value = main.depthTexture; u.tScene.value = main.texture; u.tGlow.value = bloom[1].texture; u.uTexel.value.set(1 / main.width, 1 / main.height); u.uProj.value.copy(M.ao.uniforms.uProj.value); u.uCam.value.set(camera.near, camera.far, 0, 0);
        u.uUp.value.set(0, 1, 0).transformDirection(camera.matrixWorldInverse); u.uWorld.value.copy(camera.matrixWorld); if (lighting) u.uSky.value.copy(lighting.skyUniforms.uMid.value).lerp(lighting.skyUniforms.uHorizon.value, 0.5); draw(M.wet, wet);
      }
      const f = M.final.uniforms, night = lighting?.dusk ?? 0;
      f.tScene.value = main.texture; f.tAo.value = ao2.texture; f.tBloom.value = bloom[0].texture; f.uMirror.value = mirror ? 1 : 0; f.tWet.value = mirror ? wet.texture : null;
      f.uTexel.value.set(1 / main.width, 1 / main.height);
      f.uGrade.value.set(V.grade.saturation, V.grade.contrast, V.grade.vignette, st.scale < 0.99 ? 0.18 : 0);
      f.uMix.value.set(V.ao.strength, V.bloom.strength + (V.bloom.nightStrength - V.bloom.strength) * night);
      draw(M.final, null);
      renderer.shadowMap.autoUpdate = shadowAuto; renderer.autoClear = clear;
    },
    /** Compile every shader the scene can need before the first frame, so nothing stutters the first time it comes into view. */
    async warm(scene, camera) {
      const L = V.levels[st.level]; if (L.post) allocate();
      renderer.setRenderTarget(L.post ? main : null);
      const wait = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await wait; if (L.mirror) { M.wet.uniforms.tDepth.value = main.depthTexture; M.wet.uniforms.tScene.value = M.wet.uniforms.tGlow.value = main.texture; const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); draw(M.wet, t); renderer.setRenderTarget(null); t.dispose(); } // the first shower must not stutter either
    },
    dispose: free,
  };
  return api;
}
