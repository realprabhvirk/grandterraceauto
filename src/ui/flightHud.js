// Flight instruments drawn over the picture: speed and height tapes, horizon, throttle, gear, warnings, and for armed
// aircraft the gun pipper, target boxes, missile lock and what is left on the rails. One 2D canvas, redrawn while flying.
import * as THREE from 'three';
import { UI } from './uiStyle.js';

const WARN = '#ff6a4a', GOOD = '#7fce86', AMBER = '#e9b949', _v = new THREE.Vector3();

export function createFlightHud(camera) {
  const cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9;pointer-events:none;display:none'; document.body.appendChild(cv);
  const g = cv.getContext('2d'); let on = false, t = 0;
  const text = (s, x, y, size0 = 13, align = 'left', col = UI.text, weight = 600) => { const size = size0 < 20 ? size0 + 3 : size0 + 4; g.font = `${weight} ${size}px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif`; g.textAlign = align; g.fillStyle = col; g.fillText(s, x, y); };
  const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  /** World point -> screen, or null behind the camera. */
  const project = (p) => { _v.copy(p).project(camera); return _v.z > 1 ? null : [(_v.x * 0.5 + 0.5) * cv.width, (0.5 - _v.y * 0.5) * cv.height]; };
  return {
    el: cv,
    hide() { if (on) { on = false; cv.style.display = 'none'; } },
    /** s = { b: AircraftBody, inside, arms, targets, target, lockT, warn, note, vr } */
    draw(dt, s) {
      if (!on) { on = true; cv.style.display = 'block'; }
      t += dt; const W = window.innerWidth, H = window.innerHeight; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      g.clearRect(0, 0, W, H); g.shadowColor = 'rgba(20,14,10,.75)'; g.shadowBlur = 4; g.lineCap = 'round';
      const b = s.b, o = b.o, c = b.cfg, cx = W / 2, cy = H / 2, kmh = Math.max(0, o.speed) * 3.6, blink = (t * 3) % 1 < 0.6;
      // Horizon: a small ladder in the middle that turns with the bank.
      g.save(); g.translate(cx, cy); g.rotate(o.bank); g.strokeStyle = 'rgba(246,238,223,.8)'; g.lineWidth = 1.6;
      const px = H * 0.62; g.beginPath(); g.rect(-150, -120, 300, 240); g.clip();
      for (let d = -80; d <= 80; d += 10) { const y = (d * Math.PI / 180 - o.pitchAng) * -px; if (Math.abs(y) > 118) continue; const w = d ? 26 : 74; g.globalAlpha = d ? 0.55 : 0.95; line(-w - 34, y, -34, y); line(34, y, w + 34, y); if (d) text(String(Math.abs(d)), w + 42, y + 4, 10); }
      g.restore(); g.globalAlpha = 1;
      g.strokeStyle = UI.text; g.lineWidth = 2; line(cx - 22, cy, cx - 8, cy); line(cx + 8, cy, cx + 22, cy); line(cx, cy - 5, cx, cy + 5);
      // Speed on the left, height on the right.
      const lx = cx - Math.min(300, W * 0.28), rx = cx + Math.min(300, W * 0.28);
      text(kmh.toFixed(0), lx, cy + 9, 30, 'right', o.stall && blink ? WARN : UI.text, 700); text('km/h', lx, cy + 26, 11, 'right', UI.dim);
      if (b.wheels && kmh < c.vr * 3.6) text(`lift off at ${(c.vr * 3.6).toFixed(0)}`, lx, cy + 42, 11, 'right', AMBER);
      text(b.agl.toFixed(0), rx, cy + 9, 30, 'left', UI.text, 700); text('m above ground', rx, cy + 26, 11, 'left', UI.dim);
      const vs = b.vel.y; text(`${vs >= 0 ? '▲' : '▼'} ${Math.abs(vs).toFixed(0)} m/s`, rx, cy + 42, 11, 'left', UI.dim);
      // Throttle, gear, health.
      const bx = lx - 60, by = cy + 86, bh = 172; g.lineWidth = 6; g.strokeStyle = 'rgba(246,238,223,.22)'; line(bx, by, bx, by - bh); g.strokeStyle = b.input.boost && c.boost ? WARN : AMBER; line(bx, by, bx, by - bh * Math.max(0.01, b.input.power));
      text('POWER', bx, by + 18, 10, 'center', UI.dim);
      if (!c.gearFixed) text(b.gearGone ? 'GEAR LOST' : b.gear > 0.95 ? 'GEAR DOWN' : b.gear < 0.05 ? 'GEAR UP' : 'GEAR …', rx, cy + 66, 11, 'left', b.gearGone ? WARN : b.gear > 0.95 ? GOOD : UI.dim);
      const hp = Math.max(0, b.hp / c.hp); g.lineWidth = 4; g.strokeStyle = 'rgba(246,238,223,.22)'; line(rx, cy + 82, rx + 92, cy + 82); g.strokeStyle = hp < 0.3 ? WARN : GOOD; if (hp > 0) line(rx, cy + 82, rx + 92 * hp, cy + 82); text('AIRFRAME', rx, cy + 98, 10, 'left', UI.dim);
      if (s.arms) {
        const a = s.arms, row = (key, name, n, y, on) => { text(key, rx, y, 12, 'left', on ? AMBER : UI.dim, 700); text(`${name}  ${n}`, rx + 18, y, 12, 'left', n ? (on ? AMBER : UI.text) : WARN, on ? 700 : 600); }; row('1', 'CANNON', a.rounds, cy + 124, s.pick === 'cannon'); row('2', 'MISSILES', a.missiles, cy + 143, s.pick === 'missile'); row('X', 'FLARES', a.flares, cy + 162, false);
        for (const q of s.targets) { const p = project(q.pos()); if (!p) continue; const sel = q === s.target, r = sel ? 17 : 11; g.lineWidth = sel ? 2.2 : 1.3; g.strokeStyle = sel && s.locked ? WARN : sel ? AMBER : 'rgba(246,238,223,.65)'; g.strokeRect(p[0] - r, p[1] - r, r * 2, r * 2); if (sel) { const d = q.pos().distanceTo(b.pos); text(d > 999 ? `${(d / 1000).toFixed(1)} km` : `${d.toFixed(0)} m`, p[0] + r + 6, p[1] + 4, 11); if (!s.locked && s.lockT > 0) { g.beginPath(); g.arc(p[0], p[1], r + 9, -Math.PI / 2, -Math.PI / 2 + s.lockT * Math.PI * 2); g.stroke(); } } }
        if (s.aim) { const p = project(s.aim); if (p) { g.strokeStyle = AMBER; g.lineWidth = 1.8; g.beginPath(); g.arc(p[0], p[1], 11, 0, 7); g.stroke(); g.beginPath(); g.arc(p[0], p[1], 1.6, 0, 7); g.stroke(); } }
        if (s.locked && blink) text('LOCKED', cx, cy + 74, 14, 'center', WARN, 700);
      }
      // Missiles coming in: an arrow round the middle.
      for (const a of s.incoming || []) { const r = 96, x = cx + Math.sin(a.angle) * r, y = cy - Math.cos(a.angle) * r; g.save(); g.translate(x, y); g.rotate(a.angle); g.fillStyle = WARN; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 7); g.lineTo(-8, 7); g.fill(); g.restore(); }
      let y = cy - 148; const say = (m, col = WARN) => { text(m, cx, y, 17, 'center', col, 700); y -= 24; };
      if (b.dead) { if (blink) say('BAIL OUT — PRESS F'); } else { if (s.warn.missile && blink) say('MISSILE'); if (s.warn.pull && blink) say('PULL UP'); if (o.stall && blink) say('STALL'); if (b.fire && blink) say('ON FIRE'); if (s.note) say(s.note, AMBER); }
      g.shadowBlur = 0;
    },
  };
}
