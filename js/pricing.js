// Pricing and business decisions: what a firm charges, when it produces, and when it invests.
// A "lot" is one production run: produceCost in, producedGoods out.

// ---- tuning ----
const MAX_PRICE_RISE = 0.3;  // most a price can rise in one trading round, when sold out
const MAX_PRICE_CUT = 0.3;    // most it can fall in one trading round, when badly overstocked
const MIN_PRICE = 0.0001;     // only there so a price can never reach zero
const TARGET_STOCK_LOTS = 4;  // unsold output a firm is comfortable with; more than this -> cut price
const MAX_STOCK_LOTS = 8;     // stop producing once this much output is unsold
const MIN_MARGIN = 0.05;      // only buy inputs if output should sell for 5% more than they cost
const EXPAND_MARGIN = 0.2;    // profit margin needed before investing in a new firm
const EXPAND_UTILIZATION = 0.8; // and the firm must have been producing at least this much of the time
const WEALTHY = 5;             // ...or rich enough to pay for this many new firms
const STARTUP_LOTS = 20;       // a new firm starts with cash for this many lots of inputs
const UTILIZATION_MEMORY = 0.05; // how fast the utilization average reacts, per tick
const UPKEEP_PAYMENTS_HELD = 2;  // upkeep payments a firm keeps in stock

// money is kept to 6 decimals, fine enough that rounding never matters however low prices go
const roundMoney = (amount)=> Math.round(amount * 1e6) / 1e6;

// average amount of a product one lot makes this season
function expectedOutput(firm, resource) {
	return (firm.producedGoods[resource] + firm.variance/2)
		* (0.95 + 0.1*firm.efficiency) * firm.productivity() * SEASONS[currentSeason][resource];
}

// what one lot should earn at the firm's current prices, all its products together
// (the mint's output is money, at price 1)
function lotRevenue(firm) {
	let revenue = 0;
	for(let resource in firm.sell)
		revenue += expectedOutput(firm, resource) * firm.sell[resource];
	return revenue;
}

// is a lot costing lotCost worth making? (null: inputs weren't for sale, so unknown)
function isProfitable(firm, lotCost, margin) {
	return lotCost !== null && lotRevenue(firm) >= lotCost * (1 + margin);
}

// The lowest price that still covers the inputs, based on what they last cost.
// With several products, each one only has to cover what the others don't: if wool pays for
// the sheep, skins can go for next to nothing.
function costPrice(firm, resource) {
	if(firm.lastLotCost === null) return MIN_PRICE;
	let output = expectedOutput(firm, resource);
	let fromOthers = Object.keys(firm.sell).length > 1 ? lotRevenue(firm) - output * firm.sell[resource] : 0;
	return (firm.lastLotCost * (1 + MIN_MARGIN) - fromOthers) / output;
}

// Called once per trading round, after trading.
// Short of stock -> raise the price, too much stock -> lower it, in proportion to the gap.
// Never below cost: a firm with a glut stops producing instead of selling at a loss,
// so it can still afford to start again once the glut is gone.
function adjustPrice(firm, resource) {
	if(resource == 'money') return; // money always costs 1 money

	let change = 0;
	let offered = firm.offered[resource] || 0, sold = firm.sold[resource] || 0;
	if(offered > 0) {
		let target = TARGET_STOCK_LOTS * expectedOutput(firm, resource);
		let gap = (target - (offered - sold) ) / target;
		gap = Math.max(-1, Math.min(1, gap) );
		change = gap * (gap > 0 ? MAX_PRICE_RISE : MAX_PRICE_CUT);
		// don't raise the price of something nobody bought
		if(sold == 0) change = Math.min(change, 0);
	}
	firm.sell[resource] = Math.max(MIN_PRICE, costPrice(firm, resource), firm.sell[resource] * (1 + change) );
}

// too much unsold output to bother making more? Only if that goes for everything it makes
function isOverstocked(firm) {
	return Object.keys(firm.sell).every(resource =>
		resource != 'money' && firm.inventory[resource] >= MAX_STOCK_LOTS * expectedOutput(firm, resource) );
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

// cash a new firm starts with: enough to buy its inputs for a while
function startupMoney(firm) {
	return roundMoney(STARTUP_LOTS * (firm.lastLotCost || 0) );
}

// what starting a new firm costs today: the goods it needs plus its starting cash
function expansionCost(firm) {
	let cost = startupMoney(firm);
	for(let resource in firm.expandCost)
		cost += firm.expandCost[resource] * (marketPrices[resource] || 0);
	return cost;
}

// Can and should this firm put its money into a new firm (if there is room for one)?
// Yes when the product earns a good profit, and the firm either
// is busy and can afford it, or is so wealthy that its money is better invested than idle.
function hasMoneyToInvest(firm) {
	if(!isProfitable(firm, firm.lotCost, EXPAND_MARGIN) )
		return false;
	let cost = expansionCost(firm);
	let money = firm.inventory.money;
	return money >= WEALTHY * cost
		|| (firm.utilization >= EXPAND_UTILIZATION && money >= cost + startupMoney(firm) );
}

function wantsToExpand(firm) {
	return !isAtCap(firm.type()) && hasMoneyToInvest(firm);
}

// ---- rents ----
// A capped firm (farms by land, mints by licence) can't invest its profits in more of its kind.
// What it would have spent on a new firm goes into this purse instead. Nobody spends it yet.
let rentPurse = {}; // firm type -> money collected so far

function collectRent(firm) {
	if(!isAtCap(firm.type()) || !hasMoneyToInvest(firm) ) return;
	let rent = roundMoney(expansionCost(firm) );
	firm.inventory.money = roundMoney(firm.inventory.money - rent);
	rentPurse[firm.type()] = roundMoney((rentPurse[firm.type()] || 0) + rent);
}
