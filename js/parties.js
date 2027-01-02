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
function wayBetween(from, to, pace=1) {
	let way = quickestWay(null, [{hexagon: from, ticks: 0}], to);
	return way && {length: way.ticks * pace, steps: way.hexagons.slice(1).map( (hexagon, i)=> ({from: way.hexagons[i], to: hexagon, ticks: stepTicks(null, way.hexagons[i], hexagon) * pace, start: 0}) )};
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
		this.chasing = null;      // who they're after: {who, trip}
		this.chaseLeft = CHASE_LASTS;
	}
	// On the way already, they turn at the next hexagon
	goTo(hexagon) {
		if(this.trip) {
			let {step, done} = this.stepNow(), way = wayBetween(step.to, hexagon, this.pace);
			this.trip = {steps: [step].concat(way.steps), length: step.ticks + way.length};
			this.arrivesAt = ticks + this.trip.length - done;
		}
		else {
			this.trip = partyWay(this.hexagon, hexagon, this.pace);
			this.arrivesAt = ticks + this.trip.length;
		}
		this.goal = hexagon;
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
		if(wars.length || (camp && camp.out) ) lookAround(this);
		if(this.gone || this.fight) return;
		if(!this.trip) return this.chasing ? undefined : this.wait();
		if(ticks < this.arrivesAt) return;
		this.hexagon = this.goal;
		this.trip = null;
		if(!this.chasing) this.arrive();
	}
	arrive() {} // for each kind: what they do when they get somewhere
	wait() {}   // and every tick they stay there
	strength() { return 0; }          // in a fight the stronger side wins
	hunts(other) { return false; }    // would they go after these enemies?
	sees(other) {}                    // what they do when enemies come close
	wins(other) {}                    // after a fight
	loses(other) {}
}

// every tick, see step() in main.js
function updateParties() {
	if(ticks % YEAR_LENGTH == (FALL - 1) * SEASON_LENGTH) sendHunters();
	sendNobles();
	updateBandits();
	if(!parties.length) return;
	for(let party of parties) party.tick();
	if(parties.some(party => party.gone) ) parties = parties.filter(party => !party.gone);
}

// ---- sightings ----
// Parties see the enemies who come close, as a player sees parties, and tell of them when they're home. Until then nobody in town knows. An old sighting counts for less
// every day. For later: players who report for their faction (the author)
const BANDITS = 'Bandits'; // their faction, "permanently at war with everyone else" (the author, 2027-01-01)
let wars = []; // two towns each, like ['Riverside', 'Red Rock']
const areEnemies = (one, other)=> one != other && (one == BANDITS || other == BANDITS || wars.some(sides => sides.includes(one) && sides.includes(other) ) );
const SIGHTING_LASTS = 150; // ticks until it's forgotten

function lookAround(party) {
	let prey = null, closest = Infinity;
	for(let other of parties) {
		if(other.gone || !areEnemies(party.faction, other.faction) ) continue;
		let away = hexesApart(party.hexNow(), other.hexNow() );
		if(away > PARTY_SIGHT) continue;
		party.seen = party.seen.filter(sighting => sighting.who != other.id).concat({who: other.id, hexagon: other.hexNow(), at: ticks}); // where they were last
		if(other.fight) continue;
		party.sees(other);
		if(party.hunts(other) && away < closest) [prey, closest] = [other, away];
	}
	if(prey && closest <= FIGHT_REACH) return new Fight(party, prey);
	if(prey || party.chasing) chase(party, prey);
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
// A party that sees enemies it's stronger than goes after them, if it can head them off before long: "Nobles should chase, but not infinitely. They still have a timeline
// generally to get home by" (the author, 2027-01-01). Then it goes on with what it was doing. Wars will use the same
const CHASE_LASTS = 30; // ticks on one trip. About what a noble takes on a road to catch bandits who are 3 hexagons ahead
const FIGHT_REACH = 1;  // hexagons: next to each other
const FIGHT_TAKES = 10; // ticks. "The battle takes some time" (the author)

function chase(party, prey) {
	let was = party.chasing;
	if(was && (was.who != prey || --party.chaseLeft <= 0) ) return endChase(party);
	if(party.chaseLeft <= 0 || party.letGo == prey.trip) return;
	if(was && was.trip == prey.trip && party.trip) return; // still on the way to where they'll meet
	let where = headOff(party, prey);
	if(!where) {
		party.letGo = prey.trip;
		return was && endChase(party);
	}
	if(!was) party.errand = party.trip ? party.goal : party.hexagon;
	party.chasing = {who: prey, trip: prey.trip};
	if(party.trip || !sameHex(where, party.hexagon) ) party.goTo(where);
}
// back to what they were doing
function endChase(party) {
	party.chasing = null;
	if(party.trip || !sameHex(party.errand, party.hexagon) ) party.goTo(party.errand);
	else party.arrive();
}
// the first hexagon on their way that the party gets to before they do. null if there's none close enough
function headOff(party, prey) {
	let now = party.trip && party.stepNow(), from = now ? now.step.to : party.hexagon, first = now ? now.step.ticks - now.done : 0;
	let isInTime = (hexagon, time)=> {
		let way = wayBetween(from, hexagon, party.pace);
		return !!way && first + way.length <= time;
	};
	if(!prey.trip) return isInTime(prey.hexagon, party.chaseLeft) ? prey.hexagon : null;
	let there = -prey.roadDone(); // when they get to the end of each step
	for(let step of prey.trip.steps) {
		there += step.ticks;
		if(there > party.chaseLeft) return null;
		if(there > 0 && isInTime(step.to, there) ) return step.to;
	}
	return null;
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
		if(winner.chasing) endChase(winner);
	}
	against(party) {
		return party == this.winner ? this.loser : this.winner;
	}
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
	constructor(noble, hexagon, errand='collecting') {
		super('noble', noble.village);
		this.noble = noble;
		this.does = errand;
		noble.away[errand] = this;
		this.goTo(hexagon);
	}
	men() {
		let all = this.noble.soldiers.length, half = Math.floor(all / 2);
		return !hamletsOf(this.village).length ? all : this.does == 'patrol' ? half : all - half;
	}
	strength() {
		return this.men();
	}
	// Any noble who isn't bringing goods home goes after weaker bandits. Other towns' nobles, once there are wars
	hunts(other) {
		return !this.load && other.faction == BANDITS && other.strength() < this.strength();
	}
	// what they had with them is the winner's, who takes it home to sell
	wins(other) {
		this.beaten = other.id;
		if(!other.load) return;
		this.load = other.load;
		this.chasing = null;
		this.goTo(this.home);
	}
	loses() {
		this.load = {};
		this.chasing = null;
		this.goTo(this.home);
	}
	comeHome() {
		super.comeHome();
		this.noble.away[this.does] = null;
		this.village.sightings = this.village.sightings.filter(({who})=> who != this.beaten);
		if(this.load) this.noble.bringHome(this.load);
	}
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
		if(this.load) this.comeHome();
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
// what it costs to be out, so there are many patrols in bad years and few in quiet ones. (the author, 2027-01-01: "that is a good at least part of the solution. We can try that")
// When nobody has been seen, a quiet round twice a year for each noble, to where there's the most to lose and nobody has been for a while. That's before anyone has robbed it:
// "Patrolling a place where the enemy raided before is a bit closing the barn door when the horse bolted" (the author)
const PATROL_STAYS = 10;              // ticks where they go
const QUIET_ROUND_EVERY = 150;        // ticks
const ROAD_CARRIES = {'wheat': 200};  // what there is to take on a road: about a cart of grain, until there are carts to rob

class Patrol extends NobleParty {
	constructor(noble, place) {
		super(noble, place.hexagon, 'patrol');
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
	let {village} = noble, isQuiet = !village.sightings.some(({at})=> ticks - at < SIGHTING_LASTS);
	if(noble.lastRound === null) noble.lastRound = ticks - Math.round(QUIET_ROUND_EVERY * (1 - (village.nobles.indexOf(noble) + 1) / village.nobles.length) ); // so they don't all go at once
	let isDue = ticks - noble.lastRound >= QUIET_ROUND_EVERY;
	if(isQuiet && !isDue) return null;
	let best = null, most = 0;
	for(let place of patrolled(village) ) {
		if(parties.some(party => party.place && party.faction == village.name && party.place.name == place.name) ) continue;
		let time = 2 * partyWay(hexOf(village), place.hexagon).length + PATROL_STAYS;
		let danger = dangerOn(village, place.hexagon), since = ticks - (village.visited[place.name] || 0);
		if(isDue) danger = Math.max(danger, Math.min(1, since / HAMLET_HOLDS) / 2); // nobody knows, and less the longer it's been
		let gain = (village.costOf(place.holds) * danger - costOfBeingOut(noble, time) ) / time;
		if(gain > most) [best, most] = [place, gain];
	}
	return best && new Patrol(noble, best);
}

// ---- bandits ----
// One band at the old charcoal burners' camp, a faction of its own. Its chief rides out with all of its men to where there's the most to take for the time it takes, and goes
// after whoever is weaker on the way (the author, 2027-01-01). Around stronger nobles it turns back, and for a while stays away from where it saw them. What it takes is
// destroyed once it's home, and only feeds the band: "count a successful raid, and then destroy the goods and reward the bandits- dont have them sell in a specific town".
// So no town's prices or money change. Later "bandits will get their own full village and market". They leave players alone for now, "as we havent had you become part of a
// faction yet". What was tried is in notes/bandits.md
const BAND_PACE = 1.5;     // faster than hunters, slower than nobles and players
const BAND_STARTS = 6;     // men
const BAND_LEAST = 3;      // the three the player meets at the camp, see 'hideout' in road.js
const RAID_BRINGS = 2;     // more men join after every raid that brings something home
const BAND_LEAVES = 0.25;  // and this part goes away every winter. So a big band needs many raids, and there's no need for a limit
const BEATEN_LOSES = 1 / 3; // part of the men
const BEATEN_AWAY = 150;   // ticks until a beaten chief is seen again
const BAND_RESTS = 15;     // ticks at the camp between raids
const ROBBING_TAKES = 5;   // ticks in a hamlet

let camp = null; // {name, hexagon, men, raids: how many brought something home, out: the band when it's out, backAt, sightings}
function startBandits() {
	let place = SPOTS.find(({name})=> name == 'The hideout');
	camp = !hamlets.length ? null : {name: place.name, hexagon: place.hexagon, men: BAND_STARTS, raids: 0, out: null, backAt: ticks + BAND_RESTS, sightings: [], id: partiesSoFar++};
}

class Band extends Party {
	constructor(hamlet) {
		super('bandits', camp, BAND_PACE);
		this.id = camp.id; // the same ones each time
		this.faction = BANDITS;
		this.hamlet = hamlet;
		this.leavesAt = 0;
		camp.out = this;
		this.goTo(hamlet.place.hexagon);
	}
	men() {
		return camp.men;
	}
	strength() {
		return camp.men;
	}
	// hunters, and nobles who have something with them
	hunts(other) {
		return !this.load && other.strength() < camp.men && (other.kind == 'hunters' || !!other.load && Object.keys(other.load).length > 0);
	}
	sees(other) {
		if(this.load || this.isGoingHome() || other.strength() <= camp.men) return;
		this.chasing = null;
		this.goTo(this.home);
	}
	wins(other) {
		this.load = other.load || {};
		this.chasing = null;
		this.goTo(this.home);
	}
	loses() {
		camp.men = Math.max(BAND_LEAST, camp.men - Math.round(camp.men * BEATEN_LOSES) );
		this.leaveMap(BEATEN_AWAY);
	}
	leaveMap(time) {
		this.gone = true;
		camp.out = null;
		camp.backAt = ticks + time;
	}
	arrive() {
		if(!sameHex(this.hexagon, this.home) ) {
			this.leavesAt = ticks + ROBBING_TAKES;
			return;
		}
		this.comeHome();
		this.leaveMap(BAND_RESTS);
		if(!this.load) return;
		camp.raids++;
		camp.men += RAID_BRINGS;
	}
	wait() {
		if(ticks < this.leavesAt) return;
		if(this.hamlet.isHalfFull() ) {
			this.load = this.hamlet.empty();
			this.hamlet.robbed = ticks;
			let town = villages.find(village => village.name == this.hamlet.owner), {hexagon} = this.hamlet.place;
			messengers.push({town, at: ticks + partyWay(hexagon, hexOf(town) ).length, sighting: {who: this.id, hexagon, at: ticks} });
		}
		this.goTo(this.home);
	}
}

// people of a robbed hamlet on their way to tell their town of it
let messengers = []; // {town, at: when they get there, sighting}

function updateBandits() {
	for(let {town, sighting} of messengers.filter(({at})=> ticks >= at) ) tellOfSightings(town, [sighting]);
	messengers = messengers.filter(({at})=> ticks < at);
	if(!camp) return;
	if(ticks % YEAR_LENGTH == 0) camp.men = Math.max(BAND_LEAST, camp.men - Math.round(camp.men * BAND_LEAVES) );
	if(camp.out || ticks < camp.backAt) return;
	let best = null, most = 0;
	for(let hamlet of hamlets) {
		if(!hamlet.isHalfFull() ) continue;
		let way = partyWay(camp.hexagon, hamlet.place.hexagon, BAND_PACE), town = villages.find(village => village.name == hamlet.owner);
		let worth = town.costOf(hamlet.store() ) * (1 - dangerOn(camp, hamlet.place.hexagon) ) / (2 * way.length + ROBBING_TAKES);
		if(worth > most) [best, most] = [hamlet, worth];
	}
	if(best) parties.push(new Band(best) );
}

// ---- who sees them ----
// Only close by (the author, 2027-01-01: "you only see close to your cart"), so a server needn't tell anyone more than that
const PARTY_SIGHT = 3; // hexagons
const seesParty = (player, party)=> hexesApart(player.hexNow(), party.hexNow() ) <= PARTY_SIGHT;
