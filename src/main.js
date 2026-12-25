// Grand Terrace Auto - entry point: renderer, world, physics, cars, controls, loop.
//   ?cam=<preset>  start in the debug camera at a named view (hero-front, hero-34,
//                  street, overview, top, hero-car, cars...); add "-dusk" for dusk lighting.
//   ?cam=player    third-person at the spawn (default when no ?cam is given).
//   ?hud           show the F3 overlay on load.   ?shot  hide the controls panel.
import { boot } from './boot/boot.js'; // first: the loading screen is up before anything heavy
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { loadSurfaces, loadPack } from './art/assets.js';
import { createPipeline } from './render/pipeline.js';
import { createLighting } from './world/lighting.js';
import { createOverlay } from './utils/overlay.js';
import { buildWorld, heroSpawn } from './world/world.js';
import { createPhysics } from './physics/physicsWorld.js';
import { createDebugDraw } from './physics/debugDraw.js';
import { createControls } from './player/controls.js';
import { cameraPreset } from './player/presets.js';
import { createVehicles } from './vehicles/vehicleManager.js';
import { createHeadlightRig } from './vehicles/headlightRig.js';
import { createCarAudio } from './audio/carAudio.js';
import { createMusicPlayer } from './audio/musicPlayer.js';
import { createMusicKeys } from './audio/musicKeys.js';
import { createMusicPlayerUi } from './ui/musicPlayerUi.js';
import { createDebugApi } from './utils/debugApi.js';
import { createRagdolls } from './physics/ragdoll.js';
import { createPedestrians } from './npc/pedestrians.js';
import { createTraffic } from './traffic/trafficManager.js';
import { createFarmMachinery } from './rural/farmMachinery.js';
import { POWER_MACHINERY } from './industry/powerMachineryConfig.js';
import { buildForkliftModel } from './industry/forkliftModels.js';
import { createFarmAnimals } from './rural/farmAnimals.js';
import { createMirrors } from './camera/mirrors.js';
import { createParticles } from './combat/particles.js';
import { createBreakables } from './combat/breakables.js';
import { createCombat } from './combat/combat.js';
import { createWallet } from './combat/wallet.js';
import { createLampLight } from './world/lampLight.js';
import { createRespray } from './vehicles/respray.js';
import { createRobbery } from './story/robbery.js';
import { createProperty } from './story/property.js';
import { addContacts } from './story/contacts.js';
import { createTuning } from './vehicles/tuning.js';
import { createPlaceHud } from './ui/placeHud.js';
import { createRoadRage } from './traffic/roadRage.js';
import { createChatter } from './npc/chatter.js';
import { createGunFear } from './npc/gunFear.js';
import { createChases } from './story/chases.js';
import { tyreEffects, flatten, tyreHit } from './vehicles/tyres.js';
import { createClubNight } from './story/clubNight.js';
import { createRadioHost } from './audio/radioHost.js';
import { createPatkas } from './story/patkas.js';
import { createDrops } from './story/drops.js';
import { createSideJobs } from './story/sideJobs.js';
import { createHoops } from './story/hoops.js';
import { createBankJob } from './story/bankJob.js';
import { createCashVan } from './story/cashVan.js';
import { createRaces } from './story/races.js';
import { createEncounters } from './story/encounters.js';
import { createTaxiRide } from './traffic/taxiRide.js';
import { createPoliceHeli } from './police/policeHeli.js';
import { trimScene } from './render/sceneTrim.js';
import { createPopulation } from './npc/population.js';
import { createWeather } from './world/weather.js';
import { createStunts } from './vehicles/stunts.js';
import { createStatusHud } from './ui/statusHud.js';
import { buildStreetProps } from './world/streetProps.js';
import { createSpawnPoints } from './world/spawnPoints.js';
import { createWanted } from './police/wanted.js';
import { createPolice } from './police/policeManager.js';
import { createTheft } from './police/theft.js';
import { createCrimeWitness } from './police/crimeWitness.js';
import { createMinimap } from './ui/minimap.js';
import { createNavigation } from './ui/navigation.js';
import { createMapUI } from './ui/fullMap.js';
import { createCyclists } from './npc/cyclists.js';
import { createViewmodel } from './weapons/viewmodel.js';
import { createJitterMonitor } from './utils/jitterMonitor.js';
import { createCutscene } from './camera/cutscene.js';
import { addEmergencyKit } from './vehicles/emergency.js';
import { updatePeopleView } from './player/characterModel.js';
import { updateScatter, warmScatter, scatterStats } from './world/scatter.js';
import { updateVehicleView } from './vehicles/vehicleView.js';
import { hideProp } from './town/townKit.js';
import { createPlayerWeapons } from './weapons/playerWeapons.js';
import { createCopGuns } from './police/copGuns.js';
import { createGunShopMenu } from './ui/gunShopMenu.js';
import { createShopMenu } from './ui/shopMenu.js';
import { makeGunIcons } from './ui/gunIcons.js';
import { setDishRenderer } from './ui/dishIcons.js';
import { setPortraitRenderer } from './ui/portraits.js';
import { createAmbience } from './audio/ambience.js';
import { createFarmAudio } from './audio/farmAudio.js';
import { POWER_AUDIO } from './audio/powerAudioConfig.js';
import { createSpeeding } from './police/speeding.js';
import { createSpeedLimitHud } from './ui/speedLimitHud.js';
import { createSpeedCameras } from './police/speedCameras.js';
import { createPullOver } from './police/pullOver.js';
import { SPEEDING } from './police/speedingConfig.js';
import { createTrafficCops } from './police/trafficCops.js';
import { buildLandmarks } from './city/landmarks.js';
import { createAirportOps } from './airport/airportOps.js';
import { createFlight } from './flight/flight.js';
import { createArmy } from './military/army.js';
import { createAfloat } from './vehicles/afloat.js';
import { createMelee } from './combat/melee.js';
import { createRigs } from './vehicles/vehicleRigs.js';
import { createTakeAnything } from './vehicles/takeAnything.js';
import { VEHICLE_TYPES } from './vehicles/vehicleTypes.js';
import { spawnHarmzRides } from './vehicles/harmzRides.js';
import { updateViewRange } from './render/viewRange.js';
import { createTyreTracks } from './fx/tyreTracks.js';
import { createPuffs } from './fx/puffs.js';
import { createFarLand } from './world/farLand.js';
import { activitySpots } from './npc/activitySpots.js';
import { createSkyLife } from './world/skyLife.js';
import { createStory } from './story/story.js';
import { startMenu } from './boot/startMenu.js';

const params = new URLSearchParams(location.search);

await RAPIER.init();
console.log(`[gta] Rapier ${RAPIER.version()} ready, three r${THREE.REVISION}`);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.25, 2000);

{ const jobs = [loadSurfaces(renderer), ...['cars', 'people', 'plants', 'guns', 'build', 'props', 'movers', 'army', 'works', 'boats', 'food', 'story', 'shops', 'dubai', 'dubai2', 'home', 'rides', 'extras', 'suburbs'].map((n) => loadPack(n))]; let n = 0; await Promise.all(jobs.map((j) => j.then(() => boot.progress(0.05 + 0.55 * ++n / jobs.length)))); }
const breathe = () => (boot.skip ? null : new Promise((r) => setTimeout(r, 30))); await breathe(); // let the loading screen draw between the heavy steps
makeGunIcons(renderer); setDishRenderer(renderer); setPortraitRenderer(renderer);
const lighting = createLighting(scene, renderer);
const pipeline = createPipeline(renderer, { sun: lighting.sun, lighting });
boot.progress(0.64); await breathe(); const world = buildWorld(scene);
const spawn = heroSpawn(world);
world.farLand = createFarLand(world.terrain, scene);
boot.progress(0.78); await breathe(); const physics = createPhysics(world);
const vehicles = createVehicles({ physics, scene, world });
const rides = spawnHarmzRides({ vehicles, world }), filmEye = new THREE.Vector3(0, -1e9, 0);
world.hero?.attach(physics.toggles); // 62's door colliders
world.town?.attach(physics.toggles); // town shop doors
for(const d of world.rural.doors)d.attach(physics.toggles);
world.vehicles = vehicles;
physics.groundAt = (x, z) => world.farLand.groundAt(x, z) ?? world.terrain.getHeight(x, z);
physics.gripAt = vehicles.surfaceAt; physics.waterAt = (x, z) => world.farLand.waterAt(x, z); physics.bedAt = (x, z) => world.farLand.groundAt(x, z) ?? world.terrain.bedHeight(x, z);
world.physics = physics;
const headlights = createHeadlightRig(scene);
const audio = createCarAudio();

const camName = (params.get('cam') || 'player').replace(/-dusk$/, '');
const preset = cameraPreset(camName, world, spawn);
camera.position.copy(preset.position);
camera.lookAt(preset.target);
if ((params.get('cam') || '').endsWith('-dusk')) lighting.setDusk(1);

const mirrors = createMirrors();
const controls = createControls({
  camera, dom: renderer.domElement, physics, scene, world, spawn, lighting, vehicles, audio, mirrors, pipeline,
  startMode: camName === 'player' ? 'walk' : 'fly',
});
if (params.has('shot')) controls.panel.hide();
// Order matters: controls set this step's car input, then every car steps.
physics.onStep((h) => { controls.fixedUpdate(h); vehicles.fixedUpdate(h); }); physics.onSolved(() => vehicles.solved());
for (const t of world.hero?.targets || []) controls.interact.register(t); // E: front door, garage
for (const t of world.town?.targets || []) controls.interact.register(t); // E: shop doors, Quick Stop counter
const debugDraw = createDebugDraw(scene, physics, world.terrain);
world.town?.npcSpots.push(...activitySpots(world)); // Phase 6: bus-stop waiters, plaza dancers, stadium fans...
const dolls = createRagdolls({ physics }); world.dolls = dolls; world.playerAt = () => controls.focus();
const peds = createPedestrians({ dolls, scene, physics, world, townCount: 7, downtownCount: 9, crowd: 44 });
const traffic = createTraffic({ scene, physics, world, vehicles, audio });
const farmMachinery = createFarmMachinery({ scene, physics, world, controls, peds, vehicles, traffic });
const industryMachinery = createFarmMachinery({ scene, physics, world, controls, peds, vehicles, traffic,config:POWER_MACHINERY,modelFactory:buildForkliftModel,sites:[world.rural.power] });
const farmAnimals = createFarmAnimals({ physics, world });
world.rural.animals = farmAnimals;
const cyclists = createCyclists({ scene, traffic, terrain: world.terrain });
/** Everything with wheels that pedestrians should watch out for. */
const movingCars = () => [...vehicles.cars.filter((c) => !c.impounded).map((c) => { const f = c.body.forward(), p = c.position; return { x: p.x, z: p.z, fx: f.x, fz: f.z, speed: c.body.state.speed, len: c.cfg.L, w: c.cfg.W, player: c === vehicles.active }; }), ...(world.aircraft?.movers() || []), ...traffic.movers(), ...farmMachinery.movers, ...industryMachinery.movers, ...(world.police ? world.police.cars.map((c) => ({ x: c.pos.x, z: c.pos.z, fx: c.fwd.x, fz: c.fwd.z, speed: c.v, len: c.cfg.L, w: c.cfg.W })) : [])];

// --- Damage, destruction, cash -------------------------------------------------------------
const puffs = createPuffs(scene, lighting.skyUniforms);
const particles = createParticles(scene, puffs);
const tyreTracks = createTyreTracks({ scene, vehicles, camera, puffs, kindAt: vehicles.kindAt });
const breakables = createBreakables({ physics });
const SL = world.streetLights;
breakables.addSet({ name: 'streetLight', meshes: [{ mesh: SL.meshes.poles, mode: 'follow' }, { mesh: SL.meshes.heads, mode: 'hide' }, { mesh: SL.meshes.pools, mode: 'hide' }], items: SL.poles, r: 0.12, h: 6.2, toughness: 8, carDamage: 20, sparks: true });
const props = buildStreetProps(world);
scene.add(props.group);
for (const d of props.defs) breakables.addSet(d);
for (const d of world.town?.breakables || []) breakables.addSet(d);
for (const d of world.citySigns?.defs || []) breakables.addSet(d);
const wallet = createWallet();
const statusHud = createStatusHud();
const spawns = createSpawnPoints(world);
if (world.town) { spawns.setPolice(world.town.spawns.police); spawns.setHospital(world.town.spawns.hospital); }
world.spawns = spawns;
const cutscene = createCutscene({ camera, input: controls.input, canvas: renderer.domElement, audio });
const combat = createCombat({ dolls, controls, vehicles, traffic, peds, breakables, particles, audio, wallet, hud: statusHud, spawns, world, cutscene });
peds.onHit((e) => combat.emit('pedHit', e));
cyclists.onHit((e) => combat.emit('pedHit', e));
// Quick Stop: E at the counter buys a snack ($20, +25 health).
if (world.town) world.town.hooks.buySnack = () => {
  if (wallet.cash < 20) { statusHud.message('Not enough cash', 2, '#ff8a7a'); return; }
  wallet.add(-20);
  combat.setHp(Math.min(100, combat.hp + 25));
  statusHud.message('Snack  +25 health  -$20', 2.5, '#9fd18b');
  audio.ding?.(880);
};

// --- Wanted level, police, theft ------------------------------------------------------------
const wanted = createWanted(statusHud);
world.wanted = wanted;
const police = createPolice({ scene, physics, world, traffic, vehicles, controls, audio, wanted, hud: statusHud, wallet, spawns, camera, cutscene });
world.police = police;
// Knocked out: wanted level and every cop reset too.
combat.on('respawn', () => { wanted.clear(true); world.crimes?.clear(); police.reset(); });
const crimes = createCrimeWitness({ physics, world, peds, police, traffic, wanted });
world.crimes = crimes;
const theft = createTheft({ scene, controls, vehicles, traffic, peds, police, wanted, physics, combat, world, crimes });
world.cutscene = cutscene; world.lighting = lighting;

// --- Minimap (Tab) ---------------------------------------------------------------------------
const heroLot = world.layout.hero;
world.places = [{ kind: 'home', x: heroLot.x, z: heroLot.z, label: '62 Grand Terrace' }, ...(world.town?.places || [])];
const minimap = createMinimap(world);
// Waypoint navigation + full map (Tab: hidden -> minimap -> full map; the full map pauses the game).
const nav = createNavigation({ scene, camera, traffic, terrain: world.terrain });
nav.load();
const mapState = () => ({ player: controls.focus(), heading: controls.mode === 'drive' && controls.car ? controls.car.body.yaw() : controls.plane ? controls.plane.yaw() : controls.player.state.facing, police: police.cars.map((c) => c.pos), stars: wanted.stars, lastSeen: police.st.lastSeen });
const mapUI = createMapUI({ world, minimap, nav, input: controls.input, canvas: renderer.domElement, getState: mapState });

// --- Stealable parked props (town car park, petrol pumps, police bay, ambulance) -------------
for (const p of world.town?.propCars || []) controls.registerProp(p);
controls.hooks.onPropSteal = (p) => {
  const car = vehicles.spawn({ type: p.type, cfg: p.cfg, paint: p.color, x: p.x, z: p.z, yaw: p.yaw });
  if (!car) return null;
  hideProp(p);
  physics.toggles[p.id]?.setEnabled(false);
  if (p.kind === 'police' || p.kind === 'ambulance') addEmergencyKit(car, p.kind);
  car.fromProp = p.id;
  return car;
};

const viewmodel = createViewmodel(lighting);
const jitter = createJitterMonitor(); // debug: camera jitter (records only while started)
const weapons = createPlayerWeapons({ scene, camera, controls, physics, world, peds, police, vehicles, traffic, breakables, particles, audio, wanted, combat, viewmodel, theft });
const copGuns = createCopGuns({ scene, police, controls, combat, world, physics, audio, fx: weapons.fx });
// Vibe: clouds + birds, zone ambience, one warm pooled light inside whichever Phase 4 shop is near,
// optional slow automatic day/night cycle (Shift+N or ?cycle; N still toggles by hand).
const skyLife = createSkyLife(scene, lighting.skyUniforms);
// Speeding: fines only when a camera / traffic cop catches you (no heat). HUD: limit sign + street chip.
const speeding = createSpeeding({ world, controls, wallet, hud: statusHud, audio });
const limitHud = createSpeedLimitHud(), placeHud = createPlaceHud({ world, wallet, right: statusHud.right });
const stunts = createStunts({ world, controls, wallet, hud: statusHud });
const speedCams = SPEEDING.CAMERAS_ENABLED ? createSpeedCameras({ scene, world, physics, controls, speeding, audio }) : { cams: [], st: { flashes: 0, checks: 0 }, update() {} }; // Phase 6.1: off by default
const trafficCops = createTrafficCops({ scene, world, physics, traffic, speeding });
const pullOver = createPullOver({ scene, world, physics, controls, speeding, hud: statusHud, wanted, traffic });
trafficCops.hooks.spot = (catcher) => pullOver.start(catcher);
const landmarks = buildLandmarks({ scene, physics, terrain: world.terrain });
const airport = createAirportOps({ scene, physics, world, controls, traffic, police, audio, cars: vehicles });
const flight = createFlight({ scene, physics, world, controls, airport, vehicles, traffic, police, peds, combat, crimes, wanted, audio, puffs, particles, camera, breakables, hud: statusHud, lighting });
physics.onStep((h) => flight.fixedUpdate(h));
const army = createArmy({ scene, physics, world, camera, puffs, particles, vehicles, traffic, police, peds, controls, combat, wanted, audio, weapons, copGuns, flight, hud: statusHud });
world.peds = peds; world.gunFx = weapons.fx;
const melee = createMelee({ controls, combat, peds, police, army, vehicles, traffic, world, audio, puffs, hud: statusHud, arsenal: weapons.arsenal });
const rigs = createRigs({ physics, world, camera, controls, vehicles, army, flight, audio, wallet, hud: statusHud, puffs });
const afloat = createAfloat({ scene, physics, world, vehicles, controls, puffs, audio, hud: statusHud });
const takeAnything = createTakeAnything({ controls, vehicles, theft, world, farmMachinery, industryMachinery, airport, army, cyclists });
world.places.push(...landmarks.places);
world.speeding = speeding;
const ambience = createAmbience(audio);
const farmAudio = createFarmAudio(audio,{machines:farmMachinery.machines,animals:farmAnimals.list});
const powerAudio = createFarmAudio(audio,{machines:[{id:world.rural.power.id+'-hum',kind:'power',pose:world.rural.power.config.hall,v:0,sleeping:false},...industryMachinery.machines],config:POWER_AUDIO});
const shopLight = new THREE.PointLight('#ffd9a8', 0, 22, 1.6);
shopLight.castShadow = false;
scene.add(shopLight); const lampLight = createLampLight(scene, shopLight); lampLight.collect(); world.lampLight = lampLight;
const shopCentres = [world.town?.interiors.storeCentre && { ...world.town.interiors.storeCentre, h: 4.2, r: 30 }, world.town?.interiors.quickStopCentre && { ...world.town.interiors.quickStopCentre, h: 3.2, r: 14 }, ...world.rural.shops.map(s=>s.light), world.town?.interiors.gunShopCentre && { ...world.town.interiors.gunShopCentre, h: 3.0, r: 14 }, ...(world.town?.shops || []).filter((s) => s.centre && !s.farmId && s.kind !== 'club').map((s) => ({ ...s.centre, h: 3.0, r: 13 }))].filter(Boolean);
const dayCycle = { on: params.has('cycle'), t: 0, period: 480 };
// Barrel & Bolt: E at the counter opens the buy menu.
const gunShop = createGunShopMenu({ arsenal: weapons.arsenal, wallet, input: controls.input, audio, hud: statusHud, combat, controls, scene, stage: world.town?.interiors.gunStage, light: shopLight });
if (world.town) world.town.hooks.openGunShop = () => gunShop.openMenu();
const shopMenu = createShopMenu({ wallet, input: controls.input, audio, hud: statusHud, combat, character: controls.player.character, controls, physics });
if (world.town) world.town.hooks.openShop = (s) => shopMenu.openMenu(s);
const music = createMusicPlayer({ master: audio });
const musicUi = createMusicPlayerUi(music);
const musicMenuOpen = () => mapUI.open || tuning.open || gunShop.open || shopMenu.open || controls.settings.open || story.phone.open || story.cam.on;
createMusicKeys({ music, ui: musicUi, input: controls.input, menuOpen: musicMenuOpen });
/** Standing somewhere inside number 62 (its rooms, in the lot's own directions). */
const inside62 = (f) => { const L = heroLot, dx = f.x - L.x, dz = f.z - L.z, c = Math.cos(L.rot), s = Math.sin(L.rot), x = dx * c - dz * s, z = dx * s + dz * c; return x > -9.3 && x < 10.1 && z > -5.9 && z < (x < 3.9 ? 3.2 : 4.9) && f.y > L.h - 0.5 && f.y < L.h + 6; };
const story = createStory({ scene, camera, controls, physics, world, lighting, vehicles, wallet, audio, hud: statusHud, combat, melee, weapons, wanted, theft, takeAnything, shopMenu, gunShop, rigs, afloat, nav, particles, puffs, flight, peds, police, crimes, cutscene, pipeline, traffic, airport, mapUI, minimap, spawns, rides, farmMachinery });
if (params.has('story')) story.start();
renderer.info.autoReset = false; // main pass + viewmodel pass both count (mirrors render before the reset)
const overlay = createOverlay(renderer, { visible: params.has('hud') });
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

world.traffic = traffic; world.puffs = puffs; world.blast = (p, r, power, by = 'car') => flight.booms.blast(p, r, power, by);
const weather = createWeather({ scene, lighting, physics, camera, audio, vehicles }); const tuning = createTuning({ lampLight, controls, wallet, combat, audio, hud: statusHud, vehicles }); tuning.restore(); const respray = createRespray({ tuning, scene, physics, world, controls, wanted, police, wallet, hud: statusHud, audio, combat }), robbery = createRobbery({ world, controls, weapons, wanted, wallet, hud: statusHud, audio, clock: story.clock, subtitles: (who, text) => story.stage.say(who, text) });
const taxi = createTaxiRide({ world, controls, traffic, police, nav, wallet, hud: statusHud, wanted, clock: story.clock, audio, combat });
const calls = addContacts({ phone: story.phone, controls, vehicles, traffic, world, wallet, wanted, police, combat, arsenal: weapons.arsenal, taxi, hud: statusHud, dubai: story.inDubai }); story.addErrands(calls);
const polair = world.policeHeli = createPoliceHeli({ scene, physics, world, controls, wanted, copGuns, puffs, audio, lampLight, lighting, combat });
const life = createPopulation({ peds, traffic, camera, world, weather, physics }); const property = world.property = createProperty({ world, controls, wallet, hud: statusHud, save: story.save, clock: story.clock, stage: story.stage });
const chatter = createChatter({ peds, controls, weapons, voice: story.voice, world, audio, camera });
const gunFear = createGunFear({ peds, controls, weapons, world, physics, chatter });
const roadRage = createRoadRage({ traffic, peds, combat, controls, wanted, missions: story.missions, world, audio, chatter });
const chases = createChases({ world, controls, nav, traffic, wallet, hud: statusHud, wanted, missions: story.missions, audio, life });
story.moreStats = () => {
  const S = story.save.data, own = property.own.list.length, au = (n) => '$' + n.toLocaleString('en-AU'), c = sideJobs.career;
  return [['Street races won', Object.values(S.races || {}).reduce((a, b) => a + b, 0)], ['Businesses', own ? own + ', ' + au(property.income) + ' a day' : 'None yet'], ['Side jobs', c.jobs ? c.jobs + ', ' + au(c.side) : 'None yet'], ['Baskets in a row', S.hoops?.best || 0], ['Golden patkas', patkas.found + ' of 10']];
};
tyreEffects({ puffs, audio, particles }); const drops = createDrops({ scene, world, peds, police, controls, wallet, arsenal: weapons.arsenal, audio, hud: statusHud });
// What Harmz bought to wear is kept with the story.
shopMenu.state.outfit = story.save.get('outfit', {}); if (Object.keys(shopMenu.state.outfit).length) controls.player.character.setOutfit(shopMenu.state.outfit); wallet.onChange(() => story.save.touch());
const club = createClubNight({ world, controls, audio, music, shopMenu, hud: statusHud, stage: story.stage }); if (club.light) shopCentres.push(club.light);
let jetsTaken = 0, inJet = false, bigStars = 0, wasBig = false;
const radio = createRadioHost({ controls, music, voice: story.voice, clock: story.clock, weather, wanted, world, events: {
  chase: () => { const b = wanted.stars >= 3; if (b && !wasBig) bigStars++; wasBig = b; return bigStars; }, jet: () => { const j = controls.mode === 'pilot' && controls.plane?.type === 'fighter'; if (j && !inJet) jetsTaken++; inJet = j; return jetsTaken; },
  bank: () => (story.missions.done.bank || 0) + (robbery.st.last?.shop === 'shop-bank' ? robbery.st.count : 0), pigeon: () => 5 - story.pigeons.left, race: () => races.st.run, boom: () => Math.floor(flight.booms.st.count / 4), club: () => club.st.drinks, van: () => cashVan.st.opened, dubai: () => story.missions.done.dubai || 0,
} });
const patkas = createPatkas({ scene, world, physics, controls, wallet, stage: story.stage, hud: statusHud, audio, save: story.save, wear(o) { Object.assign(shopMenu.state.outfit, o); controls.player.character.setOutfit(shopMenu.state.outfit); story.save.touch(); } });
const sideJobs = createSideJobs({ world, controls, peds, traffic, wallet, hud: statusHud, wanted, missions: story.missions, chases, audio, stage: story.stage, save: story.save });
const hoops = createHoops({ scene, world, controls, audio, hud: statusHud, wallet, arsenal: weapons.arsenal, save: story.save });
world.robbery = robbery; const bankJob = createBankJob({ scene, world, controls, physics, weapons, wanted, wallet, hud: statusHud, audio, puffs, particles, story, combat });
const cashVan = createCashVan({ scene, world, controls, traffic, wallet, hud: statusHud, particles, audio, puffs });
const races = createRaces({ world, controls, nav, traffic, wallet, hud: statusHud, wanted, missions: story.missions, stage: story.stage, audio, save: story.save, police });
const encounters = createEncounters({ scene, world, peds, controls, stage: story.stage, hud: statusHud, wallet, wanted, missions: story.missions, life }); weather.st.auto = life.st.on = !params.has('cam') || params.has('weather'); // tests and photographs stay dry unless they ask
window.__gta = {
  rides, stunts, weather, life, dolls, respray, robbery, taxi, polair, encounters, property, races, calls, cashVan, hoops, chases, sideJobs, drops, patkas, club, radio, tyres: { flatten, tyreHit }, chatter, gunFear, roadRage, placeHud, tuning, bankJob, tyreTracks, lampLight, story, boot, homeSpawn: spawn, afloat, melee, rigs, takeAnything, VEHICLE_TYPES, pipeline, flight, army, puffs, airport, music, musicUi, farmMachinery, farmAudio, industryMachinery, powerAudio,
  ready: false, stats: () => overlay.stats(), world, scatterStats, scene, renderer, camera, controls, physics, RAPIER, vehicles, lighting, peds, traffic, mirrors, combat, breakables, wallet, particles, spawns, wanted, police, theft, minimap, cyclists, viewmodel, cutscene, weapons, copGuns, crimes, nav, mapUI, gunShop, shopMenu, landmarks, airport, jitter, speeding, limitHud, speedCams, trafficCops, pullOver, skyLife, ambience, shopLight, dayCycle,
  debug: createDebugApi({ world, vehicles, controls, camera, lighting }),
};
const timer = new THREE.Timer();
let frames = 0, idle = 0;
warmScatter(scene); if (!params.has('notrim')) trimScene(scene); camera.updateMatrixWorld();
boot.progress(0.9); await breathe(); await pipeline.warm(scene, camera);
renderer.setAnimationLoop(() => {
  timer.update(); if (boot.open && frames > 4 && ++idle % 12) return; // behind the menu the game only ticks over
  const rdt = Math.min(timer.getDelta(), 0.1);
  const paused = mapUI.open || controls.settings.open || boot.open; // the map and the pause menu stop the world
  const dt = paused ? 0 : rdt * cutscene.timeScale * weapons.wheel.timeScale * stunts.timeScale * (world.slow || 1); // slow motion during the KO cutscene
  vehicles.setFocus(controls.focus());
  if (!paused) physics.step(dt);
  { const p = controls.plane, s = controls.player.state, c = controls.mode === 'drive' ? controls.car : null; updateViewRange(rdt, p ? p.agl : c?.cfg.air ? c.body.state.agl : s.chute ? controls.player.position.y - world.terrain.getHeight(controls.player.position.x, controls.player.position.z) : 0); }
  vehicles.sync(physics.alpha);
  flight.sync(physics.alpha, dt);
  controls.update(dt);
  cutscene.update(rdt); gunShop.update(rdt, camera); tuning.update(rdt, camera); club.after(camera); shopMenu.update(rdt, camera);
  traffic.update(dt, { player: controls.mode === 'walk' && !taxi.riding ? controls.player.position : null, night: lighting.dusk > 0.5, extra: [...police.movers(), ...cyclists.movers(), ...army.movers()] });
  { const ac = controls.mode === 'drive' ? controls.car : null; world.playerSiren = !!ac?.emergency?.on; for (const c of vehicles.cars) c.emergency?.update(dt); }
  crimes.update(dt);
  police.update(dt);
  copGuns.update(dt); polair.update(dt, rdt);
  theft.update(dt, world.terrain);
  { const f = controls.focus(); nav.update(rdt, f); minimap.update(rdt, { ...mapState(), route: nav.route, waypoint: nav.waypoint, nav }); mapUI.update(); }
  audio.setListener(controls.focus());
  ambience.update(rdt, controls.focus(), lighting.dusk);
  farmAudio.update(dt, controls.focus(), cutscene.active);
  powerAudio.update(dt, controls.focus(), cutscene.active);
  speeding.update(dt); if (!paused) { stunts.update(dt, rdt); respray.update(dt); robbery.update(dt); }
  if (!paused) { speedCams.update(dt); trafficCops.update(dt); pullOver.update(dt); landmarks.update(dt, lighting.dusk); airport.update(dt); flight.update(dt); army.update(dt, movingCars()); rigs.update(dt); afloat.update(dt); }
  limitHud.update(rdt, cutscene.active ? null : speeding.status()); placeHud.update(rdt, { p: controls.focus(), driving: controls.mode === 'drive', quiet: cutscene.active || boot.open || document.body.classList.contains('gta-menu') || story.trip?.cinema.active });
  skyLife.update(dt, { dusk: lighting.dusk });
  {
    // Warm light inside the nearest enterable shop (Terrace Central / Quick Stop) when close.
    const f = controls.focus(); let best = null, bd = 1e9;
    for (const c of shopCentres) { const d = Math.hypot(f.x - c.x, f.z - c.z); if (d < c.r && d < bd) { bd = d; best = c; } }
    if (gunShop.open) lampLight.st.k = 0; else if (best) { shopLight.intensity = best.power || 3.6; shopLight.color.set(best.colour || '#ffd9a8'); shopLight.distance = 22; lampLight.st.k = 0; } else if (inside62(f)) shopLight.intensity = 0; else lampLight.update(rdt, f, lighting.dusk); lighting.indoors = !!best && bd < best.r - 5 || inside62(f);
    if (best && !gunShop.open) shopLight.position.set(best.x, world.terrain.getHeight(best.x, best.z) + best.h, best.z);
    if (story.trip.cinema.active) { const L = world.filmLight; if (L) { shopLight.position.copy(L.p); shopLight.color.set(L.c); shopLight.intensity = L.i; shopLight.distance = L.d; lampLight.st.k = 0; } else if (lighting.dusk > 0.3) { shopLight.position.copy(filmEye.y > -1e8 ? filmEye : camera.position); shopLight.position.y += 0.75; shopLight.color.set('#ffe0bd'); shopLight.intensity = 5.5 * lighting.dusk * (world.filmLamp || 1); shopLight.distance = 14; lampLight.st.k = 0; } } // a lamp beside the film camera at night, or the glow of an explosion
  }
  if (controls.input.pressed('KeyN') && (controls.input.down('ShiftLeft') || controls.input.down('ShiftRight'))) { dayCycle.on = !dayCycle.on; statusHud.message(dayCycle.on ? 'Day/night cycle ON' : 'Day/night cycle off', 2); }
  else if (controls.input.pressed('KeyN')) dayCycle.on = false;
  if (dayCycle.on) {
    dayCycle.t += dt;
    const want = 0.5 - 0.5 * Math.cos((dayCycle.t / dayCycle.period) * Math.PI * 2);
    if (Math.abs(want - lighting.dusk) > 0.002) lighting.setDusk(want);
  }
  world.heroState = world.hero?.update(dt, { player: controls.focus(), night: lighting.dusk });
  world.town?.update(dt, { focus: controls.focus(), dusk: lighting.dusk });
  farmMachinery.update(dt, physics.alpha, lighting.dusk);
  industryMachinery.update(dt, physics.alpha, lighting.dusk);
  combat.update(dt);
  breakables.update(dt, controls.focus());
  particles.update(dt);
  tyreTracks.update(dt);
  puffs.update(dt, camera, scene.fog, lighting.hemi);
  world.farLand.update(camera.position); world.water.update(camera.position, scene.fog.far); world.meadow.update(camera);
  statusHud.update(dt, { health: combat.hp, carHealth: controls.mode === 'drive' && controls.car ? controls.car.health : null, cash: wallet.cash, stars: world.wanted?.stars || 0, searching: world.wanted?.searching || false, armour: combat.armour, clock: story.st.on ? story.clock.text() : '' });
  { const mc = (world.movers = movingCars()), ctx = { focus: controls.focus(), player: controls.mode === 'walk' ? controls.player.position : null, cars: mc, drama: wanted.stars > 0 && wanted.stars < 4, rain: weather.st.rain }; peds.update(dt, ctx); farmAnimals.update(dt, ctx); cyclists.update(dt, { focus: ctx.focus, cars: mc }); }
  const lit = controls.car && controls.car.lights ? controls.car : vehicles.cars.find((c) => c.lights) || null;
  headlights.update(dt, lit, lighting.dusk);
  const film = story.trip.cinema.active && filmEye.y > -1e8; // sky and shadows go where the film camera was a frame ago
  lighting.update(dt, film ? filmEye : preset.noFog && controls.mode === 'fly' ? preset.target : controls.focus(), film ? filmEye : camera.position);
  if (preset.noFog && controls.mode === 'fly') scene.fog.far = 1e5;
  world.terrain.updateVisibility(controls.focus(), scene.fog.far);
  if (controls.cameraMode === 'cabin') mirrors.update(renderer, scene, controls.car, dt); else mirrors.resetGuard();
  debugDraw.update(controls.focus());
  if (cutscene.active) { controls.player.character.mesh.visible = true; controls.player.character.setHeadVisible(true); }
  melee.update(dt); weapons.update(dt, rdt); // guns: input, IK hold pose, hitscan, effects, viewmodel
  // Music follows real time even when the map pauses the world or a cutscene slows it.
  const musicDriving = controls.mode === 'drive' && !!controls.car && !controls.car.dead;
  music.update(rdt, musicDriving, cutscene.active || story.voice.speaking); // music steps back while somebody talks
  musicUi.update(rdt, musicDriving, controls.input.pointerLocked, controls.cameraMode === 'cinematic', cutscene.active, musicMenuOpen());
  if (!paused) weather.update(dt || 0, { clock: story.clock, away: controls.focus().x > 4000, inCar: controls.mode === 'drive' && controls.cameraMode === 'cabin' });
  if (!paused) life.update(rdt, { focus: controls.focus(), hour: story.clock.running ? story.clock.hour : lighting.dusk > 0.5 ? 21 : 13 });
  if (!paused) { taxi.update(dt, rdt); encounters.update(dt); property.update(dt); races.update(dt); calls.update(dt); cashVan.update(dt); bankJob.update(dt); hoops.update(dt); chases.update(dt); sideJobs.update(dt); drops.update(dt); patkas.update(dt); club.update(dt); radio.update(dt); roadRage.update(dt); chatter.update(dt); gunFear.update(dt); }
  story.update(dt, rdt); // before the pictures are drawn, after everything moved
  if (story.trip.cinema.active) { world.town.showAround(camera.position); world.terrain.updateVisibility(camera.position, scene.fog.far); filmEye.copy(camera.position); } else filmEye.y = -1e9; // a film may be somewhere else entirely
  controls.input.endFrame();
  updateVehicleView(scene, camera);
  updateScatter(scene, camera);
  updatePeopleView(camera);
  story.pov(renderer);
  renderer.info.reset();
  pipeline.render(scene, camera, rdt);
  if (!story.cam.on) viewmodel.render(renderer);
  story.after(renderer);
  if (jitter.enabled) jitter.record(camera, { dt: rdt, steps: physics.lastSteps, focus: controls.focus(), shake: Math.max(controls.chase.state.shake || 0, controls.cabin.state.shake || 0, controls.player.state.recoil || 0), tag: controls.cameraMode });
  overlay.update(dt, `${controls.debugText()}
${combat.lastDamageText()}`);
  if (++frames > 3) window.__gta.ready = true;
});
if (!boot.skip) startMenu({ boot, story, controls, wallet, renderer, ready: () => frames > 3 });
