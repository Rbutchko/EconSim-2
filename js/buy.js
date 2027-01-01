// How firms spend money each trading round: upkeep first, then production inputs, then comforts (pops), then expansion.

// lots of production inputs a firm tries to keep in stock
const INPUT_STOCK_LOTS = 3; // was 6, see TARGET_STOCK_LOTS in pricing.js
// lots' worth of cash a household keeps for food before it buys comforts
const COMFORT_SAVINGS_LOTS = 4;

function spendableMoney(firm) {
	return Math.max(firm.inventory['money'] - firm.moneyToSave, 0);
}

// Where to buy `resource` most cheaply right now: {good, worth, seller, price}, or null if nobody sells any. price is for one unit of
// `resource`, with the work it takes at home counted at the day's wage (HOME_WORK in needs.js).
// `skip` (good -> number of sellers to pass over) is for looking further down the lists.
function bestOffer(purchaseCosts, resource, skip=null) {
	let ways = waysToGet(resource), best = null, bestSeller = null, bestPrice = Infinity;
	for(let i = 0; i < ways.length; i++) { // a plain loop, and nothing made until the end: this is asked for very often
		let way = ways[i], good = way[0], offers = purchaseCosts[good];
		let seller = offers && offers[skip ? skip[good] || 0 : 0];
		if(!seller) continue;
		let price = seller[PRICE] / way[1];
		if(way[2]) price += way[2] * purchaseCosts.wage;
		if(price < bestPrice) {
			bestPrice = price;
			best = way;
			bestSeller = seller;
		}
	}
	return best && {good: best[0], worth: best[1], seller: bestSeller, price: bestPrice};
}

// Buy up to `amount` of `resource` (a good or a need), cheapest first, limited by what the firm can spend,
// and pays at most `maxPrice` for each unit of `resource`. Updates the sellers' lists for the next buyer.
function buyFromSellers(firm, purchaseCosts, resource, amount, maxPrice=Infinity) {
	if(watcher) watcher.asks(firm, resource, amount, maxPrice);
	let offer;
	while(amount > 0 && (offer = bestOffer(purchaseCosts, resource) ) ) {
		let {good, worth, seller, price} = offer;
		if(price > maxPrice) break;
		if(seller[SELLER] == firm) { // a household that wants its own wheat after all keeps it
			purchaseCosts[good].shift();
			continue;
		}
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
	if(amount > 0 && !offer) {
		noteShortage(firm.village, resource, amount);
		let price = firm.typeName == 'pop' ? firm.village.priceOf(resource) : 0;
		if(price > 0 && spendableMoney(firm) >= price) firm.couldntFind[resource] = ticks; // a family with the money for it, see classReport
	}
}

// Tops the firm up to `amount` of a need people like a mix of (MIXES in needs.js, and what this village likes more, in villages.js),
// the cheapest good first, so whoever is short of money still gets the most out of it. What it couldn't get of one, it makes up with
// the others.
// A household wants only a few treats, so a small share comes to less than one of a good: then it takes one every few upkeep periods, each
// household in its own turn
function buyMix(firm, purchaseCosts, need, amount) {
	let choices = [], pulls = 0;
	for(let good in MIXES[need]) {
		let offer = bestOffer(purchaseCosts, good), worth = NEEDS[need][good];
		if(!offer) continue;
		let price = offer.seller[PRICE] / worth, pull = MIXES[need][good] * (firm.village.likes[good] || 1) / price;
		choices.push({good, worth, price, pull});
		pulls += pull;
	}
	choices.sort( (a, b)=> a.price - b.price);
	let period = Math.floor( (firm.ticks - (firm.upkeepInterval || 0) ) / UPKEEP_PERIOD);
	let turn = (firm.firmNum + period) * GOLDEN_RATIO % 1, soFar = 0, mix = {};
	for(let {good, worth, pull} of choices) {
		let from = Math.floor(soFar + turn);
		soFar += amount * pull / pulls;
		let share = Math.floor(soFar + turn) - from; // together they come to the whole amount
		mix[good] = share / amount;
		buyFromSellers(firm, purchaseCosts, good, Math.ceil(share / worth) - firm.inventory[good]);
	}
	buyFromSellers(firm, purchaseCosts, need, amount - firm.stock(need) );
	firm.mixes[need] = mix;
}
const GOLDEN_RATIO = 0.618034; // counting on by this, turns are spread evenly from 0 to 1

// buyFromSellers for a player's cart or warehouse, which doesn't buy from the same player's warehouses: nobody trades with themselves
const ownerOf = (firm)=> firm.owner || firm;
function buyFromOthers(firm, purchaseCosts, resource, amount, maxPrice) {
	let all = purchaseCosts[resource] || [], own = all.filter(offer => ownerOf(offer[SELLER]) == ownerOf(firm) );
	if(!own.length) return buyFromSellers(firm, purchaseCosts, resource, amount, maxPrice);
	purchaseCosts[resource] = all.filter(offer => !own.includes(offer) );
	buyFromSellers(firm, purchaseCosts, resource, amount, maxPrice);
	let left = purchaseCosts[resource]; // without the ones that sold out
	purchaseCosts[resource] = all.filter(offer => own.includes(offer) || left.includes(offer) );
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
	for(let resource in resources)
		buyUpTo(firm, purchaseCosts, resource, resources[resource]);
}
function buyUpTo(firm, purchaseCosts, resource, amount) {
	if(resource=='money')
		return;
	if(resource in MIXES)
		buyMix(firm, purchaseCosts, resource, amount);
	else
		buyFromSellers(firm, purchaseCosts, resource, amount - firm.stock(resource) );
}

function doBuy(firm, purchaseCosts) {
	firm.moneyToSave = 0;
	for(let resource in firm.upkeepCost)
		buyUpTo(firm, purchaseCosts, resource, firm.upkeepCost[resource] * UPKEEP_PAYMENTS_HELD);
	for(let good in firm.wear) {
		let missing = firm.wear[good] * UPKEEP_PAYMENTS_HELD - firm.stock(good);
		if(missing > 0) buyFromSellers(firm, purchaseCosts, good, missing, WEAR_MAX_PRICE * firm.village.usualPriceOf(good) );
	}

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

// Steel tools: the family buys the shop a set, or what has worn out of it, when it would earn its price back (wantsSteel, masters.js) and they have the money for all of it.
// What they don't spend goes home again
function buySteel(shop, purchaseCosts) {
	let family = shop.master, offer = bestOffer(purchaseCosts, 'steel'), price = offer ? offer.price : steelPrice(shop.village);
	if(!family || family.bankrupt || !wantsSteel(shop, price) ) return;
	let missing = STEEL_SET - shop.inventory.steel, spare = family.inventory.money - family.rainyDay();
	if(spare < missing * price) return;
	let money = shop.inventory.money;
	family.give(shop, 'money', roundMoney(spare) );
	shop.moneyToSave = money;
	buyFromSellers(shop, purchaseCosts, 'steel', missing, steelWorth(shop) / (STEEL_PAYS * STEEL_SET) );
	shop.moneyToSave = 0;
	shop.give(family, 'money', roundMoney(Math.max(0, shop.inventory.money - money) ) );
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

// how much of an input it has to pay for in a lot: all of it, but for the work a master does in their own shop (masters.js)
const paidInput = (firm, input)=> firm.produceCost[input] - (input == 'labor' ? ownWork(firm) : 0);

// cost of the inputs for one lot, or null if not enough is for sale (unless it's in store). One that isn't for sale, but that the firm
// has for this many lots, counts at what it last sold for: a mine with plenty of tools goes on when the market has none
function quoteLot(firm, purchaseCosts, lots=1) {
	let lotCost = unpaidWork(firm); // a master's own, 0 without one
	for(let input in firm.produceCost) {
		let amount = paidInput(firm, input);
		if(amount <= 0) continue;
		let cost = fromStore(firm, input, amount) ? amount * firm.storeCost[input] : quote(purchaseCosts, input, amount);
		if(cost === null && firm.has(input, firm.upkeepOf(input) + lots * amount) )
			cost = amount * firm.village.priceOf(input);
		if(cost === null) return null;
		lotCost += cost;
	}
	return lotCost;
}

// how many lots until it has so much unsold that it stops (isOverstocked). The mint never does
function lotsToFull(firm) {
	let most = 0;
	for(let good in firm.producedGoods)
		most = Math.max(most, good == 'money' ? Infinity : Math.ceil(MAX_STOCK_LOTS - firm.inventory[good] / expectedOutput(firm, good) ) );
	return most;
}

// has it the inputs for this many lots, besides what it keeps aside?
function hasLots(firm, lots) {
	for(let input in firm.produceCost)
		if(!firm.has(input, firm.reserve(input) + lots * firm.produceCost[input]) ) return false;
	return true;
}

// Top up production inputs one lot at a time, while a lot is affordable and worth making.
// Whole lots keep the inputs in the right ratio.
function buyInputs(firm, purchaseCosts) {
	firm.lotCost = quoteLot(firm, purchaseCosts);
	if(firm.lotCost !== null) firm.lastLotCost = firm.lotCost;
	let lotCost = firm.lotCost, known = true; // known: nothing has been bought since, so the quote still holds
	firm.heldUp = null;
	// a firm with plenty unsold won't work, so it hires nobody either, and one that nearly has only hires for the lots it still has room for
	// (the author, 2026-12-31). Not households: what they make is work
	if(firm.type() != 'pop' && isOverstocked(firm) ) return;
	let most = firm.type() == 'pop' ? INPUT_STOCK_LOTS : Math.min(INPUT_STOCK_LOTS, lotsToFull(firm) );
	for(let lot = 1; lot <= most; lot++) {
		if(hasLots(firm, lot) ) continue; // already in stock
		if(!known)
			lotCost = quoteLot(firm, purchaseCosts, lot);
		known = true;
		if(lotCost === null) {
			for(let input in firm.produceCost) {
				let amount = paidInput(firm, input);
				if(amount > 0 && quote(purchaseCosts, input, amount) === null) {
					noteShortage(firm.village, input, amount);
					if(lot == 1) firm.heldUp = {why: 'none', input};
				}
			}
		}
		let pays = isProfitable(firm, lotCost, marginOf(firm) );
		if(!pays || lotCost - unpaidWork(firm) > spendableMoney(firm) ) {
			if(lot == 1 && lotCost !== null) firm.heldUp = {why: pays ? 'poor' : 'dear'}; // for whatStops in market.js
			return;
		}
		for(let input in firm.produceCost)
			buyUpTo(firm, purchaseCosts, input, firm.reserve(input) + lot * firm.produceCost[input]);
		known = false; // prices may have changed
	}
}
