// Sounds of flying, all synthesised: propeller, jet, afterburner, wind, tyres, warnings, blasts, missiles.
// One set of running voices for the aircraft you are in; one-shots for everything else.
export function createFlightAudio(audio) {
  let A = null;
  const noise = (ctx, sec, brown) => { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + 0.03 * w) / 1.03; d[i] = brown ? l * 3.2 : w; } return b; };
  function init() {
    const ctx = audio.ctx, out = audio.master; if (!ctx || !out) return null;
    const N = noise(ctx, 2, false), B = noise(ctx, 3, true);
    const loop = (buf, type, f, q = 0.7) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const l = ctx.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(l); l.connect(g); g.connect(out); s.start(); return { g: g.gain, f: l.frequency }; };
    const osc = (type, f, cut) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = cut; const g = ctx.createGain(); g.gain.value = 0; o.connect(l); l.connect(g); g.connect(out); o.start(); return { g: g.gain, f: o.frequency, cut: l.frequency }; };
    return { ctx, out, N, B, prop: osc('sawtooth', 60, 500), prop2: osc('square', 30, 260), whine: osc('triangle', 900, 4000), roar: loop(B, 'lowpass', 700), burn: loop(B, 'lowpass', 260), wind: loop(N, 'bandpass', 700, 0.5), warn: osc('square', 880, 2400), lock: osc('sine', 1400, 5000) };
  }
  const set = (p, v, t = 0.08) => p.setTargetAtTime(v, A.ctx.currentTime, t);
  const burst = (buf, vol, len, type, f0, f1, delay = 0) => { const c = A.ctx, t = c.currentTime + delay, s = c.createBufferSource(); s.buffer = buf; const l = c.createBiquadFilter(); l.type = type; l.frequency.setValueAtTime(f0, t); l.frequency.exponentialRampToValueAtTime(f1, t + len); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(l); l.connect(g); g.connect(A.out); s.start(t); s.stop(t + len + 0.05); };
  const ready = () => (A ||= audio.ready ? init() : null);
  let beepT = 0;
  return {
    /** Each frame: b = the aircraft you fly (or null); inside = cockpit view; warn = { stall, missile, lock, locked, pull }. */
    update(dt, b, inside, warn) {
      if (!ready()) return;
      const on = b && !b.dead ? 1 : 0, p = b ? b.spool : 0, v = b ? Math.min(1, Math.abs(b.speed) / b.cfg.vmax) : 0, k = inside ? 0.6 : 1, s = b?.cfg.sound;
      const prop = on && s === 'prop' ? 1 : 0, jet = on && s !== 'prop' ? 1 : 0, f = 46 + p * 44 + v * 14;
      set(A.prop.f, f); set(A.prop2.f, f * 0.503); set(A.prop.cut, (inside ? 320 : 480) + p * 700); set(A.prop.g, prop * k * (0.05 + p * 0.09)); set(A.prop2.g, prop * k * (0.04 + p * 0.05));
      set(A.whine.f, 520 + p * 1500, 0.2); set(A.whine.g, jet * k * (0.006 + p * 0.012), 0.2);
      set(A.roar.f, (inside ? 300 : 480) + p * 1500, 0.2); set(A.roar.g, jet * k * (0.08 + p * 0.26), 0.2);
      set(A.burn.g, jet && b.input.boost && b.cfg.boost ? 0.5 * k : 0, 0.12);
      set(A.wind.f, 350 + v * 1500); set(A.wind.g, b ? v * v * (inside ? 0.05 : 0.035) : 0, 0.15);
      beepT += dt; const m = warn?.missile, rate = m ? (m < 250 ? 9 : 5) : warn?.pull ? 4 : warn?.stall ? 3 : 0;
      set(A.warn.f, m ? 1240 : warn?.pull ? 620 : 420, 0.005); set(A.warn.g, rate && (beepT * rate) % 1 < 0.5 ? 0.028 : 0, 0.004);
      set(A.lock.f, warn?.locked ? 1900 : 1300, 0.01); set(A.lock.g, warn?.locked ? 0.03 : warn?.lock && (beepT * 6) % 1 < 0.5 ? 0.025 : 0, 0.005);
    },
    boom(p, ear, r) { if (!ready()) return; const d = Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z), v = Math.min(0.95, (r / 14) * 1.1 / (1 + (d / 90) ** 1.3)); if (v < 0.01) return; const w = Math.min(3, d / 340); burst(A.B, v, 2.4, 'lowpass', d > 250 ? 260 : 1500, 60, w); burst(A.N, v * 0.35 / (1 + d / 60), 0.35, 'lowpass', 5000, 400, w); burst(A.B, v * 0.4, 4.5, 'lowpass', 300, 50, w + 0.15); },
    launch(p, ear) { if (!ready()) return; const v = 0.4 / (1 + (Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z) / 80) ** 1.4); if (v > 0.01) burst(A.N, v, 1.5, 'bandpass', 2600, 420); },
    cannon(p, ear, big = 1) { if (!ready()) return; const v = 0.3 * big / (1 + (Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z) / 90) ** 1.5); if (v > 0.012) { burst(A.N, v, 0.09, 'lowpass', 3200, 500); burst(A.B, v * 1.3, 0.14, 'lowpass', 420, 80); } },
    chirp(vol = 0.1) { if (ready()) burst(A.N, vol, 0.28, 'highpass', 1500, 2600); },
    flap() { if (ready()) burst(A.N, 0.25, 0.5, 'bandpass', 500, 180); },
    splash(v = 0.4) { if (ready()) burst(A.N, v, 1.4, 'bandpass', 1400, 300); },
    flare() { if (ready()) burst(A.N, 0.14, 0.35, 'highpass', 900, 2500); },
  };
}
