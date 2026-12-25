// Prabh, Linky and Haider when they are with Harmz: they come when called, keep up on foot, take the free seats of whatever he drives, and
// go home again. Where they live and work, what they wear, and how the others in the story talk about them.
import * as THREE from 'three';
import { CREW, FOLLOW as C, SEATS, ABOUT, LINES } from './crewConfig.js';
import { HOMES } from '../districts/southside.js';
import { carLocalToWorld } from '../vehicles/exitSpot.js';
import { HIP_HEIGHT } from '../player/character.js';
import { portrait } from '../ui/portraits.js';
import { esc } from '../ui/uiStyle.js';

const IDS = ['prabh', 'linky', 'haider'], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Haider and his aunt: the lower flats in the Hoodlands. */
export const FLAT = { x: 322.6, z: 100.8, yaw: Math.PI / 2, aunty: { x: 322.2, z: 95.4, yaw: Math.PI / 2 } };
export const AUNTY = { skin: '#cfa07c', skinShade: '#cfa07c', hair: '#3a3634', hairStyle: 'bun', eyes: '#2b2420', build: 'f', top: 'dress', shirt: '#6a2f4a', shirtTrim: '#d8b45a', shorts: '#6a2f4a', legs: '#cfa07c', belt: '#3a2028', socks: '#2b2420', shoes: '#4a2f24', soles: '#2b1d16' };

export function createCrew({ world, controls, physics, fighters, story, camera, audio, hud, combat, vehicles, wanted }) {
  const { save, clock, phone, stage, people, missions } = story, d = save.get('crew', { joined: {}, out: {}, trust: 0, wear: 0, day: 0 }), P = controls.player, input = controls.input, shop = world.town?.shops.find((s) => s.id === 'shop-diner') || null;
  const st = { on: {}, busy: {}, summoned: 0 }, M = {}, v = new THREE.Vector3(), cam = new THREE.Vector3(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), later = story.later;
  const counter = shop ? (() => { const p = shop.F.toW(2.55, -12 + 3.0 - 1.0); return { x: p.x, z: p.z, y: shop.F.y + 0.05, yaw: shop.F.rot }; })() : null, atWork = () => clock.hour >= 7 && clock.hour < 20.5;
  const wardrobe = () => CREW.prabh.wardrobe[d.wear % CREW.prabh.wardrobe.length];
  /** Where somebody is when nobody needs them. */
  function home(id) {
    if (id === 'prabh') { if (counter && atWork()) return { ...counter, action: null, work: true }; const h = HOMES.prabh; return { x: h.stand.x, z: h.stand.z, yaw: h.yaw, action: 'phone' }; }
    if (id === 'linky') { const h = HOMES.linky; return { x: h.stand.x, z: h.stand.z, yaw: h.yaw, action: 'phone' }; } return { x: FLAT.x, z: FLAT.z, yaw: FLAT.yaw, action: 'maintenance' };
  }
  for (const id of IDS) {
    const c = CREW[id], h = home(id), f = fighters.add({ id, team: 'crew', name: c.name, look: c.look, x: h.x, z: h.z, y: h.y ?? null, yaw: h.yaw, hp: c.hp, gun: c.weapon, aim: c.aim, fist: c.fist, action: h.action }); f.fixedY = h.y ?? null; f.calm = true; f.member = id; f.home = true; M[id] = f; f.away = true;
    controls.interact.register({ id: `crew-${id}`, key: 'E', range: 2.7, position: () => f.pos, enabled: () => d.joined[id] && !d.out[id] && f.home && !f.away && f.state === 'on' && !api.talk?.(id, true) && controls.mode === 'walk', label: () => `Press E to talk to ${c.name}`, action: () => { f.face = Math.atan2(P.position.x - f.pos.x, P.position.z - f.pos.z); say(id, 'hello'); } });
  }
  const say = (id, what) => stage.say(CREW[id].name, LINES[what][id]);
  const dress = (f, look, key) => { if (f.worn === key) return; f.worn = key; f.ch.setOutfit(look); };
  const together = () => IDS.filter((id) => st.on[id]);

  /** A free place near Harmz that he is not looking at. */
  function hidden(r0 = 9, r1 = 16) {
    const p = P.position; camera.getWorldDirection(cam); const back = Math.atan2(-cam.x, -cam.z);
    for (let k = 0; k < 22; k++) { const a = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.17, r = r0 + ((k * 7) % 10) / 10 * (r1 - r0), x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = fighters.ground(x, z, p.y); if (Math.abs(y - p.y) > 2.5 || (physics.waterAt?.(x, z) ?? -1e9) > y || !fighters.clear({ x, y, z }, p, 0.9)) continue; return { x, y, z }; } return null;
  }
  function put(f, q, yaw = null) { f.away = false; f.fixedY = null; f.pos.set(q.x, q.y ?? physics.groundAt(q.x, q.z), q.z); if (yaw != null) f.yaw = yaw; f.ch.root.position.copy(f.pos); f.speed = 0; f.goal = null; f.stuckT = 0; f.off = 0; }
  /** Bring somebody along. at = put them there straight away (jobs); otherwise they walk up from round the corner. */
  function join(id, { at = null, quiet = false } = {}) {
    const f = M[id]; if (d.out[id]) return false; d.joined[id] = 1; if (st.on[id] && !at) return true; st.on[id] = true; f.home = false; f.calm = false; f.hold = false; f.face = null; f.action = null; f.fixedY = null; if (f.car) out(f); if (f.state === 'down') fighters.rise(f); f.hp = f.max; dress(f, id === 'prabh' ? wardrobe() : CREW[id].look, id === 'prabh' ? `w${d.wear}` : 'own');
    if (at) put(f, at, at.yaw); else if (f.away || flat(f.pos, P.position) > 30) { const q = hidden(C.arrive[0], C.arrive[1]) || hidden(); if (q) put(f, q); else { f.away = true; f.comeT = 1.5; } } if (!quiet) say(id, 'come'); save.touch(); st.summoned++; return true;
  }
  function leave(id, { quiet = false } = {}) { const f = M[id]; if (!st.on[id]) return; st.on[id] = false; if (f.car) out(f); f.target = null; f.calm = true; if (!quiet) say(id, 'home'); f.goT = 9; const a = Math.atan2(f.pos.x - P.position.x, f.pos.z - P.position.z); f.goal = { x: f.pos.x + Math.sin(a) * 45, z: f.pos.z + Math.cos(a) * 45, v: 2.2 }; }
  function goHome(f) { const h = home(f.member); f.home = true; f.goT = 0; f.goal = null; f.calm = true; f.target = null; f.aimT = 0; f.hold = false; put(f, h, h.yaw); f.fixedY = h.y ?? null; f.face = h.yaw; f.action = h.action; if (f.member === 'prabh') dress(f, h.work ? CREW.prabh.work : wardrobe(), h.work ? 'work' : `w${d.wear}`); f.where = !!h.work; }

  // ---- cars ----------------------------------------------------------------------------------------------------------------------
  const seatsOf = (c) => SEATS[SEATS.kinds[c.type]] || [], onBoard = (c) => IDS.filter((id) => M[id].car === c || M[id].want === c).map((id) => M[id].seat);
  const spot = (c, s, o = 0.62) => { const [sx, , sz] = c.cfg.seat, w = Math.sign(sx * s[0]) * (c.cfg.W / 2 + o); return carLocalToWorld(c, w, 0, sz + s[2], v); };
  function sit(f) { const c = f.want, [sx, sy, sz] = c.cfg.seat, s = f.seat; f.want = null; f.car = c; f.away = false; f.goal = null; c.model.add(f.ch.root); f.ch.root.position.set(sx * s[0], sy + s[1] - HIP_HEIGHT, sz + s[2]); f.ch.root.rotation.set(0, 0, 0); f.ch.root.visible = true; audio.snap?.(); }
  function out(f, scene = null) { const c = f.car; if (!c) return; const s = f.seat, q = spot(c, s, 0.7).clone(); f.car = null; f.seat = null; (scene || story.sceneRoot).add(f.ch.root); q.y = fighters.ground(q.x, q.z, c.position.y); const o = { x: c.position.x, y: c.position.y, z: c.position.z }; if (!fighters.clear({ x: q.x, y: q.y, z: q.z }, o, 0.8)) { const w = spot(c, [-s[0], 0, s[2]], 0.7); q.copy(w); q.y = fighters.ground(q.x, q.z, c.position.y); } put(f, q, c.body.yaw()); }
  const drivable = () => { const c = controls.car; return c && (controls.mode === 'drive' || controls.mode === 'enter') && !c.dead && !c.impounded ? c : null; };

  /** What somebody of the crew does when there is nobody to fight. */
  function think(f, dt) {
    const id = f.member; if (!st.on[id]) { f.speed = 0; return; } const c = drivable(), p = P.position;
    if (c) {
      if (f.car === c) return; if (f.want !== c) { const free = seatsOf(c).find((s) => !onBoard(c).some((q) => q === s)); if (!free) { f.away = true; f.want = null; return; } f.want = c; f.seat = free; f.boardT = 0; } f.boardT += dt;
      if (f.away) { if (f.boardT > 1) sit(f); return; } const q = spot(c, f.seat), l = flat(f.pos, q); if (l < 0.75 || f.boardT > C.board && controls.mode === 'drive' && (l < 45 || f.boardT > 6)) { sit(f); return; } fighters.step(f, q.x, q.z, C.run, dt, 0.5); return;
    }
    f.want = null; if (controls.mode !== 'walk' || P.state.riding) { f.speed = 0; if (controls.mode === 'pilot' || P.state.riding) f.away = true; return; }
    if (f.away) { if (P.state.swim || !P.state.grounded || (f.comeT = (f.comeT ?? 1.6) - dt) > 0) return; const q = hidden(); f.comeT = 0.8; if (q) { put(f, q); f.comeT = null; } return; }
    if (P.state.swim) { f.speed = 0; return; } if (f.hold) { f.speed = 0; return; }
    const k = together().indexOf(id), [sx, sz] = C.slots[k % C.slots.length], y = P.state.facing, tx = p.x + Math.cos(y) * sx + Math.sin(y) * sz, tz = p.z - Math.sin(y) * sx + Math.cos(y) * sz, l = Math.hypot(tx - f.pos.x, tz - f.pos.z), far = flat(f.pos, p);
    if (far > C.catchUp || (f.stuckT || 0) > C.stuck && far > 9) { const q = hidden(); f.stuckT = 0; if (q) put(f, q); return; }
    const last = f.lastL ?? l; f.stuckT = l > 4 && last - l < 0.25 * dt ? (f.stuckT || 0) + dt : 0; f.lastL = l;
    if (l < C.near + (f.speed ? 0 : 1.3)) { f.speed = 0; f.yaw += wrap(Math.atan2(p.x - f.pos.x, p.z - f.pos.z) + 0.5 * (k ? 1 : -1) - f.yaw) * Math.min(1, dt * 3); return; } fighters.step(f, tx, tz, l > 7 ? C.run : Math.max(C.walk, Math.min(C.run, (P.state.speed || 0) * 1.08)), dt, C.near * 0.6);
  }

  // ---- on the phone ----------------------------------------------------------------------------------------------------------------
  const about = (id) => (id === 'haider' ? ABOUT.haider[Math.min(2, d.trust)] : id === 'prabh' ? ABOUT.prabh[missions.isDone('crew6') ? 1 : 0] : ABOUT.linky[0]), blocked = () => !!missions.active && /^crew/.test(missions.active);
  phone.app({ id: 'crew', name: 'Crew', icon: 'crew', color: '#3a3f4a', hidden: () => !IDS.some((id) => d.joined[id] && !d.out[id]) || story.inDubai(),
    act(k, a) { const [id, x] = (a || '').split(':'); if (k === 'join') { phone.close(); join(id); } if (k === 'home') { phone.close(); leave(id); } if (k === 'errand') { phone.goTo('crew', id); } if (k === 'send') { phone.close(); api.send?.(id, x); } },
    render(arg) {
      if (arg) { const list = api.errands?.(arg) || []; return { head: `<b>Send ${esc(CREW[arg].name)}</b>`, body: list.map((e) => `<div style="padding:12px 16px;border-bottom:1px solid rgba(20,22,26,.12)"><b style="font-size:17px">${esc(e.name)}</b><div style="margin:3px 0 8px">${esc(e.text)}</div><button type="button" class="ph-buy" data-do="send" data-arg="${arg}:${e.id}" ${e.no ? 'disabled' : ''}>${esc(e.no || e.go || 'Send')}</button></div>`).join('') }; }
      return { body: IDS.filter((id) => d.joined[id] && !d.out[id]).map((id) => { const w = st.busy[id], on = st.on[id]; return `<div style="display:grid;grid-template-columns:64px 1fr;gap:12px;padding:14px 16px;border-bottom:1px solid rgba(20,22,26,.12)"><img src="${phone.face(id)}" alt="" style="width:64px;height:64px;border-radius:16px;object-fit:cover"><div><div style="display:flex;justify-content:space-between"><b style="font-size:18px">${esc(CREW[id].name)}</b><span style="opacity:.6">${esc(w ? 'Out' : on ? 'With you' : CREW[id].job)}</span></div><div style="margin:2px 0 9px">${esc(w ? w.text : about(id))}</div>${w ? '' : `<span style="display:flex;gap:7px;flex-wrap:wrap"><button type="button" class="ph-buy" data-do="${on ? 'home' : 'join'}" data-arg="${id}" ${blocked() ? 'disabled' : ''}>${on ? 'Send home' : 'Come along'}</button>${on ? '' : `<button type="button" class="ph-buy" data-do="errand" data-arg="${id}" ${blocked() ? 'disabled' : ''}>Errand</button>`}</span>`}</div></div>`; }).join('') };
    } });
  const back = { prabh: '#c9682f', linky: '#7fa3c4', haider: '#6f7a52', cleaner: '#2f8a6a', sunny: '#d8a33a', aunty: '#8a4a66' };
  const photos = () => { for (const id of IDS) phone.setPic(id, portrait(CREW[id].look, { back: back[id], turn: id === 'linky' ? -0.4 : 0.42 })); phone.setPic('aunty', portrait(AUNTY, { back: back.aunty })); for (const id of ['cleaner', 'sunny']) { const p = people.list.find((q) => q.id === id); if (p?.look) phone.setPic(id, portrait(p.look, { back: back[id] })); } };

  const aunty = people.add({ id: 'aunty', look: AUNTY, x: FLAT.aunty.x, z: FLAT.aunty.z, yaw: FLAT.aunty.yaw, action: 'look', label: 'talk to Haider\'s aunty', onTalk: () => { if (api.talk?.('aunty')) return; stage.say('Aunty', LINES.hello.aunty); } });
  aunty.show(false);
  const api = {
    M, st, d, IDS, home, join, leave, goHome, put, sit, out, think, hidden, say, dress, aunty, wardrobe, atWork, talk: null, send: null, errands: null,
    get with() { return together(); }, joined: (id) => !!d.joined[id] && !d.out[id],
    /** Out of the story for good. */
    gone(id) { const f = M[id]; st.on[id] = false; if (f.car) out(f); d.out[id] = 1; f.away = true; f.home = false; f.calm = true; save.touch(); },
    known(id) { d.joined[id] = 1; save.touch(); if (!st.on[id] && M[id].away) goHome(M[id]); },
    /** Everybody goes back to where they came from (a job ended, Harmz flew away). */
    all(on) { for (const id of IDS) if (st.on[id] !== on && api.joined(id)) (on ? join(id, { quiet: true }) : leave(id, { quiet: true })); },
    photos,
    update(dt) { world.mole = !!st.on.linky && !d.out.linky; /* he tells Yahu where you are */
      if (dt <= 0) return; aunty.show(api.joined('haider')); const abroad = story.inDubai();
      if (clock.day !== d.day) { if (d.day) d.wear++; d.day = clock.day; save.touch(); } // a fresh suit for a new day
      for (const id of IDS) {
        const f = M[id]; if (st.on[id]) { if (abroad) { if (f.car) out(f); f.away = true; continue; } const c = drivable(); if (f.car && f.car !== c) { out(f); f.comeT = 0.5; } if (f.state === 'down') f.want = null; f.safe = !!world.cutscene?.active; if (f.target && !f.shout && f.awake) { f.shout = 18; if (Math.random() < 0.5) say(id, 'fight'); } if (f.shout > 0) f.shout -= dt; continue; }
        if (!d.joined[id] || d.out[id] || st.busy[id] || abroad) { if (!f.scripted) f.away = true; continue; } if (f.scripted) continue;
        if (f.goT > 0) { f.goT -= dt; if (f.goT <= 0 || flat(f.pos, controls.focus()) > 60) goHome(f); continue; } if (!f.home || f.away) { goHome(f); continue; }
        if (id === 'prabh') { const h = home(id); if (!!h.work !== f.where && flat(f.pos, controls.focus()) > 45) goHome(f); if (f.where) f.away = !shop.inside.visible; }
        if (f.face != null && flat(f.pos, P.position) > 4) f.face = home(id).yaw;
      }
    },
  };
  void input; void hud; void combat; void vehicles; void wanted; return api;
}
