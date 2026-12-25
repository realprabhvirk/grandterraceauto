// Map icon registry (minimap + full map): one entry per POI type - glyph, colour, legend label and
// label priority (higher wins when two labels collide). The legend is generated from the types
// actually in use. Also shared drawing helpers: icons, labels with collision culling, the route
// (part already driven fades out) and street names along roads.
import { PALETTE } from '../art/palette.js';
export const ICON = {
  mission: { c: '#f0662b', label: 'Mission', pri: 12 },
  wind: { c:PALETTE.road.signBlade,label:'Wind farm',pri:6 },
  power: { c:PALETTE.town.yellow,label:'Power station',pri:6 },
  farm: { c: PALETTE.road.signBlade, label: 'Farm', pri: 6 },
  home: { c: '#d86c3d', label: 'House 62', pri: 10 },
  crew: { c: '#3f8f62', label: 'Crew', pri: 6 },
  police: { c: '#4f7bd8', label: 'Police station', pri: 9 },
  hospital: { c: '#3d8fd1', label: 'Hospital', pri: 9 },
  guns: { c: '#9a4fd0', label: 'Gun shop', pri: 9 },
  store: { c: '#2f9a6a', label: 'Enterable shop', pri: 7 },
  shop: { c: '#5fa84a', label: 'Shops', pri: 4 },
  food: { c: '#e0703a', label: 'Food & drink (enter)', pri: 6 },
  chemist: { c: '#3fbf8a', label: 'Chemist (enter)', pri: 6 },
  clothes: { c: '#c05a9a', label: 'Clothes / barber (enter)', pri: 6 },
  petrol: { c: '#c4473a', label: 'Petrol station', pri: 6 },
  park: { c: '#7fbf6a', label: 'Parks', pri: 5 },
  landmark: { c: '#e2a83a', label: 'Landmarks', pri: 6 },
  beach: { c: '#3fa8d0', label: 'Beach', pri: 7 },
  school: { c: '#e08a30', label: 'School', pri: 7 },
  industry: { c: '#9a8a78', label: 'Industrial', pri: 6 },
  camera: { c: '#e2c22a', label: 'Speed camera', pri: 3, fullOnly: true, noLabel: true },
  radar: { c: '#4f7bd8', label: 'Radar cop', pri: 3, fullOnly: true, noLabel: true },
  airport: { c: '#2f6fc0', label: 'Airport', pri: 9 },
  lake: { c: '#3f8fb0', label: 'Lakes', pri: 4 },
  boat: { c: '#2a6f98', label: 'Boats', pri: 6 },
  hotel: { c: '#c0622a', label: 'Hotel, villas', pri: 7 },
  valet: { c: '#b8862a', label: 'Valet: your car', pri: 8 },
  train: { c: '#8a6a1a', label: 'Metro', pri: 5 },
  army: { c: '#5c6340', label: 'Army base', pri: 8 },
  race: { c: '#1b1d22', label: 'Street race', pri: 6, noLabel: true }, rival: { c: '#c8322a', label: 'Rival', pri: 2, noLabel: true },
  club: { c: '#a8246b', label: 'Nightclub', pri: 7 },
  bank: { c: '#1f2d44', label: 'Bank', pri: 6 },
  cash: { c: '#1f5a34', label: 'Cash van', pri: 8, noLabel: true },
  mycar: { c: '#1f7a4a', label: 'Your car', pri: 11 },
  sale: { c: '#8a6a1a', label: 'Business for sale', pri: 3, noLabel: true }, owned: { c: '#1f7a4a', label: 'Your business', pri: 7 },
  event: { c: '#c8322a', label: 'Something is happening', pri: 11 },
  spray: { c: '#2f9a6a', label: 'Respray (repairs, loses the police)', pri: 8 },
  stunt: { c: '#c8322a', label: 'Stunt jump', pri: 3, noLabel: true },
  ramp: { c: '#3a8a4a', label: 'Highway on/off ramp', pri: 5 },
};
/** Draw order: low priority first, the gun shop last (on top). */
export const sortPlaces = (places) => [...places].sort((a, b) => (a.kind === 'guns') - (b.kind === 'guns') || (ICON[a.kind]?.pri || 0) - (ICON[b.kind]?.pri || 0));

// One drawing per kind of place on a 24 x 24 grid, white on the colour of the kind.
export const GLYPH = {
  home: 'M12 3L2 12h3v8h5v-6h4v6h5v-8h3z', crew: 'M12 3L2 12h3v8h5v-6h4v6h5v-8h3z', police: 'M12 2l8 3v6c0 5-3.4 9-8 11-4.600-2-8-6-8-11V5zM12 7l-1.300 3H7.500l2.600 2-1 3.200 2.900-2 2.900 2-1-3.200 2.600-2h-3.200z', hospital: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', chemist: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
  guns: 'M2 7h18l2 2v3h-9l-1 3H9l-2 6H3l2-9H2z', store: 'M4 8h16l-1 13H5zM8 8a4 4 0 0 1 8 0h-2a2 2 0 0 0-4 0z', shop: 'M3 4h18l1 6h-2v10H4V10H2zM7 12v5h4v-5zM13 12v8h4v-8z', food: 'M5 2h2v6h1V2h2v6h1V2h2v7a3 3 0 0 1-2.500 3V22h-3V12A3 3 0 0 1 5 9zM16 2c3 1 4 5 3 11h-1v9h-2z',
  clothes: 'M8 3l4 2 4-2 6 4-3 5-2-1v10H7V11l-2 1-3-5z', petrol: 'M4 3h10v9h2a2 2 0 0 1 2 2v3h1V9l-3-3 1.500-1.500L21 8v9a2.500 2.500 0 0 1-5 0v-3h-2v7H4zM6 5v5h6V5z', park: 'M12 2l6 8h-3l4 6h-6v6h-2v-6H5l4-6H6z', landmark: 'M12 2l10 5v2H2V7zM4 10h3v8H4zM10.500 10h3v8h-3zM17 10h3v8h-3zM2 19h20v3H2z',
  hotel: 'M2 5h2.500v7H11V8h7a4 4 0 0 1 4 4v8h-2.500v-3.500h-15V20H2zM7.700 7a2 2 0 1 0 .01 0z',
  valet: 'M5 5h14l2.500 6v8h-3.500v-2H6v2H2.500v-8zM6.500 7L5 11h14l-1.500-4zM6 12.500a1.300 1.300 0 1 0 .01 0zM18 12.500a1.300 1.300 0 1 0 .01 0z', train: 'M7 2h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3l2 4h-2.500l-1-2h-7l-1 2H5l2-4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3zM6.500 5v5h11V5zM8 12.500a1.500 1.500 0 1 0 .01 0zM16 12.500a1.500 1.500 0 1 0 .01 0z',
  beach: 'M13 3a9 9 0 0 1 8 8l-7.500-2L18 21h-2.500L11 8.500 4 7a9 9 0 0 1 9-4zM2 21h20v1.500H2z', lake: 'M2 8q2.500-3 5 0t5 0 5 0 5 0v3q-2.500 3-5 0t-5 0-5 0-5 0zM2 15q2.500-3 5 0t5 0 5 0 5 0v3q-2.500 3-5 0t-5 0-5 0-5 0z', school: 'M12 4L1 9l11 5 8-3.600V17h2V9zM5 13v4c4 3.500 10 3.500 14 0v-4l-7 3.200z', industry: 'M2 21V9l6 4V9l6 4V3h6v18zM5 15v3h3v-3zM11 15v3h3v-3z',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 9.500a4 4 0 1 0 .01 0z', radar: 'M12 3a9 9 0 0 1 9 9h-3a6 6 0 0 0-6-6zM12 8a4 4 0 0 1 4 4h-4zM9 13l3 3-4 6H4z', airport: 'M12 2c1.200 0 2 1.500 2 4v3.500l8 5V17l-8-2.500v4l2.500 2V22L12 21l-4.500 1v-1.500l2.500-2v-4L2 17v-2.500l8-5V6c0-2.500.8-4 2-4z', boat: 'M11 2h2v3h5v5l3 1.500-3 7.500q-1.500 1.500-3 0t-3 0-3 0-3 0L3 11.500 6 10V5h5zM8 7v2.300l4-1.300 4 1.300V7z',
  army: 'M12 2l2.600 6.800 7.300.3-5.700 4.600 2 7L12 16.700 5.800 20.700l2-7L2 9.100l7.400-.3z', power: 'M13 1L4 14h6l-1 9 10-14h-7z', wind: 'M11 11.500L10 23h4l-1-11.500zM12 9.500L11 1h2zM13 11l8 4-1 1.700-7.500-4.500zM11 11l-8 4 1 1.700 7.500-4.500z', farm: 'M12 22V9M11 22h2V13q5 0 6-5-5 0-6 4V8q3-2 0-6-3 4 0 6v4q-1-4-6-4 1 5 5 5z', ramp: 'M9 22V12L4 7V2h3v4l5 5 5-5V2h3v5l-5 5v10z',
  race: 'M4 3h2v18H4zM7 4h4v3H7zM15 4h4v3h-4zM11 7h4v3h-4zM7 10h4v3H7zM15 10h4v3h-4z', rival: 'M12 6a6 6 0 1 0 .01 0z',
  club: 'M9 3l11-2v13.500a3.500 3 0 1 1-2-2.700V6l-7 1.300v10.200a3.500 3 0 1 1-2-2.700z',
  bank: 'M12 2L2 7.500V9h20V7.500zM4 10.500h3v7H4zM10.500 10.500h3v7h-3zM17 10.500h3v7h-3zM2 19h20v3H2z',
  cash: 'M11 2h2v2.200c2.300.3 4 1.700 4.200 3.800h-2.600c-.2-1-1.100-1.700-2.600-1.700-1.600 0-2.500.7-2.500 1.700 0 1.100 1 1.500 3 2 2.700.6 5 1.500 5 4.300 0 2.300-1.800 3.900-4.500 4.200V21h-2v-2.500c-2.700-.3-4.500-1.900-4.600-4.300h2.600c.2 1.300 1.300 2.100 3 2.100s2.800-.7 2.800-1.900c0-1.200-1.100-1.600-3.200-2.100-2.500-.6-4.700-1.500-4.700-4.200 0-2.100 1.700-3.600 4.100-3.900z',
  mycar: 'M5 11l1.600-4.600C6.900 5.500 7.700 5 8.600 5h6.800c.9 0 1.700.500 2 1.400L19 11c1.100.2 2 1.100 2 2.200V18h-2v2h-3v-2H8v2H5v-2H3v-4.800C3 12.100 3.900 11.200 5 11zM7.200 11h9.600l-1.200-3.600H8.400z',
  sale: 'M4 3h2v18H4zM7 5h13v9H7zM9.500 7.500v4h8v-4z', owned: 'M4 3h2v18H4zM7 5h13v9H7zM9 9.500l2.500 2.500 5.500-5-1.200-1.300-4.300 3.900-1.300-1.300z',
  event: 'M10 2h4l-.8 13h-2.400zM12 17.500a2.200 2.200 0 1 0 .01 0z',
  spray: 'M8 9h7v13H8zM9 5h5v3H9zM10.500 2h2v2h-2zM16 3l5-1v1.500l-5 1zM16 6l5 .5V8l-5-.5zM16 9l4.500 2-.6 1.400L16 10.600z',
  stunt: 'M2 20L16 11v9zM17.500 4a2.800 2.800 0 1 0 .01 0zM4 11l7-5 1.200 1.700-7 5z',
  mission: 'M10 2h4l-.8 13h-2.400zM12 17.500a2.200 2.200 0 1 0 .01 0z', garage: 'M12 3l10 6v12h-3v-9H5v9H2V9zM7 14h10v2H7zM7 18h10v2H7z',
};
const paths = {};
export function drawIcon(g, kind, x, y, r = 8) {
  const I = ICON[kind] || { c: '#59606a' }, k = r * 2.2, q = Math.round(k / 2); g.fillStyle = '#0b0c0e'; g.fillRect(Math.round(x) - q - 1.5, Math.round(y) - q - 1.5, q * 2 + 3, q * 2 + 3); g.fillStyle = I.c; g.fillRect(Math.round(x) - q, Math.round(y) - q, q * 2, q * 2);
  const p = GLYPH[kind]; if (!p) return; paths[kind] ??= new Path2D(p); g.save(); g.translate(Math.round(x) - q * 0.8, Math.round(y) - q * 0.8); g.scale(q * 1.6 / 24, q * 1.6 / 24); g.fillStyle = kind === 'camera' ? '#0b0c0e' : '#fffaf0'; g.fill(paths[kind], 'evenodd'); g.restore();
}

/** Text with a dark halo. */
export function haloText(g, text, x, y, color = '#f6eedf', font = '700 14px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif') {
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 3.5; g.strokeStyle = 'rgba(20,17,15,.85)'; g.lineJoin = 'round';
  g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
}

/**
 * Labels for markers with collision culling: markers = [{ kind, label, x, y }] in screen space.
 * Returns the labels drawn ([{ label, kind, rect }]).
 */
export function drawLabels(g, markers) {
  const placed = [], out = [];
  g.font = '700 14px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif';
  const order = [...markers].filter((m) => m.label && !ICON[m.kind]?.noLabel).sort((a, b) => (ICON[b.kind]?.pri || 0) - (ICON[a.kind]?.pri || 0));
  for (const m of order) {
    const w = g.measureText(m.label).width + 6, h = 15, r = { x0: m.x - w / 2, x1: m.x + w / 2, y0: m.y + 10, y1: m.y + 10 + h };
    if (placed.some((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 < p.y1 && r.y1 > p.y0)) { m.labelHidden = true; continue; }
    placed.push(r); m.labelHidden = false;
    haloText(g, m.label, m.x, m.y + 17, m.kind === 'guns' ? '#e6d2ff' : '#f6eedf');
    out.push({ label: m.label, kind: m.kind, rect: r });
  }
  return out;
}

/** Route polyline: the part already driven (behind nav.progress) fades out over nav.FADE metres. */
export function drawRoute(g, route, nav, toScreen, width = 3) {
  const cum = nav?.cum || [], prog = nav?.progress || 0, fade = nav?.FADE || 60;
  g.lineJoin = g.lineCap = 'round'; g.lineWidth = width;
  for (let i = 0; i + 1 < route.length; i++) {
    const sEnd = cum[i + 1] ?? Infinity;
    const a = sEnd >= prog ? 1 : Math.max(0, 1 - (prog - sEnd) / fade);
    if (a <= 0.01) continue;
    const [x0, y0] = toScreen(route[i].x, route[i].z), [x1, y1] = toScreen(route[i + 1].x, route[i + 1].z);
    g.strokeStyle = `rgba(255,207,74,${a.toFixed(2)})`;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }
}

/**
 * Street names along roads (rotated to follow the road, haloed). major: only arterials / highway /
 * the main road. Picks the sample nearest the screen centre-ish for each road; skips collisions.
 */
export function drawStreetNames(g, roads, toScreen, { major = false, w, h, scale = 1, placed = [] } = {}) {
  const drawn = [];
  g.font = '700 13px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif';
  for (const r of roads) {
    const isMajor = r.highway || r.arterial || r.main || r.linkRoad;
    if (major && !isMajor) continue;
    if (!isMajor && scale < 0.9) continue;      // minor streets appear as you zoom in
    const S = r.samples, name = r.street || r.name;
    if (!S?.length || !name) continue;
    // Candidate: middle sample that is on screen.
    let best = null;
    for (let k = Math.floor(S.length * 0.25); k < S.length * 0.75; k += Math.max(1, Math.floor(S.length / 12))) {
      const [x, y] = toScreen(S[k].x, S[k].z);
      if (x < 30 || y < 20 || x > w - 30 || y > h - 20) continue;
      best = { k, x, y }; break;
    }
    if (!best) continue;
    const s = S[best.k];
    let ang = Math.atan2(s.tz, s.tx);
    if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
    const tw = g.measureText(name).width, R = { x0: best.x - tw / 2 - 4, x1: best.x + tw / 2 + 4, y0: best.y - 9, y1: best.y + 9 };
    if (placed.some((p) => R.x0 < p.x1 && R.x1 > p.x0 && R.y0 < p.y1 && R.y1 > p.y0)) continue;
    placed.push(R);
    g.save(); g.translate(best.x, best.y); g.rotate(ang);
    haloText(g, name, 0, 0, isMajor ? '#ffffff' : '#e8e0cc', isMajor ? '700 14px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif' : '600 12px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif');
    g.restore();
    drawn.push(name);
  }
  return drawn;
}

/** Legend HTML for the icon types in use. */
export function legendHTML(kinds = Object.keys(ICON)) {
  return kinds.filter((k) => ICON[k]).map((k) => `<div data-kind="${k}" style="display:flex;align-items:center;gap:10px;min-height:25px"><svg width="20" height="20" viewBox="-3.500 -3.500 31 31" style="background:${ICON[k].c};flex:none"><path d="${GLYPH[k] || ''}" fill="${k === 'camera' ? '#0b0c0e' : '#fffaf0'}" fill-rule="evenodd"/></svg><span>${ICON[k].label}</span></div>`).join('');
}
