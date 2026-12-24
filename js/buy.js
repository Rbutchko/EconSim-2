// How firms spend money each trading round: upkeep first, then production inputs, then comforts (pops), then expansion.

// lots of production inputs a firm tries to keep in stock
const INPUT_STOCK_LOTS = 3; // was 6, see TARGET_STOCK_LOTS in pricing.js
// lots' worth of cash a household keeps for food before it buys comforts
const COMFORT_SAVINGS_LOTS = 4;
// a good is scarce when buyers went without at the last market, or when it costs this many times what it usually does.
// In a normal year that's one market day in fifty or so
const SCARCE_PRICE = 2;
const BY_HAND = 0.5; // how much of its normal output a firm makes without tools, see workByHand

function spendableMoney(firm) {
	return Math.max(firm.inventory['money'] - firm.moneyToSave, 0);
}

// Where to buy `resource` most cheaply right now: {good, worth, seller}, or null if nobody sells any.
// `skip` (good -> number of sellers to pass over) is for looking further down the lists.
function bestOffer(purchaseCosts, resource, skip={}) {
	let best = null, bestPrice = Infinity;
	for(let [good, worth] of waysToGet(resource) ) {
		let seller = (purchaseCosts[good] || [])[skip[good] || 0];
		if(seller && seller[PRICE] / worth < bestPrice) {
			bestPrice = seller[PRICE] / worth;
			best = {good, worth, seller};
		}
	}
	return best;
}

// Buy up to `amount` of `resource` (a good or a need), cheapest first, limited by what the firm can spend,
// and pays at most `maxPrice` each. Updates the sellers' lists for the next buyer.
function buyFromSellers(firm, purchaseCosts, resource, amount, maxPrice=Infinity) {
	let offer;
	while(amount > 0 && (offer = bestOffer(purchaseCosts, resource) ) ) {
		let {good, worth, seller} = offer;
		if(seller[PRICE] > maxPrice) break;
		let canAfford = Math.floor(spendableMoney(firm) / seller[PRICE]);
		let toBuy = Math.min(Math.ceil(amount / worth), seller[AVAILABLE], canAfford);
		if(toBuy <= 0) break; // out of money

		if(!doTrade(seller[SELLER], firm, good, toBuy, seller[PRICE]) ) {
			purchaseCosts[good].shift(); // seller can't deliver; stop offering it
			continue;
		}
		if(firm.store) noteBought(firm, good, toBuy, seller[PRICE] * toBuy);
		amount -= toBuy * worth;
		seller[AVAILABLE] -= toBuy;
		if(seller[AVAILABLE] == 0)
			purchaseCosts[good].shift();
	}
	if(amount > 0 && !offer)
		noteShortage(firm.village, resource, amount);
}

// cost of buying `amount` from the cheapest sellers, or null if not enough is for sale
function quote(purchaseCosts, resource, amount) {
	let cost = 0, skip = {}, offer;
	while( (offer = bestOffer(purchaseCosts, resource, skip) ) ) {
		let {good, worth, seller} = offer;
		let take = Math.min(Math.ceil(amount / worth), seller[AVAILABLE]);
		cost += take * seller[PRICE];
		amount -= take * worth;
		if(amount <= 0) return cost;
		skip[good] = (skip[good] || 0) + 1;
	}
	return null;
}

// buys as many of resources as possible, topping the firm's inventory up to the given amounts
function buyResources(firm, purchaseCosts, resources) {
	for(let resource in resources) {
		if(resource=='money')
			continue;
		buyFromSellers(firm, purchaseCosts, resource, resources[resource] - firm.stock(resource) );
	}
}

// Goods for a firm's upkeep, at up to SCARCE_PRICE times their usual price: above that it waits (see waitsOutShortage in main.js).
// Paying anything for them took all the money that farms had for wages, so then nobody grew food either
function buyUpkeep(firm, purchaseCosts, upkeep) {
	for(let resource in upkeep) {
		let most = SCARCE_PRICE * firm.village.usualPriceOf(resource) || Infinity; // no usual price before the first market
		buyFromSellers(firm, purchaseCosts, resource, upkeep[resource] - firm.stock(resource), most);
		let missing = upkeep[resource] - firm.stock(resource), offer = bestOffer(purchaseCosts, resource);
		if(missing > 0 && offer && offer.seller[PRICE] > most)
			noteShortage(firm.village, resource, missing);
	}
}

function doBuy(firm, purchaseCosts) {
	firm.moneyToSave = 0;
	let upkeep = {};
	for(let resource in firm.upkeepCost)
		upkeep[resource] = firm.upkeepCost[resource] * UPKEEP_PAYMENTS_HELD;
	if(upkeepRises(firm) )
		buyUpkeep(firm, purchaseCosts, upkeep);
	else
		buyResources(firm, purchaseCosts, upkeep); // a household has to eat, whatever it costs

	buyInputs(firm, purchaseCosts);
	if(firm.store) buyStore(firm, purchaseCosts);

	if(firm.comfortCost) {
		// nice to have: only with money left after keeping enough to run a while
		firm.moneyToSave = Math.max(COMFORT_SAVINGS_LOTS * (firm.lastLotCost || 0), firm.rainyDay() );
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

// ---- stores (households' food) ----
// Laid in while no dearer than usual, from what's left after a few lots of work, and before comforts.
// What's in store is reckoned at what it cost, so a household that laid in food in fall needn't charge
// spring's prices for its work. One that didn't must
function buyStore(firm, purchaseCosts) {
	firm.moneyToSave = COMFORT_SAVINGS_LOTS * (firm.lastLotCost || 0);
	for(let resource in firm.store) {
		let usual = firm.village.usualPriceOf(resource);
		if(usual > 0 && bestOffer(purchaseCosts, resource) )
			buyFromSellers(firm, purchaseCosts, resource, firm.store[resource] - firm.stock(resource), usual);
	}
	firm.moneyToSave = 0;
}
// keeps the average cost of what's in store, as more is bought
function noteBought(firm, good, amount, cost) {
	for(let resource in firm.store) {
		let way = waysToGet(resource).find( ([g])=> g == good);
		if(!way) continue;
		let added = amount * way[1], had = firm.stock(resource) - added, before = firm.storeCost[resource];
		firm.storeCost[resource] = had > 0 && before ? (had * before + cost) / (had + added) : cost / added;
	}
}
// enough in store for a lot? Then it's reckoned at what the store cost
const fromStore = (firm, input, amount)=> firm.store && firm.storeCost[input] && firm.has(input, amount);

// cost of the inputs for one lot, or null if not enough is for sale (unless it's in store). An input that isn't for sale, but that
// the firm has for this many lots, counts at what it last sold for: a mine with plenty of tools goes on when the market has none
function quoteLot(firm, purchaseCosts, lots=1) {
	let lotCost = 0;
	for(let input in firm.produceCost) {
		let amount = firm.produceCost[input];
		let cost = fromStore(firm, input, amount) ? amount * firm.storeCost[input] : quote(purchaseCosts, input, amount);
		if(cost === null && firm.has(input, (firm.upkeepCost[input] || 0) + lots * amount) )
			cost = amount * firm.village.priceOf(input);
		if(cost === null) return null;
		lotCost += cost;
	}
	return lotCost;
}

// has it the inputs for this many lots, besides what it keeps aside?
function hasLots(firm, lots) {
	for(let input in firm.produceCost)
		if(!firm.has(input, firm.reserve(input) + lots * firm.produceCost[input]) ) return false;
	return true;
}

function isScarce(village, good) {
	let lastMarket = village.ledger[good];
	return !lastMarket || lastMarket.short > 0 || village.marketPrices[good] > SCARCE_PRICE * village.usualPrices[good];
}

// While tools are scarce, a firm that uses them up in its work (farms, foresters and mines) can do without, for half the output,
// if it can't get any or that earns more. Tools take ore and lumber, and those take tools, so a village without any could never
// make its first ones again
function workByHand(firm, purchaseCosts) {
	if(firm.byHand && !firm.produceCost.tools) // farms have been given theirs back already, see chooseHarvest
		firm.produceCost = firm.costWithTools;
	firm.byHand = false;
	let tools = firm.produceCost.tools;
	if(!tools || !isScarce(firm.village, 'tools') || firm.has('tools', tools + firm.upkeepCost.tools) ) return;

	let cost = quoteLot(firm, purchaseCosts), profit = lotRevenue(firm) - cost;
	let canBuy = cost !== null && cost <= spendableMoney(firm);
	firm.costWithTools = firm.produceCost;
	firm.produceCost = Object.assign({}, firm.produceCost);
	delete firm.produceCost.tools;
	firm.byHand = true;
	let costByHand = quoteLot(firm, purchaseCosts);
	if(canBuy && (costByHand === null || lotRevenue(firm) - costByHand <= profit) ) {
		firm.produceCost = firm.costWithTools;
		firm.byHand = false;
	}
}

// Top up production inputs one lot at a time, while a lot is affordable and worth making.
// Whole lots keep the inputs in the right ratio.
function buyInputs(firm, purchaseCosts) {
	workByHand(firm, purchaseCosts);
	firm.lotCost = quoteLot(firm, purchaseCosts);
	if(firm.lotCost !== null) firm.lastLotCost = firm.lotCost;
	let lotCost = firm.lotCost, known = true; // known: nothing has been bought since, so the quote still holds
	for(let lot = 1; lot <= INPUT_STOCK_LOTS; lot++) {
		if(hasLots(firm, lot) ) continue; // already in stock
		let needed = {};
		for(let input in firm.produceCost)
			needed[input] = firm.reserve(input) + lot * firm.produceCost[input];

		if(!known)
			lotCost = quoteLot(firm, purchaseCosts, lot);
		known = true;
		if(lotCost === null) {
			for(let input in firm.produceCost) {
				if(quote(purchaseCosts, input, firm.produceCost[input]) === null)
					noteShortage(firm.village, input, firm.produceCost[input]);
			}
		}
		if(!isProfitable(firm, lotCost, marginOf(firm) ) || lotCost > spendableMoney(firm) ) return;
		buyResources(firm, purchaseCosts, needed);
		known = false; // prices may have changed
	}
}
