// Character voices: one recording per line (public/voices, made by tools/voices/make.mjs). Quiet if a line has none; the subtitle still shows.
export const voiceKey = (who, text) => `${who}|${text}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 72);
export function createVoice({ audio, harmz = () => true }) {
  let list = null; const buffers = new Map(), st = { played: 0, last: null, src: null, until: 0 };
  fetch('/voices/manifest.json').then((r) => r.json()).then((m) => { list = m; }).catch(() => { list = {}; });
  async function load(k) { if (buffers.has(k)) return buffers.get(k); const p = fetch(`/voices/${list[k][0]}`).then((r) => r.arrayBuffer()).then((b) => audio.ctx.decodeAudioData(b)).catch(() => null); buffers.set(k, p); return p; }
  const api = {
    st, has: (who, text) => !!list?.[voiceKey(who, text)], seconds: (who, text) => list?.[voiceKey(who, text)]?.[1] ?? null, get speaking() { return performance.now() < st.until; },
    /** Speak a line. Returns its length in seconds, or null when there is no recording. */
    play(who, text) {
      const k = voiceKey(who, text), e = list?.[k]; if (!e || (who === 'Harmz' && !harmz())) return null; st.played++; st.last = k; st.until = performance.now() + e[1] * 1000; api.stop(true); if (!audio.ctx || !audio.master) return e[1]; const id = (st.id = {});
      load(k).then((b) => { if (!b || st.id !== id) return; const s = audio.ctx.createBufferSource(), g = audio.ctx.createGain(); s.buffer = b; g.gain.value = 1.9; s.connect(g); g.connect(audio.master); s.start(); st.src = s; }); return e[1];
    },
    /** Somebody in the street: a second channel, so it never cuts a line of the story off. gain 0..1 by distance, pan -1 (left) .. 1. */
    around(who, text, gain, pan = 0) {
      const k = voiceKey(who, text), e = list?.[k]; if (!e) return null; st.street = k; if (!audio.ctx || !audio.master) return e[1];
      load(k).then((b) => { if (!b) return; const c = audio.ctx, s = c.createBufferSource(), g = c.createGain(), n = c.createStereoPanner(); s.buffer = b; g.gain.value = 1.7 * gain; n.pan.value = pan; s.connect(g); g.connect(n); n.connect(audio.master); s.start(); }); return e[1];
    },
    stop(next = false) { st.id = null; try { st.src?.stop(); } catch { /* already over */ } st.src = null; if (!next) st.until = 0; },
  };
  return api;
}
