// The story: letters the player writes home. Each one goes out with some money for the family, tells a piece of the story,
// and opens up more of the game.
// The words are in story/letters.txt, and the game puts them in here as it starts (story.js): each letter's title, hint, text,
// and what it opens in words (opens.inWords), under '# letter' and its id. This file has what each letter does.
// id: how story/letters.txt finds it. Letters go out in the order they're listed here, whatever their ids.
// inserts: parts that depend on what happened to the player, like {road}: {road: [{ifSeen: a moment in road.js}, ...]}, and the words
//   for each under '## road stranger' (or '## road' for the one without ifSeen). The first that fits is used
// (WIP) marks text Claude wrote, for the author to rewrite or approve. Search for it before releasing the game.
// To add a letter, copy a whole { ... }, block below the last one, give it a new id, and write it in story/letters.txt.
// A letter written at night (see "day and night" in scenes.js) says what's under its '## night' instead, if it has one: nightTitle, nightText.
//
// trips: what's sent home with it, counted in good trips (see goodTrip below), so it keeps up with how much trading pays
//   (or price, in coins: for the first two letters, before the player knows the roads)
//   It's all the player needs to send it, even if that leaves them nearly broke (the author, 2026-12-26). The amounts climb gently, in small steps
// sendFrom: the village they have to be in to send it, because it tells of what they heard there. Leave it out for anywhere
// sign: the player reads this one before it goes out, and signs it with their name
//
// opens: what the player can do after sending it. Leave out a line that doesn't change anything.
//   villages, goods, tabs: lists of names, like ['Crestwood', 'Red Rock'], or EVERYTHING
//   records: the villages whose trades the player may look into, on the Village tab, while they're there
//   people: names of who the player can visit, see people.js
//   places: places on the map that aren't villages, see PLACES in villages.js
//   warehouses: how many they have in Riverside from then on, see openWarehouses in holdings.js
//   abilities: things the player can do, like 'plans' (planning trades on a good's chart)
//   inWords: how the game tells the player about it, from 'unlocks' in story/letters.txt. '' for nothing
// onRoad: something happens on the next trip to a village, see road.js. {to: the village, after: ticks on the road, moment: its name,
//   arrival: what comes when they get there, the first one that fits}. Leave it out for nothing
//
// What to do next. It's shown at the bottom of the letter, and at the top of the Letters tab until the next letter goes out (above the tabs, only a slim bar once it can be sent):
// quests: what has to be done before the next letter can be sent. Leave it out for none. How each kind works is in QUESTS below. The kinds there are:
//   {visit: 'Red Rock'}   done if they've ever been there
//   {travel: 'Red Rock'}   they have to go there after this letter is sent
//   {planned: 'buy', good: 'wheat', in: 'Riverside'}   a trade planned on the chart went through there (in part is enough), after this letter. good and in can be left out
//   {stopBy: 'Riverside'}   they have to be there at some point after doing the quests above it (a sale counts from when it's all sold),
//     because the next letter is about what happened there
//   {sell: 100, good: 'ore', from: 'Red Rock', to: 'Crestwood'}   counted from when this letter is sent. from can be left out. Without to, anywhere but where it's from
//   {bring: 400, good: 'metal', to: 'Riverside'}   the same, but it may come from anywhere except the village itself
//   {warehouse: 'buy', good: 'wheat'}   one of their warehouses is set to buy it. 'line': and has a line to another, 'sell': and that one has sold some of what the first one
//     bought (the author, 2026-12-26). Asking a low price for it sells it soon, waiting for a good one can take most of a year
//   {cart: 'The carter'}   they've bought the cart that person sells (sellsCart in people.js), whenever that was
//   leave out good for any goods: {sell: 200, from: 'Crestwood', to: 'Crestwood'} is trading within Crestwood
//   name: for a quest that something else waits for, like what Jones tells in people.js
//   {talk: 'Jones', tells: 'strange'}   visit them, to hear what they have to tell (tells in people.js). It only shows up
//     once the player may hear it (see tells in people.js), but the next letter waits for it all the same.
//     wait: it shows up only this many ticks after the letter, so the player can go by themselves first
// hint (in story/letters.txt): some advice. Leave it out for none

const EVERYTHING = 'everything';

// what the player has before the first letter
const STORY_START = {
	wheat: 100,          // in the cart: you've just come into the kingdom, and have to trade to get going (the author, 2026-12-22; 100 instead of 75 for "a slight early boost", 2026-12-26)
	coinsInWheat: 25,    // and a few coins, worth this much wheat at Riverside's usual price, so the first buys and food are possible
	money: 375,          // only for the test players in tools/, which start with money alone
	villages: ['Riverside'],
	goods: ['wheat'],
	tabs: ['market', 'letters', 'village', 'holdings'], // the village tab for Jones: the records come later, from the steward. Holdings with only the empty field, until the third letter (the author, 2026-12-25)
	records: [],
	people: ['Jones'],
	places: [],
	abilities: []
};

// What the game opens with, before the player can do anything. Not a letter: nothing is sent or signed. Its words are under
// '# opening' in story/letters.txt
const OPENING = {};

const LETTERS = [
	{
		id: '1',
		sign: true,
		price: 14 * SILVER, // a little more than the coins they start with, so there's something to sell first
		quests: [{planned: 'buy', good: 'wheat', in: 'Riverside'}, {planned: 'sell', good: 'wheat', in: 'Riverside'}],
		opens: {
			abilities: ['plans'],
			people: ['The bank'] // see bank.js
		},
	},
	{
		id: '2',
		price: 16 * SILVER,
		quests: [{travel: 'Red Rock'}], // however they get there: planning the trip is offered, not required (the author)
		opens: {
			villages: ['Crestwood', 'Red Rock'],
			tabs: ['map'],
		},
	},
	{
		id: '3',
		trips: 0.6,
		quests: [{warehouse: 'buy', good: 'wheat'}, {warehouse: 'line', good: 'wheat'}, {warehouse: 'sell', good: 'wheat'}, {sell: 100, good: 'bread', to: 'Red Rock'}],
		opens: {
			goods: ['flour', 'bread'],
			warehouses: 2, // one to buy and one to sell: just enough for a trade that goes on by itself (the author, 2026-12-25)
			tabs: ['holdings'], // open already: this puts a star on it
		},
	},
	{
		id: '4',
		trips: 1.2,
		quests: [{sell: 100, good: 'ore', from: 'Red Rock'}, {stopBy: 'Riverside'}], // the next letter tells of the steward there
		opens: {
			goods: ['ore', 'metal', 'tools'],
		},
	},
	{
		id: '5',
		trips: 2,
		quests: [{bring: 200, good: 'metal', to: 'Riverside', name: 'metal'}], // the steward asks for a loan once it's done (hall.js)
		opens: {
			records: ['Riverside'],
		},
	},
	{
		id: '6',
		trips: 3,
		sendFrom: 'Riverside', // it tells of the talk at the market there (the author, 2026-12-25)
		quests: [{travel: 'Red Rock'}, {talk: 'Jones', tells: 'strange'}],
		onRoad: {to: 'Red Rock', after: 5, moment: 'wheel', arrival: [{to: 'afterStranger', ifSeen: 'stranger'}, {to: 'impressed', ifSeen: 'ownTools'}, {to: 'advice'}]},
		opens: {
			tabs: ['character'], // just before the trouble on the road: a quiet hint to think about what they have on them (the author, 2026-12-23), so nothing is said about it
			people: ['The baker'], // so there's something to have on them already. Jones sells wheat for the horses from now on too
			inWords: ''
		},
	},
	{
		id: '7',
		trips: 4,
		quests: [{cart: 'The carter', name: 'cart'}, {talk: 'Jones', tells: 'hideout', wait: YEAR_LENGTH}],
		opens: {
			people: ['The carter'] // an old cart for sale, which Jones told of. Its hint for once it's bought is 'cart hint' in story/letters.txt
		},
		inserts: {
			road: [
				{ifSeen: 'stranger' },
				{ifSeen: 'critter' },
				{ifSeen: 'juryRigged' },
				{ifSeen: 'ownTools' },
				{}
			]
		},
	},
	{
		id: '8', // Jones goes to see his family, and the player runs his farm (the author, 2026-12-26)
		trips: 5,
		quests: [{talk: 'Jones', tells: 'farm'}, {lent: 'Jones'}, {firm: 'farm', side: 'buy'}, {firm: 'farm', side: 'sell'}],
		opens: {
			warehouses: 4, // room for a farm beside the trade they have
		},
	}
];

// what a letter says for this player: its inserts filled in
function fillIn(player, letter) {
	let text = textOf(player, letter); // its night version, if it was written at night (scenes.js)
	for(let key in letter.inserts || {}) {
		let insert = letter.inserts[key].find(option => holds(player, option) );
		text = text.replace('{' + key + '}', insert ? insert.text : '');
	}
	return text;
}

// ---- how it works. No DOM in here; letters-ui.js shows the letters ----
// The kinds of quests, each by the word that names it (what they ask is at the top). More of them only need another one here.
// check(player, quest, since, before): how far the player is: {done}, and what else its words or its goal need. since: the tick the letter with the quest was
//   sent. before: how the quests above it in the letter stand, for stopBy. doneAt: when it was done. hidden: true while the player can't know of it yet
// say(quest, state): it in words. state is what check found
// goal(quest, state): what the player is after now, as names and numbers, so the game can compare two players' goals: {place, person, good, amount, from, side}, with only
//   what counts. amount is what's left to do, and side is 'buy' or 'sell'. Leave it out for what they do in their own holding, where nobody else comes in
const personCalled = (name)=> PEOPLE.find(person => person.name == name);
const QUESTS = {
	visit: {
		check: (player, {visit})=> ({done: player.visited.has(visit)}),
		say: ({visit})=> 'Visit ' + visit,
		goal: ({visit})=> ({place: visit})
	},
	stopBy: {
		check(player, {stopBy}, since, before) {
			let ready = before.every(other => other.done), after = Math.max(since, ...before.map(other => other.doneAt || since) );
			let there = ready && ( (player.village && player.village.name == stopBy) || player.arrivals[stopBy] >= after || player.left[stopBy] >= after);
			return {done: !!there, ready, first: !before.length};
		},
		say: ({stopBy}, {first})=> (first ? 'Stop by ' : 'Then stop by ') + stopBy + ' (WIP)',
		goal: ({stopBy}, {ready})=> ready ? {place: stopBy} : null
	},
	warehouse: {
		check(player, {warehouse, good}) {
			let done = player.holdings.some(holding => tradeSetUp(holding, good)[warehouse]);
			// what stands in the way of a sale, if the player might not see it: the rent (the author, 2026-12-26: they shouldn't get stuck here), or no money to buy with
			let [holding] = player.holdings, stuck = null;
			if(!done && holding && warehouse == 'sell') {
				let empty = !holding.boxes().some(box => box.amountOf(good) > 0) && !holding.lines.some(line => line.moving.length);
				stuck = holding.ranOut() ? 'rent' : empty && holding.money < holding.village.priceOf(good) ? 'money' : null;
			}
			return {done, stuck};
		},
		say: ({warehouse, good}, {stuck})=> ({buy: 'Set a warehouse to buy ' + good, line: 'Send its ' + good + ' to your other warehouse', sell: 'Sell some of it from there'})[warehouse] +
			(stuck ? {rent: ': pay the rent on the Holdings tab first', money: ': put some money in your holding first'}[stuck] : '') + ' (WIP)'
	},
	lent: {
		check: (player, {lent})=> ({done: !!loanOf(player, personCalled(lent) )}),
		say: ({lent})=> 'Take on ' + lent + '\'s ' + personCalled(lent).lends.type + ' for a year (WIP)',
		goal: ({lent})=> ({place: personCalled(lent).village, person: lent})
	},
	firm: {
		check: (player, {firm, side})=> ({done: PEOPLE.some(person => person.lends && person.lends.type == firm && isBackHome(player, person.name) ) // too late now, so it doesn't stand in the way
			|| player.holdings.some(holding => firmSetUp(holding, firm)[side])}),
		say: ({firm, side})=> ({buy: 'Have a warehouse buy what the ' + firm + ' needs, and send it there', sell: 'Send what the ' + firm + ' makes to a warehouse that sells it'})[side] + ' (WIP)'
	},
	planned: {
		check: (player, quest, since)=> ({done: player.plansDone.some(plan => plan.tick >= since && plan.side == quest.planned && (!quest.good || plan.good == quest.good) && (!quest.in || plan.village == quest.in) )}),
		say: (quest)=> (quest.planned == 'sell' ? 'Sell ' : 'Buy ') + (quest.good || 'goods') + (quest.in ? ' in ' + quest.in : '') + ' with a planned trade',
		goal: (quest)=> Object.assign({side: quest.planned}, quest.good && {good: quest.good}, quest.in && {place: quest.in})
	},
	cart: {
		check: (player, {cart})=> ({done: (player.cartsBought || []).includes(cart)}),
		say: ({cart})=> 'Buy the old cart from ' + cart.replace('The ', 'the ') + ' in ' + personCalled(cart).village + ' (WIP)',
		goal: ({cart})=> ({place: personCalled(cart).village, person: cart})
	},
	travel: {
		check: (player, {travel}, since)=> ({done: player.arrivals[travel] > since}),
		say: ({travel})=> 'Travel to ' + travel,
		goal: ({travel})=> ({place: travel})
	},
	talk: {
		check(player, {talk, tells, wait=0}, since) {
			let person = personCalled(talk), done = hasHappened(player, onVisit(person, tells) );
			return {done, hidden: !done && (!holds(player, person.tells[tells].when) || ticks - since < wait)};
		},
		say: ({talk})=> 'Talk to ' + talk + ' in ' + personCalled(talk).village + ' (WIP)',
		goal: ({talk})=> ({place: personCalled(talk).village, person: talk})
	},
	bring: {
		check: (player, quest, since)=> countSales(player, quest, since, quest.bring, (trade)=> trade.from != trade.village),
		say: ({bring, good, to}, {sold})=> 'Bring ' + bring + ' ' + (good || 'goods') + ' from elsewhere and sell ' + (good ? 'it' : 'them') + ' in ' + to + soFar(sold, bring),
		goal: (quest, {sold})=> saleGoal(quest, quest.bring - sold)
	},
	deliver: { // what someone asks for in a disaster (asks in disasters.js), wherever it comes from
		check: (player, quest, since)=> countSales(player, quest, since, quest.deliver, ()=> true),
		say: ({deliver, good, to}, {sold})=> 'Bring ' + deliver + ' ' + good + ' to ' + to + soFar(sold, deliver) + ' (WIP)',
		goal: (quest, {sold})=> saleGoal(quest, quest.deliver - sold)
	},
	sell: {
		check: (player, quest, since)=> countSales(player, quest, since, quest.sell, (trade)=> !quest.from || trade.from.name == quest.from),
		say({sell, good, from, to}, {sold}) {
			let what = sell + ' ' + (good || 'goods'), where = to == from ? 'there too' : to || 'in another village';
			return (from ? 'Buy ' + what + ' in ' + from + ' and sell ' + (good ? 'it' : 'them') + ' ' + (to && to != from ? 'in ' : '') : 'Sell ' + what + ' in ') + where + soFar(sold, sell);
		},
		goal: (quest, {sold})=> saleGoal(quest, quest.sell - sold)
	}
};
// how much has been sold for a quest, since it was given. Not a deal at the merchant hall (hall.js): nothing was carried
function countSales(player, {good, from, to}, since, amount, counts) {
	let sold = 0, doneAt;
	for(let trade of player.trades) // oldest first
		if(!trade.hall && (!good || trade.good == good) && (to ? trade.village.name == to : trade.village.name != from) && trade.tick >= since && counts(trade) ) {
			sold += trade.amount;
			if(sold >= amount && doneAt === undefined) doneAt = trade.tick; // when the last of it went
		}
	return {done: sold >= amount, doneAt, sold};
}
const soFar = (sold, amount)=> sold > 0 && sold < amount ? ' (' + sold + ' so far)' : '';
const saleGoal = ({good, from, to}, amount)=> Object.assign({side: 'sell', amount}, good && {good}, from && {from}, to && {place: to});

// What a quest asks, and whether the player has done it: {text, done, doneAt, hidden, goal}. goal: only while there's something left to do that they know of
function checkQuest(player, quest, since, before=[]) {
	let kind = QUESTS[Object.keys(QUESTS).find(name => name in quest)], state = kind.check(player, quest, since, before), {done, doneAt, hidden=false} = state;
	return {text: kind.say(quest, state), done, doneAt, hidden, goal: !done && !hidden && kind.goal ? kind.goal(quest, state) : null};
}
// what the player is after now, for the last letter they sent and anyone they said they'd help (disasters.js). Names and numbers only, so a server can compare two players' goals, like 200 metal wanted in Riverside
const goalsOf = (player)=> (player.lettersSent ? questsOf(player, player.lettersSent.length - 1) : []).concat(sideQuests(player) ).map(({goal})=> goal).filter(goal => goal);

// has the player done the quest with this name, in a letter they've sent?
function questDone(player, name) {
	let i = LETTERS.findIndex(letter => (letter.quests || []).some(quest => quest.name == name) );
	return i >= 0 && i in player.lettersSent && checkQuest(player, LETTERS[i].quests.find(quest => quest.name == name), player.lettersSent[i]).done;
}

// the quests at the bottom of the player's i-th letter. None for one that isn't sent yet, or without the story
function questsOf(player, i) {
	if(!player.lettersSent || !(i in player.lettersSent) ) return [];
	let results = [];
	for(let quest of LETTERS[i].quests || [])
		results.push(checkQuest(player, quest, player.lettersSent[i], results.slice() ) );
	return results;
}

// Without this a player can do everything from the start, like the test players in Node
function beginStory(player) {
	let wheat = player.village.usualPrices.wheat || player.village.marketPrices.wheat;
	player.inventory.money = roundCoins(STORY_START.coinsInWheat * wheat);
	player.inventory.wheat = (player.inventory.wheat || 0) + STORY_START.wheat;
	loadCargo(player, 'wheat', STORY_START.wheat, STORY_START.wheat * player.village.marketPrices.wheat * EASY_SELL); // worth what a quick sale fetches here today, so selling at once is neither gain nor loss
	player.begun = false;    // has the player read the opening?
	player.lettersSent = []; // the tick each letter went out
	player.letterCosts = []; // what each letter costs, worked out when the one before it went out
	player.scenesSeen = [];  // see scenes.js
	player.quietUntil = 0;   // no new scenes before this tick, see scenes.js
	player.newTabs = [];     // opened, but not looked at yet
	player.unread = [];      // letters and scenes the player hasn't opened yet, oldest first
	player.open = {villages: STORY_START.villages, goods: STORY_START.goods, tabs: STORY_START.tabs, records: STORY_START.records, people: STORY_START.people, places: STORY_START.places, abilities: STORY_START.abilities};
}

// after the opening
function startTrading(player) {
	player.begun = true;
	keepQuiet(player, QUIET_AT_START);
}

// kind is 'villages', 'goods', 'tabs', 'records', 'people', 'places' or 'abilities'
function isOpen(player, kind, name) {
	return !player.open || player.open[kind] == EVERYTHING || player.open[kind].includes(name);
}

// the next one to send, or undefined
const nextLetter = (player)=> player.open ? LETTERS[player.lettersSent.length] : undefined;

// ---- what the next letter costs ----
// Counted in good trips: what a full cart earned on the best route between two villages, at a typical time in the last
// year, with the goods the player has open. So a letter keeps up with what money is worth, and with how much trading pays:
// less once other traders narrow the gaps between villages. It's worked out once, when the letter before it goes out, so it
// doesn't change while the player works towards it. Rounded to round coins: dozens of silver from 1 gold, else whole silver from 12 silver, else dozens of copper
function letterCost(player) {
	let i = player.lettersSent.length, letter = LETTERS[i];
	if(!letter) return null;
	if(!player.letterCosts[i])
		player.letterCosts[i] = letter.trips ? roundCoins(letter.trips * goodTrip(player) ) : letter.price;
	return player.letterCosts[i];
}
const roundCoins = (amount)=> { let step = amount >= GOLD ? 12 * SILVER : amount >= 12 * SILVER ? SILVER : SILVER / 12; return Math.max(step, Math.round(amount / step) * step); };

const TRIP_WINDOW = 15;     // ticks: the year is looked at in parts this long
const LEAST_TRIP = 100;     // a good trip is never counted as less than this many of the cheapest open good's price, in case there are no gaps at all
// what a full cart of the best open good would have earned, carried from the cheapest village to the dearest:
// in each part of the last year, the best of all the goods. The typical part (the median) is the good trip
// Not counted: goods a visit opened (extraGoods, like from Mr. Sheep in people.js), until a letter or a firm opens them too. With wool, skins and
// meat counted, letters cost mostly 2 to 9 times as much, so making friends would have held the story up (Claude's choice, 2026-12-27)
function goodTrip(player) {
	let extra = player.extraGoods || [];
	let goods = Object.keys(villages[0].marketPrices).filter(good => !CANT_CARRY.includes(good) && isOpen(player, 'goods', good) && !extra.includes(good) );
	let gains = [], cheapest = Infinity;
	for(let from = ticks - YEAR_LENGTH; from < ticks; from += TRIP_WINDOW) {
		let best = 0;
		for(let good of goods) {
			let prices = villages.map(village => averagePrice(village, good, from, from + TRIP_WINDOW) ).filter(price => price > 0);
			if(prices.length < 2) continue;
			cheapest = Math.min(cheapest, ...prices);
			best = Math.max(best, (Math.max(...prices) * EASY_SELL - Math.min(...prices) ) * CART_SIZE / weightOf(good) );
		}
		gains.push(best);
	}
	gains.sort( (a, b)=> a - b);
	return Math.max(gains[Math.floor(gains.length / 2)] || 0, LEAST_TRIP * (isFinite(cheapest) ? cheapest : 1) );
}
// a village's average price for a good between two ticks, or 0 if it had none
function averagePrice(village, good, from, to) {
	let total = 0, count = 0;
	for(let entry of village.priceLog)
		if(entry.tick >= from && entry.tick < to && entry.prices[good] > 0) {
			total += entry.prices[good];
			count++;
		}
	return count ? total / count : 0;
}

// is the player where this letter has to be sent from? Not while they're on the road
const canSendHere = (player, letter)=> !letter.sendFrom || (!!player.village && player.village.name == letter.sendFrom);

// the next letter waits for the quests of the last one
const canSend = (player, letter)=> player.inventory.money >= letterCost(player) && canSendHere(player, letter)
	&& questsOf(player, player.lettersSent.length-1).every(quest => quest.done);

function sendLetter(player) {
	let letter = nextLetter(player);
	if(!letter || !canSend(player, letter) ) return null;
	let price = letterCost(player);
	player.inventory.money -= price;
	player.sentHome += price;
	player.lettersSent.push(ticks);
	if(player.night) (player.nightScenes = player.nightScenes || []).push(letter); // written at night: it keeps its night words (atNight in scenes.js)
	if(!letter.sign) // that one is read before it's sent
		player.unread.push(letter);
	keepQuiet(player);
	openUp(player, letter.opens);
	letterCost(player); // the next one's, now that its quests are given
	return letter;
}

// what a letter or a moment on the road opens
function openUp(player, opens={}) {
	if(opens.warehouses) openWarehouses(player, opens.warehouses); // holdings.js
	if(player.extraGoods && opens.goods) player.extraGoods = player.extraGoods.filter(good => opens.goods != EVERYTHING && !opens.goods.includes(good) ); // they count from now on, see goodTrip
	for(let kind of ['villages', 'goods', 'tabs', 'records', 'people', 'places', 'abilities']) {
		if(opens[kind] == EVERYTHING || player.open[kind] == EVERYTHING)
			player.open[kind] = EVERYTHING;
		else if(opens[kind])
			player.open[kind] = player.open[kind].concat(opens[kind].filter(name => !player.open[kind].includes(name) ) ); // each once: a scene and a letter may both open it
		if(kind == 'tabs' && Array.isArray(opens[kind]) )
			player.newTabs = player.newTabs.concat(opens[kind]);
	}
}
