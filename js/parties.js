// Parties: people of the towns who travel the land, hexagon by hexagon (ways.js). Hunters are the first ones (the author, 2027-01-01: "having hunters go on the
// world map, and come back"), and nobles come later. A party has a faction, its town's, and a player only sees the ones close to their cart.
// No DOM in here, so it also runs in Node; map-ui.js draws them.

// ---- traveling ----
let parties = []; // everyone who's out now
let partiesSoFar = 0;

// The quickest way from one hexagon to another for people who know the land, as a trip like the cart's (wayTo in player.js): {steps, length}, or null if there's
// none. Each is worked out once and kept, since parties take the same ones again and again
const partyWays = {};
function partyWay(from, to) {
	let key = hexKey(from) + ', ' + hexKey(to);
	if(!(key in partyWays) ) {
		let way = quickestWay(null, [{hexagon: from, ticks: 0}], to);
		partyWays[key] = way && {length: way.ticks, steps: way.hexagons.slice(1).map( (hexagon, i)=> ({from: way.hexagons[i], to: hexagon, ticks: stepTicks(null, way.hexagons[i], hexagon), start: 0}) )};
	}
	return partyWays[key];
}

class Party {
	// kind: who they are, like 'hunters'. They start out from their town
	constructor(kind, village) {
		this.id = partiesSoFar++;
		this.kind = kind;
		this.faction = village.name;
		this.home = hexOf(village);
		this.hexagon = this.home; // where they are, or the last place they stood
		this.trip = null;         // on the way: {steps, length}
		this.arrivesAt = 0;
		this.gone = false;        // they're home, and no longer on the map
	}
	goTo(hexagon) {
		this.trip = partyWay(this.hexagon, hexagon);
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
	if(!parties.length) return;
	for(let party of parties) party.tick();
	if(parties.some(party => party.gone) ) parties = parties.filter(party => !party.gone);
}

// ---- hunters ----
// Once or twice a year each hunters' lodge sends a party into the dark forest near its town (the author: twice a season would "clutter the whole map with hunters constantly
// being out"). When they come back, the lodge does better for a while, and the rest of the time a little worse than it used to, "so that things ultimately more or
// less even out". The lodge itself works, hires and sells as before, so a trip takes no extra work from the town. Hunters who never came back would leave their
// lodge without the good times. What was tried is in notes/hunters.md
const HUNT_EVERY = [150, 300]; // ticks from setting out to setting out again: at least, and at most
const HUNT_STAYS = 15;         // ticks in the forest
const HUNT_REACH = 20;         // the farthest they go, in ticks
const GOOD_HUNT = 1.4;         // times what the lodge makes, after they've come back
const GOOD_HUNT_LASTS = 60;    // ticks
const USUAL_HUNT = 0.9;        // and the rest of the time

class Hunters extends Party {
	constructor(lodge) {
		super('hunters', lodge.village);
		this.lodge = lodge;
		this.leavesAt = 0;
	}
	arrive() {
		if(!sameHex(this.hexagon, this.home) ) {
			this.leavesAt = ticks + HUNT_STAYS;
			return;
		}
		this.gone = true;
		this.lodge.party = null;
		this.lodge.goodUntil = ticks + GOOD_HUNT_LASTS;
	}
	wait() {
		if(ticks >= this.leavesAt) this.goTo(this.home);
	}
}

// the hexagons of dark forest around a town where they hunt, off the roads
const huntingGrounds = {};
function woodsNear(village) {
	if(!(village.name in huntingGrounds) ) {
		let home = hexOf(village), roads = new Set(Object.values(WAYS).concat(TRACKS).flat().map(hexKey) ), woods = [];
		GROUND.forEach( (line, i)=> {
			for(let j=0; j<line.length; j++) {
				let hexagon = [GROUND_ROW + i, GROUND_COLUMN + j];
				if(line[j] != 'd' || roads.has(hexKey(hexagon) ) || hexesApart(home, hexagon) * ROAD_TICKS > HUNT_REACH) continue; // no way could be quick enough
				let way = partyWay(home, hexagon);
				if(way && way.length <= HUNT_REACH) woods.push(hexagon);
			}
		});
		huntingGrounds[village.name] = woods;
	}
	return huntingGrounds[village.name];
}

// Not from a player's own lodge yet (holdings.js), nor from a village that's on no map, as in some of the tools. Those work as they always did
const canHunt = (lodge)=> !lodge.owner && !!placeCalled(lodge.village.name) && woodsNear(lodge.village).length > 0;
// how much of its usual work a lodge gets done
const huntingLuck = (lodge)=> !canHunt(lodge) ? 1 : ticks < lodge.goodUntil ? GOOD_HUNT : USUAL_HUNT;
// every tick, for each lodge (Hunter in firms.js)
function sendHunters(lodge) {
	if(!canHunt(lodge) ) return;
	if(lodge.nextHunt === null) lodge.nextHunt = ticks + random(0, HUNT_EVERY[1]); // so they don't all go at once
	if(lodge.party || ticks < lodge.nextHunt) return;
	let woods = woodsNear(lodge.village);
	lodge.nextHunt = ticks + random(...HUNT_EVERY);
	lodge.party = new Hunters(lodge);
	lodge.party.goTo(woods[random(0, woods.length - 1)]);
	parties.push(lodge.party);
}

// ---- who sees them ----
// Only close by (the author, 2027-01-01: "you only see close to your cart"), so a server needn't tell anyone more than that
const PARTY_SIGHT = 3; // hexagons
const seesParty = (player, party)=> hexesApart(player.hexNow(), party.hexNow() ) <= PARTY_SIGHT;
