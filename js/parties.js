// Parties: people of the towns who travel the land, hexagon by hexagon (ways.js). Hunters are the first ones (the author, 2027-01-01: "having hunters go on the
// world map, and come back"), then nobles who collect from hamlets and go on patrol, and bandits. A party has a faction, its town's, and a player only sees the ones close to
// their cart.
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
	if(!(key in partyWays) ) partyWays[key] = wayBetween(from, to, pace);
	return partyWays[key];
}
// the same, but not kept, for who turns off somewhere on the way
function wayBetween(from, to, pace=1, shuns=null) {
	let way = quickestWay(null, [{hexagon: from, ticks: 0}], to, shuns);
	if(!way) return null;
	let steps = way.hexagons.slice(1).map( (hexagon, i)=> ({from: way.hexagons[i], to: hexagon, ticks: stepTicks(null, way.hexagons[i], hexagon) * pace, start: 0}) );
	return {steps, length: steps.reduce( (sum, step)=> sum + step.ticks, 0)};
}

// about so much longer, through a hexagon beside the quickest way. null if there's none
const STRAYS = 3;
const STRAYS_MOST = 1.25; // times the quickest way
function longerWay(from, to, pace) {
	let {steps, length} = partyWay(from, to, pace);
	if(steps.length < 6) return null;
	let middle = steps[random(Math.floor(steps.length / 4), Math.floor(steps.length * 3 / 4) )].to, beside = nearbyHexagon(middle, 3), there = beside && wayBetween(from, beside, pace), on = there && wayBetween(beside, to, pace);
	return on && there.length + on.length <= length * STRAYS_MOST ? {length: there.length + on.length, steps: there.steps.concat(on.steps)} : null;
}
// any one that a cart can get through, at most so many hexagons away. null if it isn't one
function nearbyHexagon([row, column], far) {
	let hexagon = [row + random(-far, far), column + random(-far, far)];
	return hexesApart([row, column], hexagon) <= far && groundAt(hexagon) && landAt(hexagon).ticks ? hexagon : null;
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
		this.load = null;         // what they've collected or taken: good -> amount
		this.fight = null;        // the one they're in, see fights below
		this.isBeaten = false;    // on the way home after they've lost one? An army lets those go
		this.chasing = null;      // who they're after: {who, trip}
		this.search = null;       // or looking for, see searches below
		this.homeBy = 0;          // when they should be home, see setOut
		this.running = null;      // from someone stronger? The hexagon he was in, see runFrom
		this.marked = null;       // the hexagon they last left a mark in
	}
	// On the way already, they turn at the next hexagon. shuns: see quickestWay
	goTo(hexagon, shuns=null) {
		if(this.trip) {
			let {step, done} = this.stepNow(), way = wayBetween(step.to, hexagon, this.pace, shuns);
			this.trip = {steps: [step].concat(way.steps), length: step.ticks + way.length};
			this.arrivesAt = ticks + this.trip.length - done;
		}
		else {
			this.trip = shuns ? wayBetween(this.hexagon, hexagon, this.pace, shuns) : partyWay(this.hexagon, hexagon, this.pace);
			if(!this.trip.steps.length) this.trip = {steps: [{from: hexagon, to: hexagon, ticks: 1, start: 0}], length: 1}; // they're there already
			this.arrivesAt = ticks + this.trip.length;
		}
		this.goal = hexagon;
	}
	// back to the hexagon they've just left, at once
	turnBack() {
		let {step, done} = this.stepNow();
		this.trip = {steps: [{from: step.to, to: step.from, ticks: step.ticks, start: 0}], length: step.ticks};
		this.arrivesAt = ticks + done;
		this.goal = step.from;
	}
	// like goTo, but one time in STRAYS they go a slightly longer way, so nobody can be sure where they'll pass
	rideTo(hexagon) {
		let way = !this.trip && random(1, STRAYS) == 1 && longerWay(this.hexagon, hexagon, this.pace);
		if(!way) return this.goTo(hexagon);
		this.trip = way;
		this.arrivesAt = ticks + way.length;
		this.goal = hexagon;
	}
	// to a place where they stay for so long, and home. That's their timetable, with a little to spare: whatever they do on the way, they'd be home by then
	setOut(hexagon, stays) {
		this.rideTo(hexagon);
		this.homeBy = this.arrivesAt + stays + partyWay(hexagon, this.home, this.pace).length + TIME_TO_SPARE;
	}
	// could they be there in so many ticks, and home in time? Now, if they go home from here
	isInTime(hexagon=this.hexNow(), time=0) {
		return ticks + time + partyWay(hexagon, this.home, this.pace).length <= this.homeBy;
	}
	isGoingHome() {
		return !!this.trip && sameHex(this.goal, this.home);
	}
	// how much of the trip is behind them, in ticks
	roadDone() {
		return this.trip.length - (this.arrivesAt - ticks);
	}
	// the step they're on, and how many ticks of it are behind them
	stepNow() {
		let done = this.roadDone(), {steps} = this.trip, number = 0;
		while(number < steps.length - 1 && done >= steps[number].ticks) done -= steps[number++].ticks;
		return {step: steps[number], done};
	}
	// the hexagon they're in now. On the way from one to the next, the closest
	hexNow() {
		if(!this.trip) return this.hexagon;
		let {step, done} = this.stepNow();
		return done < step.ticks / 2 ? step.from : step.to;
	}
	// nobody in town knows what they've seen until they're back
	comeHome() {
		this.gone = true;
		tellOfSightings(this.village, this.seen);
	}
	tick() {
		if(this.fight && this.fight.goesOn(this) ) return;
		leaveMark(this);
		if(wars.length || banditsAreOut() || this.search) lookAround(this);
		if(this.gone || this.fight) return;
		if(!this.trip) return this.chasing || this.search ? undefined : this.wait();
		if(ticks < this.arrivesAt) return;
		this.hexagon = this.goal;
		this.trip = null;
		if(!this.chasing && !this.search) this.arrive();
	}
	arrive() {} // for each kind: what they do when they get somewhere
	wait() {}   // and every tick they stay there
	strength() { return 0; }          // in a fight the stronger side wins
	hunts(other) { return false; }    // would they go after these enemies?
	follows(mark) { return false; }   // and after the marks of these, once they've lost sight of them?
	isLooking() { return false; }     // or whenever they come across some?
	sees(other) {}                    // what they do when enemies come close
	wins(other) {}                    // after a fight
	loses(other) {}
}

// every tick, see step() in main.js
function updateParties() {
	if(ticks % YEAR_LENGTH == (FALL - 1) * SEASON_LENGTH) sendHunters();
	sendNobles();
	updateBandits();
	sendArmies();
	hearMessengers();
	fadeMarks();
	if(!parties.length) return;
	for(let party of parties) party.tick();
	if(parties.some(party => party.gone) ) parties = parties.filter(party => !party.gone);
}

// ---- sightings ----
// Parties see the enemies who come close, as a player sees parties, and tell of them when they're home. Until then nobody in town knows. An old sighting counts for less
// every day. For later: players who report for their faction (the author)
const BANDITS = 'Bandits'; // their faction, "permanently at war with everyone else" (the author, 2027-01-01)
let wars = []; // {sides: two towns, like ['Riverside', 'Red Rock'], ...}, see startWar
const areEnemies = (one, other)=> one != other && (one == BANDITS || other == BANDITS || wars.some(({sides})=> sides.includes(one) && sides.includes(other) ) );
const SIGHTING_LASTS = 150; // ticks until it's forgotten

function lookAround(party) {
	let prey = null, closest = Infinity;
	for(let other of parties) {
		if(other.gone || !areEnemies(party.faction, other.faction) ) continue;
		let away = hexesApart(party.hexNow(), other.hexNow() );
		if(away > PARTY_SIGHT) continue;
		party.seen = party.seen.filter(sighting => sighting.who != other.id).concat({who: other.id, kind: other.kind, hexagon: other.hexNow(), at: ticks}); // where they were last
		if(other.fight) continue;
		party.sees(other);
		if(party.search && party.search.who == other.id && !party.hunts(other) ) endChase(party); // it's more than they can take on
		if(party.hunts(other) && away < closest) [prey, closest] = [other, away];
	}
	if(prey && closest <= (prey.running ? 0 : FIGHT_REACH) ) return new Fight(party, prey);
	if(prey || party.chasing) chase(party, prey);
	if(!party.chasing && (party.search || party.isLooking() ) ) searchOn(party);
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

// ---- chases and fights ----
// A party that sees enemies it's stronger than goes after them, for as long as it can still be home by the time it should: "A noble is on a timetable to be home by, so they only
// fully chase them down if caught them early" (the author, 2027-01-01). Then it goes on with what it was doing if there's time for that, and home if not. Wars will use the same
const TIME_TO_SPARE = 20; // ticks on every trip
const FIGHT_REACH = 1;  // hexagons: next to each other. Who runs has to be caught up with
const FIGHT_TAKES = 10; // ticks. "The battle takes some time" (the author)

function chase(party, prey) {
	let was = party.chasing;
	if(was && !party.isInTime() ) return endChase(party);
	if(was && was.who != prey) return loseSight(party, was.who);
	if(party.letGo == prey.trip) return;
	if(was && was.trip == prey.trip && party.trip) return; // still on the way to where they'll meet
	let where = headOff(party, prey);
	if(!where) {
		party.letGo = prey.trip;
		return was && endChase(party);
	}
	if(!was && !party.search) party.errand = party.trip ? party.goal : party.hexagon;
	party.search = null;
	party.chasing = {who: prey, trip: prey.trip};
	if(party.trip || !sameHex(where, party.hexagon) ) party.goTo(where);
}
// back to what they were doing
function endChase(party) {
	party.chasing = party.search = null;
	let there = wayBetween(party.hexNow(), party.errand, party.pace).length;
	if(!party.isInTime(party.errand, there) ) party.errand = party.home;
	if(party.trip || !sameHex(party.errand, party.hexagon) ) party.goTo(party.errand);
	else party.arrive();
}
// the first hexagon on their way that the party gets to before they do. If there's none, where they're going, to follow them from there. null if it wouldn't be home in time
function headOff(party, prey) {
	let now = party.trip && party.stepNow(), from = now ? now.step.to : party.hexagon, first = now ? now.step.ticks - now.done : 0;
	let timeTo = (hexagon)=> first + wayBetween(from, hexagon, party.pace).length;
	if(!prey.trip) return party.isInTime(prey.hexagon, timeTo(prey.hexagon) ) ? prey.hexagon : null;
	let there = -prey.roadDone(); // when they get to the end of each step
	for(let step of prey.trip.steps) {
		there += step.ticks;
		if(there <= 0) continue;
		if(!party.isInTime(step.to, there) ) return null;
		if(timeTo(step.to) <= there) return step.to;
	}
	return !prey.isGoingHome() && party.isInTime(prey.goal, timeTo(prey.goal) ) ? prey.goal : null;
}
// Away from someone stronger: home, round him and the towns, if he can't get in the way. Otherwise to where he'd be furthest behind, a few hexagons off, and home from there
const RUNS = 6;       // hexagons. Even, so that half of it is as far aside in the rows above and below
const RUNS_ROUND = 3; // and so many around him
function runFrom(party, other) {
	let he = other.hexNow(), step = party.trip && party.stepNow().step;
	if(step && hexesApart(he, step.to) < hexesApart(he, step.from) ) party.turnBack();
	let from = party.trip ? party.stepNow().step.to : party.hexagon, [row, column] = from, shuns = aroundEnemies(party), home = wayBetween(from, party.home, party.pace, shuns);
	// how far ahead of him they are where he's closest behind, in ticks
	let lead = ({steps})=> { let there = 0; return Math.min(...steps.slice(0, 2 * RUNS).map(step => wayBetween(he, step.to, other.pace).length - (there += step.ticks) ) ); };
	if(!home.steps.length || lead(home) > 0) return party.goTo(party.home, shuns);
	let best = null, most = -Infinity;
	for(let [down, aside] of [[0, RUNS], [0, -RUNS], [RUNS, RUNS / 2], [RUNS, -RUNS / 2], [-RUNS, RUNS / 2], [-RUNS, -RUNS / 2]]) {
		let hexagon = [row + down, column + aside], way = groundAt(hexagon) && landAt(hexagon).ticks ? wayBetween(from, hexagon, party.pace, shuns) : null;
		if(way && lead(way) > most) [best, most] = [hexagon, lead(way)];
	}
	party.goTo(best || party.home, shuns);
}
// what they'd go round, see quickestWay: roads, which everyone takes home, their enemies' towns, and where they've just seen some
const onRoads = new Set(Object.values(WAYS).flat().map(hexKey) );
function aroundEnemies(party) {
	let near = party.seen.filter(({at})=> ticks - at < MARK_LASTS).map(sighting => sighting.hexagon).concat(villages.filter(village => isOnMap(village) && areEnemies(party.faction, village.name) ).map(hexOf) );
	return hexagon => (onRoads.has(hexKey(hexagon) ) ? 20 : 0) + near.reduce( (sum, one)=> sum + 10 * Math.max(0, RUNS_ROUND + 1 - hexesApart(hexagon, one) ), 0);
}

// ---- marks and searches ----
// Everyone leaves marks on the way, which fade (the author, 2027-01-01: "everyone should every 10 ticks or so (just a guess) leave a mark that they were there, allowing them to be
// tracked"). One in every second hexagon, so from one the next is in sight. Whoever looks for somebody follows the freshest they see, looks around a little where they end, and
// then goes on with what they were doing. A search lasts as long as a chase may. For later: players who read them, and who leave some too
const MARKS_APART = 2;   // hexagons
const MARK_LASTS = 50;   // ticks, two thirds of a season
const LOOKS_AROUND = 2;  // times, where the marks end

let marks = new Map(); // a hexagon's key -> [{who: the party's id, faction, kind, hexagon, at}], the oldest first. So only the hexagons in sight are looked at, however many there are

function leaveMark(party) {
	let hexagon = party.hexNow(), key = hexKey(hexagon);
	if(party.marked && hexesApart(party.marked, hexagon) < MARKS_APART) return;
	party.marked = hexagon;
	if(!marks.has(key) ) marks.set(key, []);
	marks.get(key).push({who: party.id, faction: party.faction, kind: party.kind, hexagon, at: ticks});
}
function fadeMarks() {
	if(ticks % TRADE_INTERVAL) return;
	for(let [key, here] of marks) {
		while(here.length && ticks - here[0].at >= MARK_LASTS) here.shift();
		if(!here.length) marks.delete(key);
	}
}
// the freshest mark in sight that they'd follow, if it's newer than the last one. who: only this party's
function freshestMark(party, since, who=null) {
	let best = null, [row, column] = party.hexNow();
	for(let down = -PARTY_SIGHT; down <= PARTY_SIGHT; down++)
		for(let aside = -PARTY_SIGHT; aside <= PARTY_SIGHT; aside++) {
			let here = marks.get(hexKey([row + down, column + aside]) );
			if(!here || hexesApart([row, column], [row + down, column + aside]) > PARTY_SIGHT) continue;
			for(let mark of here)
				if(mark.at > (best ? best.at : since) && (who === null || mark.who == who) && areEnemies(party.faction, mark.faction) && party.follows(mark) ) best = mark;
		}
	return best;
}
// they were in sight a moment ago: on to where that was, and after their marks
function loseSight(party, {id, kind, faction}) {
	party.chasing = null;
	let last = party.seen.find(({who})=> who == id);
	if(!last || !party.follows({kind, faction}) ) return endChase(party);
	party.search = {who: id, since: last.at - 10, looks: 0};
	if(party.trip || !sameHex(last.hexagon, party.hexagon) ) party.goTo(last.hexagon);
}
function searchOn(party) {
	let {search} = party;
	if(search && !party.isInTime() ) return endChase(party);
	let mark = freshestMark(party, search ? search.since : Math.max(ticks - MARK_LASTS, party.givenUp || 0), search && search.who);
	if(mark && !party.isInTime(mark.hexagon, wayBetween(party.hexNow(), mark.hexagon, party.pace).length) ) return search && endChase(party);
	if(mark) {
		if(!search) party.errand = party.trip ? party.goal : party.hexagon;
		party.search = {who: mark.who, since: mark.at, looks: 0};
		party.givenUp = mark.at; // these won't make them turn off again
		if(party.trip || !sameHex(mark.hexagon, party.hexagon) ) party.goTo(mark.hexagon);
		return;
	}
	if(!search || party.trip) return;
	if(search.looks++ >= LOOKS_AROUND) return endChase(party);
	let hexagon = nearbyHexagon(party.hexagon, PARTY_SIGHT + 1);
	if(hexagon && !sameHex(hexagon, party.hexagon) && wayBetween(party.hexagon, hexagon) ) party.goTo(hexagon);
}

// Both stand still until it's over. The side with more men wins (the author: "for now it just compares men at arms")
class Fight {
	constructor(one, other) {
		[this.winner, this.loser] = one.strength() > other.strength() ? [one, other] : [other, one];
		this.startedAt = ticks;
		this.endsAt = ticks + FIGHT_TAKES;
		one.fight = other.fight = this;
	}
	// every tick, for both sides
	goesOn(party) {
		if(ticks >= this.endsAt) {
			this.end();
			return party.gone;
		}
		if(ticks > this.startedAt) {
			party.arrivesAt++;
			party.leavesAt++;
		}
		return true;
	}
	end() {
		let {winner, loser} = this;
		winner.fight = loser.fight = null;
		winner.wins(loser); // and takes what they have
		loser.loses(winner);
		if(winner.chasing || winner.search) endChase(winner);
	}
	against(party) {
		return party == this.winner ? this.loser : this.winner;
	}
}

// One of several, by chance, and the better it is the likelier: gainOf says how good, and 0 is not at all. null if none is any good
function pickByChance(list, gainOf) {
	let gains = list.map(one => Math.max(0, gainOf(one) || 0) ), all = gains.reduce( (sum, gain)=> sum + gain, 0);
	if(!all) return null;
	let left = all * rng();
	return list.find( (one, i)=> gains[i] > 0 && (left -= gains[i]) <= 0);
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
		this.men = village.count('hunter'); // one from each lodge
	}
	strength() {
		return this.men;
	}
	// they don't come back, so their town waits for the good season in vain: "hunters were beaten by bandits and wont return" (the author)
	loses() {
		this.gone = true;
		this.village.hunters = null;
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
		if(ticks >= this.leavesAt) this.rideTo(this.home);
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
		village.hunters.rideTo(woods[random(0, woods.length - 1)]);
		parties.push(village.hunters);
	}
}

// ---- hamlets ----
// A few farms with no market and no families of their own yet: goods that gather in a store, for a town's nobles to come and collect (the author, 2027-01-01: "artificial
// things that have goods to be collected on a timer", and "whoever owns a hamlet gets the right to collect there"). Where they are and what they make is in PLACES in
// villages.js. Bandits rob them, see below. What they do to prices is in notes/hamlets.md
const HAMLET_HOLDS = 150; // the store has room for what it makes in so many ticks

let hamlets = []; // {place, owner: the town whose nobles collect there, emptied: when they last did, expected: the party on its way there}

class Hamlet {
	constructor(place) {
		this.place = place;
		this.owner = place.hamlet.owner;
		this.emptied = ticks;
		this.expected = null;
		this.robbed = null; // when bandits last emptied it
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
// Nobles take their men at arms along, who are paid and fed as if they were at home. In every house there are two who ride out: one collects from the hamlets, and a brother
// goes on patrol (the author, 2027-01-01: "We dont need other noble houses to have multiple nobles- brothers are a thing"). Each has half the men, so that there are some for the
// other. In a town without hamlets there's nothing to collect, and the one on patrol has them all
class NobleParty extends Party {
	constructor(noble, hexagon, errand='collecting', stays=COLLECTING_TAKES) {
		super('noble', noble.village);
		this.noble = noble;
		this.does = errand;
		noble.away[errand] = this;
		this.setOut(hexagon, stays);
	}
	men() {
		return menWith(this.noble, this.does);
	}
	strength() {
		return this.men();
	}
	// Any noble who isn't bringing goods home goes after weaker bandits. Other towns are left to the army, see wars
	hunts(other) {
		return !this.load && other.faction == BANDITS && other.strength() < this.strength();
	}
	follows(mark) {
		return !this.load && mark.faction == BANDITS;
	}
	// what they had with them is the winner's, who takes it home to sell
	wins(other) {
		this.beaten = other.id;
		if(!other.load) return;
		this.load = other.load;
		this.chasing = this.search = null;
		this.goTo(this.home);
	}
	loses() {
		this.isBeaten = true;
		this.load = {};
		this.chasing = this.search = null;
		this.goTo(this.home);
	}
	comeHome() {
		super.comeHome();
		this.noble.away[this.does] = null;
		this.village.sightings = this.village.sightings.filter(({who})=> who != this.beaten);
		if(this.load) this.noble.bringHome(this.load);
	}
}
// how many men ride along with the noble who's out collecting, or with the brother on patrol
function menWith({village, soldiers}, errand) {
	let all = soldiers.length, half = Math.floor(all / 2);
	return !hamletsOf(village).length ? all : errand == 'patrol' ? half : all - half;
}
function sendNobles() {
	for(let village of villages) {
		if(!isOnMap(village) ) continue;
		for(let noble of village.nobles) {
			for(let party of [!noble.away.collecting && collectFrom(noble), !noble.away.patrol && patrolFrom(noble)])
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
		hamlet.expected = this;
	}
	arrive() {
		if(sameHex(this.hexagon, this.home) ) this.comeHome(); // with the goods, or after a chase that took too long
		else this.leavesAt = ticks + COLLECTING_TAKES;
	}
	comeHome() {
		super.comeHome();
		if(this.hamlet.expected == this) this.hamlet.expected = null; // they turned back before they got there
	}
	wait() {
		if(ticks < this.leavesAt) return;
		this.hamlet.expected = null;
		this.village.visited[this.hamlet.place.name] = ticks;
		this.load = this.hamlet.owner == this.faction ? this.hamlet.empty() : {};
		this.rideTo(this.home);
	}
}
// what's in the store would bring at home, for each tick of the trip
function worthCollecting(hamlet, village) {
	let way = partyWay(hexOf(village), hamlet.place.hexagon);
	return way ? village.costOf(hamlet.store() ) / (2 * way.length + COLLECTING_TAKES) : 0;
}
function collectFrom(noble) {
	let {village} = noble, ready = hamletsOf(village).filter(hamlet => !hamlet.expected && hamlet.isHalfFull() );
	let hamlet = ready.length ? pickByChance(ready, hamlet => worthCollecting(hamlet, village) ) : null;
	return hamlet && new Collector(noble, hamlet);
}

// ---- nobles on patrol ----
// One ride out to a place, a short stay, and back. Where: to one of the town's hamlets, or half the way to another town. That's picked like a hamlet to collect from: what
// the town would likely lose there, which is what's there to take and how likely the enemies seen are to be there still, for the time it takes. When: once that's more than
// what it costs to be out, so there are many patrols in bad years and few in quiet ones. (the author, 2027-01-01: "that is a good at least part of the solution. We can try that")
// When nobody has been seen, a quiet round twice a year for each noble, to where there's the most to lose and nobody has been for a while. That's before anyone has robbed it:
// "Patrolling a place where the enemy raided before is a bit closing the barn door when the horse bolted" (the author)
const PATROL_STAYS = 10;              // ticks where they go
const QUIET_ROUND_EVERY = 150;        // ticks
const ROAD_CARRIES = {'wheat': 200};  // what there is to take on a road: about a cart of grain, until there are carts to rob

class Patrol extends NobleParty {
	constructor(noble, place) {
		super(noble, place.hexagon, 'patrol', PATROL_STAYS);
		this.place = place;
		this.leavesAt = this.lookedAt = 0;
		noble.lastRound = ticks;
		this.village.visited[place.name] = ticks; // so the next one goes somewhere else
	}
	arrive() {
		if(sameHex(this.hexagon, this.home) ) return this.comeHome();
		this.lookedAt = ticks;
		this.leavesAt = ticks + PATROL_STAYS;
		if(this.hasSearched || !dangerOn(this.village, this.hexagon) ) return;
		this.hasSearched = true; // enemies were seen here, so they look for marks
		this.errand = this.hexagon;
		this.search = {who: null, since: ticks - MARK_LASTS, looks: 0};
	}
	isLooking() {
		return !this.load;
	}
	wait() {
		if(ticks >= this.leavesAt) this.rideTo(this.home);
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
		return {name: 'the road to ' + other.name, road: true, way, hexagon: way[Math.floor(way.length / 2)], holds: ROAD_CARRIES};
	});
	return hamletsOf(village).map(hamlet => ({name: hamlet.place.name, hexagon: hamlet.place.hexagon, holds: hamlet.store()}) ).concat(village.roads);
}
// what it costs a noble to be out for so many ticks, beyond what the men cost at home. Nothing yet: the author will add costs for being out of the village
const costOfBeingOut = (noble, time)=> 0;

function patrolFrom(noble) {
	if(warOf(noble.village) ) return null; // the brothers march together
	let {village} = noble, isQuiet = !village.sightings.some(({at})=> ticks - at < SIGHTING_LASTS);
	if(noble.lastRound === null) noble.lastRound = ticks - Math.round(QUIET_ROUND_EVERY * (1 - (village.nobles.indexOf(noble) + 1) / village.nobles.length) ); // so they don't all go at once
	let isDue = ticks - noble.lastRound >= QUIET_ROUND_EVERY;
	if(isQuiet && !isDue) return null;
	let free = patrolled(village).filter(({name})=> !parties.some(party => party.place && party.faction == village.name && party.place.name == name) );
	let place = pickByChance(free, ({name, hexagon, holds})=> {
		let time = 2 * partyWay(hexOf(village), hexagon).length + PATROL_STAYS;
		let danger = dangerOn(village, hexagon), since = ticks - (village.visited[name] || 0);
		if(isDue) danger = Math.max(danger, Math.min(1, since / HAMLET_HOLDS) / 2); // nobody knows, and less the longer it's been
		return (village.costOf(holds) * danger - costOfBeingOut(noble, time) ) / time;
	});
	if(place && place.road) place = Object.assign({}, place, {hexagon: somewhereOn(place.way)}); // never quite the same stretch
	return place && new Patrol(noble, place);
}
// a hexagon in the middle half of a way
const somewhereOn = (way)=> way[random(Math.floor(way.length / 4), Math.floor(way.length * 3 / 4) )];

// ---- bandits ----
// Three bands from the old charcoal burners' camp, a faction of their own, each with its own prowling grounds: "One close, two farther away" and "Still one base" (the author,
// 2027-01-01). They share the camp's men. Each rides out mostly to where there's the most to take for the time it takes, and goes after whoever is weaker on the way. It runs from stronger nobles, and for a while stays away from where it saw them. What it takes is
// destroyed once it's home, and only feeds the band: "count a successful raid, and then destroy the goods and reward the bandits- dont have them sell in a specific town".
// So no town's prices or money change. Later "bandits will get their own full village and market". They leave players alone for now, "as we havent had you become part of a
// faction yet". What was tried is in notes/bandits.md
const BAND_PACE = 1.25;    // faster than hunters, slower than nobles and players
const CAMP_STARTS = 24;    // men, for all the bands
const CAMP_LEAST = 15;     // so it always gets going again. The player meets three of them at the camp, see 'hideout' in road.js
const RAID_BRINGS = 4;     // more men join after every raid that brings something home
const CAMP_LEAVES = 0.25;  // and this part goes away every winter. So a big camp needs many raids, and there's no need for a limit
const BEATEN_LOSES = 1 / 3; // part of the band's men
const BEATEN_AWAY = 150;   // ticks until a beaten band is seen again: "Half a year works still" (the author)
const BAND_RESTS = 15;     // ticks at the camp between raids
const ROBBING_TAKES = 5;   // ticks in a hamlet
// takes: raids that bring something before it goes home. roams: ticks after which it goes home with whatever it has. The far ones "should stay out until they get something or lose a
// fight or something" (the author), so they prowl: when there's nothing to rob they lie in wait on the ways the nobles take, and when they've run from someone they go on.
// And theirs "should be smaller, as it is easier for the close one to cover more ground" (the author)
const BANDS = [
	{hamlets: ['The pasture', 'The oasis', 'The crossroads'], hunters: 'Red Rock', takes: 2, roams: 200},
	{hamlets: ['The forest\'s edge'], hunters: 'Crestwood', takes: 1, roams: 600, prowls: true},
	{hamlets: ['The diggings'], takes: 1, roams: 600, prowls: true}
];
const RUNS_FOR = 50;       // ticks after they last saw someone stronger, until those who prowl go on
// A place it has robbed it leaves alone for a year, and lies in wait on the way the nobles take home from there instead. And in fall for the hunters, where each town hunts
const ROBBED_LATELY = 300; // ticks
const LURKS = 45;          // ticks it lies in wait
const LURKING_PAYS = 0.5;  // how likely somebody comes along, as far as it knows
const HUNTERS_CARRY = {'meat': 400, 'skins': 100}; // what it hopes to find on them

let camp = null; // {name, hexagon, men, raids: how many brought something home, sightings, bands: [{ground: one of BANDS, id, out: the Band when it's out, backAt}]}
const banditsAreOut = ()=> !!camp && camp.bands.some(({out})=> out);
const bandSize = ()=> Math.round(camp.men / BANDS.length); // as it rides out
function startBandits() {
	let place = SPOTS.find(({name})=> name == 'The hideout');
	camp = !hamlets.length ? null : {name: place.name, hexagon: place.hexagon, men: CAMP_STARTS, raids: 0, sightings: [],
		bands: BANDS.map(ground => ({ground, id: partiesSoFar++, out: null, backAt: ticks + BAND_RESTS}) )};
}

class Band extends Party {
	// target: {hexagon, hamlet, if it's there to rob one, and stays: how long}
	constructor(band, target) {
		super('bandits', camp, BAND_PACE);
		this.band = band;
		this.ground = band.ground;
		this.size = bandSize();
		this.id = band.id; // the same ones each time
		this.faction = BANDITS;
		this.target = target;
		this.leavesAt = 0;
		this.setOutAt = ticks;
		this.taken = 0; // how many raids have brought something so far
		this.ranAt = 0; // when they last saw someone to run from
		band.out = this;
		this.setOut(target.hexagon, target.stays);
	}
	setOut(hexagon, stays) {
		super.setOut(hexagon, stays);
		if(this.ground.prowls) this.homeBy = Infinity; // no one waits for them
	}
	isFull() {
		return this.taken >= this.ground.takes;
	}
	take(goods) {
		this.taken++;
		this.load = Object.assign({}, this.load);
		for(let good in goods) this.load[good] = (this.load[good] || 0) + goods[good];
	}
	// to the next place, or home
	goOn() {
		let {prowls, roams} = this.ground;
		this.running = null;
		this.target = this.isFull() || ticks - this.setOutAt > roams ? null : nextRaid(this.ground, this.hexNow(), this.seen) || (prowls ? {hexagon: this.hexNow(), stays: LURKS} : null);
		if(this.target) this.setOut(this.target.hexagon, this.target.stays);
		else this.rideTo(this.home);
	}
	men() {
		return this.size;
	}
	strength() {
		return this.size;
	}
	// its own grounds' hunters, and nobles who have something with them
	hunts(other) {
		return this.isLooking() && other.strength() < this.size && (other.kind == 'hunters' ? other.faction == this.ground.hunters : !!other.load && Object.keys(other.load).length > 0);
	}
	follows(mark) {
		return mark.kind == 'hunters' && mark.faction == this.ground.hunters;
	}
	isLooking() {
		return !this.isFull() && !this.running && !this.isGoingHome();
	}
	sees(other) {
		if( (other.load && other.kind != 'army') || other.strength() <= this.size) return; // one who brings goods home won't go after them
		let he = hexKey(other.hexNow() );
		this.ranAt = ticks;
		if(this.running == he) return;
		this.running = he;
		this.chasing = this.search = null;
		runFrom(this, other);
	}
	wins(other) {
		this.take(other.load);
		this.chasing = this.search = null;
		this.goOn();
	}
	loses() {
		camp.men = Math.max(CAMP_LEAST, camp.men - Math.round(this.size * BEATEN_LOSES) );
		this.leaveMap(BEATEN_AWAY);
	}
	leaveMap(time) {
		this.gone = true;
		this.band.out = null;
		this.band.backAt = ticks + time;
	}
	tick() {
		super.tick();
		if(this.ground.prowls && this.running && ticks - this.ranAt > RUNS_FOR && this.trip && !this.gone && !this.fight) this.goOn();
	}
	arrive() {
		if(!sameHex(this.hexagon, this.home) && this.running) return this.goTo(this.home, aroundEnemies(this) );
		if(!sameHex(this.hexagon, this.home) ) {
			this.leavesAt = ticks + this.target.stays;
			return;
		}
		this.comeHome();
		this.leaveMap(BAND_RESTS);
		camp.raids += this.taken;
		camp.men += RAID_BRINGS * this.taken;
	}
	wait() {
		if(ticks < this.leavesAt) return;
		let {hamlet, hexagon} = this.target;
		if(hamlet && hamlet.isHalfFull() ) {
			this.take(hamlet.empty() );
			hamlet.robbed = ticks;
			sendWord(hamlet, this);
		}
		this.goOn();
	}
}
const townCalled = (name)=> villages.find(village => village.name == name);
// where a band could go now: {hexagon, hamlet, stays, hopes: what it could take, at the prices of the town that owns it}
function raidTargets({hamlets: names, hunters, prowls}) {
	let targets = [];
	for(let hamlet of hamlets) {
		let isFull = hamlet.isHalfFull();
		if(!names.includes(hamlet.place.name) || !isFull && !prowls) continue;
		let town = townCalled(hamlet.owner), {hexagon} = hamlet.place, hopes = town.costOf(hamlet.store() );
		if(isFull && (hamlet.robbed === null || ticks - hamlet.robbed >= ROBBED_LATELY) ) targets.push({hexagon, hamlet, stays: ROBBING_TAKES, hopes});
		else targets.push({hexagon: somewhereOn(partyWay(hexagon, hexOf(town) ).steps).to, stays: LURKS, hopes: hopes * LURKING_PAYS});
	}
	if(Math.floor(ticks % YEAR_LENGTH / SEASON_LENGTH) == FALL - 1)
		for(let village of villages) {
			let woods = village.name == hunters && isOnMap(village) && village.count('hunter') < bandSize() ? woodsNear(village) : [];
			if(woods.length) targets.push({hexagon: woods[random(0, woods.length - 1)], stays: LURKS, hopes: village.costOf(HUNTERS_CARRY) * LURKING_PAYS});
		}
	return targets;
}

// people of a hamlet with enemies in it, on their way to tell their town
let messengers = []; // {town, at: when they get there, sighting}
function sendWord({owner, place: {hexagon}}, {id, kind}) {
	let town = townCalled(owner);
	messengers.push({town, at: ticks + partyWay(hexagon, hexOf(town) ).length, sighting: {who: id, kind, hexagon, at: ticks} });
}

function updateBandits() {
	if(!camp) return;
	if(ticks % YEAR_LENGTH == 0) camp.men = Math.max(CAMP_LEAST, camp.men - Math.round(camp.men * CAMP_LEAVES) );
	for(let band of camp.bands) {
		if(band.out || ticks < band.backAt) continue;
		let target = nextRaid(band.ground, camp.hexagon);
		if(target) parties.push(new Band(band, target) );
		else band.backAt = ticks + BAND_RESTS; // nothing worth it now
	}
}

function hearMessengers() {
	if(!messengers.length) return;
	for(let {town, sighting} of messengers.filter(({at})=> ticks >= at) ) tellOfSightings(town, [sighting]);
	messengers = messengers.filter(({at})=> ticks < at);
}

// one of them, by chance: the more they hope for, and the less time it takes to get there and then home, the likelier
// seen: what the band has seen since it left
function nextRaid(ground, from, seen=[]) {
	let news = Object.assign({}, camp, {sightings: camp.sightings.concat(seen)});
	return pickByChance(raidTargets(ground), ({hexagon, hopes, stays})=> hopes * (1 - dangerOn(news, hexagon) )
		/ (wayBetween(from, hexagon, BAND_PACE).length + partyWay(hexagon, camp.hexagon, BAND_PACE).length + stays) );
}

// ---- wars ----
// Two towns, over one hamlet at a time. The one whose people vote for war (POLICIES in politics.js) attacks, and while it's at war the brothers who would patrol ride together
// as one army, with half the town's men, or all of them where there's nothing to collect. They have to stand in the hamlet for a while with no enemy army around. Its people go and
// tell their town, and so do hunters and nobles who have seen the army on the way home, and then that town's army comes. Either can take the hamlet back for as long as the war
// lasts. It ends when those who started it no longer vote for it. Whoever holds the hamlet then keeps it, and the two leave each other alone for some years. All from the author's
// notes of 2027-01-01; what was tried is in notes/war.md. For later: peace treaties, militia, and feeding an army
const WAR_NEEDS = 10;       // men at arms before a town thinks of starting one
const HAMLET_TAKES = 80;    // ticks: "80 ticks is better, 20 is really short" (the author)
const ARMY_GUARDS = 60;     // ticks where the enemy was seen
const ARMY_RESTS = 30;      // ticks at home before it marches again
const BEATEN_RESTS = 75;    // and after it's lost a battle: a season
const BATTLE_COSTS = 1 / 3; // part of the beaten army that loses its arms and goes home to work
const TRUCE_YEARS = 5;
const WAR_SPIRIT = 0.1;     // how much more everyone in the town that started a war wants it at first. It halves every year

const warOf = (village)=> wars.find(({sides})=> sides.includes(village.name) );
const sidesOf = (one, other)=> [one, other].sort().join(' and ');
let truces = {}; // two towns -> the tick until which they don't fight
function startPeace() {
	wars = [];
	truces = {};
}
// by: the town that wants the hamlet
function startWar(village, hamlet) {
	wars.push({sides: [village.name, hamlet.owner], by: village.name, hamlet, since: ticks});
}
function endWar(war) {
	wars = wars.filter(other => other != war);
	truces[sidesOf(...war.sides)] = ticks + TRUCE_YEARS * YEAR_LENGTH;
	for(let army of parties) // everyone goes home
		if(army.kind == 'army' && war.sides.includes(army.faction) && !army.fight && !army.isGoingHome() ) army.goTo(army.home);
}
// how strongly people still feel about a war their town began
const warSpirit = (village)=> { let war = warOf(village); return war && war.by == village.name ? WAR_SPIRIT * 0.5 ** ( (ticks - war.since) / YEAR_LENGTH) : 0; };
// what a year of a hamlet brings, at a town's prices: a full store, as nobles come about once a year
function yearOfHamlet(village, {place: {hamlet: {makes}}}) {
	return village.costOf(Object.fromEntries(Object.keys(makes).map(good => [good, makes[good] * HAMLET_HOLDS]) ) );
}
// the hamlet a town would go to war for: what brings the most home for the time it takes, like for the nobles who collect. In a war it's one of that enemy's. null for none
function hamletWanted(village) {
	let war = warOf(village);
	if(!isOnMap(village) || (war ? war.by != village.name : village.menAtArms() < WAR_NEEDS) ) return null; // whoever is attacked has no choice
	let worth = (hamlet)=> yearOfHamlet(village, hamlet) / (2 * partyWay(hexOf(village), hamlet.place.hexagon).length + COLLECTING_TAKES);
	return hamlets.filter( ({owner})=> owner != village.name && (war ? war.sides.includes(owner) : !warOf(townCalled(owner) ) && !(truces[sidesOf(village.name, owner)] > ticks) ) )
		.reduce( (best, hamlet)=> !best || worth(hamlet) > worth(best) ? hamlet : best, null);
}
// after a vote. Another hamlet of the same enemy may be next
function decideOnWar(village, wantsWar) {
	let war = warOf(village), hamlet = wantsWar ? hamletWanted(village) : null;
	if(!war) return hamlet && startWar(village, hamlet);
	if(war.by != village.name) return;
	if(hamlet) war.hamlet = hamlet;
	else endWar(war);
}

class Army extends Party {
	constructor(village, hamlet) {
		super('army', village);
		this.nobles = village.nobles;
		for(let noble of this.nobles) noble.away.patrol = this;
		this.hamlet = hamlet;
		this.standsSince = 0; // in the hamlet, with no enemy army around
		this.setOut(hamlet.place.hexagon, this.isGuarding() ? ARMY_GUARDS : HAMLET_TAKES + TIME_TO_SPARE);
	}
	isGuarding() {
		return this.hamlet.owner == this.faction;
	}
	men() {
		return this.nobles.reduce( (sum, noble)=> sum + menWith(noble, 'patrol'), 0);
	}
	strength() {
		return this.men();
	}
	// After an enemy army that isn't bigger. It doesn't turn off its way for anyone else, but takes what those have who come next to it: nobles who collect, hunters, "as they will
	// report the location of enemy armies" (the author), and bandits
	hunts(other) {
		if(this.isBeaten || other.isBeaten) return false;
		return other.kind == 'army' ? other.strength() <= this.strength() : other.strength() < this.strength() && hexesApart(this.hexNow(), other.hexNow() ) <= FIGHT_REACH;
	}
	follows(mark) {
		return !this.isBeaten && mark.kind == 'army';
	}
	isLooking() {
		return !this.isBeaten && this.isGuarding() && !this.isGoingHome();
	}
	sees(other) {
		if(other.kind == 'army' && !other.isBeaten) this.standsSince = ticks;
	}
	// what they had with them, and on with what they were doing
	wins(other) {
		this.load = this.load || {};
		for(let good in other.load) this.load[good] = (this.load[good] || 0) + other.load[good];
	}
	// Some lose their arms, and go back to work. The rest go home
	loses(other) {
		let all = this.village.menAtArms(), lost = 0;
		for(let noble of this.nobles)
			for(let soldier of noble.soldiers.slice(0, Math.round(menWith(noble, 'patrol') * BATTLE_COSTS) ) ) {
				for(let good in SOLDIER_KIT) soldier.get(good, -Math.min(soldier.stock(good), SOLDIER_KIT[good]) );
				noble.dismiss(soldier);
				lost++;
			}
		this.village.lostMen = Math.min(1, lostLately(this.village) + lost / Math.max(1, all) );
		this.village.lostAt = ticks;
		this.isBeaten = true;
		this.load = null;
		this.chasing = this.search = null;
		this.goTo(this.home);
	}
	arrive() {
		if(sameHex(this.hexagon, this.home) ) return this.comeHome();
		this.standsSince = this.leavesAt = ticks;
		if(!this.isGuarding() ) sendWord(this.hamlet, this);
	}
	wait() {
		let stood = ticks - this.standsSince;
		if(!this.isGuarding() && stood >= HAMLET_TAKES && warOf(this.village) ) this.takeHamlet();
		else if(warOf(this.village) && this.isInTime() && (!this.isGuarding() || stood < ARMY_GUARDS) ) return;
		this.rideTo(this.home);
	}
	takeHamlet() {
		this.hamlet.taken = {from: this.hamlet.owner, at: ticks};
		this.hamlet.owner = this.faction;
		this.hamlet.expected = null; // the nobles who were on their way to collect find nothing
	}
	comeHome() {
		super.comeHome();
		for(let noble of this.nobles) {
			noble.away.patrol = null;
			if(this.load) noble.bringHome(Object.fromEntries(Object.keys(this.load).map(good => [good, Math.floor(this.load[good] / this.nobles.length)]) ) );
		}
		this.village.armyRests = ticks + (this.isBeaten ? BEATEN_RESTS : ARMY_RESTS);
	}
}
// how much of its army a town has lost in battles, and it hurts less as time goes by: 0 to 1
const lostLately = (village)=> village.lostMen * Math.max(0, 1 - (ticks - village.lostAt) / YEAR_LENGTH);
// Whoever doesn't hold the hamlet goes to take it. The other side waits for word of an enemy army. Both first wait for the last patrol to come home
function sendArmies() {
	for(let war of wars)
		for(let name of war.sides) {
			let village = townCalled(name);
			if(ticks < village.armyRests || village.nobles.some(noble => noble.away.patrol) ) continue;
			let news = village.sightings.find(({kind, at})=> kind == 'army' && at > village.marchedAt);
			if(war.hamlet.owner == name && !news) continue;
			if(!village.nobles.some(noble => menWith(noble, 'patrol') ) ) continue;
			village.marchedAt = ticks;
			parties.push(new Army(village, war.hamlet) );
		}
}

// ---- who sees them ----
// Only close by (the author, 2027-01-01: "you only see close to your cart"), so a server needn't tell anyone more than that
const PARTY_SIGHT = 2; // hexagons
const seesParty = (player, party)=> hexesApart(player.hexNow(), party.hexNow() ) <= PARTY_SIGHT;
