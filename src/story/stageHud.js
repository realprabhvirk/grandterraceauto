// What the story puts on screen: the current objective and clock, subtitles, and the big banner when something is finished.
import { UI, injectStyles, esc } from '../ui/uiStyle.js';
import { lettering } from '../ui/logo.js';
export function createStageHud({ audio }) {
  injectStyles(); const mk = (css, cls = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = `position:fixed;pointer-events:none;z-index:11;${css}`; document.body.appendChild(e); return e; };
  const task = mk(`left:50%;bottom:34px;transform:translateX(-50%);max-width:min(720px,calc(100vw - 620px));min-width:260px;text-align:center;font:600 18px/1.35 ${UI.body}`, 'gta-out gta-hud'), time = mk('right:18px;top:176px;text-align:right;font-size:38px;line-height:1', 'gta-d gta-out gta-hud'), say = mk(`left:50%;bottom:92px;transform:translateX(-50%);max-width:min(760px,calc(100vw - 80px));text-align:center;font:600 20px/1.4 ${UI.body};z-index:14`, 'gta-out');
  const band = mk('left:0;right:0;top:32%;height:148px;display:none;z-index:15;background:rgba(8,9,11,.86);border-top:5px solid var(--c);border-bottom:5px solid var(--c);text-align:center;overflow:hidden'); let sayT = 0, bandT = 0; const lines = [], bands = [];
  const chord = (up) => { const c = audio.ctx, m = audio.master; if (!c || !m) return; (up ? [220, 277.200, 329.600, 440, 554.400] : [220, 207.700, 174.600]).forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + i * 0.09; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8); o.connect(g); g.connect(m); o.start(t); o.stop(t + 1.9); }); };
  return {
    clear() { bands.length = 0; bandT = 0; band.style.display = 'none'; lines.length = 0; sayT = 0; say.textContent = ''; this.voice?.stop(); }, voice: null, onSpeak: null,
    objective(t) { const h = t ? t.replace(/\*(.+?)\*/g, `<span style="color:${UI.gold}">$1</span>`) : ''; if (task.dataset.t !== h) { task.dataset.t = h; task.innerHTML = h; } }, clock(s, warn) { const t = s == null ? '' : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; if (time.textContent !== t) { time.textContent = t; time.style.color = warn ? UI.bad : UI.paper; } },
    say(who, text, sec = 2.2 + text.length * 0.045) { lines.push({ who, text, sec }); }, hush() { lines.length = 0; sayT = 0; say.textContent = ''; this.voice?.stop(); }, get talking() { return sayT > 0 || lines.length > 0; },
    banner(title, sub, { color = UI.gold, sec = 4.2, good = true } = {}) { bands.push({ title, sub, color, sec, good }); }, get bannerUp() { return bandT > 0; }, last: null,
    update(dt) {
      if (sayT > 0) { sayT -= dt; if (sayT <= 0) say.textContent = ''; } if (sayT <= 0 && lines.length) { const l = lines.shift(); const d = this.voice?.play(l.who, l.text); sayT = d ? d + 0.3 : l.sec; this.onSpeak?.(l.who, d ?? l.sec * 0.7); say.innerHTML = `${l.who ? `<span style="color:${UI.gold}">${esc(l.who)}</span>&ensp;` : ''}${esc(l.text)}`; }
      if (bandT > 0) { bandT -= dt; if (bandT <= 0) band.style.display = 'none'; } else if (bands.length) { const b = bands.shift(); this.last = b.title; bandT = b.sec; band.style.setProperty('--c', b.color); band.style.display = 'block'; band.innerHTML = `<div class="gta-d" style="font-size:78px;line-height:96px;color:${b.color};animation:bandin .35s cubic-bezier(.2,.8,.2,1)">${lettering(b.title, { color: b.color, height: 92 }) || esc(b.title)}</div><div style="font:600 20px ${UI.body};color:${UI.paper}">${esc(b.sub || '')}</div><style>@keyframes bandin{from{letter-spacing:.35em;opacity:0}}</style>`; chord(b.good); }
    },
  };
}
