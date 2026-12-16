// Villages: each one has its own market, its own limits on farms and mints, and its own land.
// Every firm belongs to one village (firm.village) and only trades with firms in the same one.

// most firms of a type a village can have: farms are limited by land, mints by royal licence,
// and hunters by how much game there is (few enough that most meat still comes from ranches)
const FIRM_CAPS = {'farm': 40, 'mint': 60, 'hunter': 5};

class Village {
	// output: firm type -> how much those firms make here compared to normal, e.g. {'farm': 0.8, 'mine': 1.5}
	// caps: replaces the normal limits, e.g. {'farm': 35}
	constructor({name, output={}, caps={}}) {
		this.name = name;
		this.output = output;
		this.caps = Object.assign({}, FIRM_CAPS, caps);

		this.marketPrices = {}; // resource -> average price paid in the last round it was traded
		this.roundTrades = {};  // this round: resource -> {amount, cost}
		this.rentsCollected = {}; // firm type -> rent collected so far, see nobles.js
		this.paidToKing = 0;    // the part of it that left the village
		this.noble = null;      // set by start()
		this.counts = {};       // firm type -> how many there are, kept up to date by newFirm() and step()
	}
	firms() {
		return AIs.filter(AI => AI!=undefined && AI.village==this);
	}
	count(firmType) {
		return this.counts[firmType] || 0;
	}
	isAtCap(firmType) {
		return firmType in this.caps && this.count(firmType) >= this.caps[firmType];
	}
	// what a good last sold for here. For a need, what it costs to cover one unit of it the cheapest way
	priceOf(resource) {
		let prices = waysToGet(resource)
			.filter( ([good])=> good in this.marketPrices)
			.map( ([good, worth])=> this.marketPrices[good] / worth);
		return prices.length ? Math.min(...prices) : 0;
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

// three villages with different land. They can't trade with each other yet, so start() doesn't use
// them by default: try them with  node tools/sim.js --villages
const THREE_VILLAGES = [
	{name: 'Riverside', output: {'farm': 1.25, 'forester': 0.8, 'mine': 0.7}, caps: {'farm': 45} },
	{name: 'Woodside', output: {'farm': 0.85, 'ranch': 1.1, 'forester': 1.5, 'mine': 0.8}, caps: {'farm': 35} },
	{name: 'Hillside', output: {'farm': 0.8, 'forester': 0.9, 'mine': 1.5}, caps: {'farm': 35} }
];

let villages = [];
