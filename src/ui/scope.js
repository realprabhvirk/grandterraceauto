// What you see through a rifle scope: a dark tube, a fine cross with range marks, and how far it is zoomed in.
export function createScope() {
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:8;pointer-events:none;display:none'; el.setAttribute('aria-hidden', 'true');
  const marks = [1, 2, 3, 4].map((k) => { const d = k * 42, l = k % 2 ? 7 : 12; return `<path d="M${500 - l} ${500 + d}h${l * 2}M${500 + d} ${500 - l}v${l * 2}M${500 - d} ${500 - l}v${l * 2}"/>`; }).join('');
  el.innerHTML = `<div style="position:absolute;inset:0;background:radial-gradient(circle at center, rgba(4,5,6,0) 0 40.5vh, rgba(4,5,6,.55) 43.5vh, #050607 45.5vh)"></div>
    <svg viewBox="0 0 1000 1000" style="position:absolute;left:50%;top:50%;height:100vh;width:100vh;transform:translate(-50%,-50%)"><circle cx="500" cy="500" r="446" fill="none" stroke="#0b0c0e" stroke-width="10"/><g stroke="#0b0c0e" fill="none"><g stroke-width="1.6"><path d="M500 260V488M500 512V740M260 500H488M512 500H740"/>${marks}</g><g stroke-width="7"><path d="M60 500H260M740 500H940M500 740V940"/></g></g><circle cx="500" cy="500" r="2.6" fill="#e0412f"/><text data-z x="560" y="870" text-anchor="start" font-family="Bahnschrift, Arial Narrow, sans-serif" font-size="26" font-weight="600" fill="#0b0c0e"></text></svg>`;
  document.body.appendChild(el); const z = el.querySelector('[data-z]'); let shown = '';
  return { el, get on() { return el.style.display !== 'none'; }, show(on) { el.style.display = on ? 'block' : 'none'; document.body.classList.toggle('gta-scope', on); }, update(fov) { const t = `${(60 / fov).toFixed(1)}x`; if (t !== shown) { shown = t; z.textContent = t; } } };
}
