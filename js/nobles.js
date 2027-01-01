// The nobles: a few houses per village (NOBLE_HOUSES), living off their rents, and competing for the same fine goods. Not a business: a noble sells nothing, never duplicates
// and can't go bankrupt. When money is short, the household simply goes without.

// part of every rent that goes to the king and leaves the village for good.
// This is the economy's money sink: whatever the noble spends goes straight back to the people selling,
// so without it prices keep climbing for as long as the mints work
const KINGS_SHARE = 0.4;

// What a noble spends on, in order. Each step only gets money once the ones before it are paid for:
//   1. the household, every upkeep period, as far as it has it (NOBLE_HOUSEHOLD)
//   2. its men at arms: their pay, and a reserve to keep paying them (see sizeArmy)
//   3. luxuries, with what's left: NOBLE_LUXURIES, one step after the other
const NOBLE_HOUSEHOLD = {'food': 20, 'finery': 90, 'armor': 2};

// `finery` is books, shoes, clothes and ale, in the ratio nobles like, and less of whichever is dear (MIXES in needs.js)
//
// A rich noble lives in style. Each step is a set of goods, used up every upkeep period: the noble takes up to `most` sets
// of the first, and only then turns to the next. The last has no limit. Only fine goods, so the money goes to the craftsmen
// who make them, and never to bread. Without luxuries the rents of a good village pile up in the purse, and the village runs
// short of money
const NOBLE_LUXURIES = [
	{name: 'fine things', goods: {'finery': 45}, most: 6},
	{name: 'show', goods: {'armor': 1, 'finery': 25} }
];
const LUXURY_SPENDING = 0.3; // share of its spare money a noble means to spend on luxuries each upkeep period
const LUXURY_GROWTH = 6;    // most sets of each it adds in one period, so the trades that make them can keep up

// share of its purse a noble is willing to spend in one trading round, so it buys steadily
// instead of clearing out the market whenever the rents come in
const NOBLE_SPENDING = 0.05;
const GUEST_SPENDING = 0.25; // and with guests in the house

// Men at arms are pops rich enough to own their own arms, and the children of craftsmen, and of artisans whose trade has no room for another
// workshop, who come with their family's (sendToServe in masters.js). They serve the noble instead of working, and buy their
// food, comforts and new gear out of the pay. If the noble can't pay or their gear runs out, they go back to work.
const SOLDIER_KIT = {'armor': 5, 'arrows': 20};    // a full set: what a pop must own to join, and tries to keep up
const SOLDIER_UPKEEP = {'armor': 1, 'arrows': 10}; // worn out and shot every upkeep period
const ARMING_SAVINGS = 2;      // a pop buys a kit once it has the money for this many
const SOLDIER_STATUS = 2;      // they expect to live this many times better than a typical working pop,
                               // or with a single employer their pay would sink to a peasant's
const RECRUITS = 1;            // most a noble takes on in one upkeep period. Few, so an army takes years to build or replace,
                               // even with plenty of armed households willing to serve
// Founding a trade that's gone: when no firm of a trade is left in the village, but its goods would sell for well over
// what its inputs cost there, the noble founds one and gives it its start. Firms only ever duplicate themselves, so without
// this a trade that dies out never comes back. At most one a year for each trade in a village
// The noble waits a while first, so that a player who hears of it has a chance to bring the goods
const FOUND_MARGIN = 0.25;
const FOUND_WAIT_SEASONS = 3;
const FOUND_EVERY_YEARS = 1;
// The trades that make food, tools and lumber, which every other trade needs, aren't waited for (the author, 2026-12-24). And when
// buyers want their goods and nobody has any, one is founded whatever they last sold for: a mine that closed in a glut would seem
// worthless for good. If the noble can't pay for it, the richest household does, with up to half its money
const VITAL_TRADES = ['farm', 'mill', 'baker', 'forester', 'mine', 'refinery', 'smith'];
// What a noble collects from a hamlet, it sells in town over this many market days, a season. Each day some isn't sold, it asks this much less
const SELLING_DAYS = 25;
const SELLING_LOWER = 0.97;
const PAY_IN_RESERVE = 10;     // take on another only with this many upkeep periods' pay for all of them in the purse

// would this household serve? It needs a full set of arms. A master stays in the shop, and only sends his sons, see masters.js
function wouldServe(pop) {
	return !pop.isSoldier && !pop.bankrupt && pop.hasAll(SOLDIER_KIT) && !pop.workshop;
}

// the noble with the most money who could pay one more man at arms, if any could. The same reserve as in sizeArmy
function nobleWithPlace(village) {
	if(!village.nobles.length) return null;
	let richest = village.nobles.reduce( (best, noble)=> noble.inventory.money > best.inventory.money ? noble : best);
	return richest.has('money', richest.soldierPay() * PAY_IN_RESERVE * (richest.soldiers.length + 1) ) ? richest : null;
}

class Noble extends Firm {
	constructor() {
		super({'money': 75000}); // to live on until the rents come in
		this.sell = {};
		this.upkeepCost = {};
		this.produceCost = {};
		this.producedGoods = {};
		this.variance = 0;
		this.expandReady = {};
		this.expandCost = {};

		this.luxury = NOBLE_LUXURIES.map(()=> 0); // sets of each step of luxuries it uses each period
		this.fineryUsed = 0; // the finery its household used in the last one
		this.soldiers = []; // the pops serving as men at arms
		this.away = null;   // while it's out to collect from a hamlet, see parties.js
		this.collected = {}; // good -> what it has brought home from there and not sold yet: {left, aDay}
	}
	tick() {
		this.ticks++;
		if(this.ticks % UPKEEP_PERIOD == 0) {
			this.runHousehold();
			this.village.typicalEarnings = this.typicalEarnings();
			let pay = this.soldierPay();
			this.payArmy(pay);
			this.sizeArmy(pay);
			this.foundMissingTrade(pay);
			this.chooseLuxury(pay);
		}
	}
	runHousehold() {
		let needs = this.householdNeeds();
		this.fineryUsed = Math.min(needs.finery, this.stock('finery') ); // its power comes from that, see politics.js
		for(let resource in needs)
			this.pay(resource, Math.min(needs[resource], this.stock(resource) ) );
	}
	// what guests use up, while there's a wedding in the first house, see events.js
	guests() {
		let event = this == this.village.nobles[0] && this.village.events.find(event => YEAR_EVENTS[event.name].guests);
		return event ? YEAR_EVENTS[event.name].guests : null;
	}
	householdNeeds() {
		let needs = Object.assign({}, this.guests() );
		for(let resource in NOBLE_HOUSEHOLD)
			needs[resource] = (needs[resource] || 0) + NOBLE_HOUSEHOLD[resource];
		NOBLE_LUXURIES.forEach( (step, i)=> {
			for(let resource in step.goods)
				needs[resource] = (needs[resource] || 0) + step.goods[resource] * this.luxury[i];
		});
		return needs;
	}
	// spare money is what it doesn't need to keep for its men's pay. A share of it goes to the luxuries, step by step
	chooseLuxury(pay) {
		let budget = LUXURY_SPENDING * (this.inventory.money - pay * PAY_IN_RESERVE * (this.soldiers.length + 1) );
		this.luxury = NOBLE_LUXURIES.map( (step, i)=> {
			let cost = Object.keys(step.goods).reduce( (sum, good)=> sum + step.goods[good] * this.village.mixPriceOf(good), 0);
			if(!(cost > 0) ) return 0; // nobody has ever sold any here, so it can't plan on them
			let sets = Math.max(0, Math.min(Math.floor(budget / cost) || 0, step.most || Infinity, this.luxury[i] + LUXURY_GROWTH) );
			budget -= sets * cost;
			return sets;
		});
	}
	// what the middle one of the working households usually earns
	typicalEarnings() {
		let earnings = this.workers().map(pop => pop.usualEarnings || 0).sort( (a, b)=> a-b);
		return earnings[Math.floor(earnings.length/2)] || 0;
	}
	// what a man at arms is paid each upkeep period: the gear they wear out, plus the living they expect.
	// Never less than food, however little others earn. Only works it out, so the reports can ask too
	soldierPay() {
		let living = Math.max(SOLDIER_STATUS * this.typicalEarnings(), this.village.costOf({'food': 10}) );
		return roundMoney(living + this.village.costOf(SOLDIER_UPKEEP) );
	}
	workers() {
		return this.village.firms().filter(firm => firm.type()=='pop' && !firm.isSoldier && !firm.workshop && !firm.bankrupt);
	}
	payArmy(pay) {
		this.soldiers = this.soldiers.filter(soldier => !soldier.bankrupt);
		for(let soldier of this.soldiers.slice() ) {
			if(this.has('money', pay) && soldier.hasAll(SOLDIER_UPKEEP) ) {
				soldier.payAll(SOLDIER_UPKEEP);
				this.give(soldier, 'money', pay);
			}
			else
				this.dismiss(soldier);
		}
		this.inventory.money = roundMoney(this.inventory.money);
	}
	// a man or so more or less at a time, so armies grow and shrink gradually.
	// There is no limit but the noble's purse and how many pops can afford arms
	sizeArmy(pay) {
		let reserve = pay * PAY_IN_RESERVE;
		if(this.soldiers.length > 0 && !this.has('money', reserve * this.soldiers.length / 2) )
			this.dismiss(this.soldiers[this.soldiers.length-1]);

		let volunteers = this.village.firms().filter(pop => pop.type()=='pop' && wouldServe(pop) );
		volunteers.sort( (a, b)=> b.inventory.money - a.inventory.money); // the richest first
		for(let volunteer of volunteers.slice(0, RECRUITS) ) {
			if(this.has('money', reserve * (this.soldiers.length+1) ) )
				this.recruit(volunteer);
		}
	}
	// a trade that's gone from the village, and would pay. Only with money to spare beyond the pay of the men it has: with one more
	// man's too, like for luxuries, a noble without rents from dear meat took a year longer to bring back Crestwood's tanners
	foundMissingTrade(pay) {
		let village = this.village, reserve = pay * PAY_IN_RESERVE * this.soldiers.length;
		for(let type in RECIPES) {
			if(type == 'pop' || type == 'noble') continue;
			// one that every other trade needs, and there are some left, but buyers go without more than half of what they want: a mine
			// collapse took most of Riverside's mines, nobody founded more, and the tools ran out (2026-12-24)
			let scarce = VITAL_TRADES.includes(type) && Object.keys(RECIPES[type].producedGoods).some(good => {
				let {short=0, offered=0} = village.ledger[good] || {};
				return short > offered;
			});
			if(village.count(type) > 0 && !scarce) {
				delete village.goneSince[type];
				continue;
			}
			if(village.isAtCap(type) || (type == 'steelsmith' && !steelsmithWouldLive(village) ) ) continue;
			if(!(type in village.goneSince) )
				village.goneSince[type] = ticks;
			let vital = VITAL_TRADES.includes(type), every = FOUND_EVERY_YEARS * YEAR_LENGTH;
			if(!vital && ticks - village.goneSince[type] < FOUND_WAIT_SEASONS * SEASON_LENGTH) continue;
			if(!vital && ticks - (village.founded[type] || -every) < every) continue;
			// or one that's gone, while buyers still ask for its goods. The last price doesn't tell: with none sold it stays where it was, and
			// Crestwood's never got its tanners back, as leather was cheap on the day the last one closed (2026-12-26)
			let wanted = type == 'steelsmith' || ( (vital || village.count(type) == 0) && Object.keys(RECIPES[type].producedGoods).some(good => {
				let lastMarket = village.ledger[good];
				return lastMarket && lastMarket.short > lastMarket.offered;
			}) );
			let {cost, revenue} = lotValue(type, village);
			if(!(cost > 0) || (!wanted && revenue < cost * (1 + FOUND_MARGIN) ) ) continue;
			let start = roundMoney(STARTUP_LOTS * cost + (type == 'steelsmith' ? MILL_RESERVE * millCost(village) : 0) ), founder = this;
			if(this.inventory.money - reserve < start) {
				if(!wanted) continue;
				for(let firm of village.firms() )
					if(firm.type() == 'pop' && firm.inventory.money > founder.inventory.money) founder = firm;
				start = Math.min(start, roundMoney(founder.inventory.money / 2) );
			}
			let firm = newFirm(type, village);
			for(let resource in firm.sell)
				if(resource != 'money') firm.sell[resource] = village.marketPrices[resource] || STARTING_PRICES[resource];
			firm.inventory.money = 0;
			founder.give(firm, 'money', start); // what it starts with
			if(hasMaster(firm) )
				findMaster(firm);
			village.founded[type] = ticks;
			return; // one at a time
		}
	}
	recruit(pop) {
		pop.isSoldier = true;
		this.soldiers.push(pop);
	}
	dismiss(soldier) {
		soldier.isSoldier = false;
		this.soldiers = this.soldiers.filter(other => other!=soldier);
	}
	buy(purchaseCosts) {
		this.moneyToSave = this.inventory.money * (1 - (this.guests() ? GUEST_SPENDING : NOBLE_SPENDING) );
		let wanted = this.householdNeeds();
		for(let resource in wanted)
			wanted[resource] *= UPKEEP_PAYMENTS_HELD;
		buyResources(this, purchaseCosts, wanted);
	}
	// What it brings home from a hamlet it sells over a season, at what the good goes for in town, and for less each day it isn't left with none
	bringHome(load) {
		for(let good in load) {
			let left = (this.collected[good] ? this.collected[good].left : 0) + load[good];
			this.get(good, load[good]);
			this.collected[good] = {left, aDay: Math.ceil(left / SELLING_DAYS)};
			this.sell[good] = this.village.priceOf(good) || STARTING_PRICES[good];
		}
	}
	forSale(good) {
		let {left, aDay} = this.collected[good];
		return Math.min(left, aDay, this.inventory[good]);
	}
	adjust() {
		for(let good in this.collected) {
			let lot = this.collected[good], sold = this.sold[good] || 0, price = this.village.priceOf(good) || this.sell[good];
			this.sell[good] = sold >= (this.offered[good] || 0) ? price : Math.min(price, this.sell[good]) * SELLING_LOWER;
			lot.left = Math.min(lot.left - sold, this.inventory[good]);
			if(lot.left > 0) continue;
			delete this.collected[good];
			delete this.sell[good];
		}
	}
	// It has no other prices to set, and no expansion to plan. What closed firms leave it (see liquidate() in main.js) that its household
	// doesn't use stays in its stores: selling it off flooded the market and killed trades, see todo2.txt
}
FIRM_CLASSES['noble'] = Noble;

// What a good would sell for. One that nobody sells keeps its last price, however old, so then it's what people pay for the others
// that will do instead: ale by the price of meat (see needs.js)
function worthOf(good, village) {
	let last = village.ledger[good], price = village.priceOf(good);
	if(last && last.offered > 0) return price;
	for(let need in NEEDS) {
		let others = Object.keys(NEEDS[need]).filter(other => other != good && village.priceOf(other) > 0);
		if(NEEDS[need][good] && others.length)
			price = Math.max(price, Math.min(...others.map(other => village.priceOf(other) / NEEDS[need][other]) ) * NEEDS[need][good]);
	}
	return price;
}

// ---- steel mills ----
// The author, 2026-12-31: "the nobles should really only found a steelsmith when one would survive". One would if half the town's shops that could use steel
// would and could pay what a set has to cost when that many share the mill. A steelsmith's family asks the same before it opens another
const STEEL_BUYERS = 0.5;
const steelBuyers = (village)=> Math.max(1, Math.ceil(STEEL_BUYERS * village.firms().filter(shop => STEEL_SHOPS[shop.type()]).length) );
// the pieces that many shops wear out in an upkeep period
const steelNeeded = (village)=> steelBuyers(village) * STEEL_SET / STEEL_LASTS;
// what a mill takes every upkeep period
const millCost = (village)=> UPKEEP_RISE * village.costOf(RECIPES.steelsmith.upkeepCost);
// what a set has to cost then, with one more steelsmith than now. null if the price of something in it isn't known
function steelSetCost(village) {
	let {cost} = lotValue('steelsmith', village), sales = steelNeeded(village) / (village.count('steelsmith') + 1);
	return cost > 0 ? STEEL_SET * (cost + millCost(village) / sales) * (1 + GUILD_MARGIN) : null;
}
// would a set at this price pay for the shop, and has the family the money? The Village tab asks too, see steelReport
const steelWouldPay = (shop, set)=> STEEL_SHOPS[shop.type()] && shop.plainCost && shop.usualLots !== null && shop.master && steelWorth(shop) >= STEEL_PAYS * set;
const canPaySteel = (shop, set)=> shop.hasSteel || shop.master.inventory.money - shop.master.rainyDay() >= set;
function steelsmithWouldLive(village) {
	let set = steelSetCost(village);
	if(set === null) return false;
	return village.firms().filter(shop => steelWouldPay(shop, set) && canPaySteel(shop, set) ).length >= steelBuyers(village);
}

// what one lot of a trade would cost in inputs and bring in, at the village's prices. 0 cost: an input's price isn't known
function lotValue(type, village) {
	let recipe = village.recipeOf(type), cost = 0, revenue = 0;
	for(let resource in recipe.produceCost) {
		let price = village.priceOf(resource);
		if(!(price > 0) ) return {cost: 0, revenue: 0};
		cost += recipe.produceCost[resource] * price;
	}
	for(let resource in recipe.producedGoods)
		revenue += (recipe.producedGoods[resource] + recipe.variance / 2) * village.outputOf(type) * (resource == 'money' ? 1 : worthOf(resource, village) );
	return {cost, revenue};
}

// A capped firm (farms by land, mints by licence, hunters by game) can't invest its profits in more of its kind.
// What it would have spent on a new firm is rent instead: the king takes his share, and the rest goes to the noble house
// whose land it is. Each firm belongs to one house, so some houses are richer than others.
// While there's land left, it pays a part of that and keeps the rest to grow on. Before, it paid nothing until all its trade's land was in use. Riverside has so much that its
// nobles had no rent for two years, and no men at arms when the player came (the author, 2027-01-01: "the amount they have is suspicious low")
const OPEN_LAND_RENT = 0.5;
function collectRent(firm) {
	let village = firm.village, type = firm.type();
	if(!(village.caps[type] > 0) || !hasMoneyToInvest(firm) ) return;
	let rent = roundMoney(expansionCost(firm) * (village.isAtCap(type) ? 1 : OPEN_LAND_RENT) );
	let kingsPart = roundMoney(rent * KINGS_SHARE);
	firm.inventory.money = roundMoney(firm.inventory.money - rent);
	let house = village.nobles[firm.firmNum % village.nobles.length];
	house.inventory.money = roundMoney(house.inventory.money + rent - kingsPart);
	village.paidToKing = roundMoney(village.paidToKing + kingsPart);
	village.rentsCollected[firm.type()] = roundMoney((village.rentsCollected[firm.type()] || 0) + rent);
}
