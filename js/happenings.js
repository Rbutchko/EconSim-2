// The one system for what happens to a player: when something can happen, how often, to whom, and what their answer does. No DOM in
// here, so it also runs in Node; messages-ui.js shows it. What happens is written elsewhere, as plain data: SCENES in scenes.js and
// MOMENTS in road.js, with the words in the story folder. The other kinds (the merchant hall, the inn, the letters' quests, the yearly
// events and the disasters) still have ways of their own, and move here one at a time.
//
// Something starts in one of two ways (the author, 2026-12-28):
//   the game looks for one that fits: a scene with lookForScenes, and one on the road with lookOnHex, as the cart gets into a hexagon
//   something in the world starts it, with begin(name, players): a letter's trip, the hideout, and later whoever catches the cart
//
// when: what it needs, all of it at once. The names are in TRIGGERS below, like {land: 'The dark forest', needs: {meat: 20}}
// again: ticks until it can happen to the same player again. Without it, it's only once, which is the usual (the author, 2026-12-28)
// chance: for one on the road, how likely it is each time the cart gets into a hexagon where it fits, from 0 to 1. Without it, it's certain
//
// What it does (takes, gives, opens and so on) is at the top of road.js.

// ---- when ----
const JUST_BOUGHT = 20; // how long something still counts as just bought
const hasAll = (player, goods)=> Object.keys(goods).every(good => (player.inventory[good] || 0) + player.carried(good) >= goods[good]);
const hasOnThem = (player, goods)=> Object.keys(goods).every(good => player.carried(good) >= goods[good]);

const TRIGGERS = {
	// where they are
	arrive: (player, name)=> player.village !== null && player.village.name == name,
	leave: (player, name)=> player.village === null && !player.at && !!player.from && player.from.name == name, // on the road, from there
	hexagon: (player, hexagon)=> sameHex(player.hexagon, hexagon),                                              // [row, column], see ways.js
	land: (player, name)=> landAt(player.hexagon).name == name,                                                 // in LANDS in ways.js
	onRoad: (player, yes)=> isOnRoad(player, player.hexagon) == yes,
	between: (player, names)=> !!player.destination && !!player.from && [player.from, player.destination].every(place => names.includes(place.name) ), // on the way from one of these two to the other
	newsAhead: (player, yes)=> !!newsAhead(player) == yes, // could somebody from where they're going tell them something new?
	// the time of year: {season: 'spring', before: 20}, from so many ticks before it begins. With after: 40, it still fits until so many ticks after
	season: (player, name, {before=0, after=0})=> {
		let gone = ticks % SEASON_LENGTH;
		return (getSeasonName(currentSeason % 4 + 1) == name && SEASON_LENGTH - gone <= before) || (getSeasonName(currentSeason) == name && gone < after);
	},
	night: (player, yes)=> !!player.night == yes, // the story's night, see scenes.js
	// what they have. Goods with amounts, like {bread: 2}
	needs: hasAll,                                                // in the cart or on them
	has: hasOnThem,                                               // on them (SLOTS in player.js)
	lacks: (player, goods)=> !hasOnThem(player, goods),           // not on them
	ifCargo: (player, yes)=> player.load() > 0 == yes,
	trading: (player, good)=> player.inventory[good] > 0 || !!player.orders[good] || !!player.plans[good], // in the cart, or an order or a plan for it
	buy: (player, good)=> player.log.some(entry => entry.side == 'buy' && entry.good == good && ticks - entry.tick <= JUST_BOUGHT),
	// what has happened to them before: a name, or some of which any will do
	ifSeen: (player, names)=> [].concat(names).some(name => hasHappened(player, name) )
};
// does all of it hold now? Only the names above count, so it can be asked of anything that has some of them, like a choice. Nothing always holds
const holds = (player, when)=> Object.keys(when || {}).every(name => !(name in TRIGGERS) || TRIGGERS[name](player, when[name], when) );

// ---- what's remembered ----
// player.happened: everything that has happened to them, oldest first. Each is a record of names and numbers only, so it can be saved, and
// sent from a server one day: {name, tick, hexagon, people: [{who, answer}]}. who: their place in travelers (main.js). answer: which of its
// choices they took, from 0, or null. With more than one in it, they all have the same record
const allHappened = (player, name)=> player.happened.filter(record => record.name == name);
const hasHappened = (player, name)=> player.happened.some(record => record.name == name);
const myPart = (player, record)=> record.people.find(({who})=> travelers[who] == player);
const newRecord = (name, players)=> ({name, tick: ticks, hexagon: players[0].hexagon, people: players.map(player => ({who: travelers.indexOf(player), answer: null}) )});

// ---- how often ----
function mayComeAgain(player, name, {again}) {
	let last = allHappened(player, name).pop();
	return !last || (again !== undefined && ticks - last.tick >= again);
}

// By chance, and with a choice to make: at most one in a trip, and one in a season (Claude's suggestion, 2026-12-28). One without a choice
// comes as often as it likes. What the world starts (begin) never waits for this
const CHOICE_EVERY = SEASON_LENGTH;
const roomForChoice = ({lastChoice, journeys})=> !lastChoice || (lastChoice.journey != journeys && ticks - lastChoice.tick >= CHOICE_EVERY);

// The player's own dice, from 0 to 1: not the simulation's rng, so what happens to them doesn't change the world. One number, to save with them
function roll(player) {
	let dice = player.dice = (player.dice + 0x6D2B79F5) | 0;
	dice = Math.imul(dice ^ dice >>> 15, dice | 1);
	dice ^= dice + Math.imul(dice ^ dice >>> 7, dice | 61);
	return ( (dice ^ dice >>> 14) >>> 0) / 4294967296;
}

// ---- it starts ----
// this happens to these players now. One who's in the middle of something else gets it after that
function begin(name, players) {
	if(!MOMENTS[name]) throw new Error('There is no moment called "' + name + '" in js/road.js');
	let record = newRecord(name, players);
	if(MOMENTS[name].line) return tellLine(record, players);
	for(let player of players) {
		if(player.happening) player.waiting.push(record);
		else face(player, record);
	}
	return record;
}
function face(player, record) {
	player.happening = record;
	if(player.destination) player.stuck = true; // the cart stands still. Time goes on
}

// ---- a line on the way ----
// A small one (line: true in road.js) is only a note at the bottom of the page: the cart rolls on, and there's nothing to answer
function tellLine(record, players) {
	record.news = newsAhead(players[0]);
	for(let player of players) {
		player.happened.push(record);
		player.finished.push({line: record}); // the page puts it in words, see lineInWords in player-ui.js
	}
	return record;
}

// What somebody coming the other way knows: the price in the village the player is going to, from when they left it. So it's as old as
// their road is long, and news still only moves with travelers. {village (its name), good, price, left: tick}, or null if they know nothing new.
// Of what's in the cart, the good that takes most of it. With an empty cart, the one that's furthest from its usual price there
const NEWS_FROM = 10; // ticks of road: any closer, and the player will see for themselves soon enough
function newsAhead(player) {
	let village = player.destination, road = villages.includes(village) ? roadLength(village, wildPlace(player.hexagon) ) : Infinity, left = ticks - road;
	if(road == Infinity || road < NEWS_FROM || left <= (player.news[village.name] || {tick: -1}).tick) return null;
	let most = null, load = (good)=> player.inventory[good] * weightOf(good);
	let loaded = player.goods().filter(good => player.inventory[good] > 0), goods = loaded.length ? loaded : player.goods().filter(good => isOpen(player, 'goods', good) );
	for(let good of goods) {
		let report = priceReport(village, good, left);
		if(!report || report.stale) continue;
		let weight = loaded.length ? load(good) : Math.abs(Math.log(report.price / report.usual) );
		if(!most || weight > most.weight) most = {weight, news: {village: village.name, good, price: report.price, left}};
	}
	return most && most.news;
}

// ---- looking for one ----
// as the cart gets into a hexagon: the one for this very hexagon, or by chance one of those that fit here
function lookOnHex(player) {
	if(!player.begun || player.happening || player.nextMoment) return; // without the story nothing happens
	if(player.roadStory && player.destination && player.destination.name == player.roadStory.to) return; // a letter's trip has enough going on
	let fitting = Object.keys(MOMENTS).filter(name => MOMENTS[name].when && mayComeAgain(player, name, MOMENTS[name]) && holds(player, MOMENTS[name].when) );
	let certain = fitting.find(name => MOMENTS[name].chance === undefined);
	if(certain) return begin(certain, [player]);

	let luck = roll(player); // once for each hexagon, however many fit
	let name = fitting.filter(name => MOMENTS[name].line || (name != player.lastByChance && (!MOMENTS[name].choices || roomForChoice(player) ) ) ) // never the same one twice in a row, except a line
		.find(name => (luck -= MOMENTS[name].chance) < 0);
	if(!name) return;
	if(!MOMENTS[name].line) player.lastByChance = name;
	if(MOMENTS[name].choices) player.lastChoice = {tick: ticks, journey: player.journeys};
	begin(name, [player]);
}

// ---- what they do about it ----
const momentNow = (player)=> player.happening && MOMENTS[player.happening.name]; // what's happening to them now, or null
const choicesOf = (player, moment)=> (moment.choices || []).filter(choice => holds(player, choice) );

// the player made a choice, or read a moment that has none. Returns whether that was possible: a server can't trust the page to show only
// the choices they have. If something follows at once, it's in player.happening
function finishMoment(player, choice) {
	let record = player.happening, moment = momentNow(player);
	if(!moment) return false; // a second tap on the button while its window is still closing
	let choices = choicesOf(player, moment);
	if(choices.length ? !choices.includes(choice) : choice) return false;
	player.happening = null;
	if(choice) myPart(player, record).answer = moment.choices.indexOf(choice);
	player.happened.push(record);
	player.scenesSeen.push({title: moment.title, text: moment.text, art: moment.art}); // to read again
	for(let part of [moment, choice || {}]) takeEffect(player, part);
	comeNext(player, choice ? choice.then : moment.then);
	keepQuiet(player);
	return true;
}

// what a moment or a choice does, see the top of road.js
function takeEffect(player, part) {
	if(part.takesAll)
		for(let good of player.goods() )
			if(player.inventory[good] > 0) useCargo(player, good, player.inventory[good]);
	for(let good in part.takes) {
		let left = part.takes[good] - player.useOwn(good, part.takes[good]);
		if(left > 0) useCargo(player, good, left);
	}
	for(let good in part.gives)
		if(player.takeAlong(good, part.gives[good]) < part.gives[good])
			player.finished.push({note: 'No room on you: you leave the ' + good + ' behind. (WIP)'});
	player.addFeed(part.feed || 0);
	for(let good in part.uses)
		player.useOwn(good, part.uses[good]);
	if(part.takesMoney)
		player.inventory.money = roundMoney(player.inventory.money * (1 - part.takesMoney) );
	player.slowedBy += part.slows || 0;
	openUp(player, part.opens || {});
}

// the first of these that fits comes next, now or in a while. With none, it's what was waiting, or the road goes on
function comeNext(player, options=[]) {
	let next = options.find(option => holds(player, option) );
	if(next && next.after)
		player.nextMoment = {name: next.to, at: ticks + next.after, stuck: true};
	else if(next)
		return begin(next.to, [player]);
	if(player.waiting.length) face(player, player.waiting.shift() );
	else player.stuck = !!player.nextMoment && player.nextMoment.stuck;
}

// every tick on the road. Returns whether the cart stood still
function waitOnRoad(player) {
	let stoodStill = player.stuck;
	if(player.nextMoment && !player.happening && ticks >= player.nextMoment.at) {
		let {name} = player.nextMoment;
		player.nextMoment = null;
		begin(name, [player]);
	}
	return stoodStill;
}
