// Short non-skippable cutscenes (WASTED / BUSTED), the way the big games do it: the colour drains out, time slows down, the camera
// tilts and pulls away, then a dark band slams in with the title and a deep hit; fade to black -> onEnd() (respawn) -> fade back in.
import * as THREE from 'three';
import { lettering } from '../ui/logo.js';
const TITLE_AT = 0.95; // s after the hit

export function createCutscene({ camera, input, canvas, audio = null }) {
  const st = { active: false, kind: null, t: 0, dur: 0, timeScale: 1, ended: 0 };
  let opts = null;
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:12;display:none;font-family:system-ui,sans-serif;text-align:center';
  wrap.innerHTML = `<div data-v style="position:absolute;inset:0;transition:opacity .4s;background:radial-gradient(ellipse at center, rgba(0,0,0,0) 38%, rgba(0,0,0,.8) 100%)"></div>
    <div data-f style="position:absolute;inset:0;background:#fff;opacity:0"></div>
    <div data-g style="position:absolute;left:0;right:0;top:50%;height:clamp(120px,24vh,210px);transform:translateY(-50%) scaleY(0);transition:transform .16s cubic-bezier(.2,.9,.2,1);background:linear-gradient(90deg,rgba(6,6,8,.35),rgba(6,6,8,.86) 22%,rgba(6,6,8,.86) 78%,rgba(6,6,8,.35))"></div>
    <div data-t style="position:absolute;left:0;right:0;top:50%;opacity:0;line-height:0"></div>
    <div data-s style="position:absolute;left:0;right:0;top:calc(50% + clamp(74px,14.5vh,126px));font:600 20px Bahnschrift,'Segoe UI',sans-serif;color:#f1e6d2;text-shadow:0 2px 3px #000;opacity:0;transition:opacity .5s .35s"></div>
    <div data-b style="position:absolute;inset:0;background:#000;opacity:0;transition:opacity .55s"></div>`;
  const boom = () => { const c = audio?.ctx, m = audio?.master; if (!c || !m) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 0.7, c.sampleRate), a = b.getChannelData(0), lp = c.createBiquadFilter(), ng = c.createGain(); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.16)); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(31, t + 0.9); g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.7); n.buffer = b; lp.type = 'lowpass'; lp.frequency.value = 420; ng.gain.value = 0.9; o.connect(g); g.connect(m); n.connect(lp); lp.connect(ng); ng.connect(m); o.start(t); o.stop(t + 1.8); n.start(t); };
  let shown = false;
  /** The band and the title hit the screen. */
  function slam() { shown = true; band.style.transform = 'translateY(-50%) scaleY(1)'; title.style.opacity = '1'; title.animate([{ transform: 'translateY(-50%) scale(2.1)', opacity: 0 }, { transform: 'translateY(-50%) scale(.95)', opacity: 1, offset: 0.62 }, { transform: 'translateY(-50%) scale(1)' }], { duration: 240, easing: 'cubic-bezier(.3,0,.2,1)' }); title.style.transform = 'translateY(-50%)'; title.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }], { duration: 5000, fill: 'forwards' }); wrap.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-9px,6px)' }, { transform: 'translate(7px,-5px)' }, { transform: 'translate(-3px,2px)' }, { transform: 'none' }], { duration: 260, delay: 110 }); sub.style.opacity = '1'; boom(); }
  document.body.appendChild(wrap);
  const $ = (k) => wrap.querySelector(`[data-${k}]`);
  const vign = $('v'), band = $('g'), flash = $('f'), title = $('t'), sub = $('s'), black = $('b');
  const focus = new THREE.Vector3(), look = new THREE.Vector3();
  let angle = 0;

  function finish() {
    const o = opts;
    st.active = false; st.kind = null; st.timeScale = 1; st.ended++;
    o.onEnd?.();
    input.setLocked(false);
    canvas.style.filter = '';
    canvas.style.transition = ''; document.body.classList.remove('gta-quiet'); title.style.opacity = sub.style.opacity = '0'; band.style.transform = 'translateY(-50%) scaleY(0)'; camera.up.set(0, 1, 0);
    setTimeout(() => { black.style.opacity = '0'; }, 120);
    setTimeout(() => { if (!st.active) wrap.style.display = 'none'; }, 800);
  }

  return {
    get active() { return st.active; },
    get kind() { return st.kind; },
    get timeScale() { return st.active ? st.timeScale : 1; },
    get state() { return st; },
    /**
     * kind: 'ko' | 'busted'; o = { dur, timeScale, title, sub, color, desat, focus: () => Vector3, startAngle, onEnd }
     */
    play(kind, o) {
      opts = o;
      Object.assign(st, { active: true, kind, t: 0, dur: o.dur, timeScale: o.timeScale ?? 1 });
      input.setLocked(true);
      angle = o.startAngle ?? 0;
      wrap.style.display = 'block';
      vign.style.opacity = o.desat ? '1' : '0.55';
      black.style.opacity = '0';
      shown = false; const color = o.color || '#d0342c'; title.innerHTML = lettering(o.title, { color, height: Math.min(150, innerHeight * 0.17) }) || '<span></span>'; if (!title.querySelector('svg')) { title.firstElementChild.textContent = o.title; title.firstElementChild.style.cssText = `font:700 72px Bahnschrift,Impact,sans-serif;color:${color}`; } document.body.classList.add('gta-quiet');
      sub.textContent = o.sub || '';
      canvas.style.transition = 'filter .55s ease-out'; canvas.style.filter = o.desat ? 'grayscale(1) contrast(1.22) brightness(.86)' : ''; flash.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 220 });
    },
    /** Real (unscaled) dt. Call after the controls so the cutscene camera wins. */
    update(dt) {
      if (!st.active) return;
      st.t += dt;
      const k = Math.min(1, st.t / st.dur);
      focus.copy(opts.focus());
      if (!shown && st.t > Math.min(TITLE_AT, st.dur * 0.4)) slam();
      angle += dt * 0.16;
      const e = 1 - (1 - k) ** 2.2, r = 2.5 + e * 3.6, h = 0.9 + e * 3.2; // quick at first, then drifting
      camera.position.set(focus.x + Math.sin(angle) * r, focus.y + h, focus.z + Math.cos(angle) * r);
      look.set(focus.x, focus.y + 0.5, focus.z);
      const roll = 0.05 + e * 0.13; camera.up.set(Math.cos(angle) * Math.sin(roll), Math.cos(roll), -Math.sin(angle) * Math.sin(roll)); // the horizon tips over
      camera.lookAt(look);
      if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); }
      if (st.t > st.dur - 0.65) black.style.opacity = '1';
      if (st.t >= st.dur) finish();
    },
  };
}
