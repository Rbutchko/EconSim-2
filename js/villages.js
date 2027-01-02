// Villages, and at the bottom PLACES, every place of the game: to add one, look there.
// Each village has its own market, its own limits on farms and mints, and its own land.
// Every firm belongs to one village (firm.village) and only trades with firms in the same one.

// most firms of a type a village can have: farms are limited by land, mints by royal licence
// (few enough that a licence is worth having: with free entry mints multiply until none has any profit to pay as rent),
// hunters by how much game there is (few enough that most meat still comes from ranches), and mines, ranches and foresters by land too
// (foresters since 2026-12-31: "a thing to try", when every trade but the land went to the families, see masters.js).
// Every capped trade pays rent to the nobles, see nobles.js. Mints were 12, and 24 in Riverside, until 2026-12-26 (the author: slightly
// fewer that each make more, see notes/money-supply.md)
const FIRM_CAPS = {'farm': 40, 'mint': 10, 'hunter': 5, 'mine': 8, 'ranch': 8, 'forester': 10, 'coalmine': 0};
const NOBLE_HOUSES = 1; // noble houses in a village, unless its setup says otherwise. Riverside has three, competing for the same
                        // fine goods. The smaller villages can't support two: two households to keep left too little for men at arms

class Village {
	// output: firm type -> how much those firms make here compared to normal, e.g. {'farm': 0.8, 'mine': 1.5}
	// caps: replaces the normal limits, e.g. {'farm': 35}. 0 for a trade there never is, e.g. {'bookmaker': 0}
	// nobles: how many noble houses, if not NOBLE_HOUSES
	// size: how many firms and families it starts with, compared to normal (START_MIX in main.js), e.g. 1.5: half as many again
	// gifts: goods its first firms start with on top of the usual, e.g. {'ranch': {'wheat': 600}}
	// likes: what people there like more than others do, e.g. {'ale': 3}: three times its usual share of the mix (MIXES in needs.js)
	// called: what a trade is called there, if not by its usual name, e.g. {'coalmine': 'coal mine'}
	// recipes: trades that work another way there: firm type -> what to replace in its recipe, e.g. {'ranch': {produceCost: {'wheat': 4, 'labor': 10} } }
	// knownFor: what the player is told about it
	constructor({name, output={}, caps={}, nobles=NOBLE_HOUSES, size=1, gifts={}, likes={}, called={}, recipes={}, knownFor=''}) {
		this.name = name;
		this.houses = nobles;
		this.size = size;
		this.knownFor = knownFor;
		this.output = output;
		this.caps = Object.assign({}, FIRM_CAPS, caps);
		this.gifts = gifts;
		this.likes = likes;
		this.called = called;
		this.recipes = recipes;

		this.marketPrices = {}; // resource -> average price paid in the last round it was traded
		this.foodPrice = null;  // what food costs, worked out once for each market day, see priceOf. Whatever changes marketPrices sets it to null
		this.eatsWheat = false; // is wheat, milled and baked at home, the cheapest food here today? See doTrades
		this.lastSold = {};     // resource -> the tick of that round, so a price nobody has paid for a while can be told from today's (market.js)
		this.usualPrices = {};  // resource -> what it has usually sold for over about the last year, see logPrices
		this.roundTrades = {};  // this round: resource -> {amount, cost}
		this.ledger = {};       // this round: what was offered and what ran short, see market.js
		this.priceLog = [];     // [{tick, prices, sold}], oldest first, see market.js
		this.livesLog = [];     // how it's doing, counted now and then, oldest first, see livesOf in market.js
		this.dealings = newDealings(); // what each class bought and sold over about the last year, see politics.js
		this.notesDeals = false; // is this a market day it notes them?
		this.decisions = [];    // [{year, choice, tax, bread}], what it chose at the last votes, and as which years ended, oldest first, see politics.js
		this.laws = {tax: false, bread: false}; // what it voted for besides: a high market tax, and bread for the hungry, see LAWS there
		this.taxRate = TAX_RATES.low; // the share of a sale the nobles take, which goes by that
		this.taxDue = 0;        // taken on this market day and not yet paid to them
		this.taxed = this.fed = 0; // all the nobles have had from it so far, and given to the hungry
		this.rentsCollected = {}; // firm type -> rent collected so far, see nobles.js
		this.paidToKing = 0;    // the part of it that left the village
		this.nobles = [];       // the noble houses, set by start()
		this.typicalEarnings = 0; // what the middle one of its working households usually earns an upkeep period, kept up to date by the nobles
		this.founded = {};      // firm type -> the tick a noble last founded one here, see nobles.js
		this.goneSince = {};    // firm type -> when the noble first saw none of it left here
		this.marketDay = 0;     // trades when ticks % TRADE_INTERVAL is this, set by start()
		this.activity = 0;      // goods that changed hands on the last market day
		this.prevActivity = 0;  // and on the one before
		this.visitors = [];     // players who are here right now, see player.js
		this.holdings = [];     // players' warehouses here, which trade also while the player is away, see holdings.js
		this.disaster = null;   // going on or coming, see disasters.js
		this.events = [];       // the weather and other events going on here, see events.js
		this.sightings = [];    // enemies its people have told of: {who, kind, hexagon, at}, see parties.js
		this.marchedAt = 0;     // when its army last set out, and until when it rests
		this.armyRests = 0;
		this.lostMen = 0;       // the part of its men at arms it lost in battle, and when, see lostLately in parties.js
		this.lostAt = 0;
		this.visited = {};      // a place its nobles ride to -> the tick they were last there
		this.counts = {};       // firm type -> how many there are, kept up to date by newFirm() and step()
		this.firmList = [];     // its firms, oldest first, kept up to date the same way
	}
	// what a trade needs and makes here
	recipeOf(firmType) {
		return Object.assign({}, RECIPES[firmType], this.recipes[firmType]);
	}
	// a copy, so adding or removing firms while going through it is safe
	firms() {
		return this.firmList.slice();
	}
	// 0 when the next tick is a market day
	ticksToMarket() {
		return (this.marketDay - ticks % TRADE_INTERVAL + TRADE_INTERVAL) % TRADE_INTERVAL;
	}
	menAtArms() {
		return this.nobles.reduce( (sum, noble)=> sum + noble.soldiers.length, 0);
	}
	count(firmType) {
		return this.counts[firmType] || 0;
	}
	// trades there's none of here, though there's room for them. Not households or nobles, nor the mint, which makes only money, nor steelsmiths: most towns can't
	// support one, so a town without is as usual
	missingTrades() {
		return Object.keys(RECIPES).filter(type => type != 'pop' && type != 'noble' && type != 'steelsmith' && Object.keys(RECIPES[type].producedGoods).some(good => good != 'money')
			&& this.count(type) == 0 && !this.isAtCap(type) );
	}
	isAtCap(firmType) {
		return firmType in this.caps && this.count(firmType) >= this.caps[firmType];
	}
	// what a good last sold for here. For a need, what it costs to cover one unit of it the cheapest way
	priceOf(resource) {
		if(resource != 'food') return cheapestIn(this.marketPrices, resource);
		if(this.foodPrice === null) this.foodPrice = cheapestIn(this.marketPrices, 'food'); // every household asks, several times a market
		return this.foodPrice;
	}
	// the same, at what goods have usually sold for over about the last year
	usualPriceOf(resource) {
		return cheapestIn(this.usualPrices, resource);
	}
	// the same for a need people like a mix of (MIXES in needs.js), at the mix they'd take at today's prices
	mixPriceOf(need) {
		if(!(need in MIXES) ) return this.priceOf(need);
		let shares = 0, pulls = 0;
		for(let good in MIXES[need]) {
			let price = this.priceOf(good) / NEEDS[need][good], share = MIXES[need][good] * (this.likes[good] || 1);
			if(!(price > 0) ) continue;
			shares += share;
			pulls += share / price;
		}
		return pulls ? shares / pulls : 0;
	}
	// what a list of goods costs at today's prices
	costOf(resources) {
		let cost = 0;
		for(let resource in resources)
			cost += resources[resource] * this.priceOf(resource);
		return cost;
	}
	// how good the land is for this type of firm, 1 is normal
	outputOf(firmType) {
		return firmType in this.output ? this.output[firmType] : 1;
	}
}

// the villages start() sets up
const VILLAGE_SETUP = [
	{name: 'Village'}
];

// ---- the places of the game ----
// Every place there is, written by hand: what it's called, where it's drawn, its picture, and what it's like. A village has a
// market. A place without one, like the hideout, is only a stop on the road.
//
// name: what it's called everywhere in the code and the story files
// hexagon: where it is on the painted map: [row, column], counted from Riverside (ways.js, which also has the hexagons its roads go
//   through, and so how many ticks they take)
// icon: for a place without a market, its icon on the map until they've been there, from sprites.js
// art, nightArt: its pictures in img/places, by day and by night. Placeholders have WIP in their name, and say so on the page
//
// market: for a village
//   knownFor: what the player is told about it
//   output: firm type -> how much those firms make here compared to normal
//   caps: the most firms of a type it can have, if not the normal limits (FIRM_CAPS). 0 for a trade there never is
//   nobles: how many noble houses, if not NOBLE_HOUSES
//   size: how much bigger than normal it starts, e.g. 1.5: half as many firms and families again
//   gifts: goods its first firms start with on top of the usual, by firm type
//   likes: goods people there like more than others do, and how many times their usual share of the mix (MIXES in needs.js). Under 1 is less.
//     Red Rock likes its ale (the author, 2026-12-26). Books are prized where nobody makes them, see notes/fine-goods.md
//   called: what a trade is called there, if not by its usual name
//   recipes: trades that work another way there, by firm type: what to replace in the recipe
//
// moment, about: for a place without a market
//   moment: what happens when the player gets there, see road.js. Once they've been and gone on, the place is gone from the map.
//     Leave it out for a place that stays: then nothing happens there yet
//   about: what the Map tab says about it
// hamlet: for a hamlet, a few farms with no market, whose goods a town's nobles come and collect (the author, 2027-01-01). See parties.js
//   makes: good -> how much a tick. About what five farms do, or as much as suits the good
//   owner: the town that has the right to collect there as the game begins. Riverside starts with none, and each belongs to the closest of the other two
//   A player finds one by coming close to it, like a road. Nothing opens it
//   It's on the map once the story opens it (places in letters.js). Nobody can live there yet, and no scene comes on arriving:
//   people.js and scenes.js only look at the village the player is in
//
// To add a place without a market: write its entry here, its road in ways.js, its moment in road.js if it has one, and open it with opens: {places: ['its name']}
//   in a letter, a moment or what someone tells.
// To add a village: write its entry here, its roads in ways.js, add a color for its line on the charts (VILLAGE_COLORS in charts.js), and open it with
//   opens: {villages: ['its name']}. It's one more economy to run and to balance, so run  npm run check  before and after.
//   What the player sees the first time they arrive is a scene (scenes.js), and who lives there is in people.js

// Only players carry goods between the villages. Each one is good at something, so goods cost different amounts in each, and
// carrying them pays. Riverside has the best land and exports grain. Crestwood has the wool for clothes and shoes, Red Rock
// ore for tools and armor, and only Riverside makes books (the author, 2026-12-26: no bookmakers in the other two).
// SPECIALTY: how much more a workshop makes in a village that's good at it
// Riverside's farms and Red Rock's smiths were raised so that trading pays more (the author, 2026-12-24): a trader with wheat,
// flour, bread, ore, metal and tools earns about 160 gold by year 16, and with 1.25 and 1.5 it was 115. Raising every advantage
// paid about as well, but Red Rock died in a tenth of the worlds
const SPECIALTY = 1.5;
// Riverside has room for twice as many mints, being the biggest: with as many as the others, money was scarce there, and it was cheaper
// in coins for everything, so carrying ore, tools or shoes there hardly paid. Money is still worth different amounts in each
// village, but the ordinary trades work. Crestwood has more farms than most, so its ranches get grain and its noble can afford meat
// Crestwood's first ranches start with three carts of grain each: wheat triples in price in the first winter there, and without
// it nearly all of them had gone hungry and closed before the player arrived. It has 3 hunters, not 5: they sell the same
// meat and skins but need no grain, so in dear winters they stayed and the ranches went
// Riverside has room for few mines (the author, 2026-12-28: "Have its limitation bite", to make room for trade). See notes/riverside-mines.md
// Every town got room for more on 2026-12-31, so that it has more families and shops, and each is still short of something (the author: "Red rock should be
// constrained on food and ranches, riverside on ranches and mines, and crestwood on mines and food (perhaps less)"). See notes/steel-mills.md
// Coal is what the land gives too (the author, 2026-12-30): only Red Rock mines it, and has no colliers, who burn wood into coal in the other two.
// Foresters bring in a fifth more in every town than they did ("we just generally increase the supply of lumber somewhat"), for the colliers
// No town gets an advantage or a handicap in a craft for steel tools, and the author is taking out the ones in output below: Crestwood's tailors and
// cobblers and Red Rock's smiths went on 2026-12-31. Red Rock's armorers are left, or its army shrinks, see notes/artisans-and-steel.md
// What suits Crestwood to clothes is its land instead: its sheep graze, so they take little wheat and more work (the author, 2026-12-31: a ranch
// "that takes more labor and less wheat")
const PLACES = [
	{
		name: 'Riverside', hexagon: [0, 0],
		art: 'riverside-WIP.svg', nightArt: 'riverside-night-WIP.svg',
		market: {
			knownFor: 'wheat',
			output: {'farm': 1.45, 'forester': 0.96, 'mine': 0.7},
			caps: {'farm': 60, 'mine': 12, 'ranch': 17, 'forester': 20, 'mint': 20},
			nobles: 3,
			size: 1.5 // it has the most land, and a trade pays the nobles no rent until its land is all in use. With a normal start they had nothing for two or three
			          // years, and no men at arms (the author, 2027-01-01: "Maybe have the starting start with more of the slots filled?")
		}
	},
	{
		name: 'Crestwood', hexagon: [-28, -1],
		art: 'crestwood-WIP.svg', nightArt: 'crestwood-night-WIP.svg',
		market: {
			knownFor: 'lumber and wool, and its clothes and shoes (WIP)',
			likes: {'books': 6},
			output: {'farm': 0.85, 'ranch': 1.55, 'forester': 1.8, 'mine': 0.8},
			recipes: {'ranch': {produceCost: {'wheat': 4, 'labor': 10}, store: {'wheat': 40} } },
			caps: {'farm': 46, 'mine': 8, 'ranch': 14, 'hunter': 3, 'bookmaker': 0},
			gifts: {'ranch': {'wheat': 600}}
		}
	},
	{
		name: 'Red Rock', hexagon: [-12, 14],
		art: 'red-rock-WIP.svg', nightArt: 'red-rock-night-WIP.svg',
		market: {
			knownFor: 'ore, and its tools and armor (WIP)',
			likes: {'ale': 3, 'books': 6},
			output: {'farm': 0.85, 'forester': 1.08, 'mine': 1.5, 'armorer': SPECIALTY, 'coalmine': 3},
			called: {'coalmine': 'coal mine'},
			caps: {'farm': 31, 'mine': 14, 'ranch': 5, 'forester': 8, 'bookmaker': 0, 'coalmine': 8, 'collier': 0}
		}
	},
	{
		name: 'The hideout', hexagon: [-6, 21], icon: 'camp',
		art: 'hideout-WIP.svg',
		moment: 'hideout',
		about: 'An old charcoal burners\' camp in the hills, between Red Rock and Riverside. No road goes there any more. Jones says there have been fires there at night. (WIP)'
	},
	{
		name: 'The crossroads', hexagon: [-10, 3], icon: 'wheat',
		about: 'A hamlet where the roads meet, with fields cut out of the forest. It grows grain. (WIP)',
		hamlet: {makes: {'wheat': 120}, owner: 'Red Rock'}
	},
	{
		name: 'The forest\'s edge', hexagon: [-24, 6], icon: 'wheat',
		about: 'A hamlet where the forest ends and the red waste begins. It grows grain. (WIP)',
		hamlet: {makes: {'wheat': 120}, owner: 'Crestwood'}
	},
	{
		name: 'The oasis', hexagon: [-26, 17], icon: 'wheat',
		about: 'A hamlet around a spring in the red waste. It grows grain. (WIP)',
		hamlet: {makes: {'wheat': 120}, owner: 'Red Rock'}
	},
	{
		name: 'The diggings', hexagon: [-16, -12], icon: 'ore',
		about: 'A hamlet at the foot of the mountains. Its people dig for ore. (WIP)',
		hamlet: {makes: {'ore': 120}, owner: 'Crestwood'}
	},
	{
		name: 'The pasture', hexagon: [-2, 17], icon: 'wool',
		about: 'A hamlet of shepherds, between the forest and the river. It has wool and skins. (WIP)',
		hamlet: {makes: {'wool': 24, 'skins': 6}, owner: 'Red Rock'}
	}
];
const placeCalled = (name)=> PLACES.find(place => place.name == name);

// the villages, the way start() sets them up. The page uses these; in Node, try them with  node tools/sim.js --villages
const THREE_VILLAGES = PLACES.filter(place => place.market).map(place => Object.assign({name: place.name}, place.market) );

// the places without a market. The player's cart can stand at one (player.at), but there's no village there (player.village)
const SPOTS = PLACES.filter(place => !place.market);
for(let spot of SPOTS) spot.spot = true;

let villages = [];

// what one unit of a resource costs at these prices, the cheapest way to get it. 0 if none of its goods has a price
function cheapestIn(prices, resource) {
	if(!isNeed(resource) ) return prices[resource] || 0;
	let lowest = 0, found = false; // a plain loop: this is asked for very often
	for(let [good, worth, work] of waysToGet(resource) ) {
		if(!(good in prices) ) continue;
		let price = prices[good] / worth;
		if(work) price += work * (prices.labor || 0);
		lowest = found ? Math.min(lowest, price) : price;
		found = true;
	}
	return lowest;
}
