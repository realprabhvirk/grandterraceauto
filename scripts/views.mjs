// Visual comparison harness: one browser, one page load, fixed viewpoints across the whole game.
// Usage: .\dev.cmd node scripts/views.mjs <outDir under shots/> [view ...]    (GTA_URL overrides the server)
//        VIEWS_COST=1 also measures the uncapped frame time of each view.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [out = 'views', ...only] = process.argv.slice(2);
const dir = `shots/${out}`;
mkdirSync(dir, { recursive: true });
// name: [x, y above ground, z, target x, target y above ground, target z, dusk]
const VIEWS = {
  hero: 'hero-34', heroFront: 'hero-front', street: 'street', overview: 'overview', cars: 'cars', heroCar: 'hero-car',
  town: [462, 4, -84, 500, 2.5, -90], townStreet: [470, 1.8, -88, 520, 2.5, -87], plaza: [745, 6, -92, 790, 8, -60],
  plazaBench: [752, 1.8, -84, 775, 1.5, -50], truck: [790, 1.8, -34, 779, 1.6, -28], signals: [402, 1.8, -78, 422, 3, -92], stop: [470, 1.8, -90, 462, 1.4, -100],
  beach: [800, 5, 60, 830, 0, 110], tower2: [868, 2, 104, 859, 3, 90], pier: [792, 2.2, 58, 802, 0, 100], beachSand: [735, 1.8, 100, 770, 1, 88], kiosk: [712, 1.8, 66, 704, 1.6, 52], northgate: [545, 3, -371, 480, 2.5, -345], industrial: [835, 7, -300, 880, 3, -330], dock: [700, 2, -300, 740, 4, -325],
  airport: [520, 9, -545, 560, 3, -600], farm: [-980, 6, 180, -1010, 1, 215], power: [-335, 12, -480, -335, 8, -560],
  wattle: 'overview', bush: [-120, 6, -120, -160, 4, -160], park: [452, 3, -8, 470, 1.5, -20], bandstand: [458, 2, 0, 446, 2, 10], billboard: [620, 2, -250, 602, 7, -270], cityHall: [500, 2, -20, 530, 12, -20], stadium: [452, 14, 60, 450, 3, 112], palms: [770, 2, 52, 800, 3, 58], farmField: [-1010, 2.2, 129, -1040, 1, 150],
  tower: [700, 1.8, -84, 640, 14, -105], office: [470, 2, -224, 490, 6, -200], shopNight: [462, 1.8, -84, 440, 2.6, -96, 1], towerNight: [700, 1.8, -84, 640, 14, -105, 1], shops: [462, 1.8, -84, 440, 2.6, -96],
  carpark: [470, 3, -330, 470, 1, -300], station: [386, 2.4, -92, 397, 1, -106], parade: [640, 1.7, -79, 600, 1.5, -80],
  barn: [-22, 2.2, -318, -42, 3, -345], paddock: [-122, 2, -440, -118, 0.8, -462], field: [-140, 3, -392, -122, 1.2, -408], gates: [575, 4, -636, 545, 4, -590], hangars: [800, 5, -655, 815, 6, -605], atc: [725, 4, -590, 705, 14, -560], terminal: [560, 4, -528, 530, 5, -550], fuelTanks: [310, 3, -625, 275, 4, -600],
  windFarm: [-1424, 3, -88, -1453, 16, -120], powerYard: [-312, 3, -520, -304, 4, -550], cooling: [-395, 4, -530, -395, 11, -580], crane: [888, 3, -412, 920, 11, -448], tvTower: [480, 20, 170, 440, 40, 232],
  gate: [-462, 3, -243, -492, 2.2, -256], baseAir: [-520, 60, -480, -650, 0, -640], shelters: [-600, 4, -640, -610, 2.5, -597], jet: [-566, 2.4, -612, -572, 1.8, -598], motorpool: [-800, 7, -205, -755, 1, -238], parade2: [-570, 5, -205, -610, 1.5, -240], pads: [-852, 5, -190, -852, 2, -215], baseTower: [-540, 3, -628, -515, 11, -597], bunkers: [-770, 4, -262, -785, 2, -300], range: [-1059, 3, -258, -1059, 2, -335], baseRun: [-520, 3, -700, -900, 0, -712], flak: [-548, 3, -566, -556, 2, -576],
  baseNight: [-575, 9, -650, -600, 3, -597, 1], gateNight: [-462, 3, -243, -492, 2.2, -256, 1],
  cityHall2: [488, 14, -52, 540, 14, -20], hallDoor: [517, 2.6, -14, 534, 6, -21], hallTop: [500, 34, -40, 539, 29, -20], pitch: [420, 3, 112, 480, 6, 118], seats: [450, 5, 132.5, 440, 2, 112], stadiumAir: [380, 55, 50, 450, 3, 112],
  jetbridge: [560, 3, -600, 548, 4, -578], terminalAir: [470, 30, -470, 540, 4, -560], hangarIn: [775, 3, -622, 775, 7, -590], apGate: [676, 3, -560, 663, 1.5, -578],
  shed: [-112, 2.4, -365, -127, 2, -388], silo: [8, 3, -322, 24, 7, -344], windmill: [76, 3, -440, 65, 6, -456], hay: [-72, 2, -362, -79, .8, -370], scarecrow: [-101, 1.8, -404, -105, 1.4, -408],
  powerHall: [-352, 3, -526, -372, 4, -545], powerStore: [-250, 4, -524, -267, 2, -540], transformer: [-311, 2.4, -539, -303, 3, -548], towerMouth: [-440, 40, -545, -400, 16, -580], turbine: [-1425, 4, -100, -1453, 24, -120], windOffice: [-1427, 3, -52, -1441, 2, -66],
  lake: [205, 4, -140, 160, -3, -190], lakeAir: [330, 60, -90, 170, 0, -220], bridge1: [262, 2, -60, 286, 1, -84], bridge2: [292, 3, -236, 271, 0, -252], river: [289, 1.2, -20, 272, -3, 20], jetty: [222, 2.4, -150, 213, 0.5, -166], pond: [225, 5, 90, 190, 0, 125], marina: [718, 3, 98, 701, 1, 120], gumJetty: [128, 3, -426, 117, 0, -444],
  airTown: [470, 190, 60, 470, 0, -80], airTown2: [640, 190, 60, 640, 0, -80], airDown: [840, 190, 60, 840, 0, -80], airNorth: [475, 170, -230, 475, 0, -375], airInd: [835, 170, -230, 835, 0, -375], airSub: [0, 170, 190, 0, 0, 40], airSub2: [110, 150, 30, 110, 0, -100], airWest: [-300, 220, 250, -300, 0, 0], airEmpty: [0, 200, -480, 0, 0, -640],
  yard1: [372, 2, -120, 392, 0, -160], yard2: [560, 3, -40, 545, 0, -10], yard3: [660, 2.2, -130, 640, 1, -160], yardInd: [735, 4, -345, 720, 0, -318], ngHouse: [352, 2.2, -389, 350, 0.8, -372], ngBack: [375, 9, -345, 372, 0, -330], subHouse: [-2, 3, -4, 12, 1, 12], meadow1: [-60, 1.7, -60, -90, 0, -90], meadow2: [60, 1.7, -560, 40, 0, -590], meadow3: [-700, 2, 215, -690, 0, 235], paddock2: [-122, 2.2, -440, -118, 0.5, -458], woods: [-250, 2, 60, -290, 6, 80],
  heroNight: 'hero-34-dusk', townNight: [462, 4, -84, 500, 2.5, -90, 1], plazaNight: [745, 6, -92, 790, 8, -60, 1],
};
const names = only.length ? only : Object.keys(VIEWS);
const cost = process.env.VIEWS_COST === '1';
const args = ['--use-angle=d3d11', '--ignore-gpu-blocklist'];
if (cost) args.push('--disable-frame-rate-limit', '--disable-gpu-vsync');
const browser = await chromium.launch({ channel: 'msedge', headless: true, args });
const errors = [];
try {
  const page = await browser.newPage({ viewport: cost ? { width: 960, height: 540 } : { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(new URL('?cam=hero-34&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  const { cameraPreset } = await page.evaluate(() => ({ cameraPreset: !!window.__gta.debug.view }));
  if (!cameraPreset) throw new Error('debug.view() is missing');
  for (const n of names) {
    await page.evaluate((v) => window.__gta.debug.view(v), VIEWS[n]);
    await page.waitForTimeout(cost ? 900 : 1300);
    let extra = '';
    if (cost) {
      const ms = await page.evaluate(() => new Promise((r) => { const t0 = performance.now(); let k = 0; const f = () => (performance.now() - t0 > 2000 ? r((performance.now() - t0) / k) : (k++, requestAnimationFrame(f))); f(); }));
      extra = `  ${ms.toFixed(1)} ms/frame`;
    } else await page.screenshot({ path: `${dir}/${n}.jpg`, type: 'jpeg', quality: 86 });
    const i = await page.evaluate(() => ({ c: window.__gta.renderer.info.render.calls, t: window.__gta.renderer.info.render.triangles }));
    console.log(`${n.padEnd(12)} calls ${String(i.c).padStart(4)}  tris ${i.t}${extra}`);
  }
} finally { await browser.close(); }
if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 10).join('\n')); process.exit(1); }
