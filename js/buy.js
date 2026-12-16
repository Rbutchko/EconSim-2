// How firms spend money each trading round: upkeep first, then production inputs, then comforts (pops), then expansion.

// lots of production inputs a firm tries to keep in stock
const INPUT_STOCK_LOTS = 6;
// lots' worth of cash a household keeps for food before it buys comforts
const COMFORT_SAVINGS_LOTS = 4;

function spendableMoney(firm) {
	return Math.max(firm.inventory['money'] - firm.moneyToSave, 0);
}

// Buy up to `amount` of `resource` from `sellers` (a purchaseCosts list, cheapest first),
// limited by what the firm can spend. Updates the list for the next buyer. Returns amount bought.
function buyFromSellers(firm, sellers, resource, amount) {
	let bought = 0;
	while(sellers.length > 0 && bought < amount) {
		let resourceInfo = sellers[0];
		let canAfford = Math.floor(spendableMoney(firm) / resourceInfo[PRICE]);
		let toBuy = Math.min(amount - bought, resourceInfo[AVAILABLE], canAfford);
		if(toBuy <= 0) break; // out of money

		let seller = AIs[resourceInfo[FIRM_NUM] ];
		if(!doTrade(seller, firm, resource, toBuy) ) {
			sellers.splice(0,1); // seller can't deliver; stop offering it
			continue;
		}
		bought += toBuy;
		resourceInfo[AVAILABLE] -= toBuy;
		if(resourceInfo[AVAILABLE] == 0) {
			sellers.splice(0,1); // remove first elm
		}
	}
	return bought;
}

// cost of buying `amount` from the cheapest sellers, or null if not enough is for sale
function quote(sellers, amount) {
	let cost = 0;
	for(let resourceInfo of sellers) {
		let take = Math.min(amount, resourceInfo[AVAILABLE]);
		cost += take * resourceInfo[PRICE];
		amount -= take;
		if(amount == 0) return cost;
	}
	return null;
}

// buys as many of resources as possible, topping the firm's inventory up to the given amounts
function buyResources(firm, purchaseCosts, resources) {
	for(let resource in resources) {
		if(resource=='money')
			continue;
		if(!purchaseCosts[resource])
			continue;

		let amountToBuy = Math.max(resources[resource] - firm.inventory[resource], 0);
		if(amountToBuy > 0)
			buyFromSellers(firm, purchaseCosts[resource], resource, amountToBuy);
	}
}

function doBuy(firm, purchaseCosts) {
	firm.moneyToSave = 0;
	let upkeep = {};
	for(let resource in firm.upkeepCost)
		upkeep[resource] = firm.upkeepCost[resource] * UPKEEP_PAYMENTS_HELD;
	buyResources(firm, purchaseCosts, upkeep);

	buyInputs(firm, purchaseCosts);

	if(firm.comfortCost) {
		// nice to have: only with money left after keeping enough to run a while
		firm.moneyToSave = COMFORT_SAVINGS_LOTS * (firm.lastLotCost || 0);
		buyResources(firm, purchaseCosts, firm.comfortCost);
		firm.moneyToSave = 0;
	}

	if(firm.expanding) {
		firm.moneyToSave = 2 * startupMoney(firm); // cash for the new firm, and to keep running itself
		// note: doesn't attempt to buy resources it produces
		let toBuy = firm.expandReady;
		for(let resource in firm.sell)
			toBuy = subtractAllFrom(resource, toBuy);
		buyResources(firm, purchaseCosts, toBuy);
	}
}

// cost of the inputs for one lot, or null if not enough is for sale
function quoteLot(firm, purchaseCosts) {
	let lotCost = 0;
	for(let input in firm.produceCost) {
		let cost = purchaseCosts[input] ? quote(purchaseCosts[input], firm.produceCost[input]) : null;
		if(cost === null) return null;
		lotCost += cost;
	}
	return lotCost;
}

// Top up production inputs one lot at a time, while a lot is affordable and worth making.
// Whole lots keep the inputs in the right ratio.
function buyInputs(firm, purchaseCosts) {
	firm.lotCost = quoteLot(firm, purchaseCosts);
	if(firm.lotCost !== null) firm.lastLotCost = firm.lotCost;
	for(let lot = 1; lot <= INPUT_STOCK_LOTS; lot++) {
		let needed = {};
		for(let input in firm.produceCost)
			needed[input] = firm.reserve(input) + lot * firm.produceCost[input];
		if(firm.hasAll(needed) ) continue; // already in stock

		let lotCost = quoteLot(firm, purchaseCosts);
		if(!isProfitable(firm, lotCost, MIN_MARGIN) || lotCost > spendableMoney(firm) ) return;
		buyResources(firm, purchaseCosts, needed);
	}
}
