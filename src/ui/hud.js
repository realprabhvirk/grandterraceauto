// The dial: a real speedometer with numbers for the vehicle being driven, needle, gear, revs round the rim and warning lamps.
import { injectStyles, UI } from './uiStyle.js';

const S = 188, C0 = S / 2, A0 = Math.PI * 0.78, A1 = Math.PI * 2.22; // needle sweep, clockwise from lower left
export function createHud() {
  injectStyles();
  const el = document.createElement('div'); el.className = 'gta-panel gta-bare gta-fade gta-hud'; el.style.cssText += `right:14px;bottom:12px;width:${S}px;height:${S}px;opacity:0`;
  el.innerHTML = `<canvas width="${S * 2}" height="${S * 2}" style="width:100%;height:100%;display:block"></canvas><div class="gta-d" style="position:absolute;left:0;right:0;top:92px;text-align:center"><div data-k="speed" style="font-size:44px;line-height:.9">0</div><div style="font-size:13px;color:${UI.dim}">km/h</div></div><div data-k="tags" class="gta-d" style="position:absolute;left:0;right:0;bottom:4px;text-align:center;font-size:14px;color:${UI.hot}"></div><div data-k="car" class="gta-d gta-out" style="position:absolute;right:0;bottom:${S + 2}px;white-space:nowrap;font-size:24px;line-height:1"></div>`;
  document.body.appendChild(el); const q = (k) => el.querySelector(`[data-k="${k}"]`), g = el.querySelector('canvas').getContext('2d'), speedEl = q('speed'), tagsEl = q('tags'), carEl = q('car');
  let visible = false, lastTags = '', lastCar = null, face = null, max = 200, needle = 0, revs = 0, nameT = 0;
  const pt = (a, r) => [C0 + Math.cos(a) * r, C0 + Math.sin(a) * r];
  /** The fixed part of the dial, drawn once per vehicle. */
  function dial(top) {
    max = Math.max(20, Math.ceil(top * 3.6 * 1.12 / (top > 30 ? 40 : 20)) * (top > 30 ? 40 : 20)); face = document.createElement('canvas'); face.width = face.height = S * 2; const c = face.getContext('2d'); c.scale(2, 2); c.fillStyle = 'rgba(8,9,11,.80)'; c.beginPath(); c.arc(C0, C0, C0 - 1, 0, 7); c.fill();
    const step = max > 160 ? 40 : max > 60 ? 20 : max > 30 ? 10 : 5, n = max / step * 4; for (let i = 0; i <= n; i++) { const a = A0 + (A1 - A0) * i / n, big = i % 4 === 0, red = i / n > 0.86; c.strokeStyle = red ? UI.hot : big ? UI.paper : 'rgba(243,236,220,.45)'; c.lineWidth = big ? 3 : 1.4; const [x0, y0] = pt(a, C0 - 13), [x1, y1] = pt(a, C0 - (big ? 25 : 19)); c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); if (big) { const [x, y] = pt(a, C0 - 37); c.fillStyle = red ? UI.hot : UI.paper; c.font = `700 15px ${UI.display}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(Math.round(i / n * max)), x, y); } }
  }
  return {
    el, setVisible(v) { if (v === visible) return; visible = v; el.style.opacity = v ? '1' : '0'; if (v) { nameT = 6; needle = 0; } },
    /** state from VehicleBody, plus car label and lights flag. */
    update(car) {
      if (!visible) return; const st = car.body.state, v = Math.abs(st.speed), kmh = v * 3.6; if (car !== lastCar) { lastCar = car; dial(car.cfg.top); carEl.textContent = car.cfg.label; nameT = 6; } nameT -= 1 / 60; carEl.style.opacity = nameT > 0 ? '1' : '0'; carEl.style.transition = 'opacity .5s'; speedEl.textContent = kmh.toFixed(0);
      const s = Math.min(1, v / car.cfg.top), gear = Math.min(4, Math.floor(s * 5)), rpm = Math.min(1, (gear === 0 ? s * 5 : 0.35 + 0.65 * (s * 5 - gear)) * 0.85 + st.throttle * 0.15); needle += (Math.min(1.02, kmh / max) - needle) * 0.35; revs += (rpm - revs) * 0.3;
      g.clearRect(0, 0, S * 2, S * 2); g.drawImage(face, 0, 0); g.save(); g.scale(2, 2); g.lineWidth = 5; g.strokeStyle = 'rgba(243,236,220,.13)'; g.beginPath(); g.arc(C0, C0, C0 - 6, A0, A1); g.stroke(); g.strokeStyle = revs > 0.9 ? UI.hot : UI.paper; g.beginPath(); g.arc(C0, C0, C0 - 6, A0, A0 + (A1 - A0) * Math.max(0.004, revs)); g.stroke();
      const a = A0 + (A1 - A0) * needle, [x0, y0] = pt(a, 30), [x1, y1] = pt(a, C0 - 15); g.strokeStyle = UI.hot; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.fillStyle = UI.paper; g.font = `700 21px ${UI.display}`; g.textAlign = 'center'; g.fillText(st.reversing ? 'R' : v < 0.4 ? 'N' : car.cfg.noWheels || car.cfg.boat ? 'D' : String(gear + 1), C0, 66); g.restore();
      const tags = [st.boost ? 'Boost' : '', st.handbrake ? 'Handbrake' : '', car.lights ? 'Lights' : ''].filter(Boolean).join('  '); if (tags !== lastTags) { tagsEl.textContent = tags; lastTags = tags; }
    },
  };
}
