// The one system for what happens to a player: when something can happen, how often, to whom, and what their answer does. No DOM in
// here, so it also runs in Node; messages-ui.js shows it. What happens is written elsewhere, as plain data: SCENES in scenes.js and
// MOMENTS in road.js, HALL_ASKS in hall.js, and what people tell and show on a visit in people.js, with the words in the story folder. What the letters
// ask for is data too (LETTERS and QUESTS in letters.js). What comes to a village or to everyone, the weather and the disasters, is YEAR_EVENTS in events.js and
// DISASTERS in disasters.js: see "in the world" below.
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
	buyerAhead: (player, yes)=> !!offerAhead(player) == yes, // is there enough of something in the cart for a merchant to want it, and a price for it where they're going?
	newsAhead: (player, yes)=> !!newsAhead(player) == yes, // could somebody from where they're going tell them something new?
	// the time of year: {season: 'spring', before: 20}, from so many ticks before it begins. With after: 40, it still fits until so many ticks after
	season: (player, name, {before=0, after=0})=> {
		let gone = ticks % SEASON_LENGTH;
		return (getSeasonName(currentSeason % 4 + 1) == name && SEASON_LENGTH - gone <= before) || (getSeasonName(currentSeason) == name && gone < after);
	},
	night: (player, yes)=> !!player.night == yes, // the story's night, see scenes.js
	goingOn: (player, name)=> worldEvents.some(event => event.name == name && phaseOf(event) == 'now' && (!event.village || (!!player.village && isAt(event, player.village) ) ) ), // a disaster or one of the year's events, everywhere or in the village they're in
	// what they have. Goods with amounts, like {bread: 2}
	needs: hasAll,                                                // in the cart or on them
	has: hasOnThem,                                               // on them (SLOTS in player.js)
	lacks: (player, goods)=> !hasOnThem(player, goods),           // not on them
	ifCargo: (player, yes)=> player.load() > 0 == yes,
	trading: (player, good)=> player.inventory[good] > 0 || !!player.orders[good] || !!player.plans[good], // in the cart, or an order or a plan for it
	buy: (player, good)=> player.log.some(entry => entry.side == 'buy' && entry.good == good && ticks - entry.tick <= JUST_BOUGHT),
	money: (player, amount)=> player.inventory.money >= amount,
	// how far they are in the story: what's open to them, like {tabs: 'character'} or {goods: 'tools'}, and a letter's quest that's done, by its name
	opened: (player, kinds)=> Object.keys(kinds).every(kind => isOpen(player, kind, kinds[kind]) ),
	quest: (player, name)=> !!player.lettersSent && questDone(player, name),
	sent: (player, id)=> !!player.lettersSent && LETTERS.findIndex(letter => letter.id == id) < player.lettersSent.length, // that letter has gone out
	backHome: (player, name)=> isBackHome(player, name), // the one who lent them a firm has come home (lends in people.js)
	// what has happened to them before: a name, or some of which any will do. With ago: 300, at least so many ticks ago
	ifSeen: (player, names, {ago=0})=> player.happened.some(record => [].concat(names).includes(record.name) && ticks - record.tick >= ago),
	notSeen: (player, name)=> !hasHappened(player, name),
	// has anybody they visited told them of this? What a person tells, or one of their sayings, by its name (people.js)
	heard: (player, name)=> player.happened.some(record => record.place == 'visit' && record.name.endsWith(': ' + name) )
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

// Some things turn up somewhere, and wait there until the player comes to them: people with a plan at the merchant hall (hall.js), stories at the
// inn (people.js). Those have a place in their record, 'hall' or 'inn'. At the hall it's made when the player hears them out, and
// the answer comes when it comes. over: it went by without one. again: the answer wasn't the last word, so they ask again
function remember(player, place, name, more={}) {
	let record = Object.assign(newRecord(name, [player]), {place}, more);
	player.happened.push(record);
	return record;
}
const hearOut = (player, place, name, more)=> remember(player, place, place + ' ' + name, more);
// What a person tells or shows on a visit (people.js) goes by their name and its own, like 'Jones: strange'. Its place is 'visit', or 'inn' for what the
// inn's pace counts
const onVisit = (person, name)=> person.name + ': ' + name;
// the one they've heard and not answered yet, or null
function unanswered(player, name) {
	let last = allHappened(player, name).pop();
	return last && !last.over && myPart(player, last).answer === null ? last : null;
}
// what they answered, or null
function answerTo(player, name) {
	let last = allHappened(player, name).pop();
	return last && !last.again ? myPart(player, last).answer : null;
}
function giveAnswer(player, name, answer) {
	let record = unanswered(player, name);
	if(record) myPart(player, record).answer = answer;
}

// ---- in the world ----
// Some things come to a village, or everywhere at once, and every player shares them. They're part of the world, so when they come is up to its own dice (rng),
// and the same seed still gives the same weather. Each is a record of names and numbers too: {id, name, village (its name, or null for everywhere), told: the tick
// it was settled, starts, ends}. How likely each is, and what it does, is in events.js and disasters.js
let worldEvents = []; // every one so far, coming ones too, the latest last. A record's id is its place in here
function bringToWorld(name, village, starts, lasts) {
	let event = {id: worldEvents.length, name, village: village && village.name, told: ticks, starts, ends: starts + lasts};
	worldEvents.push(event);
	return event;
}
const phaseOf = (event)=> ticks < event.starts ? 'coming' : ticks < event.ends ? 'now' : 'over';
const isAt = (event, village)=> !event.village || event.village == village.name;
const mayComeTo = (type, village)=> !type.villages || type.villages.includes(village.name); // villages: only these
const textFor = (text, event)=> (text || '').replace(/\{village\}/g, event.village || '');
// What a player knows of one is with everything else that has happened to them: 'heard of snow' once somebody told them, 'saw blight' if they were there. Its place is
// 'world', and event is the id. Helping is one as well, see disasters.js
const learnOf = (player, event, how='heard of')=> remember(player, 'world', how + ' ' + event.name, {event: event.id});
const knowsOf = (player, event)=> player.happened.some(record => record.event === event.id);

// ---- how often ----
function mayComeAgain(player, name, {again}) {
	let last = allHappened(player, name).pop();
	return !last || (again !== undefined && ticks - last.tick >= again);
}

// By chance, and with a choice to make: at most one in a trip, and one in a season (Claude's suggestion, 2026-12-28). One without a choice
// comes as often as it likes. What the world starts (begin) never waits for this
const CHOICE_EVERY = SEASON_LENGTH;
const roomForChoice = ({lastChoice, journeys})=> !lastChoice || (lastChoice.journey != journeys && ticks - lastChoice.tick >= CHOICE_EVERY);

// Where things turn up, a year has two slots, and one opens each half (the author, 2026-12-23: three random encounters a year at the hall went by too
// fast). Each that's been heard there this year takes one. What a year leaves unused, or goes over, isn't carried into the next
const YEAR_SLOTS = 2;
const heardAt = (player, place)=> player.happened.filter(record => record.place == place);
function slotFree(player, place) {
	let open = Math.floor(ticks % YEAR_LENGTH / (YEAR_LENGTH / YEAR_SLOTS) ) + 1;
	return new Set(heardAt(player, place).filter(({tick})=> yearOf(tick) == yearOf(ticks) ).map(({name})=> name) ).size < open;
}
// or one a slot's length after the last, whatever the time of year, as at the inn
const isRested = (player, place)=> heardAt(player, place).every(({tick})=> ticks - tick >= YEAR_LENGTH / YEAR_SLOTS);
// The one waiting there now, by its name: the one picked before while it's still open, so the place doesn't change its mind between two looks.
// Or else a new one at random from those free to come, or null
function keepOne(player, place, open, free) {
	if(!open.includes(player.turnedUp[place]) ) player.turnedUp[place] = free.length ? free[Math.floor(roll(player) * free.length)] : null;
	return player.turnedUp[place];
}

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
	if(MOMENTS[name].buys) record.offer = offerAhead(players[0]);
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

// ---- a merchant on the road ----
// Somebody with an empty cart and quicker horses, on the way to the same village, who wants part of the load: half of the good that takes most of
// the cart, at a bit less than it usually goes for there. So it's a sure price now, against whatever it turns out to be today.
// {village (its name), good, amount, price}, or null if there's nothing they'd want
const LEAST_WANTED = 20, MERCHANT_PAYS = 0.9; // Claude's numbers, 2026-12-30: how much of a good there has to be, and how much of the usual price they pay
function offerAhead(player) {
	let village = player.destination;
	if(!villages.includes(village) || roadLength(village, wildPlace(player.hexagon) ) < NEWS_FROM) return null;
	let good = player.goods().filter(good => player.inventory[good] >= LEAST_WANTED).sort( (a, b)=> player.inventory[b] * weightOf(b) - player.inventory[a] * weightOf(a) )[0];
	let report = good && priceReport(village, good);
	if(!report || report.stale) return null;
	return {village: village.name, good, amount: Math.floor(player.inventory[good] / 2), price: roundMoney(Math.max(report.usual * MERCHANT_PAYS, MIN_PRICE) )};
}
// The deal is done, and goes into the player's trades (marked like the merchant hall's, so a quest or a call for help doesn't count it as brought there).
// The goods get to the village when the merchant does
function sellToMerchant(player, {village, good, amount, price}) {
	amount = Math.min(amount, player.inventory[good]);
	let to = villages.find(({name})=> name == village);
	handOver(player, good, amount, roundMoney(amount * price), to, 'to a merchant');
	player.deliveries.push({village, good, amount, at: ticks + roadLength(to, wildPlace(player.hexagon) )});
}
function handOver(player, good, amount, money, village, words) {
	let cargo = player.cargo[good];
	player.trades.push({good, from: cargo ? cargo.from : player.from, village, tick: ticks, amount, cost: cargo ? cargo.cost * amount / cargo.amount : 0, revenue: money, hall: amount + ' ' + good + ' ' + words, onRoad: true});
	useCargo(player, good, amount);
	player.inventory.money = roundMoney(player.inventory.money + money);
}
// Sold there at the market price, to the firms that use it, or if none do to the households: a little to each, for at most half of
// what they have. The merchant keeps the money, so what the player got isn't all new money
function deliverGoods(player) {
	for(let {village, good, amount} of player.deliveries.filter(({at})=> ticks >= at) ) {
		let there = villages.find(({name})=> name == village), price = Math.max(there.marketPrices[good] || 0, MIN_PRICE), all = there.firms();
		let buyers = all.filter(firm => firm.produceCost && firm.produceCost[good] && !firm.producedGoods[good]);
		if(!buyers.length) buyers = all.filter(firm => firm.type() == 'pop');
		buyers = buyers.slice().sort( (a, b)=> b.inventory.money - a.inventory.money);
		for(let i=0; i<buyers.length && amount > 0; i++) {
			let {inventory} = buyers[i], take = Math.min(Math.ceil(amount / (buyers.length - i) ), Math.floor(inventory.money / 2 / price) );
			if(take <= 0) continue;
			inventory.money = roundMoney(inventory.money - take * price);
			inventory[good] = (inventory[good] || 0) + take;
			amount -= take;
		}
	}
	player.deliveries = player.deliveries.filter(({at})=> ticks < at);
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
	let isBack = (name)=> name == player.lastByChance && ticks - allHappened(player, name).pop().tick < YEAR_LENGTH;
	let name = fitting.filter(name => MOMENTS[name].line || (!isBack(name) && (!MOMENTS[name].choices || roomForChoice(player) ) ) ) // never the same one twice in a row within a year, except a line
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
	player.scenesSeen.push({title: moment.title, text: moment.text, art: moment.art, record}); // to read again
	for(let part of [moment, choice || {}]) takeEffect(player, part, record);
	comeNext(player, choice ? choice.then : moment.then);
	keepQuiet(player);
	return true;
}

// what a moment or a choice does, see the top of road.js
function takeEffect(player, part, record) {
	if(part.sells) sellToMerchant(player, record.offer);
	for(let good in part.takesShare)
		useCargo(player, good, Math.floor(player.inventory[good] * part.takesShare[good]) );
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
	let stoodStill = player.stuck || ticks < player.standsUntil;
	if(player.nextMoment && !player.happening && ticks >= player.nextMoment.at) {
		let {name} = player.nextMoment;
		player.nextMoment = null;
		begin(name, [player]);
	}
	return stoodStill;
}
