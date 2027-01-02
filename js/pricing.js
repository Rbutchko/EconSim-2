// Pricing and business decisions: what a firm charges, when it produces, and when it invests.
// A "lot" is one production run: produceCost in, producedGoods out.

// ---- tuning ----
const MAX_PRICE_RISE = 0.15;  // most a price can rise in one trading round, when sold out
const MAX_PRICE_CUT = 0.15;   // most it can fall in one trading round, when badly overstocked
const MIN_PRICE = 0.0001;     // only there so a price can never reach zero
const TARGET_STOCK_LOTS = 4;  // unsold output a firm is comfortable with; more than this -> cut price.
                              // Stocks are what let prices move slowly: they cover a shortage until the price catches up
const MAX_STOCK_LOTS = 8;     // stop producing once this much output is unsold
// Smaller stocks (the author, 2026-12-20): with 8 and 16, and 6 lots of inputs bought ahead (buy.js), a firm worked for
// weeks and then sat idle for weeks. Halved, it works a few days and rests a few days, always near the point of starting
// or stopping, so it answers sooner when things change. Halved again, firms can't buy enough in a market to keep going.
// See notes/fallow-firms.md
const MIN_MARGIN = 0.05;      // only buy inputs if output should sell for 5% more than they cost
const EXPAND_MARGIN = 0.2;    // profit margin needed before investing in a new firm
// The guilds: tailors, cobblers, bookmakers, armorers, brewers and steelsmiths (the trades with masters, see masters.js) won't sell for less than
// a living. Not smiths: every trade uses tools
const GUILD_MARGIN = 0.25;

// the least a firm sells for, over what its inputs cost
function marginOf(firm) {
	return inGuild(firm) ? GUILD_MARGIN : MIN_MARGIN;
}
const EXPAND_SAVINGS = 2;      // and enough money to pay for this many new firms
const STARTUP_LOTS = 20;       // a new firm starts with cash for this many lots of inputs
const UPKEEP_PAYMENTS_HELD = 2;  // upkeep payments a firm keeps in stock

// money is kept to 6 decimals, fine enough that rounding never matters however low prices go
const roundMoney = (amount)=> Math.round(amount * 1e6) / 1e6;

// average amount of a product one lot makes this season
function expectedOutput(firm, resource, season=currentSeason) {
	return (firm.producedGoods[resource] + firm.variance/2)
		* (0.95 + 0.1*firm.efficiency) * firm.productivity() * firm.village.outputOf(firm.type() ) * seasonal(firm, resource, season)
		+ harvestExtra(firm, resource, season);
}

// ---- harvest ----
// A firm with a harvest (farms) takes on more hands in its harvest season, when what they'd bring in
// sells for more than they cost
function chooseHarvest(firm) {
	firm.usualCost = firm.usualCost || firm.produceCost;
	if(!firm.harvestCost) {
		firm.harvestCost = Object.assign({}, firm.usualCost);
		for(let resource in firm.harvest.cost)
			firm.harvestCost[resource] = (firm.harvestCost[resource] || 0) + firm.harvest.cost[resource];
	}
	firm.harvesting = true;
	let worth = 0;
	for(let good in firm.harvest.goods)
		worth += harvestExtra(firm, good) * firm.sell[good] * keptFrom(firm.village, good);
	firm.harvesting = worth > 0 && worth >= firm.village.costOf(firm.harvest.cost) * (1 + marginOf(firm) );
	firm.produceCost = firm.harvesting ? firm.harvestCost : firm.usualCost;
}
// what the extra hands bring in, on average, this season
function harvestExtra(firm, resource, season=currentSeason) {
	if(!firm.harvesting || seasonIn(firm.village, resource, season) != firm.harvest.season || !firm.harvest.goods[resource]) return 0;
	return firm.harvest.goods[resource] * (0.95 + 0.1*firm.efficiency) * firm.productivity() * firm.village.outputOf(firm.type() ) * eventsOn(firm, resource, season);
}

// what one lot should earn at the firm's current prices, all its products together, after the market tax (keptFrom in politics.js)
// (the mint's output is money, at price 1)
function lotRevenue(firm) {
	let revenue = 0;
	for(let resource in firm.producedGoods) // not a household's grain: what a run of work brings is its wage
		revenue += expectedOutput(firm, resource) * firm.sell[resource] * keptFrom(firm.village, resource);
	return revenue;
}

// is a lot costing lotCost worth making? (null: inputs weren't for sale, so unknown)
function isProfitable(firm, lotCost, margin) {
	return lotCost !== null && lotRevenue(firm) >= lotCost * (1 + margin);
}

// The lowest price that still covers the inputs, based on what they last cost.
// With several products, each one only has to cover what the others don't: if wool pays for
// the sheep, skins can go for next to nothing.
// A steel mill costs the same however little it makes, so each piece has to bring in its share: the more a town buys, the less each costs. Without it a steelsmith
// sold at little over the materials, and closed with customers waiting. A new one reckons with the sales it was founded for
function millShare(firm) {
	if(firm.type() != 'steelsmith') return 0;
	let sales = firm.usualLots === null ? steelNeeded(firm.village) / firm.village.count('steelsmith') : Math.max(1, firm.usualLots);
	return firm.village.costOf(firm.upkeepCost) / sales;
}
function costPrice(firm, resource) {
	if(firm.lastLotCost === null) return MIN_PRICE;
	let output = expectedOutput(firm, resource) * keptFrom(firm.village, resource); // what's sold as tax brings nothing in
	let fromOthers = Object.keys(firm.producedGoods).length > 1 ? lotRevenue(firm) - output * firm.sell[resource] : 0;
	return ( (firm.lastLotCost + millShare(firm) ) * (1 + marginOf(firm) ) - fromOthers) / output;
}

// Called once per trading round, after trading.
// Short of stock -> raise the price, too much stock -> lower it, in proportion to the gap.
// Never below cost: a firm with a glut stops producing instead of selling at a loss,
// so it can still afford to start again once the glut is gone.
// The exception is a firm too broke for its upkeep, which sells what it has for whatever it can get.
function adjustPrice(firm, resource) {
	if(resource == 'money') return; // money always costs 1 money
	if(!(resource in firm.producedGoods) ) return; // a household's grain goes at the going price (Pop.toMarket)

	let change = 0;
	let offered = firm.offered[resource] || 0, sold = firm.sold[resource] || 0;
	// Work doesn't keep, so a household has no stock to aim for: hired for all it offered, it asks more; with work unhired,
	// less, by the share unhired
	if(offered > 0 && firm.type() == 'pop')
		change = sold >= offered ? MAX_PRICE_RISE : -MAX_PRICE_CUT * (offered - sold) / offered;
	else if(offered > 0) {
		let target = TARGET_STOCK_LOTS * expectedOutput(firm, resource);
		let gap = (target - (offered - sold) ) / target;
		gap = Math.max(-1, Math.min(1, gap) );
		change = gap * (gap > 0 ? MAX_PRICE_RISE : MAX_PRICE_CUT);
		// don't raise the price of something nobody bought
		if(sold == 0) change = Math.min(change, 0);
	}
	let lowest = costPrice(firm, resource);
	if(offered > sold && isBroke(firm) ) {
		change = -MAX_PRICE_CUT;
		lowest = 0;
	}
	firm.sell[resource] = Math.max(MIN_PRICE, lowest, firm.sell[resource] * (1 + change) );
}

// short of upkeep goods, and without the money to buy them at today's prices?
function isBroke(firm) {
	let cost = 0;
	for(let resource in firm.upkeepCost) {
		let missing = firm.upkeepCost[resource] * UPKEEP_PAYMENTS_HELD - firm.stock(resource);
		if(missing > 0) cost += missing * firm.village.priceOf(resource);
	}
	return cost > firm.inventory.money;
}

// too much unsold output to bother making more? Only if that goes for everything it makes
function isOverstocked(firm) {
	for(let resource in firm.producedGoods)
		if(resource == 'money' || firm.inventory[resource] < MAX_STOCK_LOTS * expectedOutput(firm, resource) ) return false;
	return true;
}

// A firm with several products keeps going while one of them sells, so the other could pile up forever.
// What it has no room for is thrown out.
function throwOutExcess(firm) {
	if(Object.keys(firm.sell).length < 2) return;
	for(let resource in firm.sell) {
		let room = Math.ceil(firm.reserve(resource) + (MAX_STOCK_LOTS + 1) * expectedOutput(firm, resource) );
		firm.inventory[resource] = Math.min(firm.inventory[resource], room);
	}
}

// ---- expansion ----
// Nothing here is a fixed number of coins: wealth is measured by what it buys at today's prices,
// so the rules mean the same thing whether bread costs 0.1 or 100.

// cash a new firm starts with: enough to buy its inputs for a while. A master's own work counts at the going wage: a lot costs a workshop
// little without it, and one that kept only that much couldn't pay for its next tools when they got dear
const MILL_RESERVE = 8; // a steelsmith also keeps this many upkeep payments for the mill, as its sales come and go
function startupMoney(firm) {
	return roundMoney( (firm.type() == 'steelsmith' ? MILL_RESERVE * firm.village.costOf(firm.upkeepCost) : 0) + STARTUP_LOTS / firm.batchSize * ( (firm.lastLotCost || 0) + (1 - livingOf(firm) ) * ownWork(firm) * firm.village.priceOf('labor') ) );
}

// what starting a new firm costs today: the goods it needs plus its starting cash
function expansionCost(firm) {
	let cost = startupMoney(firm);
	for(let resource in firm.expandCost)
		cost += firm.expandCost[resource] * firm.village.priceOf(resource);
	return cost;
}

// Can and should this firm put its money into a new firm (if there is room for one)?
// Yes when the product earns a good profit and the firm has twice what it costs,
// so it isn't left broke itself. A household keeps its savings for hard times aside too.
function hasMoneyToInvest(firm) {
	return isProfitable(firm, firm.lotCost, EXPAND_MARGIN)
		&& firm.inventory.money - firm.rainyDay() >= EXPAND_SAVINGS * expansionCost(firm);
}

function wantsToExpand(firm) {
	return !firm.village.isAtCap(firm.type()) && hasMoneyToInvest(firm) && firm.mayGrow();
}
