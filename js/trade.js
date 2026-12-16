/*
sellers sorted by resource sold, from cheapest to most expensive
order of buyers is randomized then each one buys as much as it wants
*/

// enums
const PRICE = 0;
const AVAILABLE = 1;
const FIRM_NUM = 2;

// average price paid per resource in the last round it was traded
let marketPrices = {};
let roundTrades = {}; // this round: resource -> {amount, cost}

function doTrades(firms) {
	roundTrades = {};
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

			if(purchaseCosts[resource]==undefined) {
				// initiate empty array if doesn't exist
				purchaseCosts[resource] = [];
			}
			// each resource is a key and the value is a sorted (will sort later)
			// list of the resource's cost, amount available, and firm number
			let tmp = [];
			tmp[PRICE] = firm.sell[resource];
			tmp[AVAILABLE] = available;
			tmp[FIRM_NUM] = firm.firmNum;
			purchaseCosts[resource].push(tmp);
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

	// loop through buyers in random order
	let buyerIdxs = [...Array(firms.length).keys()]; // list of nums 0 to n-1
	shuffle(buyerIdxs);
	for(let i = 0; i < buyerIdxs.length; i++) {
		let buyer = firms[buyerIdxs[i] ];
		doBuy(buyer, purchaseCosts);
	}

	for(let resource in roundTrades)
		marketPrices[resource] = roundTrades[resource].cost / roundTrades[resource].amount;
}

function doTrade(seller, buyer, resource, amount) {
	let cost = roundMoney(seller.sell[resource] * amount);
	if(!seller.has(resource, amount) || !buyer.has('money', cost) ) {
		console.error('Not enough resource or money', seller.has(resource, amount), buyer.has('money', cost) );
		return false;
	}

	seller.give(buyer, resource, amount);
	buyer.give(seller, 'money', cost);
	// avoid floating point drift
	seller.inventory.money = roundMoney(seller.inventory.money);
	buyer.inventory.money = roundMoney(buyer.inventory.money);

	let traded = roundTrades[resource] = roundTrades[resource] || {amount: 0, cost: 0};
	traded.amount += amount;
	traded.cost += seller.sell[resource] * amount;

	seller.sold[resource] = (seller.sold[resource] || 0) + amount;
	activity += amount;

	return true;
}
