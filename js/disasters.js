// Disasters: things that go wrong in a village now and then, by themselves. They happen in the world, not in one player's story,
// so with many players everyone shares them. Jones hears about them, and a player can choose to help (see people.js).
// The texts are placeholders Claude wrote, marked (WIP) until the author has rewritten or approved them.
//
// season: it strikes when this season begins. warning: word gets around so many ticks before, at most a year
// lasts: ticks the village needs help, from when it strikes
// harvest: the share of the wheat that still grows that season. The farmers don't see it coming, so they keep hiring
// spoils: the share of the stored wheat, flour and bread that rots when it strikes
// In the texts {village} becomes the village's name.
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
		lasts: 150,
		harvest: 0.4,
		spoils: 0.6,
		rumor: {
			coming: '"My cousin in {village} found black spots on the stubble after the harvest. If it\'s what I think, it\'s in the soil now, and next summer\'s wheat will come up sick. The farmers there say it\'s nothing." (WIP)',
			now: '"Blight, in {village}. Most of the harvest is gone, and it got into the barns too. They\'ll be hungry there by fall." (WIP)',
			homeComing: '"Have you seen the black spots on the stubble? On every field. I don\'t like it. Next summer will tell." (WIP)',
			homeNow: '"The blight took most of the harvest, and the barns are rotting. It\'ll be a hungry year here." (WIP)'
		},
		news: `
Word comes up the road with every cart: blight in {village}. The wheat came up spotted and grey, and most of it won't be worth cutting. The barns are rotting too.

Bread there will be dear for a while, and some won't be able to pay for it at all. (WIP)
`,
		sign: {
			coming: 'Jones fears a blight in {village} next summer. Nobody there seems worried yet. (WIP)',
			now: 'Blight in {village}. Much of the harvest failed, and the stored grain is rotting. Food is getting dear, and the poorest can\'t afford it. (WIP)'
		},
		help: `
There are people queuing at the bakery, and most of them walk away with nothing. There's bread on the shelves. It's the price they can't pay.

A woman with two children asks if you have anything to spare. (WIP)
`,
		jones: {
			hurry: '"Have you been to {village}? Every day it lasts, more of them go hungry. Don\'t wait on my account. Go." (WIP)',
			none: '"{village} came through. It was over quicker than any of us feared, and the new wheat looks clean. Don\'t eat yourself up about it. There\'s only one of you, and a lot of road." (WIP)',
			sold: '"I hear you took food to {village} while the blight was on. Every cartload that turned up there brought the price down a little, and that\'s food on someone\'s table. Good on you." (WIP)',
			gave: '"They\'re still talking about you in {village}. When the harvest fails there\'s no work for the farm hands, so there\'s nothing to pay with, whatever bread costs. Bread for free makes all the difference to a place like that." (WIP)'
		},
		thanks: {
			gave: `
The blight in {village} is over, and the new wheat is coming up clean. People there remember who came with bread when they couldn't pay for it. More than once, someone waves at your cart before you've even stopped. (WIP)
`,
			sold: `
The blight in {village} is over. The food you brought was dear, but it was there, and that's more than some carts managed. (WIP)
`,
			none: `
The blight in {village} is over. You meant to help, but the road had other plans. There will be other years. (WIP)
`
		}
	}
};

const DISASTER_FIRST = 11 * YEAR_LENGTH;  // none strikes before this tick, the start of year 12, so a player has met Jones the farmer
                                         // first (around year 10), and Jones can warn them the summer before
const DISASTER_CALM = YEAR_LENGTH;        // a village has none for at least this long after the last one
const DISASTER_CHANCES = [0.25, 0.5, 0.75, 1]; // the chance in the first season it can come, the next year's, and so on. Players don't see this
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
		let chance = DISASTER_CHANCES[Math.min(Math.floor( (strikes - from) / YEAR_LENGTH), DISASTER_CHANCES.length - 1)];
		if(rng() < chance)
			startDisaster(village, kind, type.warning);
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
		if(firm.type() == 'pop' || firm.type() == 'noble') continue; // what's already in people's homes is safe
		for(let good of ['wheat', 'flour', 'bread'])
			firm.inventory[good] = Math.floor(firm.inventory[good] * (1 - type.spoils) );
	}
}

// how much of a good still grows here. Only the farmers' harvest, and only in its first season
function luckOf(village, resource) {
	let disaster = village.disaster;
	if(!disaster || resource != 'wheat' || ticks < disaster.starts || ticks >= disaster.starts + SEASON_LENGTH) return 1;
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
const familiesIn = (player, village)=> { let disaster = disasterIn(village); return disaster && phaseOf(disaster) == 'now' && knowsOf(player, disaster) ? disaster : null; };

// what the player sees about it on the village's pages, or ''
function signOf(player, village) {
	let disaster = disasterIn(village);
	return disaster && knowsOf(player, disaster) ? textFor(DISASTERS[disaster.kind].sign[phaseOf(disaster)], disaster) : '';
}

// their side quests, for the Letters tab: [{text, done}]
const sideQuests = (player)=> (player.reliefs || []).map(relief => ({done: false,
	text: 'Help the hungry in ' + relief.disaster.village.name + ' until the blight is over' + (relief.given > 0 ? ': ' + relief.given + ' food given so far' : '') + ' (WIP)'}) );

// disasters the player knows of and could still help with
const canHelpWith = (player)=> disasters.filter(disaster => phaseOf(disaster) != 'over' && knowsOf(player, disaster) && !reliefFor(player, disaster) );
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
	return player.trades.filter(trade => trade.village == disaster.village && FOOD_GOODS.includes(trade.good) && trade.tick >= disaster.starts && trade.tick <= disaster.ends)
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
