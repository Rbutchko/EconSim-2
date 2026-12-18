// Disasters: things that go wrong in a village now and then, by themselves. They happen in the world, not in one player's story,
// so with many players everyone shares them. Jones hears about them, and a player can choose to help (see people.js).
// The texts are placeholders Claude wrote, marked (WIP) until the author has rewritten or approved them.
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
// asks: someone else who asks the player for help while it lasts: {person, good, amount: to bring there, offer: what they
//   say, take: the button}. It shows up as a side quest
// Without help, there are no families in need, and nothing for the player to take on: then leave out jones and thanks too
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
		chance: 0.04,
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
			offer: '"You\'ve heard about {village}? Their mine came down. They\'ll be digging out for months, and their smiths can\'t wait that long. Our ore goes down that road anyway. Take a load of it, would you? It\'d mean a lot to the men here. Miners look after miners." (WIP)',
			take: 'Say you\'ll bring ore to {village} (WIP)'
		},
		rumor: {
			coming: '"A carter from {village} says the miners there don\'t like the sound of the deep seam. It groans at night, and the props are sweating. They\'re shoring it up, but there\'s only so much timber." (WIP)',
			now: '"Did you hear? The mine in {village} came down. Half the shafts are gone, and not everyone got out. There\'ll be families there with nobody left to earn for them." (WIP)',
			homeComing: '"The miners here say the deep seam groans at night. They\'re shoring it up. I hope it holds through the thaw." (WIP)',
			homeNow: '"The mine came down. Half the shafts are gone, and not everyone got out. Some families here have nobody left to earn for them." (WIP)'
		},
		news: `
The bell at the pithead is still ringing when you arrive. Part of the mine at {village} has come down in the thaw, and half the shafts are buried. The miners dug through the night, and most of their own came out. Not all.

Some families here have lost the one who earned for them. (WIP)
`,
		sign: {
			coming: 'Jones has heard that the deep seam in {village} groans at night. The miners are shoring it up. (WIP)',
			now: 'The mine in {village} has partly collapsed. Half the shafts are lost, and some families have lost the one who earned for them. (WIP)'
		},
		help: `
Outside a house near the pithead, a woman sits on the step with a child asleep against her. Her husband went down the morning it happened. There's no money coming in now, and the baker doesn't give credit.

She doesn't ask for anything. She doesn't have to. (WIP)
`,
		jones: {
			hurry: '"Have you been to {village}? Those families can\'t wait for the mine to open again. Bring them something to eat." (WIP)',
			none: '"{village} is digging again. It\'ll never be the same for some of them, but they look after their own up there. Don\'t eat yourself up about it." (WIP)',
			sold: '"I hear you took food to {village} after the collapse. With half the mine gone, every cartload helps." (WIP)',
			gave: '"They\'re still talking about you in {village}. When the one who earns is gone, there\'s nothing to pay with, whatever bread costs. You gave them time to find their feet." (WIP)'
		},
		thanks: {
			gave: `
The mine at {village} is working again, and the families who lost someone are finding their feet. They remember who came with food when there was no money to buy it. (WIP)
`,
			sold: `
The mine at {village} is working again. The food you brought was dear, but it was there when it was needed. (WIP)
`,
			none: `
The mine at {village} is working again. You meant to help, but the road had other plans. (WIP)
`
		}
	},
	fire: {
		name: 'Fire',
		season: 'summer',
		warning: 0, // nobody sees it coming
		chance: 0.035,
		lasts: 30,
		destroys: {'tanner': 0.75},
		rumor: {
			now: '"Fire, in {village}! The tanneries went up, all that bark and tallow. Nobody was hurt, thank goodness, but half of them are ash." (WIP)',
			homeNow: '"You saw the smoke? The tanneries. Nobody hurt, but half of them are gone." (WIP)'
		},
		news: `
You smell it before you see it: smoke, and something worse. A fire in a hot summer has run through the tanneries of {village}, from one yard to the next. Everyone got out, but half the tanneries are blackened shells.

Leather will be scarce here for a while. (WIP)
`,
		sign: {
			now: 'A fire burned down half the tanneries in {village}. Nobody was hurt. (WIP)'
		}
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
	let brought = player.trades.filter(trade => trade.village == relief.disaster.village && trade.good == asks.good && trade.tick >= relief.asked)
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
	return player.trades.filter(trade => trade.village == disaster.village && goods.includes(trade.good) && trade.tick >= disaster.starts && trade.tick <= disaster.ends)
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
