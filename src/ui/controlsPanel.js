// Controls help panel (bottom-left). Content switches between on-foot and driving.
// Toggle with ? (or H on foot - H is the horn in a car). Auto-dims after a while.
import { injectStyles } from './uiStyle.js';

const k = (key) => `<span class="gta-key">${key}</span>`;
const music = `${k('T')}music ${k('/')}play/pause ${k(', .')}tracks ${k('[ ]')}seek<br>
    ${k('- =')}music volume ${k('\\')}shuffle ${k(';')}repeat`;
const PAGES = {
  walk: `<b>On foot</b><br>
    ${k('WASD')}move ${k('Shift')}run ${k('Space')}jump ${k('Ctrl')}crouch<br>
    ${k('left click')}punch (keep clicking for a combo) ${k('right click')}block<br>
    Hold ${k('Q')}weapon wheel, tap to draw ${k('1-4')}guns ${k('R')}reload<br>
    Hold ${k('G')}+${k('1-4')}wave, dance, sit, point<br>
    ${k('F')}get in anything ${k('E')}doors ${k('C')}camera ${k('N')}day / night ${k('M')}mute<br>
    ${k('F2')}debug fly cam ${k('F3')}stats ${k('F4')}colliders ${k('?')}hide<br>${music}`,
  drive: `<b>Driving</b><br>
    ${k('W')}accelerate ${k('S')}brake / reverse ${k('A D')}steer<br>
    ${k('Space')}handbrake ${k('Shift')}boost ${k('H')}horn ${k('L')}lights<br>
    ${k('B')}look behind ${k('R')}flip upright ${k('F')}get out ${k('C')}camera<br>
    ${k('Y')}siren ${k('N')}day / night ${k('M')}mute ${k('?')}hide<br>
    Helicopter: ${k('Space')}up ${k('Shift')}down ${k('Q E')}sideways &nbsp; Forklift: ${k('Q E')}lift<br>
    Tank, jeep, helicopter: ${k('mouse')}aim ${k('left click')}fire ${k('right click')}second weapon<br>${music}`,
  pilot: `<b>Flying</b><br>
    ${k('W S')}power up / down, brake ${k('Shift')}afterburner (jet)<br>
    ${k('mouse')}or ${k('← ↑ ↓ →')}steer: up lifts the nose ${k('A D')}roll ${k('Q E')}rudder<br>
    ${k('G')}wheels ${k('I')}swap up / down ${k('C')}camera ${k('B')}look behind ${k('V')}look around<br>
    ${k('F')}get out, or bail out in the air ${k('N')}day / night ${k('?')}hide<br>
    Jet: ${k('left click')}cannon ${k('right click')}missile ${k('X')}flares`,
  fly: `<b>Debug fly</b><br>
    ${k('WASD')}fly ${k('Space/E')}up ${k('Ctrl/Q')}down ${k('Shift')}fast<br>
    ${k('1-7')}camera presets ${k('F2')}back ${k('F4')}colliders<br>${music}`,
};

export function createControlsPanel() {
  injectStyles();
  const el = document.createElement('div');
  el.className = 'gta-panel gta-fade';
  el.style.cssText += 'left:12px;bottom:12px;font-weight:500;font-size:12px;line-height:1.85';
  document.body.appendChild(el);
  let page = '', shown = true, timer = 0;
  const render = () => { el.style.opacity = shown ? (timer > 14 ? '0.45' : '1') : '0'; };
  return {
    el,
    setPage(p) { if (p !== page) { page = p; el.innerHTML = PAGES[p] || ''; timer = 0; render(); } },
    toggle() { shown = !shown; timer = 0; render(); },
    hide() { shown = false; render(); },
    update(dt) { if (shown && timer <= 14) { timer += dt; if (timer > 14) render(); } },
  };
}
