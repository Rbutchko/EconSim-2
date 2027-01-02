/*
sellers sorted by resource sold, from cheapest to most expensive
order of buyers is randomized then each one buys as much as it wants
*/

// ---- coins ----
// The simulation counts money in plain numbers with fractions. The player sees coins (display.js): 144 copper to a silver and 144 silver
// to a gold, twelve dozens each, which split evenly into halves, thirds, quarters, sixths and twelfths (the author, 2026-12-26). The numbers
// themselves are ordinary ones. Set sums the player pays are round in these: 12 silver is a twelfth of a gold, and 72 copper half a silver
const COPPER_IN = 10; // coppers in one of the simulation's money
const COIN_KINDS = [['gold', 144 * 144], ['silver', 144], ['copper', 1]]; // and what each is worth in copper
const SILVER = 144 / COPPER_IN, GOLD = 144 * 144 / COPPER_IN; // in the simulation's money

// enums
const PRICE = 0;
const AVAILABLE = 1;
const SELLER = 2;

// A price range (the author, 2026-12-20): a firm puts what it made on sale in batches, the first a little under its price
// and the last well over it, so the cheapest firm sells some and the next buyers move on to others. Before, the cheapest
// firm sold everything on a market day while the rest sold nothing, and each firm worked in sprints and then waited.
// Households sell their work, and firms anything they didn't make, at one price. See notes/fallow-firms.md
const PRICE_BATCHES = 3;
const PRICE_BELOW = 0.05; // the first batch, this much under the firm's price
const PRICE_ABOVE = 0.2;  // the last, this much over it

// someone who watches a market day, and changes nothing: {opens(offers), asks(firm, resource, amount, maxPrice), trades(seller, buyer, resource, amount, price)}. See mark.js
let watcher = null;

// one trading round in one village
function doTrades(village) {
	let firms = village.firms().concat(village.visitors, ...village.holdings.map(holding => holding.traders() ) );
	village.roundTrades = {};
	openLedger(village);
	village.eatsWheat = homeBakingPays(village);
	village.prevActivity = village.activity;
	village.activity = 0;
	// create purchase costs object

	let purchaseCosts = {};
	for(let firm of firms) {
		firm.sold = {};
		firm.offered = {};
		for(let resource in firm.sell) {
			if(resource == 'money') continue; // the mint "sells" money, nobody buys it

			let available = firm.forSale(resource);
			firm.offered[resource] = available;
			if(available <= 0) continue;
			ledgerOf(village, resource).offered += available;

			if(purchaseCosts[resource]==undefined) {
				// initiate empty array if doesn't exist
				purchaseCosts[resource] = [];
			}
			// each resource is a key and the value is a sorted (will sort later)
			// list of the resource's cost, amount available, and seller
			let made = firm.typeName != 'pop' && firm.producedGoods && resource in firm.producedGoods;
			let batches = made ? Math.min(PRICE_BATCHES, available) : 1;
			for(let i = 0, left = available; i < batches; i++) {
				let amount = i == batches - 1 ? left : Math.floor(available / batches);
				if(amount <= 0) continue;
				let price = batches == 1 ? firm.sell[resource]
					: firm.sell[resource] * (1 - PRICE_BELOW + (PRICE_BELOW + PRICE_ABOVE) * i / (batches - 1) );
				purchaseCosts[resource].push([price, amount, firm]); // PRICE, AVAILABLE, SELLER
				left -= amount;
			}
		}
	}

	for(let resource in purchaseCosts) {
		// first shuffle so that if same prices, lower firm nums don't always get to sell first
		// (sort is stable, so the shuffled order is kept among equal prices)
		shuffle(purchaseCosts[resource]);
		// sort each resource in obj by its price low to high
		purchaseCosts[resource].sort( (a,b)=> {
			return a[PRICE]-b[PRICE];
		});
	}
	if(watcher) watcher.opens(purchaseCosts);

	purchaseCosts.wage = village.marketPrices.labor || 0; // what an hour at home is worth to a household, see bestOffer

	// loop through buyers in random order
	let buyerIdxs = [...Array(firms.length).keys()]; // list of nums 0 to n-1
	shuffle(buyerIdxs);
	let buyers = buyerIdxs.map(i => firms[i]);
	for(let holding of village.holdings)
		holding.inTurn(buyers);
	for(let buyer of buyers)
		buyer.buy(purchaseCosts);

	for(let resource in village.roundTrades) {
		let traded = village.roundTrades[resource];
		village.marketPrices[resource] = traded.cost / traded.amount;
		village.lastSold[resource] = ticks;
	}
	village.foodPrice = null;
	collectTax(village);
	logPrices(village);
}

// at `price` each: the price of the batch it comes from. The seller pays the market tax out of it (politics.js), so buyers and price charts see one price
function doTrade(seller, buyer, resource, amount, price=seller.sell[resource]) {
	let cost = roundMoney(price * amount);
	if(!seller.has(resource, amount) || !buyer.has('money', cost) ) {
		console.error('Not enough resource or money', seller.has(resource, amount), buyer.has('money', cost) );
		return false;
	}

	seller.give(buyer, resource, amount);
	// rounded to avoid floating point drift
	seller.inventory.money = roundMoney(seller.inventory.money + cost - taxOn(seller.village, resource, cost) );
	buyer.inventory.money = roundMoney(buyer.inventory.money - cost);

	let roundTrades = seller.village.roundTrades;
	let traded = roundTrades[resource] = roundTrades[resource] || {amount: 0, cost: 0};
	traded.amount += amount;
	traded.cost += price * amount;

	seller.sold[resource] = (seller.sold[resource] || 0) + amount;
	seller.village.activity += amount;
	if(seller.village.notesDeals) noteDeal(seller, buyer, resource, cost);
	if(watcher) watcher.trades(seller, buyer, resource, amount, price);

	return true;
}
