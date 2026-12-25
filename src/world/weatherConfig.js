// Weather numbers (src/world/weather.js).
export const WEATHER = {
  wet: false,                                           // false: it never rains on its own (it costs frames); true: rain and storms are back
  kinds: { clear: { over: 0, rain: 0 }, cloudy: { over: 0.62, rain: 0 }, rain: { over: 0.92, rain: 0.7 }, storm: { over: 1, rain: 1, storm: true } },
  block: 3, firstRain: 15,                              // hours one kind lasts; the first day stays dry until then
  odds: { clear: 0.56, cloudy: 0.74, rain: 0.92 },      // running total; the rest are thunderstorms
  clouds: 14, start: 7, soak: 9, dry: 45,               // real seconds for the sky to close, rain to build, ground to get wet and to dry
  drops: 5200, splashes: 260, box: [34, 20], fall: 17, streak: 0.034, wind: [2.6, 1.1], alpha: 0.42, // streak: seconds of travel one line shows
  boltEvery: [5, 16],                                   // seconds between lightning strikes
  grip: 0.88,                                           // of the dry grip on a soaked road
  farther: 0.5,                                         // of the clear view in the heaviest rain
};
