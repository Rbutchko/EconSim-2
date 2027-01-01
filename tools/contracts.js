// A prototype of labour contracts, tried in the simulation only: nothing in js/ changes.
//   node tools/contracts.js [seeds]      (default 6; each seed runs eight worlds: as it is, labour that perishes, and that with
//                                         contracts, with and without the rule that an employer holds the term's wages;
//                                         each with and without two bad harvests in Riverside, the summers of years 3 and 4)
//
// Labour that perishes (the author, 2026-12-20): work doesn't last beyond the next market. As in life, a household works
// when it's hired, not ahead of time:
// - At each market it offers the work it's able to do before the next one: a run a tick, as far as its food goes.
// - It spends food only on the work someone hired (or that it owes under contract). A day nobody hired is lost: no wage,
//   but no bread spent on it either.
// - Hired for everything it offered, it asks more next time; with work unhired, it asks less, by the share unhired.
// - A firm hires only the labour it will use before the market after next. Labour it still holds then is lost.
//
// The idea (the author, 2026-12-19): every price is locked to wheat, because all labour is sold by the day and a household
// won't sell below the food the work took. Prices should be influenced by wheat, not locked to it. A day sale is the
// shortest contract; this adds longer ones, about a season long, for mines, refineries and the artisans (tailors, cobblers,
// bookmakers, armorers). Not farms: their need for hands swings with the harvest.
//
// Everything a contract needs comes from records kept by season, each a running total that fades slowly from year to year:
// - What a unit of day work really earned in a season: the wages paid over the work offered, unsold work included. For the
//   village, and for each household.
// - What a household usually sells on a market day in a season.
// - What an employer uses on a market day in a season. Its slowest season is its base load, the part worth contracting.
//
// The rules:
// - An employer under its base load asks a few households. The wage is what day work really earned in the village in the
//   same season last year (the season the term mostly falls in). The amount is what that household usually sells by the day.
// - A household signs if the wage beats what its own day work earned in that season.
// - An employer signs only if it holds the wages of all its contracts for the rest of their terms (not in the 'free' worlds).
// - A deal is a deal. The household works enough to keep its word, whatever food costs, and hands over the amount each
//   market day. The employer pays, whatever it needs. Labour in hand is a sunk cost: an employer holding it buys the other
//   inputs as if the labour were free. Its prices still count the wage.
// - An employer that can't pay closes. A household that can't deliver (it couldn't afford the food to work) loses its
//   contract. Otherwise a contract runs its term, 60 to 90 ticks from whenever it was made, so renewals are spread out.

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');

const TRADES = ['mine', 'refinery', 'tailor', 'cobbler', 'bookmaker', 'armorer'];
const TERM = [60, 90];      // ticks, at random in between
const ASK = 5;              // households an employer asks when it wants another
const FADE = 0.97;          // each market day, a season's record keeps this much of what it had: last year's counts about half

const BLIGHTS = [750, 1050];        // ticks of the two bad harvests
const END = 585 + (+process.env.YEARS || 3) * 300; // three years after the player arrives, or YEARS
const GOODS = ['labor', 'wheat', 'bread', 'lumber', 'ore', 'metal', 'tools', 'clothes', 'shoes', 'books', 'armor'];
// pick with VARIANTS=none,plots,... (steady: + steady production, contracts: + contracts, steadyContracts: + both)
const VARIANTS = (process.env.VARIANTS || 'none,plots,rent,rentContracts').split(',');
const NAMES = {none: 'as it is', perish: 'labour perishes', plots: 'perishes + plots', steady: 'perishes + plots + steady',
	contracts: 'perishes + plots + contracts', steadyContracts: 'perishes + plots + steady + contracts',
	rent: 'perishes + plots + rent', rentContracts: 'perishes + plots + rent + contracts',
	upkeep2: 'perishes + plots + upkeep x2', upkeep3: 'perishes + plots + upkeep x3', upkeep5: 'perishes + plots + upkeep x5',
	upkeep3Contracts: 'perishes + plots + upkeep x3 + contracts',
};

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n');
	return vm.runInThisContext('(function(console){"use strict";' + code + '\nreturn c=>eval(c)})')({log(){}, error(){}});
}

// replaces a function of the loaded game by wrap(original)
const patch = (r, name, wrap)=> r('(w)=> { const f = ' + name + '; ' + name + ' = w(f); }')(wrap);

// a record by season: running totals that fade a little each time the season comes round again
const record = ()=> [0, 1, 2, 3].map( ()=> ({value: 0, work: 0, sold: 0, days: 0}) );
function note(rec, season, value, work, sold) {
	let s = rec[season];
	s.value = FADE * s.value + value; s.work = FADE * s.work + work; s.sold = FADE * s.sold + sold; s.days = FADE * s.days + 1;
}
const rateOf = (rec, season)=> rec[season].work > 0 ? rec[season].value / rec[season].work : null; // what a unit of work earned

function addContracts(r, holdWages) {
	const out = r.contracts = {made: [], unpaid: 0, broken: 0};
	const random = r('random'), SEASON = r('SEASON_LENGTH'), YEAR = r('YEAR_LENGTH'), MARKET = r('TRADE_INTERVAL');
	const now = ()=> r('ticks'), seasonAt = (tick)=> Math.floor(tick / SEASON) % 4;
	const live = (firm)=> firm.contracts = (firm.contracts || []).filter(c => !c.over);
	const end = (c)=> { c.over = true; c.pop.contract = null; };
	const owed = (firm)=> live(firm).reduce( (t, c)=> t + c.amount * c.wage * Math.max(0, c.until - now() ) / MARKET, 0);
	const baseLoad = (firm)=> Math.min(...firm.uses.map(s => s.days > 0 ? s.work / s.days : 0) );

	const Firm = r('Firm'), pay = Firm.prototype.pay;
	Firm.prototype.pay = function(resource, amount) {
		if(resource == 'labor') this.laborUsed = (this.laborUsed || 0) + amount;
		return pay.call(this, resource, amount);
	};

	function beforeMarket(village) {
		const season = seasonAt(now() );
		for(let firm of village.firms() ) {
			if(!TRADES.includes(firm.type() ) ) continue;
			firm.uses = firm.uses || record();
			note(firm.uses, season, 0, firm.laborUsed || 0, 0);
			firm.laborUsed = 0;

			// pay for this market day's work
			for(let c of live(firm) ) {
				let pop = c.pop;
				if(pop.bankrupt || pop.isSoldier || now() >= c.until) { end(c); continue; }
				if(!pop.has('labor', c.amount) ) { end(c); out.broken++; continue; } // it couldn't keep its word
				let cost = r('roundMoney')(c.amount * c.wage);
				if(!firm.has('money', cost) ) { firm.bankrupt = true; r('numBankrupt++'); out.unpaid++; break; }
				pop.give(firm, 'labor', c.amount);
				firm.give(pop, 'money', cost);
				pop.earned += cost; // Pop.adjust counts day sales; this adds the contract's pay
			}
			if(firm.bankrupt) { live(firm).forEach(end); continue; }

			// take on another household?
			if(now() < YEAR) continue; // a year of records first
			let held = live(firm).reduce( (t, c)=> t + c.amount, 0), want = baseLoad(firm) - held;
			if(want <= 0) continue;
			let until = now() + random(TERM[0], TERM[1]), termSeason = seasonAt( (now() + until) / 2);
			let wage = rateOf(village.labourRecord, termSeason), firms = village.firms();
			if(!wage) continue;
			for(let k = 0; k < ASK; k++) {
				let pop = firms[random(0, firms.length - 1)];
				if(pop.type() != 'pop' || pop.bankrupt || pop.isSoldier || pop.workshop || pop.contract || !pop.dayWork) continue;
				let own = rateOf(pop.dayWork, termSeason), s = pop.dayWork[termSeason];
				let amount = Math.min(want, Math.round(s.days > 0 ? s.sold / s.days : 0) );
				if(amount <= 0 || own === null || wage <= own) continue; // it does better by the day
				if(holdWages && firm.inventory.money < owed(firm) + amount * wage * (until - now() ) / MARKET) break; // can't promise it
				let c = pop.contract = {firm, pop, wage, amount, until};
				firm.contracts.push(c);
				out.made.push({wage, amount});
				break;
			}
		}
	}
	function afterMarket(village) {
		const season = seasonAt(now() );
		village.labourRecord = village.labourRecord || record();
		let traded = village.roundTrades.labor, offered = village.ledger.labor ? village.ledger.labor.offered : 0;
		note(village.labourRecord, season, traded ? traded.cost : 0, offered, traded ? traded.amount : 0);
		for(let pop of village.firms() ) {
			if(pop.type() != 'pop' || !(pop.offered.labor > 0) ) continue;
			pop.dayWork = pop.dayWork || record();
			let sold = pop.sold.labor || 0;
			note(pop.dayWork, season, sold * pop.sell.labor, pop.offered.labor, sold);
		}
	}
	patch(r, 'doTrades', doTrades => (village)=> { beforeMarket(village); doTrades(village); afterMarket(village); });

	// an employer's costs: the share under contract at the contract wage (what its prices go by)
	patch(r, 'quoteLot', quoteLot => (firm, purchaseCosts)=> {
		let cost = quoteLot(firm, purchaseCosts), cs = firm.contracts && live(firm), labor = firm.produceCost.labor;
		firm.laborPart = 0;
		if(cost === null || !labor) return cost;
		let market = r('quote')(purchaseCosts, 'labor', labor);
		if(market === null) return cost;
		firm.laborPart = market;
		if(!cs || !cs.length) return cost;
		let held = cs.reduce( (t, c)=> t + c.amount, 0), wage = cs.reduce( (t, c)=> t + c.amount * c.wage, 0) / held;
		let share = Math.min(1, held / Math.max(held, (firm.laborUsedPerDay || held) ) );
		firm.laborPart = labor * (share * wage + (1 - share) * market / labor);
		return cost + firm.laborPart - market;
	});
	// a deal is a deal: a household works enough to keep its word; an employer holding labour counts it as free
	patch(r, 'isProfitable', isProfitable => (firm, lotCost, margin)=> {
		if(firm.contract && firm.stock('labor') < firm.contract.amount) return true;
		if(firm.contracts && live(firm).length && lotCost !== null && firm.stock('labor') >= firm.produceCost.labor)
			return isProfitable(firm, lotCost - (firm.laborPart || 0), margin);
		return isProfitable(firm, lotCost, margin);
	});
	// how much labour an employer uses on a market day, for the share above
	patch(r, 'doTrades', doTrades => (village)=> {
		doTrades(village);
		for(let firm of village.firms() ) if(firm.uses) {
			let s = firm.uses, days = s.reduce( (t, x)=> t + x.days, 0);
			firm.laborUsedPerDay = days > 0 ? s.reduce( (t, x)=> t + x.work, 0) / days : 0;
		}
	});
}

// Household plots (the author, 2026-12-20): time nobody hired goes into the household's own strip of land. A household that
// spent all its time there would grow half of what it eats (GARDEN), in wheat, so it can never live on its strip alone; and
// its share of that is the share of its time nobody hired. The strip grows with the seasons and a blight hits it too, and
// tending it costs time, not extra bread. The household sells the grain at the village's wheat price.
const GARDEN = 0.5;
function addPerishing(r, plots=false) {
	const MARKET = r('TRADE_INTERVAL'), Firm = r('Firm'), Pop = r('Pop'), expectedOutput = r('expectedOutput');
	r.lost = 0; r.done = 0; r.unhired = 0;
	// labour that left a firm since the last market: used, or handed on
	const {pay, give} = Firm.prototype;
	Firm.prototype.pay = function(resource, amount) { if(resource == 'labor') this.labourOut = (this.labourOut || 0) + amount; return pay.call(this, resource, amount); };
	Firm.prototype.give = function(other, resource, amount) { if(resource == 'labor') this.labourOut = (this.labourOut || 0) + amount; return give.call(this, other, resource, amount); };
	// households don't work ahead: they work when hired (below)
	Pop.prototype.doProduction = ()=> false;
	const seasonal = r('(g)=> SEASONS[currentSeason][g]');
	// what a strip grows between markets with all the household's time: half of what it eats in that time, in wheat
	const UPKEEP = r('UPKEEP_PERIOD'), mill = r('RECIPES').mill, baker = r('RECIPES').baker, luckOf = r('(v, g)=> luckOf(v, g)');
	const wheatPerBread = mill.produceCost.wheat / mill.producedGoods.flour * baker.produceCost.flour / baker.producedGoods.bread; // 4 wheat make 3 bread
	const garden = (pop)=> GARDEN * pop.upkeepCost.food * MARKET / UPKEEP * wheatPerBread * seasonal('wheat') * luckOf(pop.village, 'wheat');
	r.grown = 0;
	const working = (pop)=> pop.type() == 'pop' && !pop.bankrupt && !pop.isSoldier && !pop.workshop;

	patch(r, 'doTrades', doTrades => (village)=> {
		for(let firm of village.firms() ) {
			if(firm.type() == 'pop') continue;
			// what a firm had at the last market and hasn't used since is lost now
			let lost = Math.min(firm.inventory.labor || 0, Math.max(0, (firm.labourThen || 0) - (firm.labourOut || 0) ) );
			if(lost > 0) { firm.inventory.labor -= lost; r.lost += lost; }
			firm.labourThen = firm.inventory.labor || 0;
			firm.labourOut = 0;
		}
		// a household offers what it's able to do before the next market: a run a tick, as far as its food goes
		for(let pop of village.firms() ) {
			if(pop.type() != 'pop') continue;
			if(plots) pop.sell.wheat = village.priceOf('wheat'); // its grain goes at the going price
			pop.inventory.labor = pop.able = 0;
			if(!working(pop) ) continue;
			let food = pop.produceCost.food, spare = pop.stock('food') - pop.reserve('food');
			let runs = Math.max(0, Math.min(MARKET, Math.floor(spare / food) ) );
			pop.inventory.labor = pop.able = Math.round(runs * expectedOutput(pop, 'labor') );
		}
		doTrades(village);
		// and spends food only on the work it was hired for (or owed under contract); a day nobody hired is just lost
		for(let pop of village.firms() ) {
			if(plots && working(pop) ) { // the time nobody hired, on its strip
				let all = MARKET * expectedOutput(pop, 'labor'), free = all - (pop.able - pop.inventory.labor);
				pop.grain = (pop.grain || 0) + garden(pop) * free / all;
				let whole = Math.floor(pop.grain);
				if(whole > 0) { pop.get('wheat', whole); r.grown += whole; pop.grain -= whole; }
			}
			if(!pop.able) continue;
			let done = pop.able - pop.inventory.labor, idle = pop.inventory.labor, foodPerWork = pop.produceCost.food / expectedOutput(pop, 'labor');
			pop.pay('food', done * foodPerWork);
			pop.earned -= done * foodPerWork * village.priceOf('food');
			if(plots) pop.earned += (pop.sold.wheat || 0) * pop.sell.wheat;
			r.done += done; r.unhired += idle;
			pop.inventory.labor = 0;
		}
	});
	// a household hired for everything it offered asks more next time; one with work unhired asks less, by the share unhired
	patch(r, 'adjustPrice', adjustPrice => (firm, resource)=> {
		if(firm.type() == 'pop' && resource == 'wheat') return; // it takes the going price
		if(resource != 'labor' || firm.type() != 'pop') return adjustPrice(firm, resource);
		let offered = firm.offered.labor || 0, sold = firm.sold.labor || 0, change = 0;
		if(offered > 0)
			change = sold >= offered ? r('MAX_PRICE_RISE') : -r('MAX_PRICE_CUT') * (offered - sold) / offered;
		let lowest = r('costPrice')(firm, 'labor');
		if(offered > sold && r('isBroke')(firm) ) { change = -r('MAX_PRICE_CUT'); lowest = 0; }
		firm.sell.labor = Math.max(r('MIN_PRICE'), lowest, firm.sell.labor * (1 + change) );
	});
	if(plots) {
		// a household's grain isn't part of what its work earns: what a run of work brings is just its wage
		patch(r, 'lotRevenue', lotRevenue => (firm)=> firm.type() == 'pop' ? expectedOutput(firm, 'labor') * firm.sell.labor : lotRevenue(firm) );
	}
	// a firm hires only the labour it will use before the market after next
	patch(r, 'buyResources', buyResources => (firm, purchaseCosts, resources)=> {
		if(resources.labor !== undefined && firm.produceCost.labor && !firm.expanding)
			resources = Object.assign({}, resources, {labor: Math.min(resources.labor, firm.reserve('labor') + Math.ceil(2 * MARKET * (r.pace ? r.pace(firm) : 1) * firm.produceCost.labor) )});
		return buyResources(firm, purchaseCosts, resources);
	});
}

// Steady production (the author, 2026-12-20): a firm works every tick at the pace its goods sell, the way a workshop does,
// instead of making whole lots at full speed until its stock is full and then nothing. Working at a fraction of a lot a
// tick, it uses that fraction of a lot's inputs, and makes that fraction of a lot's output, a little less the smaller it
// works: small is less efficient (SCALE). Fractions of a unit, in and out, are carried over to the next tick.
//     pace = usual sales x usual stock / stock now      (at most a lot a tick; a lot a tick with no stock)
//     output = pace x a lot's output x pace^SCALE       (half pace: 93% as efficient; a tenth: 79%)
// Farms work with the seasons, and households and the mint as before.
const SCALE = +(process.env.SCALE || 0.1);
function addSteady(r) {
	const MARKET = r('TRADE_INTERVAL'), Firm = r('Firm'), TARGET = r('TARGET_STOCK_LOTS'), random = r('random');
	const fullOutput = r('expectedOutput'); // a whole lot's, before the patch below
	const paced = (firm)=> !['pop', 'farm', 'mint', 'noble'].includes(firm.type() );
	const main = (firm)=> Object.keys(firm.producedGoods)[0];
	r.pace = (firm)=> {
		if(!paced(firm) ) return 1;
		let good = main(firm), stock = firm.inventory[good] / fullOutput(firm, good);
		if(stock < 1 || firm.usualSales === undefined) return 1;
		return Math.min(1, firm.usualSales * TARGET / stock);
	};
	const efficiency = (pace)=> Math.pow(pace, SCALE);
	// the game's own, looked up once (each through its live name, so later patches still count)
	const [isOverstocked, luckOf, throwOutExcess, seasonal] = r('[(f)=> isOverstocked(f), (v, g)=> luckOf(v, g), (f)=> throwOutExcess(f), (g)=> SEASONS[currentSeason][g]]');
	// what a lot's inputs make at the pace it works: its prices go by this
	patch(r, 'expectedOutput', expectedOutput => (firm, resource)=> expectedOutput(firm, resource) * (paced(firm) ? efficiency(Math.max(r.pace(firm), 0.01) ) : 1) );

	const produce = Firm.prototype.doProduction;
	Firm.prototype.doProduction = function() {
		if(!paced(this) ) return produce.call(this);
		if(isOverstocked(this) ) return false;
		let pace = r.pace(this);
		if(pace <= 0) return false;
		this.owing = this.owing || {};
		for(let resource in this.produceCost) {
			let owing = (this.owing[resource] || 0) + pace * this.produceCost[resource];
			if(this.stock(resource) < Math.ceil(owing) + (this.upkeepCost[resource] || 0) ) return false;
		}
		for(let resource in this.produceCost) { // whole units, the fraction carried over
			let owing = (this.owing[resource] || 0) + pace * this.produceCost[resource], whole = Math.floor(owing);
			if(whole > 0) this.pay(resource, whole);
			this.owing[resource] = owing - whole;
		}
		this.made = this.made || {};
		for(let resource in this.producedGoods) {
			let amount = this.producedGoods[resource] + random(0, this.variance);
			amount *= (0.95 + 0.1*this.efficiency) * this.productivity() * this.village.outputOf(this.type() ) * seasonal(resource);
			amount *= luckOf(this.village, resource) * pace * efficiency(pace);
			let made = (this.made[resource] || 0) + amount, whole = Math.floor(made);
			if(whole > 0) this.get(resource, whole);
			this.made[resource] = made - whole;
		}
		throwOutExcess(this);
		return true;
	};
	patch(r, 'doTrades', doTrades => (village)=> {
		doTrades(village);
		for(let firm of village.firms() ) if(paced(firm) ) {
			let good = main(firm), sold = (firm.sold[good] || 0) / fullOutput(firm, good) / MARKET; // lots a tick
			firm.usualSales = firm.usualSales === undefined ? sold : firm.usualSales + 0.1 * (sold - firm.usualSales);
		}
	});
}

// Shop rent (2026-12-20): staying open costs something real, the way a workshop paid rent whether it worked or not. With
// each upkeep payment a firm pays the noble house whose land it's on RENT of what a lot's inputs last cost it. One that
// can't pay closes. A firm with a 10% margin then has to work about a fifth of the time to keep its doors open, so the
// idlest close and their trade goes to the others. Households, nobles and the mint don't pay it.
const RENT = +(process.env.RENT || 0.25);
function addRent(r) {
	const Firm = r('Firm'), roundMoney = r('roundMoney'), payUpkeep = Firm.prototype.payUpkeep;
	r.rentClosed = 0;
	Firm.prototype.payUpkeep = function() {
		payUpkeep.call(this);
		if(this.bankrupt || ['pop', 'noble', 'mint'].includes(this.type() ) || !(this.lastLotCost > 0) ) return;
		let rent = roundMoney(RENT * this.lastLotCost), houses = this.village.nobles;
		if(!this.has('money', rent) ) { this.bankrupt = true; r('numBankrupt++'); r.rentClosed++; return; }
		this.inventory.money = roundMoney(this.inventory.money - rent);
		if(houses.length) { let house = houses[this.firmNum % houses.length]; house.inventory.money = roundMoney(house.inventory.money + rent); }
	};
}

// Heavier upkeep (the author, 2026-12-20): staying open costs more of the goods each firm already pays in upkeep (tools,
// lumber), UPKEEP_X times as much (the variant upkeep3 is three times). A firm that does little business can't keep paying, and closes. The question: do the
// firms that are left get busier, or does everything just get more fragile? Households and nobles keep their upkeep.
function addUpkeep(r, UPKEEP_X) {
	const heavier = (firm)=> {
		if(firm && !['pop', 'noble'].includes(firm.type() ) )
			for(let resource in firm.upkeepCost) firm.upkeepCost[resource] *= UPKEEP_X;
		return firm;
	};
	for(let village of r('villages') ) village.firms().forEach(heavier); // the firms already open
	patch(r, 'newFirm', newFirm => (...args)=> heavier(newFirm(...args) ) );
}

// one world: {seed, variant, blight}
function run(job) {
	const r = load();
	r('verbose=false;seedRandom(' + job.seed + ');start(undefined,THREE_VILLAGES);');
	if(/ontracts/.test(job.variant) ) addContracts(r, true);
	let heavier = /^upkeep(\d+)/.exec(job.variant);
	if(heavier) addUpkeep(r, +heavier[1]);
	if(job.variant == 'rent' || job.variant == 'rentContracts') addRent(r);
	if(job.variant != 'none') addPerishing(r, job.variant != 'perish'); // after the contracts, so labour perishes before they're paid
	if(job.variant == 'steady' || job.variant == 'steadyContracts') addSteady(r);
	// how often employers have no work: market days on which a firm (not a household or farm) used no labour
	const Firm = r('Firm'), pay0 = Firm.prototype.pay, idle = {days: 0, none: 0};
	Firm.prototype.pay = function(resource, amount) { if(resource == 'labor') this.worked = true; return pay0.call(this, resource, amount); };
	const step = r('step'), V = r('villages'), T = ()=> r('ticks'), SEASON = r('SEASON_LENGTH');
	const at = {}, settling = {}, byTrade = {};
	while(T() < 585) {
		step();
		if(T() == 300 || T() == 585) for(let v of V) if(v.labourRecord) (settling[v.name] = settling[v.name] || []).push(v.labourRecord.map( (s, i)=> rateOf(v.labourRecord, i) ));
	}
	const started = Date.now(), closures = r('numBankrupt');
	for(let v of V) at[v.name] = {households: v.count('pop'), seasons: []};
	while(T() < END) {
		if(job.blight && BLIGHTS.includes(T() ) ) r('startDisaster(villages.find(v => v.name == "Riverside"), "blight", 0)');
		let market = V.map(v => v.ticksToMarket() == 0);
		step();
		V.forEach( (v, i)=> { if(market[i]) for(let f of v.firms() ) if(f.produceCost.labor && !['pop', 'farm', 'noble'].includes(f.type() ) ) {
			idle.days++; if(!f.worked) idle.none++;
			if(T() > END - 300) { let t = byTrade[f.type()] = byTrade[f.type()] || {days: 0, none: 0}; t.days++; if(!f.worked) t.none++; } // the final year, trade by trade
			f.worked = false;
		} });
		V.forEach( (v, i)=> {
			if(!market[i]) return;
			let s = Math.floor( (T() - 1) / SEASON), seasons = at[v.name].seasons;
			if(!seasons.length || seasons[seasons.length - 1].s != s) seasons.push({s, sum: {}, n: {}});
			let row = seasons[seasons.length - 1];
			for(let g of GOODS) {
				let p = v.marketPrices[g];
				if(p > 0) { row.sum[g] = (row.sum[g] || 0) + Math.log(p); row.n[g] = (row.n[g] || 0) + 1; }
			}
		});
	}
	const out = {job, seconds: (Date.now() - started) / 1000, closures: r('numBankrupt') - closures, villages: {}, idle: idle.none / idle.days, byTrade, firms: {}, rentClosed: r.rentClosed || 0, grown: (r.grown || 0) / ( (END - 585) / 300), lostShare: r.done ? r.unhired / (r.done + r.unhired) : 0};
	for(let v of V) for(let f of v.firms() ) out.firms[f.type()] = (out.firms[f.type()] || 0) + 1; // open at the end, all villages
	for(let v of V) {
		// a season's average log price, for every whole season
		let seasons = at[v.name].seasons.slice(1, -1).map(row => { let p = {}; for(let g in row.sum) p[g] = row.sum[g] / row.n[g]; return p; });
		let rates = v.labourRecord ? v.labourRecord.map( (s, i)=> rateOf(v.labourRecord, i) ) : null;
		let soldShare = v.labourRecord ? v.labourRecord.map(s => s.work > 0 ? s.sold / s.work : null) : null;
		out.villages[v.name] = {growth: v.count('pop') / at[v.name].households, seasons, rates, soldShare, settling: (settling[v.name] || []).concat(rates ? [rates] : [])};
	}
	if(r.contracts) {
		let c = r.contracts, held = 0, base = 0;
		for(let v of V) for(let f of v.firms() ) if(f.uses) {
			held += (f.contracts || []).filter(x => !x.over).reduce( (t, x)=> t + x.amount, 0);
			base += f.laborUsedPerDay || 0;
		}
		let mean = xs => xs.length ? xs.reduce( (a, b)=> a + b, 0) / xs.length : 0;
		out.contracts = {made: c.made.length, unpaid: c.unpaid, broken: c.broken, share: held / base,
			wage: mean(c.made.map(x => x.wage) ), amount: mean(c.made.map(x => x.amount) )};
	}
	return out;
}

if(require.main !== module) { module.exports = {load, addContracts, addPerishing, addSteady, addRent, addUpkeep}; return; }
if(serveWorker(run) ) return;

const seeds = +(process.argv[2] || 6), jobs = [];
for(let seed = 1; seed <= seeds; seed++) for(let variant of VARIANTS) for(let blight of [false, true]) jobs.push({seed, variant, blight});
inParallel(__filename, jobs, done => process.stderr.write(done + '/' + jobs.length + '\r') ).then(results => {
	if(process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, 'contracts-results.json'), JSON.stringify(results) );
	const mean = xs => xs.reduce( (a, b)=> a + b, 0) / xs.length;
	const se = xs => { let m = mean(xs); return Math.sqrt(xs.reduce( (t, x)=> t + (x - m) ** 2, 0) / Math.max(1, xs.length - 1) / xs.length); };
	const of = (variant, blight)=> results.filter(x => x.job.variant == variant && (blight === undefined || x.job.blight == blight) );
	const names = Object.keys(results[0].villages);

	// lock: across seasons, how far a price moves when wheat moves (the slope of its log on wheat's): 1 = all the way, 0 = not at all
	const slope = (worlds, name, g)=> {
		let xs = [], ys = [];
		for(let w of worlds) {
			let rows = w.villages[name].seasons.filter(p => p.wheat !== undefined && p[g] !== undefined);
			let mx = mean(rows.map(p => p.wheat) ), my = mean(rows.map(p => p[g]) ); // within each world
			for(let p of rows) { xs.push(p.wheat - mx); ys.push(p[g] - my); }
		}
		return xs.reduce( (t, x, i)=> t + x * ys[i], 0) / xs.reduce( (t, x)=> t + x * x, 0);
	};
	console.log('\nLock: across seasons, how far each price moves when wheat moves (1 = all the way, 0 = not at all).');
	console.log('All worlds, with and without the bad harvests. Each cell: ' + VARIANTS.map(v => NAMES[v]).join(' / ') + '.\n');
	console.log('good'.padEnd(9) + names.map(n => n.padStart(28) ).join('') );
	for(let g of GOODS.filter(g => g != 'wheat') )
		console.log(g.padEnd(9) + names.map(n => VARIANTS.map(v => slope(of(v), n, g).toFixed(2) ).join(' / ').padStart(28) ).join('') );

	console.log('\n' + 'world'.padEnd(52) + 'seconds  closures  work unhired  employers idle  growth: ' + names.join(' / ') );
	for(let variant of VARIANTS) for(let blight of [false, true]) {
		let rs = of(variant, blight);
		console.log( (NAMES[variant] + (blight ? ', bad harvests' : '') ).padEnd(52) +
			mean(rs.map(x => x.seconds) ).toFixed(0).padStart(7) + mean(rs.map(x => x.closures) ).toFixed(0).padStart(10) + (Math.round(100 * mean(rs.map(x => x.lostShare) ) ) + '%').padStart(13) + (Math.round(100 * mean(rs.map(x => x.idle) ) ) + '%').padStart(16) + '  ' +
			names.map(n => { let g = rs.map(x => x.villages[n].growth); return mean(g).toFixed(2) + '±' + se(g).toFixed(2); }).join(' / ') );
	}
	console.log('\nAt the end, all villages together: firms open, and the share of market days each trade had no work in the final year.');
	const trades = ['mill', 'baker', 'forester', 'mine', 'refinery', 'smith', 'tailor', 'cobbler', 'tanner', 'bookmaker', 'armorer', 'fletcher', 'hunter', 'ranch'];
	console.log(''.padEnd(40) + trades.map(t => t.slice(0, 6).padStart(10) ).join('') + '     pops');
	for(let variant of VARIANTS) {
		let rs = of(variant, false);
		console.log(NAMES[variant].padEnd(40) + trades.map(t => {
			let n = mean(rs.map(x => x.firms[t] || 0) ), d = rs.reduce( (s, x)=> s + (x.byTrade[t] ? x.byTrade[t].days : 0), 0), z = rs.reduce( (s, x)=> s + (x.byTrade[t] ? x.byTrade[t].none : 0), 0);
			return (n.toFixed(0) + (d ? ' ' + Math.round(100 * z / d) + '%' : '') ).padStart(10);
		}).join('') + mean(rs.map(x => x.firms.pop || 0) ).toFixed(0).padStart(9) );
	}
	for(let variant of VARIANTS.filter(v => /rent/i.test(v) ))
		console.log(NAMES[variant] + ': ' + mean(of(variant).map(x => x.rentClosed) ).toFixed(0) + ' firms a world closed for not paying rent');
	for(let variant of VARIANTS.filter(v => /ontracts/.test(v) )) {
		let cs = of(variant).map(x => x.contracts);
		console.log('\n' + variant + ': ' + mean(cs.map(c => c.made) ).toFixed(0) + ' contracts made per world, ' + (100 * mean(cs.map(c => c.share) ) ).toFixed(0) +
			'% of those trades\' labour under contract at the end; average wage ' + mean(cs.map(c => c.wage) ).toFixed(2) + ' for ' + mean(cs.map(c => c.amount) ).toFixed(0) +
			' a market day; ' + mean(cs.map(c => c.unpaid) ).toFixed(1) + ' employers closed for not paying, ' + mean(cs.map(c => c.broken) ).toFixed(0) + ' contracts broken by households');
	}

	// the records: what day work really earns by season, and whether two years are enough for them to settle
	console.log('\nWhat a unit of day work really earned, by season (winter, spring, summer, fall), and the share of offered work that sold, with contracts:');
	for(let n of names) {
		let rs = of(VARIANTS.find(v => /ontracts/.test(v) ), false).map(x => x.villages[n]);
		console.log('  ' + n.padEnd(10) + [0, 1, 2, 3].map(i => mean(rs.map(v => v.rates[i]) ).toFixed(2) ).join(' ') + '   sold ' + [0, 1, 2, 3].map(i => (100 * mean(rs.map(v => v.soldShare[i]) ) ).toFixed(0) + '%').join(' ') );
		// after one year, two, and at the end
		let st = rs.map(v => v.settling);
		console.log('  ' + ''.padEnd(10) + 'settling, spring: after 1 year ' + mean(st.map(s => s[0][1]) ).toFixed(2) + ', 2 years ' + mean(st.map(s => s[1][1]) ).toFixed(2) + ', 5 years ' + mean(st.map(s => s[2][1]) ).toFixed(2) +
			'; fall: ' + mean(st.map(s => s[0][3]) ).toFixed(2) + ', ' + mean(st.map(s => s[1][3]) ).toFixed(2) + ', ' + mean(st.map(s => s[2][3]) ).toFixed(2) );
	}
});
