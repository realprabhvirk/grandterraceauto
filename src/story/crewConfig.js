// The crew and the people they fall out with: how they look, what they can do, where they are, and everything they say.
// Prabh sells burgers and is not a burger man. Linky is between jobs and is paid every Friday. Haider fixes engines.
const DARK = '#17181b', FACE = { build: 'p', skin: '#b98258', skinShade: '#b98258', hair: '#14110f', hairStyle: 'fade', eyes: '#2b2420', belt: '#0c0c0d', socks: '#0f1012', shoes: '#121214', soles: '#0a0a0b', feet: 'dress', extras: ['face.goatee.p', 'face.shades.p', 'extra.watch.p'] }; // Prabh

export const CREW = {
  prabh: {
    id: 'prabh', name: 'Prabh', job: 'Burgers', weapon: 'pistol', hp: 260, aim: 2.1, fist: 26,
    // The loading picture: black suit, white shirt, black tie, sunglasses, clipped sides, chin beard, steel watch. He changes now and then.
    look: { ...FACE, top: 'suit', shirt: DARK, shirtTrim: '#0e0f11', shorts: DARK, legs: DARK },
    wardrobe: [
      { ...FACE, top: 'suit', shirt: DARK, shirtTrim: '#0e0f11', shorts: DARK, legs: DARK }, { ...FACE, top: 'shirt', shirt: '#eceae3', shirtTrim: '#eceae3', shorts: DARK, legs: DARK },
      { ...FACE, top: 'suit', shirt: '#1d2740', shirtTrim: '#6b1f2a', shorts: '#1d2740', legs: '#1d2740' }, { ...FACE, top: 'jacket', shirt: '#1b1412', shirtTrim: '#0f0f10', shorts: '#23262d', legs: '#23262d' },
      { ...FACE, top: 'suit', shirt: '#43474e', shirtTrim: '#17191d', shorts: '#43474e', legs: '#43474e' }, { ...FACE, top: 'polo', shirt: '#15171b', shirtTrim: '#c79a4a', shorts: '#2b2d33', legs: '#2b2d33' }, { ...FACE, top: 'shirt', shirt: '#24262b', shirtTrim: '#24262b', shorts: '#15161a', legs: '#15161a' },
    ],
    // What he wears behind the counter.
    work: { ...FACE, hairStyle: 'cap', cap: '#a8281f', top: 'polo', shirt: '#a8281f', shirtTrim: '#f2c53d', shorts: '#1c1d20', legs: '#1c1d20', shoes: '#1a1a1c', feet: 'sneaker', apron: '#2a2326', extras: ['face.goatee.p', 'extra.watch.p', 'extra.apron.p'] },
  },
  linky: {
    id: 'linky', name: 'Linky', job: 'Between jobs', weapon: 'pistol', hp: 200, aim: 0.22, fist: 11, // he misses on purpose
    look: { skin: '#e0ab84', skinShade: '#e0ab84', hair: '#6e3a1c', hairStyle: 'curls', eyes: '#5a4630', top: 'bigtee', shirt: '#ece9e1', shirtTrim: '#dedbd2', shorts: '#1b1c20', legs: '#1b1c20', belt: '#111113', socks: '#efe9de', shoes: '#eeece6', soles: '#d9d5cb' },
  },
  haider: {
    id: 'haider', name: 'Haider', job: 'Engines', weapon: 'smg', hp: 260, aim: 1.8, fist: 24,
    // Thick dark hair falling into the forehead, strong brows, clean-shaven; a black down jacket over a cream cable knit, dark jeans.
    look: { build: 'm', head: 'q', skin: '#cf9d76', skinShade: '#cf9d76', hair: '#15110f', hairStyle: 'fringe', eyes: '#3a2517', top: 'puffer', shirt: '#26282e', shirtTrim: '#e9e1d0', shorts: '#191c25', legs: '#191c25', belt: '#111113', socks: '#1a1b1d', shoes: '#17181b', soles: '#d9d5cb' },
  },
  /** The Esplanade Boys: hoodies, tracksuits, no plan. */
  gang: ['#2a2f3d', '#3a2228', '#24352e', '#31313a'].map((c, i) => ({ skin: ['#d9a27c', '#8a5a3c', '#c48f68', '#e2b08c'][i], skinShade: ['#d9a27c', '#8a5a3c', '#c48f68', '#e2b08c'][i], hair: ['#2a1d14', '#120e0c', '#1c1613', '#5a3a22'][i], hairStyle: ['cap', 'short', 'bald', 'cap'][i], cap: ['#15171b', '#15171b', '#15171b', '#e8e4da'][i], eyes: '#2b2420', top: ['hoodie', 'jacket', 'hoodie', 'jacket'][i], shirt: c, shirtTrim: '#d8d4ca', shorts: '#1f2126', legs: '#1f2126', belt: '#111113', socks: '#efe9de', shoes: '#e9e6df', soles: '#c9c5bb', build: 'm' })),
  /** The men Big Yahu rents: grey suits, sunglasses at night. */
  guards: ['#5b6068', '#4a5058', '#666a70'].map((c, i) => ({ skin: ['#d9a27c', '#c48f68', '#8a5a3c'][i], skinShade: ['#d9a27c', '#c48f68', '#8a5a3c'][i], hair: ['#2a1d14', '#1c1613', '#120e0c'][i], hairStyle: ['short', 'fade', 'bald'][i], eyes: '#2b2420', top: 'suit', shirt: c, shirtTrim: '#5a1f26', shorts: c, legs: c, belt: '#0c0c0d', socks: '#0f1012', shoes: '#121214', soles: '#0a0a0b', feet: 'dress', build: 'm', extras: ['face.shades.m'] })),
};

export const FIGHT = {
  see: 52, range: { pistol: 34, smg: 30, rifle: 46 }, keep: [9, 17],           // m: notices, shoots, likes to stand off
  burst: { pistol: [2, 0.34, 1.5], smg: [5, 0.11, 1.7], rifle: [3, 0.2, 1.8] }, // rounds, s between them, s between bursts
  dmg: { pistol: 9, smg: 5, rifle: 11 }, toPlayer: 0.62, acc: 0.42,              // of the player's own guns; share that Harmz takes; chance at 10 m
  goon: { hp: 85, aim: 0.8, fist: 8, walk: 1.7, run: 4.9 }, boss: { hp: 420, aim: 1.15 },
  punch: { reach: 1.35, wind: 0.5, gap: [0.75, 1.5] }, turn: 9, probe: 1.5, lie: 6, fade: 1.3, up: 9,  // m, s, s; rad/s; m ahead that has to be clear; s on the ground before they fade / before a friend gets up
};
export const FOLLOW = {
  slots: [[-1.25, -1.7], [1.25, -1.9], [0, -3.0]], near: 1.1, walk: 2.4, run: 7.9, catchUp: 46, stuck: 2.6, // m beside and behind; m/s; m and s after which they turn up again out of sight
  arrive: [24, 38], board: 2.4, max: 3,                                         // m away they come from; s they may take to a door
};
/** Seats besides the driver's: [across (1 = the driver's distance, other side), up, back] in m, by kind of vehicle. */
export const SEATS = {
  front: [[-1, 0, 0]], five: [[-1, 0, 0], [-1, 0.03, -0.86], [1, 0.03, -0.86]],
  kinds: { sedan: 'five', saloon: 'five', royale: 'five', hatch: 'five', suv: 'five', jeep: 'five', ute: 'front', van: 'front', supercar: 'front', hypercar: 'front', truck: 'front', bus: 'front', speedboat: 'five', cruiser: 'five', heli: 'five' },
};

export const JOBS = {
  pay: { crew1: 1500, crew2: 2200, crew3: 3000, crew4: 1800, crew5: 2500, crew6: 15000 }, again: 0.4, // $; share for playing it again
  wait: { crew1: 6, crew2: 30, crew3: 40, crew4: 40, tea: 20, crew5: 30, crew6: 20 },                     // s of play after the job before it until the next text comes
  tail: { near: 17, far: 125, warn: 26, lose: 95, patience: 5, top: 46 },   // m, s, km/h
  chase: { top: 92, far: 240, smoke: 45 }, record: 7, boss: 2,
};

/** Everything said out loud. [who, text] by job and moment; recorded in tools/voices. */
export const LINES = {
  crew1: {
    counter: [['Prabh', 'Welcome to Angry Jack\'s. Do you want fries with that?'], ['Harmz', 'Number four. No pickles.'], ['Prabh', 'Round the back. Two minutes. I am on my break.']],
    back: [['Harmz', 'Jeez. You own a suit?'], ['Prabh', 'The burgers are real. Everything else is business.'], ['Prabh', 'This is Linky. He is unemployed, so he is always free.'], ['Linky', 'Between jobs, bro. Between jobs.'], ['Prabh', 'Three family boxes, three addresses. Do not open them.']],
    box: [['Linky', 'Smells like money in here.']],
    trap: [['Linky', 'Oh shit. Prabh? Who are these guys?'], ['Prabh', 'Not customers.']],
    after: [['Harmz', 'Jeez. That was a setup.'], ['Prabh', 'They knew the order. Nobody knows the damn order.'], ['Linky', 'Lucky guess, bro.']],
    end: [['Prabh', 'You did well. Eat something. It is on the house.']],
  },
  crew2: {
    start: [['Prabh', 'A man at the estate owes me a ledger and an apology.'], ['Linky', 'I will watch the car. Somebody has to.']],
    open: [['Prabh', 'Left side is yours. The rest of these shits are mine.'], ['Harmz', 'Jeez. How many are there?']],
    ledger: [['Prabh', 'Got it. Walk. Do not run.']],
    police: [['Prabh', 'Shit. Police? We have been here four minutes.'], ['Prabh', 'Where is Linky? Where is my car?']],
    end: [['Harmz', 'He says the battery died. Jeez.'], ['Prabh', 'It is a new battery.']],
  },
  crew3: {
    meet: [['Prabh', 'This is Haider. From Baghdad. He fixes engines.'], ['Haider', 'I also fix problems. That costs more.'], ['Linky', 'I do not know this guy. I do not trust this guy.'], ['Prabh', 'I do not trust anybody. That is why I am alive.']],
    car: [['Haider', 'There. The silver one. Be gentle with her.']],
    alarm: [['Haider', 'Shit, that was fast. Somebody called before we touched it.'], ['Harmz', 'Jeez, jeez, jeez.']],
    end: [['Haider', 'My garage. Nobody will find a car in there.'], ['Haider', 'Ask yourself who knew. I met you an hour ago.']],
  },
  crew4: {
    start: [['Prabh', 'Cold chain. Meat in, money out. Container under the crane.']],
    call: [['Linky', 'I have to take this. One second.']],
    empty: [['Harmz', 'Jeez. There is nothing in here. One feather.'], ['Prabh', 'Shit. Get down!']],
    hit: [['Prabh', 'Shit, I am hit! Keep shooting!'], ['Harmz', 'Fuck. Stay with me!']],
    haider: [['Haider', 'Behind me! Move your ass!']],
    trio: [['Haider', 'Like a bad film, this.'], ['Harmz', 'Jeez, just shoot!']],
    after: [['Harmz', 'Jeez, Haider. Where did you come from?'], ['Haider', 'I was in the area. I am always in the area.'], ['Prabh', 'Four people knew about tonight. One of them was not here.']],
  },
  tea: { // Haider at his aunt's table: where he comes from
    talk: [['Haider', 'My father fixed buses in Baghdad. I held the torch. At six I knew every bolt.'], ['Haider', 'I studied engineering. Then one morning there was no university any more.'], ['Haider', 'We left with one bag. He packed the tools. My mother packed the photographs.'], ['Haider', 'Here they wanted papers. So I fix cars at night, and I read in the day.'], ['Harmz', 'Jeez. So why did you come back for us?'], ['Haider', 'Because I know how it is when nobody comes back.'], ['Aunty', 'Enough talking. Eat. You are both too thin.']],
  },
  crew5: {
    start: [['Haider', 'I put a tracker on his car. Tell me I am wrong.']],
    close: [['Haider', 'Not so close. He has mirrors.']], far: [['Haider', 'You are losing him.']],
    meet: [['Linky', 'The bank. The docks. The burger shop. I gave you all of it.'], ['Big Yahu', 'And I gave you money. Every Friday. The birds do it for free.'], ['Linky', 'Harmz is my friend, you know.'], ['Big Yahu', 'Yes. That is why it costs extra.']],
    seen: [['Linky', 'Shit. Who is there?'], ['Haider', 'Run. I have the engine on.']],
    end: [['Prabh', 'Play it again.'], ['Prabh', 'He ate at my table.'], ['Harmz', 'Jeez. I picked up his laundry.']],
  },
  crew6: {
    table: [['Prabh', 'Number four, Linky. No pickles.'], ['Linky', 'Shit, bro. It was only business. You of all people know that.'], ['Prabh', 'You sat at my table. You know my mother by name.'], ['Linky', 'He pays every Friday. You pay in burgers.'], ['Haider', 'And the docks? We were supposed to die there.'], ['Harmz', 'What the fuck, Linky. I thought you were my friend.'], ['Prabh', 'You know how my business ends, Linky.']],
    runs: [['Haider', 'He is running. Of course he is running, the little shit.']],
    walk: [['Prabh', 'No running. We walk.']],
    pier: [['Linky', 'Yahu! Where are your people?']],
    boat: [['Linky', 'You will never catch me on the water!'], ['Prabh', 'I packed him something for the road.']],
    after: [['Harmz', 'Jeez.'], ['Haider', 'Is that on the menu?'], ['Prabh', 'It is now.']],
    seat: [['Prabh', 'There is a free seat. It is yours, Haider.'], ['Haider', 'Only if I drive.'], ['Harmz', 'Jeez. Nobody drives but me.']],
  },
  come: { prabh: 'On my way. I will tell them my mother is sick.', linky: 'Nothing else to do, bro.', haider: 'Where do you need me?' },
  home: { prabh: 'Back to the fryer.', linky: 'Text me, bro.', haider: 'Call me if it breaks.' },
  fight: { prabh: 'Wrong order, my friend.', linky: 'My gun jammed again!', haider: 'On your left!' },
  hello: { prabh: 'Not here. Here I sell burgers.', linky: 'Just looking at jobs, bro. Online.', haider: 'Every engine tells you who drove it.', aunty: 'Haider reads too much and sleeps too little. Tell him.' },
};
/** What Calls says about each of them, and how it changes. */
export const ABOUT = {
  prabh: ['Sells burgers. Among other things.', 'Family.'],
  linky: ['Always free. Unemployed, he says.'],
  haider: ['New. Nobody vouches for him.', 'Came back for you at the docks.', 'Family. He has the free seat.'],
};
/** Texts: [contact, text]. */
export const TEXTS = {
  crew1: ['prabh', 'Come and see me at work. Angry Jack\'s on Bridge St. At the counter say: number four, no pickles.'],
  crew2: ['prabh', 'Somebody at the Industrial Estate has a book that belongs to me. Bring good shoes. I bring Linky.'],
  crew2b: ['linky', 'sorry bro battery died!! had to walk home lol. did u get the book'],
  crew3: ['prabh', 'We need somebody who knows cars. Meet us at Spray N Pray, the one on Ring Rd West. New guy. Watch him.'],
  crew3b: ['linky', 'told u that haider guy is bad news. cops in 10 seconds?? think about it'],
  crew4: ['prabh', 'Tonight. Gantry crane, Industrial Estate. Bring something with a magazine. Only the four of us know.'],
  crew4b: ['linky', 'bro i heard shots so i left. thought u were behind me. u good??'],
  tea: ['haider', 'My aunty says you come and eat. She does not ask. The flats in the Hoodlands, ground floor.'],
  crew5: ['haider', 'It is Haider. Prabh gave me your number. I want to show you something. Come alone, Central Gardens.'],
  crew6: ['prabh', 'He thinks it is a birthday. Angry Jack\'s, after closing. Wear something dark.'],
  crew6b: ['yahu', 'I have lost a good man. And a boat. The boat was new.'],
};
