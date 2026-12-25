// Cash: Harmz starts with $678 in the bank (tests and photographs, ?cam=..., with $10,000), persisted in localStorage ('gta-save'). Never below 0.
const KEY = 'gta-save';

export function createWallet() {
  const start = new URLSearchParams(location.search).has('cam') ? 10000 : 678; let cash = start;
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Number.isFinite(s.cash)) cash = s.cash === 10000 && !s.v ? start : s.cash; /* never spent any of the old $10,000 */ } catch { /* defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ cash, v: 2 })); } catch { /* ignore */ } };
  const listeners = [];
  return {
    get cash() { return cash; },
    add(n) { cash = Math.max(0, Math.round(cash + n)); save(); listeners.forEach((f) => f(cash, n)); },
    set(n) { cash = Math.max(0, Math.round(n)); save(); listeners.forEach((f) => f(cash, 0)); },
    onChange(f) { listeners.push(f); },
  };
}
