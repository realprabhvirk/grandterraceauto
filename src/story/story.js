// The story, tied together: clock, journal, phone, Big Yahu and his pigeons, the jobs, the camera and Dubai. main.js only calls update(),
// pov() before the frame and after() behind it. Nothing here runs until start(): tests and photo views stay untouched.
import * as THREE from 'three';
import { STORY } from './storyConfig.js';
import { createStorySave } from './save.js';
import { createDayClock } from './clock.js';
import { createJournal } from './journal.js';
import { createPigeons } from './pigeons.js';
import { createStoryPeople } from './people.js';
import { createStageHud } from './stageHud.js';
import { createMissions } from './missions.js';
import { createYahu } from './yahu.js';
import { addJobs } from './jobs.js';
import { addApps } from './apps.js';
import { createPhone } from '../phone/phone.js';
import { createPhoneCamera } from '../phone/phoneCamera.js';
import { createFlex, FLEX } from '../phone/flex.js';
import { UI } from '../ui/uiStyle.js';
import { createVoice } from './voice.js';
import { createBarks } from './barks.js';
import { createFilms } from './films.js';
import { createDubaiTrip } from '../dubai/dubaiTrip.js';

const CAR_KIND = { jetski: 'jetski', yacht: 'yacht', cruiser: 'yacht', speedboat: 'boat', tinny: 'boat', tank: 'army', apc: 'army', heli: 'heli', charter: 'heli', supercar: 'supercar', hypercar: 'supercar', tractor: 'farm', harvester: 'farm' };
export function createStory(g) {
  const { scene, camera, controls, physics, world, lighting, vehicles, wallet, audio, hud, combat, melee, weapons, wanted, theft, takeAnything, shopMenu, gunShop, rigs, afloat, nav, particles, puffs, flight, peds, police, crimes, cutscene, pipeline, traffic } = g, save = createStorySave(), input = controls.input;
  const clock = createDayClock({ lighting, save }), journal = createJournal({ save, controls, vehicles, theft, takeAnything, melee, weapons, wanted, afloat, combat, wallet, shopMenu, rigs, clock, world }), stage = createStageHud({ audio }), pigeons = createPigeons({ scene, physics, world, particles, puffs, audio, save }), people = createStoryPeople({ scene, physics, controls, peds }), missions = createMissions({ scene, physics, world, nav, controls, stage, wallet, save, camera });
  const st = { on: false, t: save.get('played', { s: 0 }), flags: save.get('flags', {}), place: 'terrace' }, inDubai = () => st.place === 'dubai', busy = () => cutscene.active || api.trip.cinema.active || combat.ko || shopMenu.open || gunShop.open || controls.settings.open || cam.on || !st.on;
  const phone = createPhone({ input, audio, save, clock, controls, blocked: busy }), subs = [], _p = Array.from({ length: 220 }, () => new THREE.Vector3());
  /** Everything a camera could care about right now. */
  function subjects() {
    subs.length = 0; let n = 0; const put = (kind, x, y, z, r, o) => { if (n < _p.length) subs.push({ kind, pos: _p[n++].set(x, y, z), r, ...o }); }, near = camera.position;
    for (const c of vehicles.cars) { if (c.impounded) continue; const p = c.position; if (Math.abs(p.x - near.x) + Math.abs(p.z - near.z) > 420) continue; put(CAR_KIND[c.type] || 'car', p.x, p.y + c.cfg.roof * 0.5, p.z, c.cfg.L * 0.5, { label: c.cfg.label, key: c.type, using: controls.mode === 'drive' && controls.car === c }); }
    for (const p of g.airport?.planes || []) if (p.pos && p.group?.visible !== false) put(p.type === 'fighter' ? 'army' : 'plane', p.pos.x, p.pos.y + 2, p.pos.z, 11, { label: p.label || 'Airliner', key: 'plane' }); if (!inDubai()) for (const q of world.places) if (q.kind === 'landmark' && Math.abs(q.x - near.x) + Math.abs(q.z - near.z) < 500) put('landmark', q.x, physics.groundAt(q.x, q.z) + 12, q.z, 14, { label: q.label, key: q.label }); for (const f of api.moreSubjects) f(put, near); return subs;
  }
  let flex; const cam = createPhoneCamera({ camera, controls, physics, input, audio, hud, subjects, seenOf: (k) => flex.seen(k) });
  flex = createFlex({ save, clock, dubai: inDubai, notify: (t) => { if (!phone.open || phone.st.app !== 'flex') phone.showToast('Flex', t, flex.d.posts[0]?.img, '#b3264f'); else phone.render(); } });
  const yahu = createYahu({ save, phone, journal, pigeons, clock, controls, melee, weapons, world, missions }), jobs = addJobs({ missions, world, controls, stage, phone, people, pigeons, wallet, nav, physics, clock, save, weapons }), apps = addApps({ phone, cam, flex, missions, pigeons, save, wallet, stage, clock, controls, journal, dubai: inDubai, onClaude: () => later(5, () => api.onClaude()) });
  const voice = createVoice({ audio, harmz: () => !!api.trip?.cinema.active }), barks = createBarks({ stage, controls, wanted, melee, combat, shopMenu, clock, pigeons, busy: () => busy() || phone.open });
  stage.voice = voice; stage.onSpeak = (who, sec) => { const c = who === 'Harmz' ? controls.player.character : people.list.find((p) => p.id === { Sunny: 'sunny', 'SL Cleaner': 'cleaner' }[who])?.ch; c?.talk(sec); };
  world.spyBirds = pigeons; Object.defineProperty(world, 'peaceful', { configurable: true, get: () => inDubai() || cam.on }); apps.pin = (x, z, label) => nav.set(x, z, label, controls.focus());
  const timers = [], later = (s, f) => timers.push({ s, f }), F = st.flags, once = (k, f) => { if (F[k]) return; F[k] = 1; save.touch(); f(); };
  apps.offers = () => (inDubai() ? [] : [F.cleaner && 'cleaner', F.dubai && 'dubai', F.pizza && 'pizza', F.lake && 'lake', F.harvest && 'harvest', F.race && 'race'].filter(Boolean));
  pigeons.hooks.onDown = (p, left) => { stage.banner(p.d.gold ? 'The golden one' : `Pigeon down`, left ? `${5 - left} of 5. Pick up the memory card.` : 'That was the last of them. Pick up the card.', { sec: 3 }); yahu.dropped(left); journal.note('pigeons'); later(1.6, () => barks.say(left ? 'bird' : 'lastbird', true)); if (missions.active === 'pigeons') missions.pass(); };
  pigeons.hooks.onCard = (p, left) => { const pay = p.d.gold ? 1000 : STORY.pigeon.reward; wallet.add(pay); hud.message(`Memory card  +$${pay}`, 2.4, UI.money); if (!left && !pigeons.list.some((q) => q.state === 'card' || q.state === 'fall')) { missions.done.pigeons = 1; wallet.add(STORY.pigeon.finalReward); stage.banner('Blind bird', `Big Yahu has nothing left to look through.   +$${STORY.pigeon.finalReward.toLocaleString('en-AU')}`); } };
  flex.hooks.onPost = () => later(1.2, () => barks.say('post'));
  clock.onReport((day) => { if (!inDubai()) yahu.report(day); }); clock.onDay(() => { journal.newDay(); hud.message(`Day ${clock.day}`, 2.6); });
  missions.hooks.onPass = (m) => { if (m.reward && !m.quiet) later(4.6, () => barks.say('paid')); if (m.id === 'pigeons' && pigeons.left) delete missions.done.pigeons; /* only its first hint is over */ if (m.id === 'cleaner') { later(4, () => phone.text('cleaner', { text: 'we good? tell people we good' })); later(9, () => { hud.message('Claude Pro is in the App Store', 3); }); } };
  const pov = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 900), cv = document.createElement('canvas'); let playedT = 0;
  const S = controls.settings; S.hooks.missions = () => apps.list(); S.hooks.status = () => ({ cash: `$${wallet.cash.toLocaleString('en-AU')}`, time: `Day ${clock.day}, ${clock.text()}` }); S.hooks.map = () => g.mapUI.setMode(2);
  S.hooks.stats = () => { const D = journal.today, h = st.t.s; return [['Day', clock.day], ['Time played', `${Math.floor(h / 3600)} h ${Math.floor(h % 3600 / 60)} min`], ['Jobs done', Object.keys(missions.done).length], ['Robot pigeons down', `${5 - pigeons.left} of 5`], ['Flex followers', Math.round(flex.d.followers).toLocaleString('en-AU')], ['Posts', flex.d.n], ['Driven today', `${D.km.toFixed(1)} km`], ['Walked today', `${D.walked.toFixed(1)} km`], ['Flown today', `${D.flew.toFixed(1)} km`], ['On the water today', `${D.boats.toFixed(1)} km`], ['Punches today', D.punches], ['Shots today', D.shots], ['Most stars today', D.stars], ['Earned today', `$${D.earned}`], ['Spent today', `$${D.spent}`], ['Texts from Big Yahu', yahu.d.reports + yahu.d.photos]]; };
  const api = {
    save, clock, journal, pigeons, people, stage, missions, phone, cam, flex, yahu, jobs, apps, voice, barks, st, later, moreSubjects: [], FLEX, onClaude() {}, inDubai, setPlace(p) { st.place = p; },
    start() { if (st.on) return; st.on = true; clock.start(); S.autoPause = true; }, reset() { save.reset(); },
    update(dt, rdt) {
      stage.update(rdt); phone.update(rdt); api.trip.update(dt, rdt); if (!st.on) return; if (!api.trip.cinema.active) cam.update(rdt); if (cam.on && (input.pressed('KeyP') || input.pressed('Mouse2') || combat.ko)) { cam.close(); } clock.update(dt); if (dt <= 0) return; st.t.s += dt; if ((playedT += dt) > 10) { playedT = 0; save.touch(); }
      for (const t of [...timers]) if ((t.s -= dt) <= 0) { timers.splice(timers.indexOf(t), 1); t.f(); } const at = controls.focus(), home = !inDubai(); save.update(dt); journal.update(dt); if (!api.trip.cinema.active) barks.update(dt); flex.update(dt); people.update(dt, api.trip.cinema.active ? camera.position : at); missions.update(dt, at); yahu.update(dt); pigeons.update(dt, { player: controls.at, camera, active: home && yahu.d.stage >= 2 }); if (home) yahu.watched(pigeons.watching, dt);
      if (home && !cutscene.active) { const T = st.t.s; if (T > 22) yahu.hello(); if (T > 130) once('cleaner', () => phone.text('cleaner', { text: 'harmz my brother. about that $34. ran into some issues. im near the quick stop if you want to talk but maybe dont' })); if (T > 300) once('pizza', () => phone.text('pizza', { text: 'Driver quit. Oven full. You have a car. Four pizzas, cash in hand. Come.' })); if (T > 480) once('lake', () => phone.text('lake', { text: 'New course on Wattle Lake. Nine buoys. Nobody has done it under 78 seconds without swimming.' })); if (T > 700) once('harvest', () => phone.text('farmer', { text: 'You the fella who keeps taking my combine? Then you may as well get paid. Redbank Farm.' })); if (T > 900) once('race', () => phone.text('sunny', { text: 'Yo Harmz, Sunny here, promoter, entrepreneur. One lap of the city, against the clock. Winner gets eight hundred.' })); }
      if (phone.open && phone.st.app === 'finder' && (this.ft = (this.ft || 0) - dt) <= 0) { this.ft = 0.4; phone.render(); }
    },
    /** Big Yahu's picture: one extra frame drawn from the pigeon's side. Called before the real frame. */
    pov(renderer) {
      const p = yahu.st.want; if (!p || !st.on) return; yahu.st.want = null; const a = controls.at, y = a.y + 1.1; pov.position.set(p.pos.x, p.pos.y + 0.45, p.pos.z); const d = pov.position.distanceTo(a); pov.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(3.4 / d)), 7, 46); pov.lookAt(a.x, y, a.z); pov.updateProjectionMatrix(); pov.updateMatrixWorld(); p.root.visible = false; pipeline.render(scene, pov, 0); p.root.visible = true;
      const c = renderer.domElement, W = 320, H = 180, x = cv.getContext('2d'); cv.width = W; cv.height = H; const a2 = W / H, sw = Math.min(c.width, c.height * a2), sh = sw / a2; x.drawImage(c, (c.width - sw) / 2, (c.height - sh) / 2, sw, sh, 0, 0, W, H); const v = x.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 190); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.85)'); x.fillStyle = v; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.font = '700 12px Consolas, monospace'; x.fillText(`UNIT ${p.i + 1}  DAY ${clock.day}  ${clock.text()}`, 10, 18); x.fillStyle = '#ff3b2f'; x.beginPath(); x.arc(W - 16, 14, 5, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.75)'; for (const [q, r, i, j] of [[-1, -1, 1, 1], [1, -1, -1, 1], [-1, 1, 1, -1], [1, 1, -1, -1]]) { const X = W / 2 + q * 40, Y = H / 2 + r * 40; x.beginPath(); x.moveTo(X + i * 14, Y); x.lineTo(X, Y); x.lineTo(X, Y + j * 14); x.stroke(); } yahu.photo(cv.toDataURL('image/jpeg', 0.7));
    },
    after(renderer) { cam.after(renderer.domElement); },
  };
  const trip = (api.trip = createDubaiTrip(g, api)); void crimes; void police; void flight; void traffic; void trip;
  const films = (api.films = createFilms({ scene, cinema: trip.cinema, controls, people, physics, world, vehicles, jobs, pigeons, rides: g.rides, machines: g.farmMachinery?.machines || [], audio })); missions.film = films.open; return api;
}
