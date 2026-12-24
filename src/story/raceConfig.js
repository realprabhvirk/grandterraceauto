// Street races: where they run and how good the others are. Corners are labels on the map or [x, z]; the way between them follows the lanes.
export const RACE = {
  list: [
    { id: 'dash', name: 'Downtown Dash', corners: ['City Hall', 'Terrace Stadium', 'Terrace Beach', 'City Parking', 'Terrace Tower', 'City Hall'], entry: 100, prize: 600, top: 128 },
    { id: 'north', name: 'Northgate Circuit', corners: ['Police Station', 'Northgate Plaza', 'Industrial Estate', 'City Hall', 'Police Station'], entry: 200, prize: 1100, top: 140 },
    { id: 'long', name: 'Motorway Run', corners: ['Terrace Stadium', [480, -254], [900, -254], 'Industrial Estate', 'Northgate Plaza', [820, -250], [400, -250], 'Police Station', 'City Hall'], entry: 400, prize: 2400, top: 205 },
  ],
  rivals: ['traffic-x5', 'traffic-x2', 'traffic-x4'], names: ['Nitro Nina', 'Dutchie', 'The Tax Man'], // hypercar, supercar, motorbike (trafficManager EXTRAS)
  skill: [0.97, 0.93, 0.9],        // share of the racing line's pace
  grid: 9, gate: 150, ring: 12,    // m between cars on the grid, between checkpoints, checkpoint radius
  count: 3, side: 8.5, brake: 9, pull: 6.5, // countdown s; cornering, braking and pulling away, m/s2
  catchUp: { per: 220, ahead: -0.24, behind: 0.16 }, // a rival this far ahead eases off, this far behind pushes on
  pass: { look: 34, lane: 2.9, room: 1.9 }, // overtaking: m ahead, m across
  lost: 260, start: 6,             // m off the route that ends it; m to the start board
};
