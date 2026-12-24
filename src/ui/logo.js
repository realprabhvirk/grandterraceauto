// The title "Grand Terrace Auto": our own lettering, drawn here as shapes (fat rounded letters, thin slits, ink outline), so it needs no font.
// Each letter is one or more outlines of [x, y, corner radius] on a 100-high grid; the second outline of a letter is its counter.
const L = {
  G: [[[0, 0, 24], [64, 0, 9], [64, 31, 4], [36, 31, 2], [36, 22, 3], [29, 22, 3], [29, 78, 3], [36, 78, 3], [36, 60, 2], [32, 60, 2], [32, 43, 3], [65, 43, 4], [65, 100, 18], [0, 100, 24]]],
  R: [[[-6, 0, 5], [64, 0, 23], [64, 53, 14], [57, 57, 3], [68, 100, 5], [39, 100, 5], [32, 66, 2], [29, 66, 2], [29, 100, 5], [0, 100, 5], [0, 22, 4], [-6, 18, 4]], [[29, 22, 2], [36, 22, 3], [36, 44, 3], [29, 44, 2]]],
  A: [[[-6, 0, 5], [65, 0, 25], [65, 100, 5], [37, 100, 5], [37, 73, 2], [29, 73, 2], [29, 100, 5], [0, 100, 5], [0, 22, 4], [-6, 18, 4]], [[29, 22, 2], [37, 22, 3], [37, 53, 2], [29, 53, 2]]],
  N: [[[-6, 0, 5], [65, 0, 25], [65, 100, 5], [36, 100, 5], [36, 22, 3], [29, 22, 2], [29, 100, 5], [0, 100, 5], [0, 22, 4], [-6, 18, 4]]],
  D: [[[-6, 0, 5], [65, 0, 26], [65, 100, 26], [0, 100, 5], [0, 22, 4], [-6, 18, 4]], [[29, 22, 2], [36, 22, 3], [36, 78, 3], [29, 78, 2]]],
  T: [[[0, 0, 7], [66, 0, 7], [66, 24, 4], [48, 24, 3], [48, 100, 5], [19, 100, 5], [19, 24, 3], [6, 24, 3], [6, 33, 4], [0, 33, 4]]],
  E: [[[0, 0, 20], [59, 0, 6], [59, 23, 4], [29, 23, 2], [29, 38, 2], [54, 38, 4], [54, 59, 4], [29, 59, 2], [29, 77, 2], [60, 77, 4], [60, 100, 6], [0, 100, 20]]],
  C: [[[0, 0, 24], [62, 0, 12], [62, 37, 4], [36, 37, 2], [36, 22, 3], [29, 22, 3], [29, 78, 3], [36, 78, 3], [36, 62, 2], [62, 62, 4], [62, 100, 18], [0, 100, 24]]],
  U: [[[0, 0, 5], [29, 0, 5], [29, 78, 3], [36, 78, 3], [36, 0, 5], [65, 0, 5], [65, 100, 25], [0, 100, 25]]],
  O: [[[0, 0, 26], [65, 0, 26], [65, 100, 26], [0, 100, 26]], [[29, 22, 3], [36, 22, 3], [36, 78, 3], [29, 78, 3]]],
};
const W = { G: 65, R: 66, A: 65, N: 65, D: 65, T: 66, E: 60, C: 62, U: 65, O: 65 }, GAP = 5.5, f = (n) => +n.toFixed(2);
function outline(pts, x, y, k) {
  let d = ''; pts.forEach(([px, py, r], i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], at = (q) => { const dx = q[0] - px, dy = q[1] - py, l = Math.hypot(dx, dy), m = Math.min(r, l / 2) / l; return `${f(x + (px + dx * m) * k)} ${f(y + (py + dy * m) * k)}`; }; d += `${i ? 'L' : 'M'}${at(a)}Q${f(x + px * k)} ${f(y + py * k)} ${at(b)}`; }); return `${d}Z`;
}
/** The logo as an <svg>; every line is as wide as the block. */
export function logoSvg() {
  const width = 480, lines = ['GRAND', 'TERRACE', 'AUTO'], paths = []; let y = 0;
  for (const word of lines) { const w = [...word].reduce((s, c) => s + W[c], 0) + GAP * (word.length - 1), k = width / w; let x = 0; paths.push([...word].map((c) => { const d = L[c].map((o) => outline(o, x, y, k)).join(''); x += (W[c] + GAP) * k; return d; }).join('')); y += 100 * k + 13; }
  const h = f(y - 13), d = paths.join('');
  return `<svg viewBox="-20 -14 ${width + 40} ${h + 34}" role="img" aria-label="Grand Terrace Auto"><defs><linearGradient id="lgA" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="60" y2="${h}"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#ffe9c8"/><stop offset="1" stop-color="#ffbd7a"/></linearGradient><filter id="lgB" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="62" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.7"/></filter></defs><g filter="url(#lgB)" stroke-linejoin="round" fill-rule="evenodd"><path d="${d}" transform="translate(5 9)" fill="#120a14" stroke="#120a14" stroke-width="22"/><path d="${d}" fill="#120a14" stroke="#120a14" stroke-width="20"/><path d="${d}" fill="url(#lgA)"/></g></svg>`;
}
