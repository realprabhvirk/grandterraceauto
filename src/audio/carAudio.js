// Synthesised car audio (WebAudio, no files): engine tone following speed/throttle,
// horn, tyre screech, collision thud. The AudioContext is only created after the first
// click/keypress (browser autoplay rule); before that every call is a no-op.

export function createCarAudio() {
  let ctx = null, master = null, listener = null;
  let engine = null, horn = null, screech = null;
  let muted = false, volume = 0.8;
  const level = () => (muted ? 0 : 0.55 * volume);

  function noiseBuffer(sec) {
    const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate);
    const d = b.getChannelData(0);
    let s = 1234567;
    for (let i = 0; i < d.length; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x7fffffff) * 2 - 1; }
    return b;
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = level();
    master.connect(ctx.destination);

    // Engine: detuned saw + square an octave down, through a lowpass, into a gain.
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'square';
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 3;
    const g = ctx.createGain(); g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.45;
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(master);
    o1.start(); o2.start();
    engine = { o1, o2, lp, g };

    // Horn: two square tones (a classic dual-note horn).
    const h1 = ctx.createOscillator(), h2 = ctx.createOscillator();
    h1.type = h2.type = 'square'; h1.frequency.value = 392; h2.frequency.value = 494;
    const hb = ctx.createBiquadFilter(); hb.type = 'bandpass'; hb.frequency.value = 900; hb.Q.value = 0.8;
    const hg = ctx.createGain(); hg.gain.value = 0;
    h1.connect(hb); h2.connect(hb); hb.connect(hg); hg.connect(master);
    h1.start(); h2.start();
    horn = { g: hg };

    // Screech: looped noise through a resonant bandpass.
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(2); src.loop = true;
    const sb = ctx.createBiquadFilter(); sb.type = 'bandpass'; sb.frequency.value = 2100; sb.Q.value = 6;
    const sg = ctx.createGain(); sg.gain.value = 0;
    src.connect(sb); sb.connect(sg); sg.connect(master); src.start();
    screech = { g: sg, f: sb };
  }

  const unlock = () => { init(); ctx?.resume?.(); };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });

  const set = (param, v, tc = 0.05) => param.setTargetAtTime(v, ctx.currentTime, tc);

  return {
    get ready() { return !!ctx; },
    get muted() { return muted; },
    get volume() { return volume; },
    /** Shared output node so other sound modules (ambience) follow the same volume/mute. */
    get master() { return master; },
    get ctx() { return ctx; },
    toggleMute() { muted = !muted; if (master) set(master.gain, level(), 0.05); return muted; },
    setMuted(m) { muted = !!m; if (master) set(master.gain, level(), 0.05); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (master) set(master.gain, level(), 0.05); },
    /** Per frame while a car is driven. speed m/s, throttle 0..1, top m/s. */
    engine(on, speed, throttle, top) {
      if (!ctx) return;
      const s = Math.min(1, Math.abs(speed) / top);
      // Fake gears: pitch climbs, drops at "shift points", climbs again.
      const gear = Math.min(4, Math.floor(s * 5));
      const inGear = s * 5 - gear;
      const rpm = 0.25 + 0.75 * (gear === 0 ? s * 5 : 0.35 + 0.65 * inGear);
      const f = 48 + rpm * 120 + throttle * 18;
      set(engine.o1.frequency, f, 0.04);
      set(engine.o2.frequency, f * 0.5 * 1.006, 0.04);
      set(engine.lp.frequency, 380 + rpm * 900 + throttle * 600, 0.06);
      set(engine.g.gain, on ? (0.11 + throttle * 0.1 + rpm * 0.05) * 0.7 : 0, on ? 0.08 : 0.25); // -30% (untested by ear)
    },
    horn(on) { if (ctx) set(horn.g.gain, on ? 0.16 : 0, 0.015); },
    screech(amount) {
      if (!ctx) return;
      set(screech.g.gain, Math.max(0, amount) * 0.084, 0.06);
      set(screech.f.frequency, 1800 + amount * 900, 0.1);
    },
    /** One-shot short double-toot from an AI car (volume falls off with distance to the listener). */
    honk(pos) {
      if (!ctx) return;
      const d = listener ? Math.hypot(pos.x - listener.x, pos.z - listener.z) : 10;
      const vol = Math.max(0, 0.14 * (1 - d / 70));
      if (vol <= 0.005) return;
      const g = ctx.createGain(); g.gain.value = 0; g.connect(master);
      for (const [f, t0] of [[440, 0], [440, 0.22]]) {
        const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f;
        const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f * 1.26;
        o.connect(g); o2.connect(g);
        o.start(ctx.currentTime + t0); o.stop(ctx.currentTime + t0 + 0.16);
        o2.start(ctx.currentTime + t0); o2.stop(ctx.currentTime + t0 + 0.16);
        g.gain.setValueAtTime(vol, ctx.currentTime + t0); g.gain.setValueAtTime(0, ctx.currentTime + t0 + 0.16);
      }
    },
    setListener(p) { listener = p; },
    /** Police siren (wailing), level 0..1 from distance; created lazily. */
    siren(level) {
      if (!ctx) return;
      if (!this._siren) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 760;
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.45;
        const lg = ctx.createGain(); lg.gain.value = 330; lfo.connect(lg); lg.connect(o.frequency);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
        const g = ctx.createGain(); g.gain.value = 0;
        o.connect(lp); lp.connect(g); g.connect(master); o.start(); lfo.start();
        this._siren = g;
      }
      set(this._siren.gain, Math.max(0, Math.min(1, level)) * 0.07, 0.15);
    },
    /** Crunch: filtered noise burst + low thump, strength 0..1. */
    crash(strength) {
      if (!ctx || strength <= 0.02) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.5);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + strength * 1200; bp.Q.value = 0.8;
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 + 0.32 * strength, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(); src.stop(t + 0.5);
      this.thud(strength);
    },
    /**
     * Gunshot (synth): bright noise crack + low thump + a short lowpassed tail.
     * o = { pitch, body, tail } per weapon; vol 0..1 (distance attenuation by the caller).
     */
    gunshot(o, vol = 1) {
      if (!ctx || vol < 0.01) return;
      if (!this._gunNoise) this._gunNoise = noiseBuffer(0.6);
      const t = ctx.currentTime, p = o.pitch || 1;
      const src = ctx.createBufferSource(); src.buffer = this._gunNoise; src.playbackRate.value = 0.9 + p * 0.2;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400 * p; bp.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + 0.12);
      const o1 = ctx.createOscillator(); o1.type = 'sine';
      o1.frequency.setValueAtTime(140 * p, t); o1.frequency.exponentialRampToValueAtTime(45, t + 0.14);
      const g1 = ctx.createGain(); g1.gain.setValueAtTime(0.6 * (o.body ?? 0.7) * vol, t); g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o1.connect(g1); g1.connect(master); o1.start(t); o1.stop(t + 0.18);
      const tl = o.tail ?? 0.3;
      const s2 = ctx.createBufferSource(); s2.buffer = this._gunNoise;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g2 = ctx.createGain(); g2.gain.setValueAtTime(0.18 * tl * vol, t + 0.02); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.15 + tl);
      s2.connect(lp); lp.connect(g2); g2.connect(master); s2.start(t + 0.02); s2.stop(t + 0.2 + tl);
    },
    /** Mechanical clicks: 'dry' (empty), 'mag' (reload), 'pump' (shotgun rack, two clacks). */
    gunClick(kind = 'dry', vol = 1) {
      if (!ctx) return;
      if (!this._gunNoise) this._gunNoise = noiseBuffer(0.6);
      const hits = kind === 'pump' ? [[0, 2600], [0.16, 2100]] : kind === 'mag' ? [[0, 3200]] : [[0, 4200]];
      for (const [dt, f] of hits) {
        const t = ctx.currentTime + dt;
        const s = ctx.createBufferSource(); s.buffer = this._gunNoise;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 4;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.35 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        s.connect(bp); bp.connect(g); g.connect(master); s.start(t); s.stop(t + 0.06);
      }
    },
    /** Pole / sign snapping: sharp crack. */
    snap() {
      if (!ctx) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.25);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0.3, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      src.connect(hp); hp.connect(g); g.connect(master); src.start(); src.stop(t + 0.25);
    },
    /** Little UI ding (cash, pickups). */
    ding(f = 880) {
      if (!ctx) return;
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(master); o.start(); o.stop(t + 0.4);
    },
    /** A fist through the air. */
    swish() {
      if (!ctx) return; const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.2); const bp = ctx.createBiquadFilter(), t = ctx.currentTime; bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(1700, t + 0.09);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); src.connect(bp); bp.connect(g); g.connect(master); src.start(); src.stop(t + 0.2);
    },
    /** One-shot low thud, strength 0..1. */
    thud(strength) {
      if (!ctx || strength <= 0.05) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.4);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180 + strength * 200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.5 * strength + 0.05, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      src.connect(lp); lp.connect(g); g.connect(master);
      src.start(); src.stop(ctx.currentTime + 0.4);
    },
  };
}
