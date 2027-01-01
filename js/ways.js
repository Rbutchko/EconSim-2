// The land between the places, hexagon by hexagon: what grows on each, which roads go through them, how many ticks they take,
// and the quickest way from one to another. No DOM in here, so it also runs in Node; land.js draws the map.
//
// The player's cart goes from hexagon to hexagon (the author, 2026-12-28). It can go to any that a cart can cross, along a road or
// off it, and change its mind on the way: travelTo in player.js.

// ---- hexagons ----
// They stand on a corner, in rows, counted from Riverside: [row, column], rows down and columns to the right. Every other row is
// half a hexagon further right. Sizes are in the painted map's own units: x from the left, y from the top
const MAP_WIDTH = 3200, MAP_HEIGHT = 1860;
const HEX = 26; // from the middle to a corner
const HEX_WIDTH = HEX * Math.sqrt(3), HEX_MIDDLE = {x: 1672, y: 1260};
const hexAt = ([row, column])=> ({x: HEX_MIDDLE.x + HEX_WIDTH * (column + (row % 2 ? 0.5 : 0) ), y: HEX_MIDDLE.y + HEX * 1.5 * row});
const hexKey = ([row, column])=> row + ' ' + column;
const sameHex = (one, other)=> one[0] == other[0] && one[1] == other[1];

// ---- the land ----
// What a hexagon is, as it's painted. ticks: how long the cart takes to get into one off the road (the author's numbers, 2026-12-28).
//   Without it no cart gets through, and blocked says why.
// art, nightArt: the picture of it in img/places, by day and by night. It's behind the page while the cart is there (drawStatus in map-ui.js)
// offRoad: the same two without the road in them, for when it isn't on one (the author, 2026-12-28)
// faint: a dark one, shown fainter so the page stays easy to read
// looks: what it looks like until the player has been close to it, if that's something else
const ROAD_TICKS = 3; // from one hexagon to the next along a road, for testing: the author will settle it by feel towards the end (2026-12-28)
const LANDS = {
	p: {name: 'The open plains', ticks: 7, art: 'plains-WIP.svg', nightArt: 'plains-night-WIP.svg',
		offRoad: {art: 'plains-offroad-WIP.svg', nightArt: 'plains-offroad-night-WIP.svg'}},
	l: {name: 'The light forest', ticks: 8, art: 'light-forest-WIP.svg', nightArt: 'light-forest-night-WIP.svg',
		offRoad: {art: 'light-forest-offroad-WIP.svg', nightArt: 'light-forest-offroad-night-WIP.svg'}},
	d: {name: 'The dark forest', ticks: 8, faint: true, art: 'dark-forest-WIP.svg', nightArt: 'dark-forest-night-WIP.svg',
		offRoad: {art: 'dark-forest-offroad-WIP.svg', nightArt: 'dark-forest-offroad-night-WIP.svg'}},
	r: {name: 'The red waste', ticks: 7, art: 'red-waste-WIP.svg', nightArt: 'red-waste-night-WIP.svg',
		offRoad: {art: 'red-waste-offroad-WIP.svg', nightArt: 'red-waste-offroad-night-WIP.svg'}},
	f: {name: 'A ford', ticks: 7, looks: 'w', art: 'plains-WIP.svg', nightArt: 'plains-night-WIP.svg',
		offRoad: {art: 'plains-offroad-WIP.svg', nightArt: 'plains-offroad-night-WIP.svg'}},
	w: {name: 'The river', blocked: 'The river is too deep for a cart here. (WIP)'},
	m: {name: 'The mountains', blocked: 'No cart gets over these mountains. (WIP)'},
	c: {name: 'A walled city', looks: 'p', blocked: 'The gates are closed. (WIP)'} // northwest of Crestwood. It needs its introduction in the story first (todo2.txt)
};
// A letter for every hexagon, a line for every row, from the top of the map to the bottom
const GROUND_ROW = -31, GROUND_COLUMN = -36; // the first letter of the first line
const GROUND = [
	'ppppppppppppppppppppppmmmmmmpdddddwddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppppppppppppppppppppppmmmmmmmdddddwddddddddprrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppppppppppppppppppppppmmmmmmpddddwlllddddddrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppppppppppppppppppppppmmmmmmpddddlwllddddddrrrrrrrrrrrrrrrrrrrrrrrrrrr', // Crestwood is in this one, the 36th
	'pppppppppppppppppppppmmmmmmpwwwddwllldddddprrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'wppppppppppppppppppppmmmmmmppppwwwdddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'wpppppppppppppppppppmmmmmmmddddpwdddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwppppppppppppppppppmmmmmmmddddddwddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwpppppppppppppppppmmmmmmdddddddwddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwwpppppppppppppppmmmmmmmmddddddwdddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwpppppppppppppppmmmmmmmdddddddwdddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppwpppppppppppppmmmmmmmddddddddwpddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwpppppppppppppmmmmmmmdddddddddwddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppwppppppppppppmmmmmmmdddddddddwddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwppppppppppppmmmmmmmdddddddddwdddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppwpppppppppppmmmmmmmdddddddddfpddddddddrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'pwpppppppppppmmmmmmmdddddddddwdddddddddprrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
	'ppwppppppppppmmmmmmpdddddddddwdddddddddprrrrrrrrrrrrrrrrrrrrrrrrdddddr',
	'pwwppppppppppmmmmmmdddddddddwddddddddddrrrrrrrrrrrrrrrrrrrrrdddddddddd',
	'ppwpppppppppmmmmmmmpddddddddwddddddddddprrrrrrrrrrrrrrrrrrrddddddddddd', // Red Rock is in this one, the 51th
	'ppwppppppppmmmmmmmpppddddddwdddddddddddrrrrrrrrrrrrrrrrrdddddddddddddd',
	'ppwppppppppmmmmmmmppppdddddwddddddddddddrrrrrrrrrrrrrrrddddddddddddddd',
	'ppwppppppppmmmmmpppccpddddwpddddddddddddprrrrrrrrrrrrddddddddddddddddd',
	'pppwppppppmmmmmmpppccpppppwpddddddddddddddrrrrrrrrrddddddddddddddpppww',
	'ppwwppppppmmmmmmpppccpppppwddddddddddddddddddrpddddddddddddddddpwwwwww',
	'pppwppppppmmmmmmpppppwwpppwddddddddddddddddddddddddddddddddddpwwwwpppp',
	'pppwppppmmmmmmmpppppppwppwlllllllllllllllllllllllddddddddddwwwwppppppp',
	'ppppwpppmmmmmmmppppppppwpwllllllllllllllllllllllllddddddddwwwppppppppp',
	'ppppwppmmmmmmmpppppppppwwllllllllllllllllllllllllddddddpwwwppppppppppp',
	'pppppwppmmmmmmppppppppppwpllpppppppppppllllllllllldpppwwwppppppppppppp',
	'pppppwpppmmppppppppppppwpppppppppppppppppppppppppppwwwwppppppppppppppp',
	'ppppppwwmmmmmpppppppppppwppppppppppppppppppppppppwwwwppppppppppppppppp', // Riverside is in this one, the 37th
	'pppppppwwwwwwwwwwwwwwwwwwwpppppppppppppppppppwwwwwpppppppppppppppppppp',
	'pppppppppppppppppppppppwwwwwwwwwwwwwwwwwwwwwwwwppppppppppppppppppppppp',
	'pppppppppppppppppppppppppppppppwwwwwwwwwwppppppppppppppppppppppppppppp',
	'pppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'ppppmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'ppppmmmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'ppppmmmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppmmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'ppppmmmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppmmmmmmppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'ppppmmmmmmmppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppmmmmmmmpppppppppppppppppppppppppppppppppppppppppppppppppppppppppp',
	'pppppmmmmmmppppppppppppppppppppppppppppppppppppppppppppppppppppppppppp'
];
// the letter of a hexagon. Nothing off the map
const groundAt = ([row, column])=> (GROUND[row - GROUND_ROW] || '')[column - GROUND_COLUMN];
const landAt = (hexagon)=> LANDS[groundAt(hexagon)];

// the ones around it
function hexesAround([row, column]) {
	let aside = row % 2 ? 0 : -1; // where the row above and below begins
	return [[row, column - 1], [row, column + 1], [row - 1, column + aside], [row - 1, column + aside + 1], [row + 1, column + aside], [row + 1, column + aside + 1]].filter(groundAt);
}
// the one a point of the map is in, or nothing
function hexNear({x, y}) {
	let row = Math.round( (y - HEX_MIDDLE.y) / (HEX * 1.5) ), closest = null, least = Infinity;
	for(let r = row - 1; r <= row + 1; r++) {
		let column = Math.round( (x - HEX_MIDDLE.x) / HEX_WIDTH - (r % 2 ? 0.5 : 0) ), middle = hexAt([r, column]), far = Math.hypot(middle.x - x, middle.y - y);
		if(far < least) [closest, least] = [[r, column], far];
	}
	return groundAt(closest) ? closest : null;
}

// how many hexagons from one to another, as the crow flies
function hexesApart([row, column], [toRow, toColumn]) {
	let aside = (toColumn - (toRow - (toRow & 1) ) / 2) - (column - (row - (row & 1) ) / 2), down = toRow - row; // along two of the three ways a hexagon's sides face
	return Math.max(Math.abs(aside), Math.abs(down), Math.abs(aside + down) );
}

// ---- roads ----
// The hexagons every road goes through, as they're painted. The ones to the hideout aren't painted: nobody uses them any more, and
// the player only knows them once the story tells of the place.
// There's one road from Crestwood to Red Rock, and the one from Riverside meets it at a crossroads (the author, 2026-12-28)
const WAYS = {
	'Riverside to Crestwood': [[0, 0], [-1, 0], [-2, 1], [-3, 1], [-4, 1], [-5, 0], [-6, 1], [-7, 1], [-8, 2], [-9, 2], [-10, 3], [-11, 2], [-12, 2], [-13, 1], [-14, 1], [-15, 0], [-16, 0], [-17, -1], [-18, -1], [-19, -2], [-20, -2], [-21, -2], [-22, -2], [-23, -2], [-24, -2], [-25, -2], [-26, -1], [-27, -2], [-28, -1]],
	'Riverside to Red Rock': [[0, 0], [-1, 0], [-2, 1], [-3, 1], [-4, 1], [-5, 0], [-6, 1], [-7, 1], [-8, 2], [-9, 2], [-10, 3], [-10, 4], [-10, 5], [-10, 6], [-11, 6], [-11, 7], [-11, 8], [-11, 9], [-11, 10], [-11, 11], [-12, 12], [-12, 13], [-12, 14]],
	'Crestwood to Red Rock': [[-28, -1], [-27, -2], [-26, -1], [-25, -2], [-24, -2], [-23, -2], [-22, -2], [-21, -2], [-20, -2], [-19, -2], [-18, -1], [-17, -1], [-16, 0], [-15, 0], [-14, 1], [-13, 1], [-12, 2], [-11, 2], [-10, 3], [-10, 4], [-10, 5], [-10, 6], [-11, 6], [-11, 7], [-11, 8], [-11, 9], [-11, 10], [-11, 11], [-12, 12], [-12, 13], [-12, 14]],
	'Red Rock to The hideout': [[-12, 14], [-11, 14], [-10, 15], [-10, 16], [-10, 17], [-9, 17], [-8, 18], [-8, 19], [-7, 19], [-6, 20], [-6, 21]],
	'Riverside to The hideout': [[0, 0], [-1, 0], [-2, 1], [-3, 1], [-3, 2], [-3, 3], [-3, 4], [-3, 5], [-3, 6], [-3, 7], [-3, 8], [-3, 9], [-3, 10], [-3, 11], [-3, 12], [-3, 13], [-3, 14], [-3, 15], [-3, 16], [-4, 17], [-5, 17], [-6, 18], [-6, 19], [-6, 20], [-6, 21]]
};
// Other roads that are painted, to places the story hasn't got to yet. The player knows of one where they've been close enough to see it
const TRACKS = [
	[[-20, -2], [-19, -3], [-18, -3], [-17, -4], [-17, -5], [-16, -5], [-16, -6], [-16, -7], [-16, -8], [-16, -9], [-15, -10], [-14, -10], [-14, -11], [-13, -12], [-12, -12], [-11, -13], [-10, -13], [-10, -14], [-9, -15], [-9, -16]], // over the ford to the city
	[[-7, -17], [-6, -17], [-5, -18], [-4, -18], [-4, -19], [-3, -20], [-2, -20], [-2, -21], [-1, -22], [0, -22]], // from the city to the bridge, which is closed
	[[-12, 14], [-12, 15], [-12, 16], [-12, 17], [-13, 17], [-14, 18], [-15, 18], [-16, 19], [-17, 19], [-18, 20], [-19, 20], [-20, 21], [-21, 21], [-21, 22], [-22, 23], [-22, 24], [-22, 25]] // to the old capital
];
// between two hexagons next to each other -> the roads that go there: {ends: the places it's between, by name, painted}
const ROADS = {};
const stepKey = (one, other)=> [hexKey(one), hexKey(other)].sort().join(', ');
function layRoad(hexagons, road) {
	for(let i=1; i<hexagons.length; i++) {
		let key = stepKey(hexagons[i-1], hexagons[i]);
		(ROADS[key] = ROADS[key] || []).push(road);
	}
}
for(let name in WAYS) layRoad(WAYS[name], {ends: name.split(' to '), painted: !name.includes('The hideout')});
for(let track of TRACKS) layRoad(track, {ends: null, painted: true});

// the hexagons of the road from one place to another, by their names. None if there isn't one
function hexagonsBetween(from, to) {
	let way = WAYS[from + ' to ' + to], back = WAYS[to + ' to ' + from];
	return way || (back ? back.slice().reverse() : []);
}

// ---- places ----
// Anywhere the cart can be is a place: a village, a place without a market (SPOTS in villages.js), or just a hexagon somewhere, which
// is one of these: {name, wild: true, hexagon, x, y}. There's one for each, made when it's first asked for
const wildPlaces = {};
function wildPlace(hexagon) {
	let key = hexKey(hexagon);
	return wildPlaces[key] = wildPlaces[key] || Object.assign({name: landAt(hexagon).name, wild: true, hexagon}, hexAt(hexagon) );
}
for(let place of PLACES) Object.assign(place, hexAt(place.hexagon) ); // where it's drawn
// a place as it's written in PLACES, which has its hexagon and its pictures. A village (Village in villages.js) doesn't
const onMap = (place)=> place.hexagon ? place : placeCalled(place.name);
const hexOf = (place)=> onMap(place).hexagon;

// ---- what the player knows of it ----
// Everyone can see the land itself from far away, but roads, fords and towns only from close by: a hexagon they've been in, or next to
const knowsHex = (player, hexagon)=> !player || !player.open || player.unlocked || player.hexesSeen.has(hexKey(hexagon) );
function knownLand(player, hexagon) {
	let land = landAt(hexagon);
	return land.looks && !knowsHex(player, hexagon) ? LANDS[land.looks] : land;
}
function knowsRoad(player, from, to) {
	let roads = ROADS[stepKey(from, to)];
	if(!roads) return false;
	let isKnown = (name)=> isOpen(player, placeCalled(name).market ? 'villages' : 'places', name);
	return roads.some(({ends, painted})=> !player || (ends && ends.every(isKnown) ) || (painted && knowsHex(player, from) && knowsHex(player, to) ) );
}
// does a road they know of go through it? While the cart is in it on the way somewhere, whether it's following one now
function isOnRoad(player, hexagon) {
	if(player.trip && sameHex(player.hexNow(), hexagon) ) {
		let {from, to} = player.stepNow();
		return knowsRoad(player, from, to);
	}
	return hexesAround(hexagon).some(near => knowsRoad(player, near, hexagon) );
}

// ---- the quickest way ----
// ticks from a hexagon to one next to it, as far as the player knows. Infinity if a cart can't go there. Without a player, everything is known
function stepTicks(player, from, to) {
	let {ticks} = knownLand(player, to);
	return !ticks ? Infinity : knowsRoad(player, from, to) ? ROAD_TICKS : ticks;
}
// starts: [{hexagon, ticks}], where they can start, and the ticks it takes to get to that first. Returns {ticks, hexagons}, the
// first one being where they start, or null if there's no way
function quickestWay(player, starts, goal) {
	if(!knownLand(player, goal).ticks) return null;
	let best = {}, waiting = []; // hexagon -> {ticks, hexagon, from}; ticks -> the ones to look at then, in the order they were found
	let reach = (hexagon, ticks, from)=> {
		let key = hexKey(hexagon);
		if(best[key] && best[key].ticks <= ticks) return;
		best[key] = {ticks, hexagon, from};
		(waiting[ticks] = waiting[ticks] || []).push(best[key]);
	};
	for(let {hexagon, ticks} of starts) reach(hexagon, ticks, null);
	for(let now=0; now<waiting.length; now++)
		for(let spot of waiting[now] || []) {
			if(best[hexKey(spot.hexagon)] != spot) continue; // there was a quicker way to it
			if(sameHex(spot.hexagon, goal) ) {
				let hexagons = [];
				for(let at = spot; at; at = at.from) hexagons.unshift(at.hexagon);
				return {ticks: now, hexagons};
			}
			for(let next of hexesAround(spot.hexagon) ) {
				let ticks = stepTicks(player, spot.hexagon, next);
				if(ticks < Infinity) reach(next, now + ticks, spot);
			}
		}
	return null;
}
// how many ticks it takes from one place to another, for someone who knows the land
const roadLengths = {};
function roadLength(from, to) {
	let key = hexKey(hexOf(from) ) + ', ' + hexKey(hexOf(to) );
	if(!(key in roadLengths) ) {
		let way = quickestWay(null, [{hexagon: hexOf(from), ticks: 0}], hexOf(to) );
		roadLengths[key] = way ? way.ticks : Infinity;
	}
	return roadLengths[key];
}
