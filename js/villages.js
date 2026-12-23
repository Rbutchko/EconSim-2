// Villages: each one has its own market, its own limits on farms and mints, and its own land.
// Every firm belongs to one village (firm.village) and only trades with firms in the same one.

// most firms of a type a village can have: farms are limited by land, mints by royal licence
// (few enough that a licence is worth having: with free entry mints multiply until none has any profit to pay as rent),
// hunters by how much game there is (few enough that most meat still comes from ranches), and mines and ranches by land too.
// Every capped trade pays rent to the nobles, see nobles.js
const FIRM_CAPS = {'farm': 40, 'mint': 12, 'hunter': 5, 'mine': 8, 'ranch': 8};
const NOBLE_HOUSES = 1; // noble houses in a village, unless its setup says otherwise. Riverside has three, competing for the same
                        // fine goods. The smaller villages can't support two: two households to keep left too little for men at arms

class Village {
	// output: firm type -> how much those firms make here compared to normal, e.g. {'farm': 0.8, 'mine': 1.5}
	// caps: replaces the normal limits, e.g. {'farm': 35}
	// nobles: how many noble houses, if not NOBLE_HOUSES
	// knownFor: what the player is told about it
	constructor({name, output={}, caps={}, nobles=NOBLE_HOUSES, knownFor=''}) {
		this.name = name;
		this.houses = nobles;
		this.knownFor = knownFor;
		this.output = output;
		this.caps = Object.assign({}, FIRM_CAPS, caps);

		this.marketPrices = {}; // resource -> average price paid in the last round it was traded
		this.usualPrices = {};  // resource -> what it has usually sold for over about the last year, see logPrices
		this.roundTrades = {};  // this round: resource -> {amount, cost}
		this.ledger = {};       // this round: what was offered and what ran short, see market.js
		this.priceLog = [];     // [{tick, prices}], oldest first, see market.js
		this.rentsCollected = {}; // firm type -> rent collected so far, see nobles.js
		this.paidToKing = 0;    // the part of it that left the village
		this.nobles = [];       // the noble houses, set by start()
		this.founded = {};      // firm type -> the tick a noble last founded one here, see nobles.js
		this.goneSince = {};    // firm type -> when the noble first saw none of it left here
		this.marketDay = 0;     // trades when ticks % TRADE_INTERVAL is this, set by start()
		this.activity = 0;      // goods that changed hands on the last market day
		this.prevActivity = 0;  // and on the one before
		this.visitors = [];     // players who are here right now, see player.js
		this.disaster = null;   // going on or coming, see disasters.js
		this.lastDisaster = 0;  // the tick the last one ended, 0 for none yet
		this.counts = {};       // firm type -> how many there are, kept up to date by newFirm() and step()
		this.firmList = [];     // its firms, oldest first, kept up to date the same way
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
	// trades there's none of here, though there's room for them. Not households or nobles, nor the mint, which makes only money
	missingTrades() {
		return Object.keys(RECIPES).filter(type => type != 'pop' && type != 'noble' && Object.keys(RECIPES[type].producedGoods).some(good => good != 'money')
			&& this.count(type) == 0 && !this.isAtCap(type) );
	}
	isAtCap(firmType) {
		return firmType in this.caps && this.count(firmType) >= this.caps[firmType];
	}
	// what a good last sold for here. For a need, what it costs to cover one unit of it the cheapest way
	priceOf(resource) {
		return cheapestIn(this.marketPrices, resource);
	}
	// the same, at what goods have usually sold for over about the last year
	usualPriceOf(resource) {
		return cheapestIn(this.usualPrices, resource);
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

// three villages with different land. Only players carry goods between them.
// The page uses these; in Node, try them with  node tools/sim.js --villages
// Each village is good at something, so goods cost different amounts in each, and carrying them pays. Riverside has the best
// land and exports grain. Crestwood makes clothes, shoes and books cheaply, Red Rock tools and armor. SPECIALTY: how much more
// a workshop makes in a village that's good at it
const SPECIALTY = 1.5;
// Riverside has room for 24 mints, being the biggest: with 12, like the others, money was scarce there, and it was cheaper
// in coins for everything, so carrying ore, tools or shoes there hardly paid. Money is still worth different amounts in each
// village, but the ordinary trades work. Crestwood has 37 farms, so its ranches get grain and its noble can afford meat
const THREE_VILLAGES = [
	{name: 'Riverside', knownFor: 'wheat', output: {'farm': 1.25, 'forester': 0.8, 'mine': 0.7}, caps: {'farm': 48, 'mine': 16, 'ranch': 14, 'mint': 24}, nobles: 3},
	{name: 'Crestwood', knownFor: 'lumber and wool, and its clothes, shoes and books (WIP)', output: {'farm': 0.85, 'ranch': 1.4, 'forester': 1.5, 'mine': 0.8,
		'tailor': SPECIALTY, 'cobbler': SPECIALTY, 'bookmaker': SPECIALTY}, caps: {'farm': 37, 'ranch': 14} },
	{name: 'Red Rock', knownFor: 'ore, and its tools and armor (WIP)', output: {'farm': 0.8, 'forester': 0.9, 'mine': 1.5, 'smith': SPECIALTY, 'armorer': SPECIALTY}, caps: {'farm': 27, 'mine': 14} }
];

let villages = [];

// what one unit of a resource costs at these prices, the cheapest way to get it. 0 if none of its goods has a price
function cheapestIn(prices, resource) {
	let lowest = 0, found = false; // a plain loop: this is asked for very often
	for(let [good, worth] of waysToGet(resource) ) {
		if(!(good in prices) ) continue;
		let price = prices[good] / worth;
		lowest = found ? Math.min(lowest, price) : price;
		found = true;
	}
	return lowest;
}
