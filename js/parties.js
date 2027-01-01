// Parties: people of the towns who travel the land, hexagon by hexagon (ways.js). Hunters are the first ones (the author, 2027-01-01: "having hunters go on the
// world map, and come back"), then nobles who collect from hamlets. A party has a faction, its town's, and a player only sees the ones close to their cart.
// No DOM in here, so it also runs in Node; map-ui.js draws them.

// ---- traveling ----
let parties = []; // everyone who's out now
let partiesSoFar = 0;

// The quickest way from one hexagon to another for people who know the land, as a trip like the cart's (wayTo in player.js): {steps, length}, or null if there's
// none. Each is worked out once and kept, since parties take the same ones again and again
// pace: 2 takes twice as long as a cart
const partyWays = {};
function partyWay(from, to, pace=1) {
	let key = [hexKey(from), hexKey(to), pace].join(', ');
	if(!(key in partyWays) ) {
		let way = quickestWay(null, [{hexagon: from, ticks: 0}], to);
		partyWays[key] = way && {length: way.ticks * pace, steps: way.hexagons.slice(1).map( (hexagon, i)=> ({from: way.hexagons[i], to: hexagon, ticks: stepTicks(null, way.hexagons[i], hexagon) * pace, start: 0}) )};
	}
	return partyWays[key];
}

class Party {
	// kind: who they are, like 'hunters'. They start out from their town
	constructor(kind, village, pace=1) {
		this.id = partiesSoFar++;
		this.kind = kind;
		this.village = village;
		this.faction = village.name;
		this.pace = pace;
		this.home = hexOf(village);
		this.hexagon = this.home; // where they are, or the last place they stood
		this.trip = null;         // on the way: {steps, length}
		this.arrivesAt = 0;
		this.gone = false;        // they're home, and no longer on the map
		this.seen = [];           // the enemies they've seen on the way, see sightings below
	}
	goTo(hexagon) {
		this.trip = partyWay(this.hexagon, hexagon, this.pace);
		this.goal = hexagon;
		this.arrivesAt = ticks + this.trip.length;
	}
	isGoingHome() {
		return !!this.trip && sameHex(this.goal, this.home);
	}
	// how much of the trip is behind them, in ticks
	roadDone() {
		return this.trip.length - (this.arrivesAt - ticks);
	}
	// the hexagon they're in now. On the way from one to the next, the closest
	hexNow() {
		if(!this.trip) return this.hexagon;
		let done = this.roadDone(), {steps} = this.trip, number = 0;
		while(number < steps.length - 1 && done >= steps[number].ticks) done -= steps[number++].ticks;
		return done < steps[number].ticks / 2 ? steps[number].from : steps[number].to;
	}
	// nobody in town knows what they've seen until they're back
	comeHome() {
		this.gone = true;
		tellOfSightings(this.village, this.seen);
	}
	tick() {
		if(wars.length) lookAround(this);
		if(!this.trip) return this.wait();
		if(ticks < this.arrivesAt) return;
		this.hexagon = this.goal;
		this.trip = null;
		this.arrive();
	}
	arrive() {} // for each kind: what they do when they get somewhere
	wait() {}   // and every tick they stay there
}

// every tick, see step() in main.js
function updateParties() {
	if(ticks % YEAR_LENGTH == (FALL - 1) * SEASON_LENGTH) sendHunters();
	sendNobles();
	if(!parties.length) return;
	for(let party of parties) party.tick();
	if(parties.some(party => party.gone) ) parties = parties.filter(party => !party.gone);
}

// ---- sightings ----
// Parties see the enemies who come close, as a player sees parties, and tell of them when they're home. Until then nobody in town knows. An old sighting counts for less
// every day. Who an enemy is comes with the wars, and bandits later, so for now there's nobody to see. For later: players who report for their faction (the author)
let wars = []; // two towns each, like ['Riverside', 'Red Rock']
const areEnemies = (one, other)=> wars.some(sides => one != other && sides.includes(one) && sides.includes(other) );
const SIGHTING_LASTS = 150; // ticks until it's forgotten

function lookAround(party) {
	for(let other of parties) {
		if(!areEnemies(party.faction, other.faction) || hexesApart(party.hexNow(), other.hexNow() ) > PARTY_SIGHT) continue;
		party.seen = party.seen.filter(sighting => sighting.who != other.id).concat({who: other.id, hexagon: other.hexNow(), at: ticks}); // where they were last
	}
}
function tellOfSightings(village, seen) {
	village.sightings = village.sightings.filter(({who, at})=> ticks - at < SIGHTING_LASTS && !seen.some(sighting => sighting.who == who && sighting.at >= at) ).concat(seen);
}
// from 0 to 1: how likely they are to be there still, on the way from town to a place, as far as the town knows
function dangerOn(village, hexagon) {
	if(!village.sightings.length) return 0;
	let danger = 0;
	for(let sighting of village.sightings)
		if(isOnWay(village, hexagon, sighting) ) danger += Math.max(0, 1 - (ticks - sighting.at) / SIGHTING_LASTS);
	return Math.min(1, danger);
}
function isOnWay(village, hexagon, sighting) {
	let way = partyWay(hexOf(village), hexagon);
	return !!way && way.steps.some(step => hexesApart(step.to, sighting.hexagon) <= PARTY_SIGHT);
}

// ---- hunters ----
// As fall begins, the best time for meat and skins, the hunters' lodges of each town send out one party together, into the dark forest nearby. Until they're back the
// lodges do a little worse every day, down to a limit. Then they're as good as new, and there's meat and skins to spare for a season: 'hunters return' in events.js,
// at most once a year (the author, 2027-01-01: "a trade that has goods collectors (so far just hunters) suffers a slowly declining (up to some cap) level of
// productivity until hunters return"). So whoever sees them on the road, or sees that they never come, can trade on it. The lodges themselves work, hire and sell as
// before, so a hunt takes no extra work from the town. A player's own lodge takes part like the others. What was tried is in notes/hunters.md
const HUNT_STAYS = 15;         // ticks in the forest
const HUNTERS_PACE = 2;        // on foot and looking for tracks, twice as long as a cart takes ("I would also make hunters slower")
const HUNT_AGO_LEAST = 0.75;   // times what the lodges usually make, when they've waited for so long that it gets no worse
const HUNT_AGO_LONG = 300;     // that's so many ticks after the hunters last came home

class Hunters extends Party {
	constructor(village) {
		super('hunters', village, HUNTERS_PACE);
		this.leavesAt = 0;
	}
	arrive() {
		if(!sameHex(this.hexagon, this.home) ) {
			this.leavesAt = ticks + HUNT_STAYS;
			return;
		}
		this.comeHome();
		this.village.hunters = null;
		this.village.huntersBack = ticks;
		startEvent('hunters return', this.village);
	}
	wait() {
		if(ticks >= this.leavesAt) this.goTo(this.home);
	}
}

// The hexagons of dark forest where a town hunts, off the roads: the quickest to get to, of those that are closest on the map
const huntingGrounds = {};
function woodsNear(village) {
	if(!(village.name in huntingGrounds) ) {
		let home = hexOf(village), roads = new Set(Object.values(WAYS).concat(TRACKS).flat().map(hexKey) ), woods = [];
		GROUND.forEach( (line, i)=> {
			for(let j=0; j<line.length; j++) {
				let hexagon = [GROUND_ROW + i, GROUND_COLUMN + j];
				if(line[j] == 'd' && !roads.has(hexKey(hexagon) ) ) woods.push(hexagon);
			}
		});
		huntingGrounds[village.name] = woods.sort( (a, b)=> hexesApart(home, a) - hexesApart(home, b) ).slice(0, 24).filter(hexagon => partyWay(home, hexagon) )
			.sort( (a, b)=> partyWay(home, a).length - partyWay(home, b).length).slice(0, 8);
	}
	return huntingGrounds[village.name];
}

// a village that's on no map, as in some of the tools, sends nobody out. Lodges there work as they always did
const isOnMap = (village)=> !!placeCalled(village.name);
// how much of its usual work a lodge there gets done. The season after the hunters' return is counted with the other events
const huntingLuck = (village)=> !isOnMap(village) ? 1 : 1 - (1 - HUNT_AGO_LEAST) * Math.min(1, (ticks - (village.huntersBack || 0) ) / HUNT_AGO_LONG);
function sendHunters() {
	for(let village of villages) {
		if(village.hunters || !isOnMap(village) || !village.count('hunter') ) continue;
		let woods = woodsNear(village);
		if(!woods.length) continue;
		village.hunters = new Hunters(village);
		village.hunters.goTo(woods[random(0, woods.length - 1)]);
		parties.push(village.hunters);
	}
}

// ---- hamlets ----
// A few farms with no market and no families of their own yet: goods that gather in a store, for a town's nobles to come and collect (the author, 2027-01-01: "artificial
// things that have goods to be collected on a timer", and "whoever owns a hamlet gets the right to collect there"). Where they are and what they make is in PLACES in
// villages.js. Nothing stops anyone from collecting yet. What they do to prices is in notes/hamlets.md
const HAMLET_HOLDS = 150; // the store has room for what it makes in so many ticks

let hamlets = []; // {place, owner: the town whose nobles collect there, emptied: when they last did, expected: the party on its way there}

class Hamlet {
	constructor(place) {
		this.place = place;
		this.owner = place.hamlet.owner;
		this.emptied = ticks;
		this.expected = null;
	}
	// good -> how much is waiting. It only needs working out when somebody asks
	store() {
		let store = {}, {makes} = this.place.hamlet;
		for(let good in makes) store[good] = Math.floor(makes[good] * Math.min(HAMLET_HOLDS, ticks - this.emptied) );
		return store;
	}
	// is it worth the way?
	isHalfFull() {
		return ticks - this.emptied >= HAMLET_HOLDS / 2;
	}
	empty() {
		let store = this.store();
		this.emptied = ticks;
		return store;
	}
}
// not for towns that aren't there, as in some of the tools
function startHamlets() {
	hamlets = SPOTS.filter(place => place.hamlet && villages.some(village => village.name == place.hamlet.owner) ).map(place => new Hamlet(place) );
}

// ---- nobles on horseback ----
// A noble who goes out takes all the men at arms of the house along (the author, 2027-01-01: "for now nobles just march with all their men at arms"). They're paid and fed as
// if they were at home. A noble who's free collects if there's enough to collect, goes on patrol if that's worth it, and stays at home otherwise ("When not collecting
// rent they patroll or stay at home")
class NobleParty extends Party {
	constructor(noble, hexagon) {
		super('noble', noble.village);
		this.noble = noble;
		noble.away = this;
		this.goTo(hexagon);
	}
	men() {
		return this.noble.soldiers.length;
	}
	comeHome() {
		super.comeHome();
		this.noble.away = null;
	}
}
function sendNobles() {
	for(let village of villages) {
		if(!isOnMap(village) ) continue;
		for(let noble of village.nobles) {
			if(noble.away) continue;
			let party = collectFrom(noble) || patrolFrom(noble);
			if(party) parties.push(party);
		}
	}
}
const hamletsOf = (village)=> hamlets.filter(hamlet => hamlet.owner == village.name);

// ---- nobles who collect ----
// Each noble rides to one of the town's hamlets, takes all there is in the store, rides home and sells it there (bringHome in nobles.js). It goes where it gets the most
// for the time it takes, at the prices at home, and once the store there is half full (the author: a house chooses where "(and when)" to go).
const COLLECTING_TAKES = 5; // ticks in the hamlet

class Collector extends NobleParty {
	constructor(noble, hamlet) {
		super(noble, hamlet.place.hexagon);
		this.hamlet = hamlet;
		this.load = null; // good -> amount, on the way home
		hamlet.expected = this;
	}
	arrive() {
		if(this.load) {
			this.comeHome();
			this.noble.bringHome(this.load);
		}
		else this.leavesAt = ticks + COLLECTING_TAKES;
	}
	wait() {
		if(ticks < this.leavesAt) return;
		this.hamlet.expected = null;
		this.village.visited[this.hamlet.place.name] = ticks;
		this.load = this.hamlet.owner == this.faction ? this.hamlet.empty() : {};
		this.goTo(this.home);
	}
}
// what's in the store would bring at home, for each tick of the trip
function worthCollecting(hamlet, village) {
	let way = partyWay(hexOf(village), hamlet.place.hexagon);
	return way ? village.costOf(hamlet.store() ) / (2 * way.length + COLLECTING_TAKES) : 0;
}
function collectFrom(noble) {
	let best = null, most = 0;
	for(let hamlet of hamletsOf(noble.village) ) {
		if(hamlet.expected || !hamlet.isHalfFull() ) continue;
		let worth = worthCollecting(hamlet, noble.village);
		if(worth > most) [best, most] = [hamlet, worth];
	}
	return best && new Collector(noble, best);
}

// ---- nobles on patrol ----
// One ride out to a place, a short stay, and back. Where: to one of the town's hamlets, or half the way to another town. That's picked like a hamlet to collect from: what
// the town would likely lose there, which is what's there to take and how likely the enemies seen are to be there still, for the time it takes. When: once that's more than
// what it costs to be out, so there are many patrols in bad years and few in quiet ones. And until there's anyone to see, a quiet round once a year for each noble, to the
// place that has gone longest without a visit. (the author, 2027-01-01: "that is a good at least part of the solution. We can try that")
const PATROL_STAYS = 10;              // ticks where they go
const QUIET_ROUND_EVERY = 300;        // ticks
const ROAD_CARRIES = {'wheat': 200};  // what there is to take on a road: about a cart of grain, until there are carts to rob

class Patrol extends NobleParty {
	constructor(noble, place) {
		super(noble, place.hexagon);
		this.place = place;
		this.leavesAt = this.lookedAt = 0;
		noble.lastRound = ticks;
		this.village.visited[place.name] = ticks; // so the next one goes somewhere else
	}
	arrive() {
		if(sameHex(this.hexagon, this.home) ) return this.comeHome();
		this.lookedAt = ticks;
		this.leavesAt = ticks + PATROL_STAYS;
	}
	wait() {
		if(ticks >= this.leavesAt) this.goTo(this.home);
	}
	// whoever was seen there before and isn't there now has gone, as far as they know
	comeHome() {
		this.village.sightings = this.village.sightings.filter(sighting => sighting.at > this.lookedAt || !isOnWay(this.village, this.place.hexagon, sighting) );
		super.comeHome();
	}
}
// where a town's nobles go: {name, hexagon, holds: good -> amount, road: true if it's one}
function patrolled(village) {
	village.roads = village.roads || villages.filter(other => other != village && hexagonsBetween(village.name, other.name).length).map(other => {
		let way = hexagonsBetween(village.name, other.name);
		return {name: 'the road to ' + other.name, road: true, hexagon: way[Math.floor(way.length / 2)], holds: ROAD_CARRIES};
	});
	return hamletsOf(village).map(hamlet => ({name: hamlet.place.name, hexagon: hamlet.place.hexagon, holds: hamlet.store()}) ).concat(village.roads);
}
// what it costs a noble to be out for so many ticks, beyond what the men cost at home. Nothing yet: the author will add costs for being out of the village
const costOfBeingOut = (noble, time)=> 0;

function patrolFrom(noble) {
	let {village} = noble, isQuiet = !village.sightings.length;
	if(noble.lastRound === null) noble.lastRound = ticks - Math.round(QUIET_ROUND_EVERY * (1 - (village.nobles.indexOf(noble) + 1) / village.nobles.length) ); // so they don't all go at once
	if(isQuiet && ticks - noble.lastRound < QUIET_ROUND_EVERY) return null;
	let free = patrolled(village).filter(({name})=> !parties.some(party => party.place && party.faction == village.name && party.place.name == name) ), best = null, most = 0;
	for(let place of free) {
		let time = 2 * partyWay(hexOf(village), place.hexagon).length + PATROL_STAYS;
		let gain = (village.costOf(place.holds) * dangerOn(village, place.hexagon) - costOfBeingOut(noble, time) ) / time;
		if(gain > most) [best, most] = [place, gain];
	}
	if(!best && ticks - noble.lastRound >= QUIET_ROUND_EVERY)
		for(let place of free)
			if(!best || (village.visited[place.name] || 0) < (village.visited[best.name] || 0) ) best = place;
	return best && new Patrol(noble, best);
}

// ---- who sees them ----
// Only close by (the author, 2027-01-01: "you only see close to your cart"), so a server needn't tell anyone more than that
const PARTY_SIGHT = 3; // hexagons
const seesParty = (player, party)=> hexesApart(player.hexNow(), party.hexNow() ) <= PARTY_SIGHT;
