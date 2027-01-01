// Parties: people of the towns who travel the land, hexagon by hexagon (ways.js). Hunters are the first ones (the author, 2027-01-01: "having hunters go on the
// world map, and come back"), and nobles come later. A party has a faction, its town's, and a player only sees the ones close to their cart.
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
		this.faction = village.name;
		this.pace = pace;
		this.home = hexOf(village);
		this.hexagon = this.home; // where they are, or the last place they stood
		this.trip = null;         // on the way: {steps, length}
		this.arrivesAt = 0;
		this.gone = false;        // they're home, and no longer on the map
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
	tick() {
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
	if(!parties.length) return;
	for(let party of parties) party.tick();
	if(parties.some(party => party.gone) ) parties = parties.filter(party => !party.gone);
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
		this.village = village;
		this.leavesAt = 0;
	}
	arrive() {
		if(!sameHex(this.hexagon, this.home) ) {
			this.leavesAt = ticks + HUNT_STAYS;
			return;
		}
		this.gone = true;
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

// not from a village that's on no map, as in some of the tools. Lodges there work as they always did
const canHunt = (village)=> !!placeCalled(village.name);
// how much of its usual work a lodge there gets done. The season after the hunters' return is counted with the other events
const huntingLuck = (village)=> !canHunt(village) ? 1 : 1 - (1 - HUNT_AGO_LEAST) * Math.min(1, (ticks - (village.huntersBack || 0) ) / HUNT_AGO_LONG);
function sendHunters() {
	for(let village of villages) {
		if(village.hunters || !canHunt(village) || !village.count('hunter') ) continue;
		let woods = woodsNear(village);
		if(!woods.length) continue;
		village.hunters = new Hunters(village);
		village.hunters.goTo(woods[random(0, woods.length - 1)]);
		parties.push(village.hunters);
	}
}

// ---- who sees them ----
// Only close by (the author, 2027-01-01: "you only see close to your cart"), so a server needn't tell anyone more than that
const PARTY_SIGHT = 3; // hexagons
const seesParty = (player, party)=> hexesApart(player.hexNow(), party.hexNow() ) <= PARTY_SIGHT;
