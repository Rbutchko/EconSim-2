// Simulation core: firms, ticking and utilities.
// No DOM or jQuery in here, so it runs both in the browser and in Node (see tools/sim.js).
// Browser wiring (timer, buttons, keys, display) lives in ui.js.

let numBankrupt = 0;

// Firm class, all firms inherit from this
class Firm {
	constructor(startInventory) {
		this.inventory = {
			'money' :  startInventory.money  || 0,
			'bread' :  startInventory.bread  || 0,
			'ore'   :  startInventory.ore    || 0,
			'lumber':  startInventory.lumber || 0,
			'metal' :  startInventory.metal  || 0,
			'wheat' :  startInventory.wheat  || 0,
			'flour' :  startInventory.flour  || 0,
			'tools' :  startInventory.tools  || 0,
			'labor' :  startInventory.labor  || 0,
			'wool'  :  startInventory.wool   || 0,
			'clothes': startInventory.clothes || 0,
			'skins' :  startInventory.skins  || 0,
			'leather': startInventory.leather || 0,
			'shoes' :  startInventory.shoes  || 0,
			'meat'  :  startInventory.meat   || 0,
			'arrows':  startInventory.arrows || 0,
			'armor' :  startInventory.armor  || 0,
			'books' :  startInventory.books  || 0,
			'ale'   :  startInventory.ale    || 0,
			'coal'  :  startInventory.coal   || 0,
			'steel' :  startInventory.steel  || 0
		};
		this.firmNum = currentFirmNum++;
		this.village = null;     // set by newFirm()
		this.efficiency = normal01();
		this.typeName = this.constructor.name.toLowerCase(); // kept, because type() is asked for constantly

		this.ticks = 0;
		this.bankrupt = false;
		this.parent = null; // the firm that started this one, if any: it gets what's left when this one closes, see liquidate()

		this.sold = {};          // resource -> amount sold in the last trading round
		this.offered = {};       // resource -> amount put up for sale in the last trading round
		this.lotCost = null;     // last seen cost of the inputs for one lot, null if they weren't for sale
		this.lastLotCost = null; // same, but remembers the last known cost
		this.heldUp = null;      // why it couldn't buy the inputs for a lot at the last market, see buyInputs
		this.lastMade = ticks;   // the tick it last made something, or started

		this.moneyToSave = 0;
		this.expanding = false;
		this.timesExpanded = 0;
		this.mixes = {};        // need -> {good: share}, how it last chose between goods it likes a mix of, see buyMix

		this.laborHeld = 0; // labour held as the last market opened
		this.laborUsed = 0; // and used or handed on since

		// what only some have. Named here so that every firm has the same fields in the same order, see makeFirm
		this.recipeUpkeep = null; // see payUpkeep
		this.wear = null;         // WEAR below
		this.harvest = this.usualCost = this.harvestCost = null; // see chooseHarvest in pricing.js
		this.harvesting = false;
		this.hasSteel = false;    // a full set of steel tools, see STEEL_SHOPS in firms.js
		this.plainCost = this.steelCost = null; // what a lot takes without them and with them
		this.burnsCoal = false;   // in a coal furnace, see COAL_FURNACES in firms.js
		this.plainGoods = this.furnaceGoods = null; // what a lot makes without it and with it
		this.steelWorn = 0;       // of them, not yet a whole piece
		this.store = this.storeCost = null; // see buyStore in buy.js
		this.comfortCost = null; // a household's, see Pop
		this.batchSize = 1;      // how many times its trade's recipe a batch is, see makeBigger in firms.js
		this.master = null;      // a workshop's, see masters.js
		this.lotsEver = 0;       // made since it opened, and
		this.lotsLog = [];       // how many that was at the last counts of the village: [{tick, lots}], see shareWorked in market.js
		this.lots = 0;           // made since the last upkeep, and a workshop's usual number, see noteWork in masters.js
		this.shortDays = 0;      // since then, that it stood still because something it needs wasn't for sale
		this.year = [];          // both, for each upkeep period of the last year, see noteWork in masters.js
		this.usualLots = null;
	}
	tick() {
		if(this.bankrupt) return;
		this.ticks++;

		if( this.ticks % UPKEEP_PERIOD == this.upkeepInterval) {
			this.payUpkeep();
		}

		this.doProduction();

		if(this.expanding && this.hasAll(this.expandReady) )
			this.expand();
	}
	// start a new firm of the same type, paid for by this one. Returns it, or null
	expand() {
		this.expanding = false;
		let money = startupMoney(this);
		// check the cap before paying: another firm may have taken the last place
		if(this.village.isAtCap(this.type()) || !this.has('money', money) ) return null;

		this.payAll(this.expandCost);
		let child = newFirm(this.type(), this.village);
		Object.assign(child.sell, this.sell); // start at the parent's prices
		child.parent = this;
		this.inventory.money = roundMoney(this.inventory.money - money);
		child.inventory.money = money;
		this.timesExpanded++;
		if(hasMaster(child) ) findMaster(child, this);
		return child;
	}
	// may it start new firms of its own? An artisan's workshop grows through the family instead, see masters.js
	mayGrow() {
		return !inGuild(this);
	}
	payUpkeep() {
		let rises = !NO_UPKEEP_RISE.includes(this.type() );
		if(rises && !this.recipeUpkeep) this.recipeUpkeep = Object.assign({}, this.upkeepCost);
		if(this.hasUpkeep() ) {
			this.payAll(this.upkeepCost);
			for(let good in this.wear)
				this.pay(good, Math.min(this.wear[good], this.stock(good) ) );
		}
		else {
			this.bankrupt = true;
			numBankrupt++;
			return;
		}
		// what the next payment will be, a whole period ahead so the firm can buy for it
		if(rises)
			for(let resource in this.recipeUpkeep)
				this.upkeepCost[resource] = Math.round(this.recipeUpkeep[resource] * upkeepRise(ticks + UPKEEP_PERIOD) );
		if(this.master) noteWork(this);
		if(this.hasSteel) wearSteel(this);
		this.lots = this.shortDays = 0;
		if(ticks + UPKEEP_PERIOD >= UPKEEP_RISE_FROM + UPKEEP_RISE_OVER / 2)
			this.wear = WEAR[this.type()];
	}
	doProduction() {
		if(isOverstocked(this) )
			return false;
		if(this.heldUp && this.heldUp.why == 'none') this.shortDays++; // taken off again below, if it works anyway
		// keep the upkeep reserve: never use up what the next payment needs
		for(let resource in this.produceCost) {
			if(this.stock(resource) < this.produceCost[resource] + this.upkeepOf(resource) )
				return false;
		}

		// -------- --------

		for(let resource in this.produceCost) {
			this.pay(resource, this.produceCost[resource]);
		}

		for(let resource in this.producedGoods) {
			let amountProduced = this.producedGoods[resource] + random(0, this.variance);
			amountProduced *= (0.95 + 0.1*this.efficiency) * this.productivity() * this.village.outputOf(this.type() );
			amountProduced *= seasonal(this, resource); // season affect, and the weather and other events, see events.js
			amountProduced += harvestExtra(this, resource);
			amountProduced *= luckOf(this.village, resource); // a disaster, see disasters.js
			this.get(resource, Math.round(amountProduced) );
		}
		throwOutExcess(this);
		this.lots++;
		this.lotsEver++;
		if(this.heldUp && this.heldUp.why == 'none') this.shortDays--;
		this.lastMade = ticks;
		return true;
	}
	// money it keeps for hard times, see Pop
	rainyDay() {
		return 0;
	}
	// how much of its normal output the firm manages, 0 to 1
	productivity() {
		return 1;
	}
	// after each trading round: set the price and decide whether to invest
	adjust() {
		for(let resource in this.sell)
			adjustPrice(this, resource);
		this.expanding = wantsToExpand(this);
		collectRent(this);
		if(hasMaster(this) )
			payMaster(this);
	}
	// Work doesn't keep (the author, 2026-12-20): labour a firm held as one market opened and hasn't used by the next is
	// lost. So nobody stores up cheap work for later, and a wage is paid for work that gets done.
	toMarket() {
		let lost = Math.max(0, Math.min(this.inventory.labor, this.laborHeld - this.laborUsed) );
		this.inventory.labor -= lost;
		this.laborHeld = this.inventory.labor;
		this.laborUsed = 0;
	}
	fromMarket() {} // see Pop
	// a trading round: spend money on what it needs (see buy.js)
	buy(purchaseCosts) {
		let steel = STEEL_SHOPS[this.type()];
		if(COAL_FURNACES[this.type()]) chooseFurnace(this);
		if(steel) takeUpSteel(this);
		if(this.harvest) chooseHarvest(this);
		if(this.master) buyWithMaster(this, purchaseCosts); // see masters.js
		else doBuy(this, purchaseCosts);
		if(steel) buySteel(this, purchaseCosts);
	}
	// how much of a product the firm is willing to sell right now
	forSale(resource) {
		return Math.max(this.inventory[resource] - this.reserve(resource), 0);
	}
	// stock kept aside for upkeep, and for the expansion it is saving up for
	reserve(resource) {
		let reserved = (this.upkeepOf(resource) + (this.wear && this.wear[resource] || 0) ) * UPKEEP_PAYMENTS_HELD;
		if(this.expanding)
			reserved += this.expandReady[resource] || 0;
		return reserved;
	}
	give(firm, resource, amount) {
		if(resource == 'labor') this.laborUsed += amount;
		firm.inventory[resource] += amount;
		this.inventory[resource] -= amount;
	}
	// how much it holds of a good, or of a need (counting every good that will do, see needs.js)
	stock(resource) {
		if(!isNeed(resource) ) return this.inventory[resource];
		let total = 0; // a plain loop: this is asked for very often
		for(let [good, worth] of waysToGet(resource) )
			total += this.inventory[good] * worth;
		return total;
	}
	has(resource, amount) {
		return this.stock(resource) >= amount;
	}
	hasAll(resources) {
		for(let resource in resources) {
			if(!this.has(resource, resources[resource]) ) {
				return false;
			}
		}
		return true;
	}
	// how much of a good, or of a need, one upkeep payment could take. A refinery's fuel can be paid in coal, so that much coal is kept too
	upkeepOf(resource) {
		return amountOf(this.upkeepCost, resource);
	}
	hasUpkeep() {
		return this.hasAll(this.upkeepCost);
	}
	// assumes it has enough
	pay(resource, amount) {
		if(resource == 'labor') this.laborUsed += amount;
		if(resource in this.mixes) amount -= this.payMix(resource, amount);
		for(let [good, worth] of waysToGet(resource) ) {
			let used = Math.min(Math.ceil(amount / worth), this.inventory[good]);
			this.inventory[good] -= used;
			amount -= used * worth;
			if(amount <= 0) return;
		}
	}
	// a need people like a mix of (MIXES in needs.js) is used up the way it was last bought. Returns how much of it that covered
	payMix(need, amount) {
		let covered = 0;
		for(let good in this.mixes[need]) {
			let worth = NEEDS[need][good], used = Math.min(Math.floor(amount * this.mixes[need][good] / worth + 1e-6), this.inventory[good]);
			this.inventory[good] -= used;
			covered += used * worth;
		}
		return covered;
	}
	payAll(resources) {
		// assumes they have enough. check with hasAll()
		for(let resource in resources) {
			this.pay(resource, resources[resource]);
		}
	}
	get(resource, amount) {
		this.inventory[resource] += amount;
	}
	type() {
		return this.typeName;
	}
	str() {
		return this.type() + '#' + this.firmNum;
	}
}

// make all the firms :)
let AIs = [];
let currentFirmNum = 0;

// firms of each type a village starts with: roughly the mix it settles at, so it opens without a famine.
// start(100) gives these numbers, other sizes scale them all
const START_MIX = {
	'farm': 35, 'mill': 10, 'baker': 22, 'forester': 9, 'mine': 7, 'refinery': 16, 'smith': 8, 'mint': 9,
	'ranch': 8, 'tailor': 7, 'tanner': 7, 'cobbler': 7, 'hunter': 4, 'fletcher': 3, 'brewer': 4, 'armorer': 5, 'bookmaker': 5,
	'collier': 4, 'coalmine': 4, 'steelsmith': 0, // nobles found one when enough shops would buy, see nobles.js
	'pop': 100
};
const startFirms = 100;
const UPKEEP_PERIOD = 14; // ticks between upkeep payments; each firm pays at its own upkeepInterval (0 to UPKEEP_PERIOD-1)

// Upkeep rises (the author, 2026-12-20): a firm's upkeep goes up to UPKEEP_RISE times its recipe, a little at a time from
// tick UPKEEP_RISE_FROM over UPKEEP_RISE_OVER ticks. Heavier upkeep makes a firm that sits idle pay for it, so a trade
// doesn't keep far more firms than it needs. Slowly, so the trades that make tools and lumber have time to make more:
// all at once it ruined every village, firms closing for want of tools weeks before more could be made.
// Households', the nobles' and the player's upkeep don't change. See notes/fallow-firms.md
// It was 3 until 2026-12-24: villages ran out of tools and lost nearly every firm at once. See notes/dying-towns.md
const UPKEEP_RISE = 2;
const UPKEEP_RISE_FROM = 300;
const UPKEEP_RISE_OVER = 600;
// Workshops also use up other goods, when they can get them (the author, 2026-12-24): it keeps them as busy as upkeep at 3 times did,
// without needing more tools. Going without never closes one, or a shortage of leather would do what a shortage of tools did.
// The trades that make food, tools and lumber are left out: made leaner like this, they had too few firms left in a bad year.
const WEAR = {
	tanner: {clothes: 2}, cobbler: {clothes: 1}, mint: {clothes: 1},
	tailor: {leather: 1}, armorer: {leather: 1}, bookmaker: {leather: 1}
};
const WEAR_MAX_PRICE = 1.5; // they buy it at up to this many times its usual price
const NO_UPKEEP_RISE = ['pop', 'noble', 'player'];
const upkeepRise = (tick)=> 1 + (UPKEEP_RISE - 1) * Math.min(1, Math.max(0, (tick - UPKEEP_RISE_FROM) / UPKEEP_RISE_OVER) );

// What goods cost at the start: roughly what they settle at in a normal village, so nobody has to find that out by trial
// and error in a famine. Only a starting point, prices go wherever the market takes them. If recipes change much,
// run the simulation for a few thousand ticks and update these
const STARTING_PRICES = {
	'wheat': 12.5, 'flour': 17.5, 'bread': 17.5, 'meat': 21.25, 'labor': 16.25,
	'lumber': 5, 'ore': 5, 'metal': 12.5, 'tools': 12.5,
	'wool': 12.5, 'skins': 37.5, 'leather': 46.25, 'clothes': 40, 'shoes': 81.25,
	'arrows': 4.375, 'armor': 700, 'books': 375, 'ale': 22.5, 'coal': 10, 'steel': 600
};

// numFirms is per village
function start(numFirms=startFirms, villageSetup=VILLAGE_SETUP) {
	for(let setup of villageSetup) {
		let village = new Village(setup);
		village.marketDay = villages.length % TRADE_INTERVAL; // a different day for each, as far as possible
		village.marketPrices = Object.assign({}, STARTING_PRICES);
		villages.push(village);
		for(let type in START_MIX) {
			let count = START_MIX[type] && Math.max(1, Math.round(START_MIX[type] * numFirms/100 / (CRAFT_TRADES.includes(type) ? CRAFT_SIZE : 1) ) );
			if(!count && !RECIPES[type]) RECIPES[type] = sampleOf(type); // none yet, but the nobles have to know what one needs
			for(let i=0; i<count; i++) {
				let firm = newFirm(type, village);
				if(!firm) break; // the village has no room for more
				for(let resource in village.gifts[type])
					firm.get(resource, village.gifts[type][resource]);
				for(let resource in firm.producedGoods) { // not a household's grain
					if(resource == 'money') continue; // the mint
					firm.sell[resource] = STARTING_PRICES[resource];
					// and a normal stock to sell: it's winter, when little grows, so empty shelves would mean a famine
					firm.get(resource, Math.round(TARGET_STOCK_LOTS * expectedOutput(firm, resource) ) );
				}
			}
		}
		for(let firm of village.firms() ) // some families are nearly ready to grow, so the children don't all come at once
			if(firm.type() == 'pop') firm.familyPoints = random(0, FAMILY_POINTS);
		// what nobody here makes has no price until someone sells it here, so nobody has to guess one
		for(let good in village.marketPrices)
			if(!village.firms().some(firm => good in firm.sell) )
				delete village.marketPrices[good];
		village.foodPrice = null;
		for(let firm of village.firms() )
			if(hasMaster(firm) )
				findMaster(firm);
		for(let i = 0; i < village.houses; i++) {
			let noble = newFirm('noble', village);
			noble.inventory.money /= village.houses; // the village's nobility starts as rich as one noble did
			village.nobles.push(noble);
		}
	}
	startHamlets();
}

// returns the new firm, or undefined if the village has no room for more of that type
function newFirm(firmType, village, sellPrice=10) {
	if(village.isAtCap(firmType) )
		return undefined;

	// read the index before the constructor bumps currentFirmNum, so AIs[i].firmNum == i
	let idx = currentFirmNum;
	AIs[idx] = makeFirm(firmType, sellPrice);
	AIs[idx].village = village;
	Object.assign(AIs[idx], village.recipes[firmType]); // a trade that works another way here, see villages.js
	if(!RECIPES[firmType]) // one of each, to read what the trade needs and makes, see nobles.js
		RECIPES[firmType] = CRAFT_TRADES.includes(firmType) ? sampleOf(firmType) : AIs[idx];
	if(CRAFT_TRADES.includes(firmType) ) makeBigger(AIs[idx], CRAFT_SIZE);
	village.counts[firmType] = village.count(firmType) + 1;
	village.firmList.push(AIs[idx]);
	return AIs[idx];
}

// a firm of this type that's only there to read its recipe
function sampleOf(firmType) {
	let num = currentFirmNum, sample = makeFirm(firmType, 10);
	currentFirmNum = num;
	return sample;
}

// Most trades are only a recipe: their class has a constructor and nothing else. Those are all made as plain Firms, with their trade's recipe
// and the same behavior. The browser is much faster at reading one kind of object than twenty, and it saves a quarter of all the
// simulation's work. A trade that gets a method of its own is made as its own class again
function makeFirm(firmType, sellPrice) {
	let Trade = FIRM_CLASSES[firmType], onlyRecipe = Object.getOwnPropertyNames(Trade.prototype).length == 1; // just 'constructor'
	let firm = Reflect.construct(Trade, [sellPrice], onlyRecipe ? Firm : Trade);
	firm.typeName = firmType;
	return firm;
}

//  tick stuff
let ticks = 0;
let travelers = []; // players, see player.js
const TRADE_INTERVAL = 3;

const RECIPES = {}; // firm type -> a firm of that type

// A firm that closes leaves what it has, money and goods, to its parent if that's still open, or else to the village's noble.
// Only when one closes, so it costs next to nothing
function liquidate(firm) {
	let nobles = firm.village.nobles;
	let heir = firm.parent && !firm.parent.bankrupt ? firm.parent : nobles[firm.firmNum % nobles.length];
	firm.parent = null; // so a closed firm doesn't keep its parents in memory
	if(!heir) return;
	for(let resource in firm.inventory)
		if(firm.inventory[resource] > 0)
			heir.inventory[resource] += firm.inventory[resource];
}

// advance the simulation by one tick (no display)
function step() {
	for(let i=0; i<AIs.length; i++) {
		if(AIs[i])
			AIs[i].tick();
	}

	for(let i=0; i<AIs.length; i++) {
		if(AIs[i] && AIs[i].bankrupt) {
			print('removed bankrupt ' + AIs[i].str() + ', ' + numBankrupt + ' bankrupt firms so far');
			AIs[i].village.counts[AIs[i].type()]--;
			liquidate(AIs[i]);
			let list = AIs[i].village.firmList;
			list.splice(list.indexOf(AIs[i]), 1);
			AIs[i] = undefined;
		}
	}

	for(let village of villages) {
		for(let holding of village.holdings)
			holding.tick();
		if(village.ticksToMarket() > 0) continue;
		for(let firm of village.firms() )
			firm.toMarket();
		for(let holding of village.holdings)
			holding.toMarket();
		typeof holdMarket == 'function' ? holdMarket(village) : doTrades(village); // the same, and what the player changed (mark.js), which most headless tools don't load
		for(let firm of village.firms() ) {
			firm.fromMarket();
			firm.adjust();
		}
		for(let visitor of village.visitors)
			visitor.afterMarket();
		for(let holding of village.holdings)
			holding.afterMarket();
	}
	ticks++;
	for(let traveler of travelers)
		traveler.tick();
	if(typeof lookForMeetings == 'function') lookForMeetings(); // players who are in the same place (meetings.js), which the page doesn't load yet
	//updates the current season
	if(ticks % SEASON_LENGTH == 0) {
		changeSeason();
	}
	updateDisasters();
	updateEvents();
	updateParties();
}

function liveFirms() {
	return AIs.filter(AI => AI!=undefined);
}

// Random numbers
// All randomness goes through rng() so a run can be repeated exactly with seedRandom(seed).
let rng = Math.random;

// mulberry32: small, fast, seedable PRNG
function seedRandom(seed) {
	let a = seed >>> 0;
	rng = ()=> {
		a = (a + 0x6D2B79F5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// Utility
function random(min, max) {
	return Math.floor(rng() * (max - min + 1) ) + min;
}

// https://stackoverflow.com/questions/6274339/how-can-i-shuffle-an-array
function shuffle(a) {
	let j, x, i;
	for(i = a.length - 1; i > 0; i--) {
		j = Math.floor(rng() * (i + 1) );
		x = a[i];
		a[i] = a[j];
		a[j] = x;
	}
	return a;
}

// https://stackoverflow.com/questions/25582882/javascript-math-random-normal-distribution-gaussian-bell-curve
function normal() {
	let u = 0, v = 0;
	while(u === 0) u = rng(); // converting [0,1) to (0,1)
	while(v === 0) v = rng();
	return Math.sqrt(-2.0 * Math.log( u ) ) * Math.cos( 2.0 * Math.PI * v);
}
function normal01() {
	let tmp = 0.33*normal()+0.5;
	return tmp < 0 ? 0 : tmp > 1 ? 1 : tmp;
}

let verbose = true; // tools/sim.js turns this off
function print(str) {
	if(verbose)
		console.log('Tick:', ticks, '-', str);
}

function subtractAllFrom(resourceName, resources) {
	// note: returns a copy
	// note: if resourceName isn't in resources, no worries, just returns copy of resources
	let rtn = {};
	for(let resource in resources) {
		if(resource==resourceName) {
			rtn[resource] = 0;
		}
		else {
			rtn[resource] = resources[resource];
		}
	}
	return rtn;
}
