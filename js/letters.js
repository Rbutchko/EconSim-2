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
// quests: what has to be done before the next letter can be sent. Leave it out for none. The kinds there are:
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
		let insert = letter.inserts[key].find(option => !option.ifSeen || player.momentsSeen.includes(option.ifSeen) );
		text = text.replace('{' + key + '}', insert ? insert.text : '');
	}
	return text;
}

// ---- how it works. No DOM in here; letters-ui.js shows the letters ----
// What a quest asks, and whether the player has done it: {text, done}. since: the tick the letter with the quest was sent
// before: how the quests above it in the letter stand, for stopBy
function checkQuest(player, quest, since, before=[]) {
	if(quest.visit)
		return {text: 'Visit ' + quest.visit, done: player.visited.has(quest.visit)};
	if(quest.stopBy) {
		let after = before.every(other => other.done) ? Math.max(since, ...before.map(other => other.doneAt || since) ) : Infinity, name = quest.stopBy;
		let there = after < Infinity && ( (player.village && player.village.name == name) || player.arrivals[name] >= after || player.left[name] >= after);
		return {text: (before.length ? 'Then stop by ' : 'Stop by ') + name + ' (WIP)', done: !!there};
	}
	if(quest.warehouse) {
		let {good} = quest, done = player.holdings.some(holding => tradeSetUp(holding, good)[quest.warehouse]);
		// what stands in the way of a sale, if the player might not see it: the rent (the author, 2026-12-26: they shouldn't get stuck here), or no money to buy with
		let [holding] = player.holdings, stuck = '';
		if(!done && holding && quest.warehouse == 'sell') {
			let empty = !holding.boxes().some(box => box.amountOf(good) > 0) && !holding.lines.some(line => line.moving.length);
			stuck = holding.ranOut() ? ': pay the rent on the Holdings tab first' : empty && holding.money < holding.village.priceOf(good) ? ': put some money in your holding first' : '';
		}
		return {text: {buy: 'Set a warehouse to buy ' + good, line: 'Send its ' + good + ' to your other warehouse', sell: 'Sell some of it from there'}[quest.warehouse] + stuck + ' (WIP)', done};
	}
	if(quest.lent) {
		let person = PEOPLE.find(person => person.name == quest.lent);
		return {text: 'Take on ' + person.name + '\'s ' + person.lends.type + ' for a year (WIP)', done: !!loanOf(player, person)};
	}
	if(quest.firm) {
		let {firm, side} = quest, lent = PEOPLE.some(person => person.lends && person.lends.type == firm && loanOf(player, person) && !isAway(player, person) ); // too late now, so it doesn't stand in the way
		return {text: {buy: 'Have a warehouse buy what the ' + firm + ' needs, and send it there', sell: 'Send what the ' + firm + ' makes to a warehouse that sells it'}[side] + ' (WIP)',
			done: lent || player.holdings.some(holding => firmSetUp(holding, firm)[side])};
	}
	if(quest.planned) {
		let done = player.plansDone.some(plan => plan.tick >= since && plan.side == quest.planned && (!quest.good || plan.good == quest.good) && (!quest.in || plan.village == quest.in) );
		return {text: (quest.planned == 'sell' ? 'Sell ' : 'Buy ') + (quest.good || 'goods') + (quest.in ? ' in ' + quest.in : '') + ' with a planned trade', done};
	}
	if(quest.cart) {
		let person = PEOPLE.find(person => person.name == quest.cart);
		return {text: 'Buy the old cart from ' + person.name.replace('The ', 'the ') + ' in ' + person.village + ' (WIP)', done: (player.cartsBought || []).includes(person.name)};
	}
	if(quest.travel)
		return {text: 'Travel to ' + quest.travel, done: player.arrivals[quest.travel] > since};
	if(quest.talk) {
		let person = PEOPLE.find(person => person.name == quest.talk), tells = person.tells[quest.tells], done = player.told.includes(quest.tells);
		return {text: 'Talk to ' + person.name + ' in ' + person.village + ' (WIP)', done,
			hidden: !done && (!mayTell(player, tells) || ticks - since < (quest.wait || 0) )};
	}

	let amount = quest.bring || quest.sell, sold = 0, doneAt;
	for(let trade of player.trades) // oldest first. Not a deal at the merchant hall (hall.js): nothing was carried
		if(!trade.hall && (!quest.good || trade.good == quest.good) && (quest.to ? trade.village.name == quest.to : trade.village.name != quest.from) && trade.tick >= since
			&& (quest.bring ? trade.from != trade.village : !quest.from || trade.from.name == quest.from) ) {
			sold += trade.amount;
			if(sold >= amount && doneAt === undefined) doneAt = trade.tick; // when the last of it went
		}
	let good = quest.good || 'goods', it = quest.good ? 'it' : 'them';
	return {
		text: (quest.bring ? 'Bring ' + amount + ' ' + good + ' from elsewhere and sell ' + it + ' in ' : quest.from ? 'Buy ' + quest.sell + ' ' + good + ' in ' + quest.from + ' and sell ' + it + ' ' + (quest.to == quest.from ? '' : quest.to ? 'in ' : '') : 'Sell ' + quest.sell + ' ' + good + ' in ') + (quest.to == quest.from ? 'there too' : quest.to || 'in another village') +
			(sold > 0 && sold < amount ? ' (' + sold + ' so far)' : ''),
		done: sold >= amount, doneAt
	};
}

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
	player.told = [];        // what people have told the player, see tells in people.js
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
