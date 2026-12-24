# 021 Stealable, flyable aircraft, military base, fighter jets and the army

Owner's request (24 Dec 2026): fix the aeroplane model, make planes stealable and flyable, with crash physics. Stealing an
aeroplane = 4 stars and it gets fired at. Add a military base with fighter jets that carry missiles; stealing a fighter =
the whole army attacks. This replaces the older rules "no explosions" and "military only fires blanks" (switches in
`src/military/militaryConfig.js`, on). Still true: fictional army, no real insignia, no blood or gore, adults only.

## Steps
1. Models: light plane with a real cabin, jets with proper cockpit glass. [x]
2. `src/flight/flightConfig.js` (every number), `flightModel.js` (pure physics, unit tested in Node). [x]
3. `src/flight/aircraftBody.js`: dynamic Rapier body, three sprung wheels, contact measurement, wings / tail that break
   off, wreck, water. Used by the player's plane, abandoned planes and shot-down planes. [x]
4. `src/flight/flight.js`: theft from the airport, board / leave / parachute, cameras, HUD, sounds, explosions. [x]
5. Wanted: `theftPlane` = 4 stars at once, `theftJet` = 5. Radar sees anything above 25 m; below that you can hide. [x]
6. Base on the graded Stoneleaf Garrison pad: airfield, shelters with fighters, tower, barracks, tanks, trucks, guns. [x]
7. Fighter weapons (cannon, homing missiles, flares) and the army's (soldiers, guns, launchers, tanks, interceptors). [x]
8. Tests: `scripts/flightUnit.mjs`, `scripts/flighttest.mjs`, `scripts/armytest.mjs`; then the older suites that share code. [x]
