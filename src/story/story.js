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
import { createSpyShot, SPY } from './spyShot.js';
import { createDubaiTrip } from '../dubai/dubaiTrip.js';
import { createFighters } from './fighters.js';
import { createCrew } from './crew.js';
import { createTalk } from './talk.js';
import { createLeadCars } from './leadCar.js';
import { addCrewJobs } from './crewJobs.js';
import { createErrands } from './errands.js';
import { createObjectives } from '../ui/objectives.js';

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
  const voice = createVoice({ audio }), barks = createBarks({ stage, controls, wanted, melee, combat, shopMenu, clock, pigeons, busy: () => busy() || phone.open });
  phone.hooks.onText = (id, m) => { if (id === 'yahu') voice.read(STORY.contacts.yahu.name, m.say || [m.text]); };
  stage.voice = voice; stage.onSpeak = (who, sec) => { const c = api.talk?.st.on && api.talk.heads[who] ? api.talk.heads[who] : who === 'Harmz' ? controls.player.character : api.crew?.M[who.toLowerCase()]?.ch || people.list.find((p) => p.id === { Sunny: 'sunny', 'SL Cleaner': 'cleaner' }[who])?.ch; c?.talk(sec); };
  world.spyBirds = pigeons; Object.defineProperty(world, 'peaceful', { configurable: true, get: () => inDubai() || cam.on }); apps.pay = (label) => { const q = world.places.find((o) => o.label === label) || (world.town?.places || []).find((o) => o.label === label); if (q) { nav.set(q.x, q.z, label, controls.focus()); hud.message(`${label} is on the map`, 2.4); } }; apps.pin = (x, z, label) => nav.set(x, z, label, controls.focus());
  const timers = [], later = (s, f) => timers.push({ s, f }), F = st.flags, once = (k, f) => { if (F[k]) return; F[k] = 1; save.touch(); f(); };
  apps.offers = () => (inDubai() ? [] : [...(api.moreOffers?.() || []), F.cleaner && 'cleaner', F.dubai && 'dubai', F.pizza && 'pizza', F.lake && 'lake', F.harvest && 'harvest', F.race && 'race', F.bank && 'bank'].filter(Boolean));
  pigeons.hooks.onDown = (p, left) => { stage.banner(p.d.gold ? 'The golden one' : `Pigeon down`, left ? `${5 - left} of 5. Pick up the memory card.` : 'That was the last of them. Pick up the card.', { sec: 3 }); yahu.dropped(left); journal.note('pigeons'); later(1.6, () => barks.say(left ? 'bird' : 'lastbird', true)); if (missions.active === 'pigeons') missions.pass(); };
  pigeons.hooks.onCard = (p, left) => { const pay = p.d.gold ? 1000 : STORY.pigeon.reward; wallet.add(pay); hud.message(`Memory card  +$${pay}`, 2.4, UI.money); if (!left && !pigeons.list.some((q) => q.state === 'card' || q.state === 'fall')) { missions.done.pigeons = 1; wallet.add(STORY.pigeon.finalReward); stage.banner('Blind bird', `Big Yahu has nothing left to look through.   +$${STORY.pigeon.finalReward.toLocaleString('en-AU')}`); } };
  flex.hooks.onPost = () => later(1.2, () => barks.say('post'));
  clock.onReport((day) => { if (!inDubai()) yahu.report(day); }); clock.onDay(() => { journal.newDay(); hud.message(`Day ${clock.day}`, 2.6); });
  missions.hooks.onPass = (m) => { if (m.reward && !m.quiet) later(4.6, () => barks.say('paid')); if (m.id === 'pigeons' && pigeons.left) delete missions.done.pigeons; /* only its first hint is over */ if (m.id === 'cleaner') { paidAt = st.t.s; later(4, () => phone.text('cleaner', { text: 'we good? tell people we good' })); } };
  const spy = createSpyShot({ scene, camera, physics, world, controls, pipeline, lighting }), cv = document.createElement('canvas'); let playedT = 0, paidAt = null;
  const S = controls.settings; S.hooks.missions = () => apps.list(); S.hooks.status = () => ({ cash: `$${wallet.cash.toLocaleString('en-AU')}`, time: `Day ${clock.day}, ${clock.text()}` }); S.hooks.map = () => g.mapUI.setMode(2);
  S.hooks.stats = () => { const D = journal.today, h = st.t.s; return [['Day', clock.day], ['Time played', `${Math.floor(h / 3600)} h ${Math.floor(h % 3600 / 60)} min`], ['Jobs done', Object.keys(missions.done).filter((id) => id === 'pigeons' || !missions.defs.get(id)?.quiet).length], ...(api.moreStats?.() || []), ['Robot pigeons down', `${5 - pigeons.left} of 5`], ['Flex followers', Math.round(flex.d.followers).toLocaleString('en-AU')], ['Posts', flex.d.n], ['Driven today', `${D.km.toFixed(1)} km`], ['Walked today', `${D.walked.toFixed(1)} km`], ['Flown today', `${D.flew.toFixed(1)} km`], ['On the water today', `${D.boats.toFixed(1)} km`], ['Punches today', D.punches], ['Shots today', D.shots], ['Most stars today', D.stars], ['Earned today', `$${D.earned}`], ['Spent today', `$${D.spent}`], ['Texts from Big Yahu', yahu.d.reports + yahu.d.photos]]; };
  const api = {
    save, clock, journal, pigeons, people, stage, missions, phone, cam, flex, spy, yahu, jobs, apps, voice, barks, st, later, moreSubjects: [], FLEX, onClaude() {}, inDubai, setPlace(p) { st.place = p; },
    sceneRoot: scene, wallet, start() { if (st.on) return; st.on = true; clock.start(); S.autoPause = true; api.crew?.photos(); }, reset() { save.reset(); },
    update(dt, rdt) {
      stage.update(rdt); phone.update(rdt); voice.update(rdt); api.trip.update(dt, rdt); if (!st.on) return; if (!api.trip.cinema.active) cam.update(rdt); if (cam.on && (input.pressed('KeyP') || input.pressed('Mouse2') || combat.ko)) { cam.close(); } clock.update(dt); if (dt <= 0) return; st.t.s += dt; if ((playedT += dt) > 10) { playedT = 0; save.touch(); }
      for (const t of [...timers]) if ((t.s -= dt) <= 0) { timers.splice(timers.indexOf(t), 1); t.f(); } const at = controls.focus(), home = !inDubai(); save.update(dt); journal.update(dt); if (!api.trip.cinema.active) barks.update(dt); flex.update(dt); people.update(dt, api.trip.cinema.active ? camera.position : at); api.crewUpdate?.(dt); missions.update(dt, at); api.objectives?.update(rdt); yahu.update(dt); pigeons.update(dt, { player: controls.at, camera, active: home && yahu.d.stage >= 2 }); if (home) yahu.watched(pigeons.list.filter((p) => p.state !== 'gone' && p.state !== 'card' && p.state !== 'fall'), controls.at, dt);
      if (home && !cutscene.active) { const T = st.t.s; if (T > 22) yahu.hello(); if (T > 130) once('cleaner', () => phone.text('cleaner', { text: 'harmz my brother. about that $34. ran into some issues. im near the quick stop if you want to talk but maybe dont' })); if (missions.isDone('cleaner') && !apps.own.claude && T > (paidAt ??= T) + 10) once('prabh', () => phone.text('prabh', { text: 'Harmz. You should get Claude Pro. It is the tool people get rich with. Thirty-four dollars.', link: { app: 'store', icon: 'claude', title: 'Claude Pro', note: 'App Store' } })); if (T > 300) once('pizza', () => phone.text('pizza', { text: 'Driver quit. Oven full. You have a car. Four pizzas, cash in hand. Come.' })); if (T > 480) once('lake', () => phone.text('lake', { text: 'New course on Wattle Lake. Nine buoys. Nobody has done it under 78 seconds without swimming.' })); if (T > 560 && missions.isDone('cleaner')) once('bank', () => phone.text('sunny', { text: 'bro. was at the savings bank on the parade today. you know what they keep it all behind? ONE door. a round one. anyway. you still drive fast? its in your missions' })); if (T > 700) once('harvest', () => phone.text('farmer', { text: 'You the fella who keeps taking my combine? Then you may as well get paid. Redbank Farm.' })); if (T > 900) once('race', () => phone.text('sunny', { text: 'Yo Harmz, Sunny here, promoter, entrepreneur. One lap of the city, against the clock. Winner gets eight hundred.' })); }
      if (phone.open && phone.st.app === 'finder' && (this.ft = (this.ft || 0) - dt) <= 0) { this.ft = 0.4; phone.render(); }
    },
    /** Big Yahu's picture: one extra frame drawn from the pigeon's side. Called before the real frame. */
    pov(renderer) {
      if (!st.on || !yahu.st.want) return; if (!spy.ready() || phone.open || api.trip.cinema.active) return; const W = SPY.w, H = SPY.h, x = cv.getContext('2d'); cv.width = W; cv.height = H; if (!spy.take(renderer, x, W, H)) { yahu.st.want = null; yahu.st.cool = 6; return; } const p = yahu.st.want; yahu.st.want = null;
      // The lens: dark round edges, a little noise, his brackets and the unit's stamp.
      const v = x.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, W * 0.56); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.72, 'rgba(0,0,0,.55)'); v.addColorStop(1, 'rgba(0,0,0,.97)'); x.fillStyle = v; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(0,0,0,.10)'; for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1); x.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 0; k < 420; k++) x.fillRect(Math.random() * W, Math.random() * H, 1.5, 1.5);
      const B = spy.st.box, r = Math.max(26, B.h * 0.62); x.strokeStyle = '#ff4a3a'; x.lineWidth = 2; for (const [q, e] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const X = B.x + q * r * 0.62, Y = B.y + e * r; x.beginPath(); x.moveTo(X - q * r * 0.28, Y); x.lineTo(X, Y); x.lineTo(X, Y - e * r * 0.28); x.stroke(); }
      x.fillStyle = '#fff'; x.font = '700 15px Consolas, monospace'; x.fillText(`UNIT ${p.i + 1}   DAY ${clock.day}   ${clock.text()}`, 16, 26); x.fillText('SUBJECT: HARMZ', 16, H - 16); x.fillStyle = '#ff3b2f'; x.beginPath(); x.arc(W - 20, 20, 6, 0, 7); x.fill(); yahu.photo(cv.toDataURL('image/jpeg', 0.82));
    },
    after(renderer) { cam.after(renderer.domElement); },
  };
  const trip = (api.trip = createDubaiTrip(g, api)); void crimes; void police; void flight; void traffic; void trip;
  const films = (api.films = createFilms({ scene, cinema: trip.cinema, controls, people, physics, world, vehicles, jobs, pigeons, rides: g.rides, machines: g.farmMachinery?.machines || [], audio, clock })); missions.film = films.open;
  // The crew: people who fight, those who follow, the jobs they give and the favours they ask.
  const fighters = (api.fighters = world.fighters = createFighters({ scene, physics, world, controls, combat, melee, audio, fx: weapons.fx, booms: flight.booms })), crew = (api.crew = createCrew({ world, controls, physics, fighters, story: api, camera, audio, hud, combat, vehicles, wanted })), talk = (api.talk = createTalk({ cinema: trip.cinema, controls, physics, voice, stage, clock }));
  api.crewJobs = addCrewJobs({ story: api, crew, fighters, talk, leads: createLeadCars({ nav, traffic }), world, controls, vehicles, wanted, weapons, combat, audio, puffs, particles, nav, scene, physics, hud, traffic, flight });
  const objectives = (api.objectives = createObjectives({ camera, controls, missions, fighters, world, input, audio }));
  api.addErrands = (calls) => { api.errands = createErrands({ story: api, crew, fighters, world, controls, wallet, weapons, combat, calls, audio, scene, physics, hud }); }; const reply = phone.hooks.onReply; phone.hooks.onReply = (id, r) => { reply?.(id, r); api.errands?.onReply(id, r); };
  api.crewUpdate = (dt) => { if (!st.on) return; crew.update(dt); fighters.update(dt, world.movers || [], crew.think); api.crewJobs.update(dt); api.errands?.update(dt); }; return api;
}
