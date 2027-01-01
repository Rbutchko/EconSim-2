// Disasters: things that go wrong in a village now and then, by themselves. They happen in the world, not in one player's story,
// so with many players everyone shares them. Jones hears about them, and a player can choose to help (see people.js).
// The words are in story/disasters.txt, under each disaster's name. Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
//
// season: it strikes when this season begins (WINTER to FALL in events.js). warning: word gets around so many ticks before, at most a year. 0: no warning
// chance: of it coming to a village in a year it can. All of them together, about one disaster somewhere every three years
// villages: only these. Leave it out for any
// lasts: ticks the village needs help, from when it strikes
// harvest: the share of the wheat that still grows that season. The farmers don't see it coming, so they keep hiring
// spoils: the share of the stored wheat, flour and bread that rots when it strikes
// destroys: {firm type: the share of them that's lost}. It only comes to a village that has some
// kills: the share of the households lost. Not the men at arms, or a workshop's master
// helpGoods: what counts as helping, when the player sells it there. Leave it out for food (FOOD_GOODS)
// asks: someone else who asks the player for help while it lasts: {person, good, amount: to bring there}, and in story/disasters.txt
//   offer: what they say, take: the button. It shows up as a side quest
// help: true for families in need, that the player can help (their words are under '## help'). Without it there's nothing for the
//   player to take on: then leave out jones and thanks in story/disasters.txt too
// In story/disasters.txt, {village} becomes the village's name:
//   rumor: what Jones says, about another village or his own (home), before it strikes (coming) and after (now)
//   news: the message a player gets when they're there as it strikes, or arrive while it lasts, even in a quiet time.
//   Elsewhere they only hear of it from Jones
//   sign: what the player sees on the village's pages. help: what they see when they visit the families in need
//   thanks: the message when it's over, for a player who helped. gave: they gave food, sold: they only sold it there, none: neither
//   jones: what Jones says the next time a player who said they'd help visits him. hurry: it's still going on; gave, sold
//   and none: once, after it's over
//
// How bad it is was found by simulating it: see todo2.txt. Without seasons it's about the same as the famines there

const DISASTERS = {
	blight: {
		name: 'Blight',
		season: SUMMER,
		warning: 3 * SEASON_LENGTH, // at the end of the summer before
		chance: 0.04,
		lasts: 150,
		harvest: 0.4,
		spoils: 0.6,
		help: true,
	},
	collapse: {
		name: 'Mine Collapse',
		season: SPRING,
		warning: SEASON_LENGTH,
		chance: 0.1,
		villages: ['Riverside'], // it leans on its mines most
		lasts: 150,
		destroys: {'mine': 0.75},
		kills: 0.06,
		helpGoods: ['wheat', 'flour', 'bread', 'meat', 'ore', 'metal'],
		asks: {
			person: 'The mine lodge', good: 'ore', amount: 100,
		},
		help: true,
	},
	fire: {
		name: 'Fire',
		season: SUMMER,
		warning: 0, // nobody sees it coming
		chance: 0.035,
		lasts: 30,
		destroys: {'tanner': 0.75},
	}
};

const DISASTER_FIRST = 11 * YEAR_LENGTH;  // none strikes before this tick, the start of year 12, so a player has met Jones the farmer
                                         // first (around year 10), and Jones can warn them the summer before
const DISASTER_CALM = YEAR_LENGTH;        // a village has none for at least this long after the last one
const FOOD_GOODS = ['wheat', 'flour', 'bread', 'meat']; // what counts as bringing food, when it's sold there
const GIFT = 20;                           // what one household gets, when the player gives food away

const disasters = ()=> worldEvents.filter(({name})=> name in DISASTERS); // every one so far, the latest last: see "in the world" in happenings.js

// ---- in the world, every tick ----
const disasterIn = (village)=> village.disaster && phaseOf(village.disaster) != 'over' ? village.disaster : null;

function updateDisasters() {
	for(let village of villages) {
		let disaster = village.disaster;
		if(disaster && ticks == disaster.starts)
			strike(village, disaster);
		else if(disaster && ticks >= disaster.ends) {
			village.disaster = null;
			for(let traveler of travelers)
				endRelief(traveler, disaster);
		}
		else if(!disaster)
			maybeStartDisaster(village);
	}
}

// the tick its season next begins. Ticks start with winter
function nextStartOf(season) {
	let start = (season - WINTER) * SEASON_LENGTH;
	return start + YEAR_LENGTH * Math.ceil( (ticks - start) / YEAR_LENGTH);
}

// once a year, when word of it would get around
function maybeStartDisaster(village) {
	let last = disasters().filter(disaster => isAt(disaster, village) ).pop(), from = last ? last.ends + DISASTER_CALM : DISASTER_FIRST;
	for(let kind in DISASTERS) {
		let type = DISASTERS[kind], strikes = nextStartOf(type.season);
		if(strikes - ticks != type.warning) continue;
		if(strikes < from || !mayComeTo(type, village) ) continue;
		if(Object.keys(type.destroys || {}).some(firmType => village.count(firmType) == 0) ) continue; // nothing here for it
		if(rng() < type.chance) {
			startDisaster(village, kind, type.warning);
			return; // one at a time
		}
	}
}

// also for testing: startDisaster(villages[2], 'blight', 20) starts one in Red Rock in 20 ticks
function startDisaster(village, kind, warning) {
	let disaster = village.disaster = bringToWorld(kind, village, ticks + warning, DISASTERS[kind].lasts);
	if(warning == 0)
		strike(village, disaster);
	return disaster;
}

function strike(village, disaster) {
	let type = DISASTERS[disaster.name];
	for(let player of village.visitors)
		seeDisaster(player, village);
	for(let firm of village.firms() ) {
		if(firm.type() == 'pop' || firm.type() == 'noble' || !type.spoils) continue; // what's already in people's homes is safe
		for(let good of ['wheat', 'flour', 'bread'])
			firm.inventory[good] = Math.floor(firm.inventory[good] * (1 - type.spoils) );
	}
	for(let firmType in type.destroys || {})
		lose(village.firms().filter(firm => firm.type() == firmType && !firm.bankrupt), type.destroys[firmType]);
	if(type.kills)
		lose(village.firms().filter(firm => firm.type() == 'pop' && !firm.isSoldier && !firm.workshop && !firm.bankrupt), type.kills);
}

// a share of these, picked at random, are gone: removed like a firm that went bankrupt
function lose(firms, share) {
	let count = Math.round(firms.length * share);
	for(let i = 0; i < count; i++) {
		let firm = firms.splice(Math.floor(rng() * firms.length), 1)[0];
		firm.bankrupt = true;
	}
}

// how much of a good still grows here. Only the farmers' harvest, and only in its first season
function luckOf(village, resource) {
	let disaster = village.disaster;
	if(!disaster || !DISASTERS[disaster.name].harvest || resource != 'wheat' || ticks < disaster.starts || ticks >= disaster.starts + SEASON_LENGTH) return 1;
	return DISASTERS[disaster.name].harvest;
}

// ---- what the player knows, and does about it ----
// they know if Jones told them, or if they've been there while it went on (knowsOf in happenings.js)

// a player who's there when it strikes, or arrives while it lasts, sees it for themselves: a message, at once, that doesn't
// wait for a quiet time like a scene. Once for each disaster
function seeDisaster(player, village) {
	let disaster = disasterIn(village);
	if(!disaster || phaseOf(disaster) != 'now' || !player.unread || player.happened.some(record => record.event === disaster.id && record.name == 'saw ' + disaster.name) ) return;
	learnOf(player, disaster, 'saw');
	let message = {title: textFor(DISASTERS[disaster.name].name + ' in {village}', disaster) + ' (WIP)', text: textFor(DISASTERS[disaster.name].news, disaster)};
	player.scenesSeen.push(message);
	player.unread.push(message);
}

// what Jones tells them: about the ones they said they'd help with, and then every disaster that's coming or going on, anywhere
function hearRumors(player, village) {
	let lines = jonesOnRelief(player);
	for(let disaster of disasters() ) {
		let phase = phaseOf(disaster);
		if(phase == 'over') continue;
		if(reliefFor(player, disaster) && phase == 'now') continue; // he's already told them to hurry
		let rumor = DISASTERS[disaster.name].rumor;
		lines.push(textFor(isAt(disaster, village) ? (phase == 'coming' ? rumor.homeComing : rumor.homeNow) : rumor[phase], disaster) );
		if(!knowsOf(player, disaster) ) learnOf(player, disaster);
	}
	return lines;
}

// the families in need, who show up with the people to visit while it goes on, for a player who knows
const FAMILIES = {name: 'Families in need', trade: 'pop', about: 'Hungry, with bread on the shelves (WIP)', families: true};
const familiesIn = (player, village)=> { let disaster = disasterIn(village); return disaster && DISASTERS[disaster.name].help && phaseOf(disaster) == 'now' && knowsOf(player, disaster) ? disaster : null; };

// what the player sees about it on the village's pages, or ''
function signOf(player, village) {
	let disaster = disasterIn(village);
	let sign = disaster && knowsOf(player, disaster) && DISASTERS[disaster.name].sign[phaseOf(disaster)];
	return sign ? textFor(sign, disaster) : '';
}

// Saying they'll help is a record like everything that has happened to them: {name: 'helps blight', event, given, asked, sold, ended}. given: how much food they gave,
// asked: the tick someone else asked for more, see takeAsk. ended: the tick it was over, and then sold: how much they sold there meanwhile, and thanked: Jones has talked about it
const allReliefs = (player)=> player.happened.filter(({given})=> given !== undefined);
const reliefsOf = (player)=> allReliefs(player).filter(({ended})=> !ended); // the ones that go on
const reliefFor = (player, disaster)=> reliefsOf(player).find(({event})=> event == disaster.id);

// their side quests, for the Letters tab: [{text, done, goal}], as from checkQuest in letters.js
const sideQuests = (player)=> [].concat(...reliefsOf(player).map(relief => { let {name, village} = worldEvents[relief.event], {asks} = DISASTERS[name]; return [{done: false, goal: {place: village},
	text: 'Help the hungry in ' + village + ' until the ' + DISASTERS[name].name.toLowerCase() + ' is over' + (relief.given > 0 ? ': ' + relief.given + ' food given so far' : '') + ' (WIP)'}]
	.concat(relief.asked !== undefined ? [checkQuest(player, {deliver: asks.amount, good: asks.good, to: village}, relief.asked)] : []); }) );

// ---- someone else asks for help: the foreman, for Riverside's mine ----
// a disaster this person would ask the player to help with now, or undefined
const askFrom = (player, person)=> disasters().find(disaster => { let {asks} = DISASTERS[disaster.name], relief = reliefFor(player, disaster);
	return asks && asks.person == person.name && phaseOf(disaster) == 'now' && !(relief && relief.asked !== undefined); });
function takeAsk(player, disaster) {
	if(!reliefFor(player, disaster) )
		takeOnRelief(player, disaster);
	reliefFor(player, disaster).asked = ticks;
}

// disasters the player knows of and could still help with
const canHelpWith = (player)=> disasters().filter(disaster => DISASTERS[disaster.name].help && phaseOf(disaster) != 'over' && knowsOf(player, disaster) && !reliefFor(player, disaster) );

function takeOnRelief(player, disaster) {
	remember(player, 'world', 'helps ' + disaster.name, {event: disaster.id, given: 0});
}

// what Jones says about the ones the player said they'd help with: hurry while it lasts, and once it's over, how it went.
// That's said only once
function jonesOnRelief(player) {
	let said = ({event}, how)=> textFor(DISASTERS[worldEvents[event].name].jones[how], worldEvents[event]);
	let over = allReliefs(player).filter(({ended, thanked})=> ended && !thanked).sort( (a, b)=> a.ended - b.ended);
	for(let relief of over) relief.thanked = true;
	return reliefsOf(player).filter(({event})=> phaseOf(worldEvents[event]) == 'now').map(relief => said(relief, 'hurry') )
		.concat(over.map(relief => said(relief, howTheyHelped(relief) ) ) );
}

const howTheyHelped = ({given, sold})=> given > 0 ? 'gave' : sold > 0 ? 'sold' : 'none';

// food sold in the village while it needed it
function soldDuring(player, disaster) {
	let goods = DISASTERS[disaster.name].helpGoods || FOOD_GOODS;
	return player.trades.filter(trade => !trade.hall && isAt(disaster, trade.village) && goods.includes(trade.good) && trade.tick >= disaster.starts && trade.tick <= disaster.ends)
		.reduce( (sum, trade)=> sum + trade.amount, 0);
}

// gives food from the cart to the poorest households here, a share each. Returns how much
function giveFood(player, good, amount) {
	let disaster = familiesIn(player, player.village);
	amount = Math.min(amount, player.inventory[good] || 0);
	if(!disaster || amount <= 0) return 0;
	if(!reliefFor(player, disaster) )
		takeOnRelief(player, disaster);
	let relief = reliefFor(player, disaster);
	let price = player.village.priceOf('food') || 1;
	let means = (pop)=> pop.stock('food') + pop.inventory.money / price;
	let poorest = player.village.firms().filter(firm => firm.type() == 'pop').sort( (a, b)=> means(a) - means(b) );
	let left = amount;
	for(let pop of poorest) {
		if(left <= 0) break;
		let share = Math.min(GIFT, left);
		pop.inventory[good] += share;
		left -= share;
	}
	useCargo(player, good, amount - left);
	relief.given += amount - left;
	return amount - left;
}

// when it's over: a message for everyone who took on helping
function endRelief(player, disaster) {
	let relief = reliefFor(player, disaster);
	if(!relief || !player.unread) return;
	relief.ended = ticks;
	relief.sold = soldDuring(player, disaster);
	let message = {title: textFor('{village} Recovers', disaster) + ' (WIP)',
		text: textFor(DISASTERS[disaster.name].thanks[howTheyHelped(relief)], disaster)};
	player.scenesSeen.push(message);
	player.unread.push(message);
}
