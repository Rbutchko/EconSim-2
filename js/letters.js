// The story: letters the player writes home. Each one goes out with some money for the family, tells a piece of the story,
// and opens up more of the game.
// To change the story, edit the text between the backticks (`). An empty line starts a new paragraph.
// {name} becomes the player's name.
// inserts: parts that depend on what happened to the player, like {road} below: {road: [{ifSeen: a moment in road.js, text}, ...]}.
//   The first that fits is used; one without ifSeen always fits
// (WIP) marks text Claude wrote, for the author to rewrite or approve. Search for it before releasing the game.
// To add a letter, copy a whole { ... }, block below the last one. They go out in order.
//
// trips: what's sent home with it, counted in good trips (see goodTrip below), so it keeps up with how much trading pays
// keepTrips: what the player must still have left to trade with, so that sending a letter can't ruin them, counted the same way
//   (or price and keep, in coins: for the first two letters, before the player knows the roads)
// sign: the player reads this one before it goes out, and signs it with their name
//
// opens: what the player can do after sending it. Leave out a line that doesn't change anything.
//   villages, goods, tabs: lists of names, like ['Woodside', 'Red Ridge'], or EVERYTHING
//   records: the villages whose trades the player may look into, on the Village tab, while they're there
//   people: names of who the player can visit, see people.js
//   places: places on the map that aren't villages, see SPOTS in map-ui.js
//   abilities: things the player can do, like 'plans' (planning trades on a good's chart)
//   inWords: how the game tells the player about it. '' for nothing
// onRoad: something happens on the next trip to a village, see road.js. {to: the village, after: ticks on the road, moment: its name,
//   arrival: what comes when they get there, the first one that fits}. Leave it out for nothing
//
// What to do next. It's shown at the bottom of the letter, and at the top of the Letters tab until the next letter goes out (above the tabs, only a slim bar once it can be sent):
// quests: what has to be done before the next letter can be sent. Leave it out for none. The kinds there are:
//   {visit: 'Red Ridge'}   done if they've ever been there
//   {travel: 'Red Ridge'}   they have to go there after this letter is sent
//   {planned: 'buy', good: 'wheat', in: 'Riverside'}   a trade planned on the chart went through there (in part is enough), after this letter. good and in can be left out
//   {stopBy: 'Riverside'}   they have to be there at some point after doing the quests above it (a sale counts from when it's all sold),
//     because the next letter is about what happened there
//   {sell: 100, good: 'ore', from: 'Red Ridge', to: 'Woodside'}   counted from when this letter is sent. from can be left out. Without to, anywhere but where it's from
//   {bring: 400, good: 'metal', to: 'Riverside'}   the same, but it may come from anywhere except the village itself
//   leave out good for any goods: {sell: 200, from: 'Woodside', to: 'Woodside'} is trading within Woodside
//   name: for a quest that something else waits for, like what Jones tells in people.js
//   {talk: 'Jones', tells: 'strange'}   visit them, to hear what they have to tell (tells in people.js). It only shows up
//     once the player may hear it (see tells in people.js), but the next letter waits for it all the same.
//     wait: it shows up only this many ticks after the letter, so the player can go by themselves first
// hint: some advice. Leave it out for none

const EVERYTHING = 'everything';

// what the player has before the first letter
const STORY_START = {
	money: 300,
	villages: ['Riverside'],
	goods: ['wheat'],
	tabs: ['market', 'letters', 'village'], // the village tab for Jones: the records come later, from the steward
	records: [],
	people: ['Jones'],
	places: [],
	abilities: []
};

// What the game opens with, before the player can do anything. Not a letter: nothing is sent or signed
const OPENING = {
	title: 'On Merchants (WIP)',
	hint: 'Winter is coming, and farms grow less wheat in winter. What do you think that will do to the price? (WIP)',
	inWords: 'You have a cart, and a contact in the wheat trade: Jones, a farmer in Riverside. You can visit him on the Village tab. Buy when it\'s cheap, and sell when it\'s dear. (WIP)',
	text: `
Merchants have often been looked down on by their communities. Honorable work was making things, or harvesting them from the ground. Not working at all was something the nobility was entitled to, since they owned the land and the fruits it produced. Merchants walked an uneasy, untrustworthy third path. They didn't make anything themselves, so it seemed they contributed nothing, and yet they accumulated money, which had a power of its own.

Many cultures thought this a distasteful and wasteful way to live. In old Japan, merchants were ranked below farmers and craftsmen. In Sparta, citizens were forbidden to trade at all, and it is said that they used heavy iron rods for money, to discourage such an "easy" and "disgraceful" life.

In truth, buying and selling took a great deal of skill. A merchant had to judge the value of goods, negotiate with buyers and sellers, switch between currencies, work out loans and profits, and travel long distances across dangerous lands and seas. It was hard to see at the time, but this work also did a great deal of good. Food and tools that were plentiful in one place could reach the places that needed them.

In time, through sea travel and the stock exchange, this looked-down-upon class would search out new and better ways of doing things, and completely break the old order, which was apparently right to fear them.

Our world is, in large part, the result of their efforts.
`
};

const LETTERS = [
	{
		title: 'Dear Mom and Dad',
		sign: true,
		price: 100,
		keep: 400,
		quests: [{planned: 'buy', good: 'wheat', in: 'Riverside'}, {planned: 'sell', good: 'wheat', in: 'Riverside'}],
		hint: 'Plan to buy when wheat is cheap and sell when it\'s dear: at a price, or at a time of year. Which way did the price go last winter? (WIP)',
		opens: {
			abilities: ['plans'],
			inWords: 'You can now plan trades. On the Market tab, click and drag in from the side of a good\'s chart to plan a price, or from the bottom to plan a time of year. ' +
				'The trade goes through by itself when its price or time comes, so you don\'t have to watch the market. Click a plan\'s label to take it away. (WIP)'
		},
		text: `
Dear Mom and Dad,

I have managed to settle in here in Riverside. As I was told, it is a bustling little town with an extremely opulent noble house, and I am happy for them. As promised, my contact in the wheat trade from back home set me up just fine. I hope I can eventually prove myself enough that he will introduce me to some more people in different industries here.

I have realized I don't have to stand at the market all day. I can write down orders for certain times or certain prices and just leave them there, and they go through by themselves. I mean to try it with the wheat before winter comes.

I hope you got to read the last letter, and appreciated the money. I hope this amount will help even more.

Love,

{name}
`
	},
	{
		title: 'Back on the Road (WIP)',
		price: 100,
		keep: 400,
		quests: [{travel: 'Red Ridge'}], // however they get there: planning the trip is offered, not required (the author)
		hint: 'Farms do poorly around Red Ridge. What would people there pay for wheat? (WIP)',
		opens: {
			villages: ['Woodside', 'Red Ridge'],
			tabs: ['map'],
			inWords: 'The roads to Woodside and Red Ridge are open to you. There is a new tab, Map: click a village there to view it, and travel if you like. Wheat may be dearer there, or cheaper. (WIP)<br><br>' +
				'You can plan the trip too: plan your trades, then choose "Go once your trades here are done" on the Map, and you set off when the last of them goes through.'
		},
		text: `
Dear Mom and Dad,

The orders work! I leave them at the market, and the wheat comes and goes while I get on with other things. (WIP)

You both would really like it here. Prosperous farmland makes sure everyone has more or less enough to eat. The same might not be true of the other villages in this little valley, and I wonder if I can do something about it. Everyone has been nice here since I arrived, but maybe it's time to get back on the road.

Love,

{name}
`
	},
	{
		title: 'Blue Skies and Green Grass (WIP)',
		trips: 1,
		keepTrips: 3,
		quests: [{sell: 100, good: 'bread', to: 'Red Ridge'}],
		hint: 'Miners work up an appetite, and not much grows around Red Ridge. (WIP)',
		opens: {
			goods: ['flour', 'bread'],
			inWords: 'The miller and the baker will do business with you: you can now trade flour and bread. They are made from wheat, so what happens to them when wheat gets dearer? (WIP)'
		},
		text: `
Dear Mom and Dad,

Life as a wheat merchant isn't bad, you know? I had the chance to see the rest of the valley a little: very blue skies, and green grass everywhere. Not as green as Riverside, where the little canals they ingeniously built allow some impressive farming (all that belongs to the local nobles), but plenty green. Red Ridge is a little more dusty, and plenty of people work in the mines there.

It seems like there's a lot of opportunity in the food trade. Already the farmer I got to meet in Riverside, Jones is the name, heard about where I was coming from and introduced me to a local baker and miller. I don't quite like the miller, but it seems like it'll open up new opportunities for business. I really think the wheat trade might be ideal.

On my way out of town I passed a field along one of the canals that nobody seems to work. Just stones and weeds, in the middle of all that good land. I wonder whose it is. (WIP)

I wonder how you feel about me going on like this, talking about these little intricacies of business life. Hopefully I will be reporting much more exciting and grand news soon.

Love,

{name}
`
	},
	{
		title: 'A Different Breed (WIP)',
		trips: 2,
		keepTrips: 3,
		quests: [{sell: 100, good: 'ore', from: 'Red Ridge'}, {stopBy: 'Riverside'}], // the next letter tells of the steward there
		hint: 'Anywhere will do, as long as it leaves Red Ridge. The miners say Woodside usually pays the most for ore. (WIP)',
		opens: {
			goods: ['ore', 'metal', 'tools'],
			inWords: 'The foreman put in a good word for you: you can now trade ore, metal and tools. (WIP)'
		},
		text: `
Dear Mom and Dad,

These miners are a different breed. I think the foreman could tell I was intimidated when I went to speak with him. The man was practically a giant, and his hands seemed permanently stained with dust.

It seemed strange, then, that he was actually eager to talk to me, patting me on the shoulder and inviting me to meet the guys. They are an incredibly tough bunch, but friendly, and eager for news. They all asked me to stop by when I am in town.

They told me that anything I can do to get ore out of town would be helping them out. The big issue is that Red Ridge already produces plenty of ore, and they want it gone. They promised me a warm reception when I get back if I take a hundred ore off their hands.

I want to be popular here. I put aside some more money, and I hope it makes a difference too.

Love,

{name}
`
	},
	{
		title: 'Watching the Ants (WIP)',
		trips: 3,
		keepTrips: 3,
		quests: [{bring: 200, good: 'metal', to: 'Riverside'}],
		hint: 'The steward didn\'t say when. Riverside has refineries of its own: see in his records how much metal they have left to sell, and bring yours when it\'s wanted. (WIP)',
		opens: {
			records: ['Riverside'],
			tabs: ['holdings'],
			inWords: 'The steward lets you look at his records: they are on the Village tab now, while you are in Riverside. It shows what each business makes, who needs it, and what is holding them up. If the bakers can\'t afford flour, what will happen to the price of bread? (WIP)<br><br>' +
				'There is a new tab, Holdings. For now it holds only the fallow field by the canal, which isn\'t yours. Not yet. (WIP)'
		},
		text: `
Dear Mom and Dad,

I am sure you remember when I was a kid how I would go and stare at the ants when people were talking to me. I found it so fascinating to watch them, and see them carrying things to and fro, although I know it must have been annoying as well.

Well, it was good training for this. I managed to get an in with a steward for the noble family in Riverside - they are called the Howards - through Jones the farmer. He apparently, for rent and military purposes, keeps stock of all the businesses operating in town. It isn't that many, so it is simple enough to keep track of. I don't need to tell you how useful that might be - I can look beyond the prices to the underlying reasons the prices change. In any case, he said when I am in town I can examine his records - I just have to promise to bring some more metal into Riverside. I wonder why he wants it.

I asked him about the field by the canal, the one I wrote to you about. It belongs to the Howards, like nearly everything here, and it has lain fallow since the last tenant left. He said they might lease it one day, to someone they had come to trust. I think he meant that I am not that someone yet. (WIP)

Love,

{name}
`
	},
	{
		title: 'Something in the Air (WIP)',
		trips: 4,
		keepTrips: 3,
		quests: [{travel: 'Red Ridge'}, {talk: 'Jones', tells: 'strange'}],
		onRoad: {to: 'Red Ridge', after: 5, moment: 'wheel', arrival: [{to: 'afterStranger', ifSeen: 'stranger'}, {to: 'advice'}]},
		hint: 'Nobody in Riverside has heard from Red Ridge in a while. Don\'t go with an empty cart. (WIP)',
		opens: {
			inWords: ''
		},
		text: `
Dear Mom and Dad,

The steward has his metal. He counted every bar of it himself, thanked me very politely, and still didn't tell me what it's for.

Something is a little strange here lately. Carts from Red Ridge used to come in nearly every day, and now the road is quiet. Jones says one of the drivers came back last week on foot, and wouldn't say what had happened. When I asked around at the market, people suddenly had a lot to do.

It's probably nothing. But I keep thinking of the foreman and his men, and that nobody seems to know how they are. So I'm going to drive up there and see for myself.

Don't worry about me. I have a good cart, and it's a short road.

Love,

{name}
`
	},
	{
		title: 'Providence (WIP)',
		trips: 5,
		keepTrips: 3,
		quests: [{sell: 500, from: 'Woodside', to: 'Woodside', name: 'woodside'}, {talk: 'Jones', tells: 'hideout', wait: YEAR_LENGTH}],
		hint: 'Buy in Woodside when something is cheap there, keep it in the cart, and sell it there again when it\'s dear. You can plan both on the chart ahead of time: drag in from the bottom for a time of year. (WIP)',
		inserts: {
			road: [
				{ifSeen: 'stranger', text: 'On the way to Red Ridge my wheel came off. Somebody had cut the pin. I waited most of a day, and then a stranger with a mule came along, fixed it without a word, and was gone before I could even thank them. So if you ever meet someone with a mule and a hammer, thank them for me. (WIP)'},
				{ifSeen: 'critter', text: 'On the way to Red Ridge my wheel came off. Somebody had cut the pin. While I sat eating my bread, a little thief ran off with a loaf, and led me straight to a bag of tools somebody had left by the road. And in Red Ridge the foreman found me a proper pin, and sent me off with bread besides. I owe him. (WIP)'},
				{ifSeen: 'juryRigged', text: 'On the way to Red Ridge my wheel came off. Somebody had cut the pin. I beat a new one out of a piece of metal between two stones. It was the ugliest thing I have ever made, and it held all the way to Red Ridge, where the foreman gave me a proper one and wouldn\'t take a coin for it. I owe him. (WIP)'},
				{text: 'On the way to Red Ridge my wheel came off. Somebody had cut the pin. Luckily I had tools in the cart, and had it back on in no time. Still, the foreman in Red Ridge found me a proper pin, and wouldn\'t take a coin for it. I owe him. (WIP)'}
			]
		},
		text: `
Dear Mom and Dad,

You know that people have always loved to help me, for some reason. Perhaps it's providence: no matter what happens, someone is there.

{road}

We don't know what caused it, but Jones thinks something is up in Riverside. I think I will leave town for a little while and trade within Woodside, to get to know it a little better. I can keep the goods on my wagon and wait for the right moment, like I did when I first arrived in Riverside. I wonder what changes there with the seasons.

Jones's trick should help with that. I can tell the market in spring what I mean to do in autumn, and get on with other things in the meantime. (WIP)

Love,

{name}
`
	}
];

// what a letter says for this player: its inserts filled in
function fillIn(player, letter) {
	let text = letter.text;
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
	if(quest.planned) {
		let done = player.plansDone.some(plan => plan.tick >= since && plan.side == quest.planned && (!quest.good || plan.good == quest.good) && (!quest.in || plan.village == quest.in) );
		return {text: (quest.planned == 'sell' ? 'Sell ' : 'Buy ') + (quest.good || 'goods') + (quest.in ? ' in ' + quest.in : '') + ' with a planned trade', done};
	}
	if(quest.travel)
		return {text: 'Travel to ' + quest.travel, done: player.arrivals[quest.travel] > since};
	if(quest.talk) {
		let person = PEOPLE.find(person => person.name == quest.talk), tells = person.tells[quest.tells], done = player.told.includes(quest.tells);
		return {text: 'Talk to ' + person.name + ' in ' + person.village + ' (WIP)', done,
			hidden: !done && (!mayTell(player, tells) || ticks - since < (quest.wait || 0) )};
	}

	let amount = quest.bring || quest.sell, sold = 0, doneAt;
	for(let trade of player.trades) // oldest first
		if( (!quest.good || trade.good == quest.good) && (quest.to ? trade.village.name == quest.to : trade.village.name != quest.from) && trade.tick >= since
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

// the quests at the bottom of the player's i-th letter. None for one that isn't sent yet
function questsOf(player, i) {
	if(!(i in player.lettersSent) ) return [];
	let results = [];
	for(let quest of LETTERS[i].quests || [])
		results.push(checkQuest(player, quest, player.lettersSent[i], results.slice() ) );
	return results;
}

// Without this a player can do everything from the start, like the test players in Node
function beginStory(player) {
	player.inventory.money = STORY_START.money;
	player.begun = false;    // has the player read the opening?
	player.lettersSent = []; // the tick each letter went out
	player.letterCosts = []; // what each letter costs, worked out when the one before it went out
	player.scenesSeen = [];  // see scenes.js
	player.told = [];        // what people have told the player, see tells in people.js
	player.quietUntil = 0;   // no new scenes before this tick, see scenes.js
	player.newTabs = [];     // opened, but not looked at yet
	player.unread = [];      // letters and scenes the player hasn't opened yet, oldest first
	player.open = {villages: STORY_START.villages, goods: STORY_START.goods, tabs: STORY_START.tabs, records: STORY_START.records, people: STORY_START.people, places: STORY_START.places, abilities: STORY_START.abilities};
	for(let kind in player.supplies)
		player.supplies[kind] = 0;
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
// doesn't change while the player works towards it. {price, keep}, rounded to round coins: whole gold from 10 gold, else 10 silver from 1 gold, else whole silver
function letterCost(player) {
	let i = player.lettersSent.length, letter = LETTERS[i];
	if(!letter) return null;
	if(!player.letterCosts[i]) {
		let trip = letter.trips ? goodTrip(player) : 0;
		player.letterCosts[i] = letter.trips ? {price: roundCoins(letter.trips * trip), keep: roundCoins(letter.keepTrips * trip)} : {price: letter.price, keep: letter.keep};
	}
	return player.letterCosts[i];
}
const roundCoins = (amount)=> { let step = amount >= 1000 ? 100 : amount >= 100 ? 10 : 1; return Math.max(step, Math.round(amount / step) * step); };
const moneyNeeded = (player)=> letterCost(player).price + letterCost(player).keep;

const TRIP_WINDOW = 15;     // ticks: the year is looked at in parts this long
const LEAST_TRIP = 100;     // a good trip is never counted as less than this many of the cheapest open good's price, in case there are no gaps at all
// what a full cart of the best open good would have earned, carried from the cheapest village to the dearest:
// in each part of the last year, the best of all the goods. The typical part (the median) is the good trip
function goodTrip(player) {
	let goods = Object.keys(villages[0].marketPrices).filter(good => !CANT_CARRY.includes(good) && isOpen(player, 'goods', good) );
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

// the next letter waits for the quests of the last one
const canSend = (player, letter)=> player.inventory.money >= moneyNeeded(player)
	&& questsOf(player, player.lettersSent.length-1).every(quest => quest.done);

function sendLetter(player) {
	let letter = nextLetter(player);
	if(!letter || !canSend(player, letter) ) return null;
	let price = letterCost(player).price;
	player.inventory.money -= price;
	player.sentHome += price;
	player.lettersSent.push(ticks);
	if(!letter.sign) // that one is read before it's sent
		player.unread.push(letter);
	keepQuiet(player);
	openUp(player, letter.opens);
	letterCost(player); // the next one's, now that its quests are given
	return letter;
}

// Planning for later years on a good's chart (later-years.js) opens once the player is in Woodside, after the letter whose quest
// is to trade within Woodside has gone (the author, 2026-12-21): a long stay there, with time to plan ahead.
// LATER_YEARS_FOR_TESTING in later-years.js opens it as soon as plans are open, to try it out
const LATER_YEARS_IN = 'Woodside';
function openLaterYears(player) {
	if(!player.open || !player.village || player.village.name != LATER_YEARS_IN || isOpen(player, 'abilities', 'laterYears') ) return;
	let i = LETTERS.findIndex(letter => (letter.quests || []).some(quest => quest.name == 'woodside') );
	if(i < 0 || !(i in player.lettersSent) ) return;
	openUp(player, {abilities: ['laterYears']});
	player.finished.push({note: '<i class="fas fa-forward"></i> Staying a while in ' + LATER_YEARS_IN + ', you can plan further ahead: on the Market tab, the arrows above a good\'s chart turn it to a year or two from now, to plan when to buy and sell then. (WIP)'});
}

// what a letter or a moment on the road opens
function openUp(player, opens={}) {
	for(let kind of ['villages', 'goods', 'tabs', 'records', 'people', 'places', 'abilities']) {
		if(opens[kind] == EVERYTHING || player.open[kind] == EVERYTHING)
			player.open[kind] = EVERYTHING;
		else if(opens[kind])
			player.open[kind] = player.open[kind].concat(opens[kind].filter(name => !player.open[kind].includes(name) ) ); // each once: a scene and a letter may both open it
		if(kind == 'tabs' && Array.isArray(opens[kind]) )
			player.newTabs = player.newTabs.concat(opens[kind]);
	}
}
