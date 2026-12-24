// One small save for the whole story (localStorage, survives reloads). Tests can start clean with ?newgame.
import { STORY } from './storyConfig.js';
export function createStorySave() {
  let d = {}; try { if (!new URLSearchParams(location.search).has('newgame')) d = JSON.parse(localStorage.getItem(STORY.save) || '{}') || {}; } catch { d = {}; }
  let t = 0;
  const api = {
    data: d, get: (k, def) => (d[k] === undefined ? (d[k] = def) : d[k]), set(k, v) { d[k] = v; t = 1; },
    touch() { t = 1; }, flush() { t = 0; try { localStorage.setItem(STORY.save, JSON.stringify(d)); } catch { /* private window */ } },
    reset() { for (const k of Object.keys(d)) delete d[k]; api.flush(); }, update(dt) { if (t > 0 && (t -= dt) <= 0) api.flush(); },
  };
  return api;
}
