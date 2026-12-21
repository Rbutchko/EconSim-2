// Disasters: things that go wrong in a village now and then, by themselves. They happen in the world, not in one player's story,
// so with many players everyone shares them. Jones hears about them, and a player can choose to help (see people.js).
// The words are in story/disasters.txt, under each disaster's name. Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
//
// season: it strikes when this season begins. warning: word gets around so many ticks before, at most a year. 0: no warning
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
		season: 'summer',
		warning: 3 * SEASON_LENGTH, // at the end of the summer before
		chance: 0.04,
		lasts: 150,
		harvest: 0.4,
		spoils: 0.6,
		help: true,
	},
	collapse: {
		name: 'Mine Collapse',
		season: 'spring',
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
		season: 'summer',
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

let disasters = []; // every one so far, the latest last

// ---- in the world, every tick ----
const phaseOf = (disaster)=> ticks < disaster.starts ? 'coming' : ticks < disaster.ends ? 'now' : 'over';
const textFor = (text, disaster)=> text.replace(/\{village\}/g, disaster.village.name);
const disasterIn = (village)=> village.disaster && phaseOf(village.disaster) != 'over' ? village.disaster : null;

function updateDisasters() {
	for(let village of villages) {
		let disaster = village.disaster;
		if(disaster && ticks == disaster.starts)
			strike(disaster);
		else if(disaster && ticks >= disaster.ends) {
			village.disaster = null;
			village.lastDisaster = ticks;
			for(let traveler of travelers)
				endRelief(traveler, disaster);
		}
		else if(!disaster)
			maybeStartDisaster(village);
	}
}

// the tick its season next begins. Ticks start with winter
function nextStartOf(season) {
	let start = ['winter', 'spring', 'summer', 'fall'].indexOf(season) * SEASON_LENGTH;
	return start + YEAR_LENGTH * Math.ceil( (ticks - start) / YEAR_LENGTH);
}

// once a year, when word of it would get around
function maybeStartDisaster(village) {
	for(let kind in DISASTERS) {
		let type = DISASTERS[kind], strikes = nextStartOf(type.season);
		if(strikes - ticks != type.warning) continue;
		let from = village.lastDisaster ? village.lastDisaster + DISASTER_CALM : DISASTER_FIRST;
		if(strikes < from) continue;
		if(type.villages && !type.villages.includes(village.name) ) continue;
		if(Object.keys(type.destroys || {}).some(firmType => village.count(firmType) == 0) ) continue; // nothing here for it
		if(rng() < type.chance) {
			startDisaster(village, kind, type.warning);
			return; // one at a time
		}
	}
}

// also for testing: startDisaster(villages[2], 'blight', 20) starts one in Red Ridge in 20 ticks
function startDisaster(village, kind, warning) {
	let disaster = {kind, village, warnedAt: ticks, starts: ticks + warning, ends: ticks + warning + DISASTERS[kind].lasts};
	village.disaster = disaster;
	disasters.push(disaster);
	if(warning == 0)
		strike(disaster);
	return disaster;
}

function strike(disaster) {
	let type = DISASTERS[disaster.kind];
	for(let player of disaster.village.visitors)
		seeDisaster(player, disaster.village);
	for(let firm of disaster.village.firms() ) {
		if(firm.type() == 'pop' || firm.type() == 'noble' || !type.spoils) continue; // what's already in people's homes is safe
		for(let good of ['wheat', 'flour', 'bread'])
			firm.inventory[good] = Math.floor(firm.inventory[good] * (1 - type.spoils) );
	}
	for(let firmType in type.destroys || {})
		lose(disaster.village.firms().filter(firm => firm.type() == firmType && !firm.bankrupt), type.destroys[firmType]);
	if(type.kills)
		lose(disaster.village.firms().filter(firm => firm.type() == 'pop' && !firm.isSoldier && !firm.workshop && !firm.bankrupt), type.kills);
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
	if(!disaster || !DISASTERS[disaster.kind].harvest || resource != 'wheat' || ticks < disaster.starts || ticks >= disaster.starts + SEASON_LENGTH) return 1;
	return DISASTERS[disaster.kind].harvest;
}

// ---- what the player knows, and does about it ----
// they know if Jones told them, or if they've been there while it went on (seeDisaster, below)
const knowsOf = (player, disaster)=> !!player.heard && player.heard.includes(disaster);

// a player who's there when it strikes, or arrives while it lasts, sees it for themselves: a message, at once, that doesn't
// wait for a quiet time like a scene. Once for each disaster
function seeDisaster(player, village) {
	let disaster = disasterIn(village);
	if(!disaster || phaseOf(disaster) != 'now' || !player.unread || player.seen.includes(disaster) ) return;
	player.seen.push(disaster);
	if(!player.heard.includes(disaster) )
		player.heard.push(disaster);
	let message = {title: textFor(DISASTERS[disaster.kind].name + ' in {village}', disaster) + ' (WIP)', text: textFor(DISASTERS[disaster.kind].news, disaster)};
	player.scenesSeen.push(message);
	player.unread.push(message);
}

// what Jones tells them: about the ones they said they'd help with, and then every disaster that's coming or going on, anywhere
function hearRumors(player, village) {
	let lines = jonesOnRelief(player);
	for(let disaster of disasters) {
		let phase = phaseOf(disaster);
		if(phase == 'over') continue;
		if(reliefFor(player, disaster) && phase == 'now') continue; // he's already told them to hurry
		let rumor = DISASTERS[disaster.kind].rumor;
		lines.push(textFor(disaster.village == village ? (phase == 'coming' ? rumor.homeComing : rumor.homeNow) : rumor[phase], disaster) );
		if(player.heard && !player.heard.includes(disaster) )
			player.heard.push(disaster);
	}
	return lines;
}

// the families in need, who show up with the people to visit while it goes on, for a player who knows
const FAMILIES = {name: 'Families in need', trade: 'pop', about: 'Hungry, with bread on the shelves (WIP)', families: true};
const familiesIn = (player, village)=> { let disaster = disasterIn(village); return disaster && DISASTERS[disaster.kind].help && phaseOf(disaster) == 'now' && knowsOf(player, disaster) ? disaster : null; };

// what the player sees about it on the village's pages, or ''
function signOf(player, village) {
	let disaster = disasterIn(village);
	let sign = disaster && knowsOf(player, disaster) && DISASTERS[disaster.kind].sign[phaseOf(disaster)];
	return sign ? textFor(sign, disaster) : '';
}

// their side quests, for the Letters tab: [{text, done}]
const sideQuests = (player)=> [].concat(...(player.reliefs || []).map(relief => [{done: false,
	text: 'Help the hungry in ' + relief.disaster.village.name + ' until the ' + DISASTERS[relief.disaster.kind].name.toLowerCase() + ' is over' + (relief.given > 0 ? ': ' + relief.given + ' food given so far' : '') + ' (WIP)'}]
	.concat(relief.asked ? [askQuest(player, relief)] : []) ) );

// ---- someone else asks for help: the foreman, for Riverside's mine ----
// a disaster this person would ask the player to help with now, or undefined
const askFrom = (player, person)=> disasters.find(disaster => { let asks = DISASTERS[disaster.kind].asks, relief = player.reliefs && reliefFor(player, disaster);
	return asks && asks.person == person.name && phaseOf(disaster) == 'now' && !(relief && relief.asked); });
function takeAsk(player, disaster) {
	if(!reliefFor(player, disaster) )
		takeOnRelief(player, disaster);
	reliefFor(player, disaster).asked = ticks;
	if(!player.heard.includes(disaster) )
		player.heard.push(disaster);
}
function askQuest(player, relief) {
	let asks = DISASTERS[relief.disaster.kind].asks;
	let brought = player.trades.filter(trade => !trade.hall && trade.village == relief.disaster.village && trade.good == asks.good && trade.tick >= relief.asked)
		.reduce( (sum, trade)=> sum + trade.amount, 0);
	return {done: brought >= asks.amount, text: textFor('Bring ' + asks.amount + ' ' + asks.good + ' to {village}', relief.disaster) + (brought > 0 && brought < asks.amount ? ' (' + brought + ' so far)' : '') + ' (WIP)'};
}

// disasters the player knows of and could still help with
const canHelpWith = (player)=> disasters.filter(disaster => DISASTERS[disaster.kind].help && phaseOf(disaster) != 'over' && knowsOf(player, disaster) && !reliefFor(player, disaster) );
const reliefFor = (player, disaster)=> (player.reliefs || []).find(relief => relief.disaster == disaster);

function takeOnRelief(player, disaster) {
	player.reliefs.push({disaster, given: 0, since: ticks});
}

// what Jones says about the ones the player said they'd help with: hurry while it lasts, and once it's over, how it went.
// That's said only once
function jonesOnRelief(player) {
	let said = (relief, how)=> textFor(DISASTERS[relief.disaster.kind].jones[how], relief.disaster);
	let lines = player.reliefs.filter(relief => phaseOf(relief.disaster) == 'now').map(relief => said(relief, 'hurry') );
	lines = lines.concat( (player.reliefsOver || []).map(relief => said(relief, relief.given > 0 ? 'gave' : relief.sold > 0 ? 'sold' : 'none') ) );
	player.reliefsOver = [];
	return lines;
}

// food sold in the village while it needed it
function soldDuring(player, disaster) {
	let goods = DISASTERS[disaster.kind].helpGoods || FOOD_GOODS;
	return player.trades.filter(trade => !trade.hall && trade.village == disaster.village && goods.includes(trade.good) && trade.tick >= disaster.starts && trade.tick <= disaster.ends)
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
	player.reliefs = player.reliefs.filter(other => other != relief);
	let thanks = DISASTERS[disaster.kind].thanks;
	relief.sold = soldDuring(player, disaster);
	player.reliefsOver = (player.reliefsOver || []).concat(relief); // for Jones, the next time they visit
	let message = {title: textFor('{village} Recovers', disaster) + ' (WIP)',
		text: textFor(relief.given > 0 ? thanks.gave : relief.sold > 0 ? thanks.sold : thanks.none, disaster)};
	player.scenesSeen.push(message);
	player.unread.push(message);
	player.helped = (player.helped || 0) + relief.given;
}
