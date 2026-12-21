// How busy each trade's firms are, and what happens when recipes change. Simulation only: nothing in js/ changes.
//   node tools/capacity.js [seeds] [variants]     default 6 seeds, variant 'base'; e.g.  node tools/capacity.js 6 base,cobbler3
//   YEARS=3 node tools/capacity.js ...           years after the player arrives (default 6); the last one is measured
//   OUT=dir                                       also writes capacity-results.json there
//
// The problem (the author, 2026-12-20): firms "sprint and wait". While their goods sell for more than the inputs cost they make
// a lot every tick, then stand idle for a long time selling off their stock. Some trades are idle most of the time. The idea
// here: a firm can make far more than its market buys, so maybe a lot is too big. Change what a lot takes and makes, trade by
// trade, and see whether firms get busier, or whether more of them just open to share the same market.
//
// Busy: the share of ticks on which a firm made a lot. Idle ticks are split by why: shelves full (it has made all it wants
// to hold, see MAX_STOCK_LOTS), or short of inputs (it didn't buy them, because the lot wasn't worth it, or couldn't).
//
// Upkeep stays as it is, so a smaller lot makes upkeep weigh more against what a firm makes (the author: that's intended).

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');

const ARRIVES = 585;
const END = ARRIVES + (+process.env.YEARS || 6) * 300;
const TRADES = ['farm', 'mill', 'baker', 'forester', 'mine', 'refinery', 'smith', 'ranch', 'tanner', 'tailor', 'cobbler', 'hunter', 'fletcher', 'armorer', 'bookmaker', 'mint'];
const GOODS = ['labor', 'wheat', 'flour', 'bread', 'lumber', 'ore', 'metal', 'tools', 'wool', 'skins', 'leather', 'clothes', 'shoes', 'meat', 'arrows', 'armor', 'books'];

// Recipe changes. Each trade gets what one lot takes and makes; anything left out stays as it is.
// {scale: x} is shorthand for every input and output times x (variance too)
const VARIANTS = {
	base: {},
	cobbler2: {cobbler: {scale: 1/2}},
	cobbler3: {cobbler: {scale: 1/3}},
	// trades without masters, halved: do they multiply too?
	upstream2: {mill: {scale: 1/2}, smith: {scale: 1/2}, refinery: {scale: 1/2}, forester: {scale: 1/2}},
	// cobblers a third the size, but no more than twice as many as usually open: does holding the number down make them busy?
	cobbler3cap: {cobbler: {scale: 1/3}, caps: {Riverside: {cobbler: 36}, Woodside: {cobbler: 10}, 'Red Ridge': {cobbler: 8}}},
	// expansion by savings and demand, no margin check (the author): a firm opens another once it has the money and has been
	// busy at least this share of the time lately. Households keep their own rule
	busy60: {expandWhenBusy: 0.6},
	busy70: {expandWhenBusy: 0.7},
	busy80: {expandWhenBusy: 0.8},
	busy70cobbler3: {expandWhenBusy: 0.7, cobbler: {scale: 1/3}},
	busy70small: {expandWhenBusy: 0.7, cobbler: {scale: 1/3}, mill: {scale: 1/2}, smith: {scale: 1/2}, refinery: {scale: 1/2}, forester: {scale: 1/2}},
	// the same, but judged over about a year: a sprint of a few weeks no longer looks like steady demand
	busy60year: {expandWhenBusy: 0.6, busyMemory: 1/300},
	busy70year: {expandWhenBusy: 0.7, busyMemory: 1/300},
	busy70yearcobbler3: {expandWhenBusy: 0.7, busyMemory: 1/300, cobbler: {scale: 1/3}},
	busy70yearsmall: {expandWhenBusy: 0.7, busyMemory: 1/300, cobbler: {scale: 1/3}, mill: {scale: 1/2}, smith: {scale: 1/2}, refinery: {scale: 1/2}, forester: {scale: 1/2}},
	// and fewer firms at the start in the trades that never grew past their starting numbers (START_MIX, per village):
	// about what Riverside keeps busy, so the rule has room to add more where they're needed
	busy70yearfewer: {expandWhenBusy: 0.7, busyMemory: 1/300, startMix: {mill: 6, baker: 16, forester: 5, mine: 4, refinery: 7, smith: 4, fletcher: 2, armorer: 2, bookmaker: 2}},
	busy70yearfewercobbler3: {expandWhenBusy: 0.7, busyMemory: 1/300, cobbler: {scale: 1/3}, startMix: {mill: 6, baker: 16, forester: 5, mine: 4, refinery: 7, smith: 4, fletcher: 2, armorer: 2, bookmaker: 2}},
	// buying (the author): a firm holds inputs for INPUT_STOCK_LOTS (6) lots, and may buy all of them in one market.
	// inputLots: hold inputs for this many lots instead. lotsPerMarket: buy at most this many lots' inputs in one market, as a
	// real shop would spread a big purchase over a few. A market comes every 3 ticks, so under 3 also caps how busy a firm can be
	inputs3: {inputLots: 3},
	inputs2: {inputLots: 2},
	perMarket2: {lotsPerMarket: 2},
	perMarket1: {lotsPerMarket: 1},
	perMarket2cobbler3: {lotsPerMarket: 2, cobbler: {scale: 1/3}},
	// worth making judged by a running average of input costs: over about 5 markets (15 ticks), or 20 (two months)
	avgCost5: {costMemory: 1/5},
	avgCost20: {costMemory: 1/20},
	avgCost20cobbler3: {costMemory: 1/20, cobbler: {scale: 1/3}},
	avgCost20fewer: {costMemory: 1/20, startMix: {mill: 6, baker: 16, forester: 5, mine: 4, refinery: 7, smith: 4, fletcher: 2, armorer: 2, bookmaker: 2}},
	// capital levels (see addCapital); upkeep3only: the same heavier upkeep with no capital, to compare
	capital: {capital: {}},
	capitalSalvage: {capital: {salvage: 0.5}},
	capitalNoHold: {capital: {hold: 0}},
	capitalFlat: {capital: {escalate: false}},
	// bigger levels, so a full set is out of reach for most firms; wear per period kept as in 'capital'
	capitalBig5: {capital: {life: 150, wearLife: 450, salvage: 0.5}},
	capitalBig10: {capital: {life: 300, wearLife: 900, salvage: 0.5}},
	capitalBig10flat: {capital: {life: 300, wearLife: 900, escalate: false, salvage: 0.5}},
	// more levels (the author), no salvage. A full set costs about the same in each (900 upkeep periods' worth), and wears
	// the same when full (about one base upkeep again a period): wearLife = life x levels
	levels3: {capital: {levels: 3, life: 150, wearLife: 450}},
	levels6flat: {capital: {levels: 6, life: 150, wearLife: 900, escalate: false}},
	levels10flat: {capital: {levels: 10, life: 90, wearLife: 900, escalate: false}},
	levels6: {capital: {levels: 6, life: 43, wearLife: 258}},
	// heavier base upkeep (the author): poor firms should close through the forces already there, capital carries good ones
	// artisan goods as capital, and levels that wear out and have to be replaced (no other wear)
	art6: {capital: {levels: 6, life: 150, wearLife: 900, escalate: false, artisan: true}},
	replace6: {capital: {levels: 6, life: 150, wearLife: Infinity, escalate: false, replaceLife: 200}},
	art6replace: {capital: {levels: 6, life: 150, wearLife: Infinity, escalate: false, artisan: true, replaceLife: 200}},
	art6replace100: {capital: {levels: 6, life: 150, wearLife: Infinity, escalate: false, artisan: true, replaceLife: 100}},
	levels6flatUp15: {capital: {levels: 6, life: 150, wearLife: 900, escalate: false, upkeepX: 1.5}},
	levels6flatUp2: {capital: {levels: 6, life: 150, wearLife: 900, escalate: false, upkeepX: 2}},
	levels6flatUp3: {capital: {levels: 6, life: 150, wearLife: 900, escalate: false, upkeepX: 3}},
	levels6Up2: {capital: {levels: 6, life: 43, wearLife: 258, upkeepX: 2}},
	capitalV1: {capital: {escalate: false, wearLife: 30, salvage: 0, hold: 0, roundWearUp: true}},
	capitalV1life60: {capital: {escalate: false, wearLife: 60, life: 60, salvage: 0, hold: 0, roundWearUp: true}},
	upkeep3only: {capital: {levels: 0, startLevel: 0, upkeepX: 3}},
	fewer: {startMix: {mill: 6, baker: 16, forester: 5, mine: 4, refinery: 7, smith: 4, fletcher: 2, armorer: 2, bookmaker: 2}},
};
// buyInputs from js/buy.js, holding inputs for `held` lots and buying at most `perMarket` new lots in one market.
// costMemory (the author): judge whether a lot is worth making by a running average of what its inputs cost, not today's
// quote alone, so a small rise for a market or two doesn't stop the firm. The firm's lowest price (costPrice, pricing.js)
// follows the same average, through lastLotCost, so the two can't disagree. What it can afford is still today's cost
function limitBuying(r, held, perMarket, costMemory) {
	r('(held, perMarket, costMemory)=> { buyInputs = function(firm, purchaseCosts) {' +
		'firm.lotCost = quoteLot(firm, purchaseCosts);' +
		'if(firm.lotCost !== null) firm.usualLotCost = !costMemory || !(firm.usualLotCost > 0) ? firm.lotCost : firm.usualLotCost + costMemory * (firm.lotCost - firm.usualLotCost);' +
		'if(firm.lotCost !== null) firm.lastLotCost = firm.usualLotCost;' +
		'let lotCost = firm.lotCost, known = true, bought = 0;' +
		'for(let lot = 1; lot <= held; lot++) {' +
		'	if(hasLots(firm, lot) ) continue;' +
		'	if(bought >= perMarket) return;' +
		'	let needed = {};' +
		'	for(let input in firm.produceCost) needed[input] = firm.reserve(input) + lot * firm.produceCost[input];' +
		'	if(!known) lotCost = quoteLot(firm, purchaseCosts);' +
		'	known = true;' +
		'	if(lotCost === null) for(let input in firm.produceCost) if(quote(purchaseCosts, input, firm.produceCost[input]) === null) noteShortage(firm.village, input, firm.produceCost[input]);' +
		'	if(!isProfitable(firm, lotCost === null ? null : firm.usualLotCost, marginOf(firm) ) || lotCost > spendableMoney(firm) ) return;' +
		'	buyResources(firm, purchaseCosts, needed);' +
		'	known = false; bought++;' +
		'} }; }')(held, perMarket, costMemory);
}
// ---- capital (the author, 2026-12-20) ----
// A firm doing well buys capital, in levels, each trade from its own goods so a bad patch doesn't send everyone to sell the
// same thing. Version 2 (the defaults), after the first version made firms no fewer and lost levels all the time:
// - A level's base size is what the firm pays in upkeep over `life` upkeep periods (at the starting prices), half in each of
//   its trade's two capital goods. Sized by upkeep, not by lots: a mill's lot is 400 wheat, and 6 lots of that came to
//   3,200 lumber a level. With `escalate`, level n costs n times the base: a full set is a real achievement.
// - It makes a lot take less labour: `laborSavedFull` with every level, in equal steps.
// - It wears out: the base size over `wearLife` upkeep periods, for each level held. Wear builds up in fractions and is paid
//   with the upkeep in whole units, as soon as a whole unit is owed. Version 1 rounded each level's wear up to whole units,
//   which for small trades came to about four times what was meant.
// - It protects: a firm that can't pay its upkeep loses a level instead of closing, and carries on. Nothing comes back for
//   it (the author: the protection is surviving, not money). Only a firm with none left closes. `salvage` is kept only to
//   compare: that share of the level's worth, paid by the firm's noble house.
// A firm expands only once it has held every level for `hold` ticks, and the new firm takes one of them, the way a master
// sets up an apprentice. A firm buys a level only when all of it is for sale at once, with money to spare beyond `keepLots`
// lots of input costs. Households, nobles and mints have none.
const CAPITAL_GOODS = {
	farm: ['tools', 'lumber'], mill: ['lumber', 'metal'], baker: ['lumber', 'metal'], forester: ['tools', 'metal'],
	mine: ['lumber', 'tools'], refinery: ['metal', 'lumber'], smith: ['metal', 'lumber'], ranch: ['lumber', 'wheat'],
	// never a trade's own product, and little leather: with tanners' and bookmakers' own goods, and leather for cobblers
	// and hunters as well, leather ran out, tanners died out, and tailors, cobblers and armorers with them
	tanner: ['lumber', 'tools'], tailor: ['lumber', 'wool'], cobbler: ['leather', 'tools'], hunter: ['arrows', 'tools'],
	fletcher: ['tools', 'lumber'], armorer: ['metal', 'tools'], bookmaker: ['lumber', 'tools'],
};
// Artisan goods as capital (the author): work clothes and boots, account books, each for one or two trades and as one of
// its two goods, so one shortage can't take everything down (the leather lesson). It gives the artisan trades steady
// business from firms as well as households, and helps trade in them
const CAPITAL_GOODS_ARTISAN = Object.assign({}, CAPITAL_GOODS, {
	farm: ['tools', 'clothes'], hunter: ['arrows', 'clothes'],   // work clothes
	forester: ['tools', 'shoes'], mine: ['lumber', 'shoes'],      // boots
	mill: ['lumber', 'books'], baker: ['lumber', 'books'],        // accounts
});
const CAPITAL_DEFAULTS = {levels: 3, life: 30, escalate: true, wearLife: 90, salvage: 0, hold: 75, laborSavedFull: 0.15, keepLots: 10,
	startLevel: 0, upkeepX: 1, benefit: true, artisan: false, replaceLife: 0, gap: 0, followRise: false};
// onlyFor: the trades that have capital (the rest expand as in the game). typeLevels: {trade: levels} for trades that need
// more. lastBusy: the last level is bought only by a firm busy at least this share of the time lately (busyMemory).
// lastWearX: a full set wears as if the last level were this many (Claude, 2026-12-21, the author's idea)
// gap (Claude, 2026-12-21): at most one level this many ticks apart. followRise: the base upkeep follows the game's upkeep
// rise (UPKEEP_RISE, 12-20); without it a firm with capital pays only its recipe's upkeep plus wear
// replaceLife (the author: capital has to be replaced now and then, not only kept up): a level lasts about this many upkeep
// periods (half to one and a half times it, at random), then wears out and is gone, and the firm buys it again if it can.
// Replacing is up to the firm, so a poor one just lets its capital lapse. With it, wearLife can be Infinity (no wear)

function addCapital(r, opts) {
	const o = Object.assign({}, CAPITAL_DEFAULTS, opts);
	const PRICES = r('STARTING_PRICES'), Firm = r('Firm'), T = ()=> r('ticks');
	const GOODS = o.artisan ? CAPITAL_GOODS_ARTISAN : CAPITAL_GOODS;
	const has = (firm)=> GOODS[firm.type()] !== undefined && (!o.onlyFor || o.onlyFor.includes(firm.type() ) );
	const levelsOf = (firm)=> (o.typeLevels && o.typeLevels[firm.type()]) || o.levels; // a trade may need more levels
	const UPKEEP_PERIOD = r('UPKEEP_PERIOD'), random01 = ()=> r('random')(0, 1e6) / 1e6;
	r.wornOut = 0;
	r.capitalLost = 0; r.salvaged = 0; r.toFull = [];
	// a level's base size, per trade
	const baseGoods = {};
	const goodsOf = (firm)=> {
		let type = firm.type();
		if(!baseGoods[type]) {
			let upkeep = 0; // at the usual upkeep, before upkeepX
			for(let good in firm.baseUpkeep) upkeep += firm.baseUpkeep[good] / o.upkeepX * PRICES[good];
			baseGoods[type] = {};
			for(let good of GOODS[type]) baseGoods[type][good] = Math.max(1, Math.round(o.life * upkeep / 2 / PRICES[good]) );
		}
		return baseGoods[type];
	};
	// what level n takes
	const levelCost = (firm, n)=> { let g = {}, x = o.escalate ? n : 1; for(let good in goodsOf(firm) ) g[good] = goodsOf(firm)[good] * x; return g; };
	// upkeep: the base, plus the whole units of wear owed
	const setUpkeep = (firm)=> {
		firm.upkeepCost = Object.assign({}, firm.baseUpkeep);
		if(o.followRise) { let rise = r('upkeepRise')(T() + UPKEEP_PERIOD); for(let good in firm.upkeepCost) firm.upkeepCost[good] = Math.round(firm.upkeepCost[good] * rise); } // the game's upkeep rise (12-20)
		for(let good in goodsOf(firm) ) {
			let due = o.roundWearUp ? Math.ceil(firm.capital * goodsOf(firm)[good] / o.wearLife) : Math.floor( (firm.wear || {})[good] || 0);
			if(due > 0) firm.upkeepCost[good] = (firm.upkeepCost[good] || 0) + due;
		}
	};
	// the recipe follows the level
	const setLevel = (firm, level)=> {
		if(level >= levelsOf(firm) && !(firm.capital >= levelsOf(firm)) ) firm.fullSince = T();
		// when each level wears out, soonest first: a level lost or handed on is the oldest
		firm.expires = firm.expires || [];
		while(firm.expires.length > level) firm.expires.shift();
		while(firm.expires.length < level) firm.expires.push(o.replaceLife ? T() + o.replaceLife * (0.5 + random01() ) * UPKEEP_PERIOD : Infinity);
		firm.expires.sort( (a, b)=> a - b);
		firm.capital = level;
		setUpkeep(firm);
		let cost = Object.assign({}, firm.baseCost);
		if(o.benefit && cost.labor) cost.labor *= 1 - o.laborSavedFull * level / levelsOf(firm);
		firm.produceCost = cost;
		if(firm.harvest) { firm.usualCost = cost; firm.harvestCost = null; } // chooseHarvest makes them again
	};
	r.setLevel = setLevel;
	const start = (firm)=> {
		if(!firm || !has(firm) ) return firm;
		for(let k in firm.upkeepCost) firm.upkeepCost[k] *= o.upkeepX;
		firm.baseUpkeep = Object.assign({}, firm.upkeepCost);
		firm.baseCost = Object.assign({}, firm.produceCost);
		firm.wear = {};
		setLevel(firm, 0);
		return firm;
	};
	for(let v of r('villages') ) for(let f of v.firms() ) if(has(f) ) setLevel(start(f), o.startLevel); // the firms already open
	patch(r, 'newFirm', newFirm => (...args)=> start(newFirm(...args) ) );

	// buying a level, after everything else
	const doBuy = r('doBuy');
	r('(w)=> { doBuy = w; }')( (firm, purchaseCosts)=> {
		doBuy(firm, purchaseCosts);
		if(!has(firm) || firm.capital >= levelsOf(firm) || firm.lastLotCost === null) return;
		if(o.lastBusy && firm.capital + 1 >= levelsOf(firm) && (firm.busyLately || 0) < o.lastBusy) return; // the last level takes steady business
		if(o.gap && T() - (firm.lastLevelAt === undefined ? -Infinity : firm.lastLevelAt) < o.gap) return; // one level at most this often
		let goods = levelCost(firm, firm.capital + 1), spare = firm.inventory.money - o.keepLots * firm.lastLotCost;
		// only when all of a level is for sale now, at a price it can spare: otherwise it would buy one good without the
		// other, again every market, and sit on a pile of it (a tailor with no wool for sale held 430 lumber)
		let cost = 0;
		for(let good in goods) {
			let q = r('quote')(purchaseCosts, good, goods[good]);
			if(q === null) return;
			cost += q;
		}
		if(spare < cost) return;
		let wanted = {}, before = {};
		for(let good in goods) { before[good] = firm.stock(good); wanted[good] = before[good] + goods[good]; }
		firm.moneyToSave = o.keepLots * firm.lastLotCost;
		r('buyResources')(firm, purchaseCosts, wanted);
		firm.moneyToSave = 0;
		// stock() is what's beyond the upkeep it keeps, so this never eats into that. Anything bought short stays as stock
		if(Object.keys(goods).every(good => firm.stock(good) >= before[good] + goods[good] - 1e-9) ) {
			for(let good in goods) firm.pay(good, goods[good]);
			setLevel(firm, firm.capital + 1);
			firm.lastLevelAt = T();
			if(firm.capital == 1) firm.firstLevelAt = T();
			if(firm.capital >= levelsOf(firm) && firm.firstLevelAt !== undefined) r.toFull.push({type: firm.type(), ticks: T() - firm.firstLevelAt});
		}
	});

	// upkeep: wear builds up; a firm that can't pay sells a level, and keeps going
	const payUpkeep = Firm.prototype.payUpkeep;
	Firm.prototype.payUpkeep = function() {
		if(!has(this) ) return payUpkeep.call(this);
		let worn = (this.expires || []).filter(t => t <= T() ).length;
		if(worn) { setLevel(this, this.capital - worn); r.wornOut += worn; }
		if(!this.hasUpkeep() && this.capital > 0) {
			let sold = levelCost(this, this.capital), worth = o.salvage * this.village.costOf(sold);
			let houses = this.village.nobles, house = houses.length ? houses[this.firmNum % houses.length] : null;
			let paid = house ? Math.min(worth, house.inventory.money) : 0;
			if(paid > 0) { house.give(this, 'money', r('roundMoney')(paid) ); r.salvaged += paid; }
			setLevel(this, this.capital - 1);
			r.capitalLost++;
			return;
		}
		let due = Object.assign({}, this.upkeepCost);
		payUpkeep.call(this);
		if(this.bankrupt) return;
		for(let good in goodsOf(this) ) {
			let paidWear = due[good] - (this.baseUpkeep[good] || 0);
			let levels = this.capital + (o.lastWearX && this.capital >= levelsOf(this) ? o.lastWearX - 1 : 0); // a full set wears more
			this.wear[good] = (this.wear[good] || 0) - Math.max(0, paidWear) + levels * goodsOf(this)[good] / o.wearLife;
		}
		setUpkeep(this);
	};

	// expand only once every level has been held a while, and the new firm takes one
	const full = (firm)=> firm.capital >= levelsOf(firm) && T() - firm.fullSince >= o.hold;
	const wantsToExpand = r('wantsToExpand');
	r('(w)=> { wantsToExpand = w; }')(firm => wantsToExpand(firm) && (!has(firm) || full(firm) ) );
	const expand = Firm.prototype.expand;
	Firm.prototype.expand = function() {
		let child = expand.call(this);
		if(child && has(this) && o.levels > 0) { setLevel(this, this.capital - 1); setLevel(child, 1); }
		return child;
	};
	// a master's family opens a workshop the same way: only from a workshop that has held every level a while, which gives one up
	r('(full, give)=> { const found = foundWorkshop; foundWorkshop = function(parent, child) {' +
		'let workshop = parent.workshop; if(!full(workshop) ) return;' +
		'let before = workshop.village.count(workshop.type() ); found(parent, child);' +
		'if(workshop.village.count(workshop.type() ) > before) give(workshop, child.workshop); }; }')(
		full, (from, to)=> { if(o.levels == 0) return; setLevel(from, from.capital - 1); if(to) setLevel(to, 1); });
}

// ---- pricing (the author) ----
// Gradient: a firm offers its stock a lot at a time, each lot `step` dearer than the one before, so the cheapest firm
// stops being cheapest partway through a market day and buyers move on: more firms sell some. A sale is charged at its
// lot's price. Households sell their work at one wage, and anything else not made by the firm is offered at one price
const gradient = (step)=> [
	{file: 'trade', from: 'const SELLER = 2;', to: 'const SELLER = 2;\nconst GRADIENT = ' + step + ';'},
	{file: 'trade', from: `			let tmp = [];
			tmp[PRICE] = firm.sell[resource];
			tmp[AVAILABLE] = available;
			tmp[SELLER] = firm;
			purchaseCosts[resource].push(tmp);`, to: `			let lot = firm.typeName && firm.typeName != 'pop' && firm.producedGoods && resource in firm.producedGoods
				? Math.max(1, Math.round(expectedOutput(firm, resource) ) ) : available;
			for(let i = 0, left = available; left > 0; i++) {
				let tmp = [], n = Math.min(lot, left);
				tmp[PRICE] = firm.sell[resource] * (1 + GRADIENT * i);
				tmp[AVAILABLE] = n;
				tmp[SELLER] = firm;
				purchaseCosts[resource].push(tmp);
				left -= n;
			}`},
	{file: 'trade', from: 'function doTrade(seller, buyer, resource, amount) {\n\tlet cost = roundMoney(seller.sell[resource] * amount);',
		to: 'function doTrade(seller, buyer, resource, amount, price=seller.sell[resource]) {\n\tlet cost = roundMoney(price * amount);'},
	{file: 'trade', from: 'traded.cost += seller.sell[resource] * amount;', to: 'traded.cost += price * amount;'},
	{file: 'buy', from: 'if(!doTrade(seller[SELLER], firm, good, toBuy) ) {', to: 'if(!doTrade(seller[SELLER], firm, good, toBuy, seller[PRICE]) ) {'},
];
// Range (the author): a firm decides its price x, then offers its stock spread evenly over `batches` prices from x(1 - below)
// to x(1 + above), whatever the size of its stock. Set before the market day; nothing changes during it
const range = (below, above, batches=5)=> {
	let edits = gradient(0);
	edits[1] = {file: 'trade', from: edits[1].from, to: `			let spread = firm.typeName && firm.typeName != 'pop' && firm.producedGoods && resource in firm.producedGoods;
			let batches = spread ? Math.min(${batches}, available) : 1;
			for(let i = 0, left = available; i < batches; i++) {
				let tmp = [], n = i == batches - 1 ? left : Math.floor(available / batches);
				if(n <= 0) continue;
				tmp[PRICE] = firm.sell[resource] * (batches == 1 ? 1 : 1 - ${below} + (${below} + ${above}) * i / (batches - 1) );
				tmp[AVAILABLE] = n;
				tmp[SELLER] = firm;
				purchaseCosts[resource].push(tmp);
				left -= n;
			}`};
	return edits;
};
// Rent (the author): every firm but a mint pays the noble rent in money with each upkeep, for its land: `perLot` times what
// a lot's inputs last cost. A firm busy every tick makes 14 lots a period, so rent 0.5 takes a twenty-eighth of its
// takings, but a firm busy a third of the time pays the same out of a third of the trade. The rent due and any arrears
// are kept back from what it spends on inputs. What it can't pay it owes; once it owes `evict` payments it loses a level
// of capital if it has one (the debt is written off), otherwise it's evicted and closes.
// The king's share (40% of what nobles collect) leaves the village for good, so by default the noble keeps it all
function addRent(r, perLot, evict=4, kingsShare=0) {
	const Firm = r('Firm'), roundMoney = r('roundMoney'), KINGS_SHARE = kingsShare;
	const pays = (firm)=> TRADES.includes(firm.type() ) && firm.type() != 'mint';
	const rentOf = (firm)=> pays(firm) ? roundMoney(perLot * (firm.lastLotCost || 0) ) : 0;
	patch(r, 'spendableMoney', spendable => (firm)=> Math.max(0, spendable(firm) - rentOf(firm) - (firm.arrears || 0) ) );
	r.rentPaid = 0; r.rentClosed = 0; r.rentLevels = 0;
	const payUpkeep = Firm.prototype.payUpkeep;
	Firm.prototype.payUpkeep = function() {
		payUpkeep.call(this);
		let due = rentOf(this);
		if(this.bankrupt || !(due > 0) ) return;
		due += this.arrears || 0;
		let rent = roundMoney(Math.min(due, Math.max(0, this.inventory.money) ) );
		this.arrears = roundMoney(due - rent);
		if(this.arrears > 0 && this.arrears >= evict * rentOf(this) ) {
			if(this.capital > 0 && r.setLevel) { r.setLevel(this, this.capital - 1); r.rentLevels++; this.arrears = 0; }
			else { this.bankrupt = true; r('(n)=> { numBankrupt += n; }')(1); r.rentClosed++; return; }
		}
		if(!(rent > 0) ) return;
		let village = this.village, house = village.nobles[this.firmNum % village.nobles.length], king = roundMoney(rent * KINGS_SHARE);
		this.inventory.money = roundMoney(this.inventory.money - rent);
		house.inventory.money = roundMoney(house.inventory.money + rent - king);
		village.paidToKing = roundMoney(village.paidToKing + king);
		r.rentPaid += rent;
	};
}
// Upkeep raised slowly: every firm's (not households') upkeep goes from 1× to `to`× its recipe, a little each season,
// from tick `from` over `over` ticks, so the trades that make upkeep goods have time to answer the demand
function rampUpkeep(r, {to, from, over}) {
	const Firm = r('Firm'), payUpkeep = Firm.prototype.payUpkeep;
	// the new amount is set just after a payment, so the firm has a whole period to buy for the next one
	Firm.prototype.payUpkeep = function() {
		// with capital, upkeep is rebuilt each period from baseUpkeep plus wear, so the base is what's raised
		if(!['pop', 'noble'].includes(this.type() ) ) this.recipeUpkeep = this.recipeUpkeep || Object.assign({}, this.baseUpkeep || this.upkeepCost);
		payUpkeep.call(this);
		if(this.recipeUpkeep && !this.bankrupt) {
			let x = 1 + (to - 1) * Math.min(1, Math.max(0, (r('ticks') + 14 - from) / over) );
			for(let k in this.recipeUpkeep) {
				let now = Math.round(this.recipeUpkeep[k] * x);
				if(this.baseUpkeep) { this.upkeepCost[k] = (this.upkeepCost[k] || 0) + now - (this.baseUpkeep[k] || 0); this.baseUpkeep[k] = now; }
				else this.upkeepCost[k] = now;
			}
		}
	};
}
// Smaller stocks: the output a firm is comfortable holding (it cuts its price above this), the most it holds before it
// stops making more, and the lots of inputs it buys ahead (as it is: 8, 16, 6)
const stocks = (target, max, inputs)=> [
	{file: 'pricing', from: 'const TARGET_STOCK_LOTS = 8;', to: 'const TARGET_STOCK_LOTS = ' + target + ';'},
	{file: 'pricing', from: 'const MAX_STOCK_LOTS = 16;', to: 'const MAX_STOCK_LOTS = ' + max + ';'},
	{file: 'buy', from: 'const INPUT_STOCK_LOTS = 6;', to: 'const INPUT_STOCK_LOTS = ' + inputs + ';'},
];
// Sticky downward: a price still rises up to 15% a market day when it sells out, but falls at most `cut`
const sticky = (cut)=> [{file: 'pricing', from: 'const MAX_PRICE_CUT = 0.15;', to: 'const MAX_PRICE_CUT = ' + cut + ';'}];
const FEWER = {mill: 6, baker: 16, forester: 5, mine: 4, refinery: 7, smith: 4, fletcher: 2, armorer: 2, bookmaker: 2};
const REPLACE6 = {levels: 6, life: 150, wearLife: Infinity, escalate: false, replaceLife: 200};
Object.assign(VARIANTS, {
	grad3: {edits: gradient(0.03)},
	grad6: {edits: gradient(0.06)},
	sticky5: {edits: sticky(0.05)},
	grad3sticky5: {edits: gradient(0.03).concat(sticky(0.05) )},
	grad3replace6: {edits: gradient(0.03), capital: REPLACE6},
	range5_10: {edits: range(0.05, 0.10)},
	range5_20: {edits: range(0.05, 0.20)},
	range5_10replace6: {edits: range(0.05, 0.10), capital: REPLACE6},
	rangeFewer: {edits: range(0.05, 0.20), startMix: FEWER},
	rangeRent05: {edits: range(0.05, 0.20), rent: 0.5},
	rangeRent1: {edits: range(0.05, 0.20), rent: 1},
	rangeFewerRent05: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.5},
	rangeFewerRent1: {edits: range(0.05, 0.20), startMix: FEWER, rent: 1},
	rangeFewerRent005: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.05},
	rangeFewerRent01: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.1},
	rangeFewerRent02: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.2},
	rangeFewerRent01cap: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.1, capital: REPLACE6},
	ramp3: {upkeepRamp: {to: 3, from: 300, over: 600}},
	rangeRamp3: {edits: range(0.05, 0.20), upkeepRamp: {to: 3, from: 300, over: 600}},
	rangeFewerRamp3: {edits: range(0.05, 0.20), startMix: FEWER, upkeepRamp: {to: 3, from: 300, over: 600}},
	rangeRamp3cap: {edits: range(0.05, 0.20), upkeepRamp: {to: 3, from: 300, over: 600}, capital: REPLACE6},
	rangeFewerRamp3cap: {edits: range(0.05, 0.20), startMix: FEWER, upkeepRamp: {to: 3, from: 300, over: 600}, capital: REPLACE6},
	range1b: {edits: range(0, 0, 1)},
	range3b: {edits: range(0.05, 0.20, 3)},
	range3bRamp3: {edits: range(0.05, 0.20, 3), upkeepRamp: {to: 3, from: 300, over: 600}},
	rr_out4_8: {edits: range(0.05, 0.20, 3).concat(stocks(4, 8, 6) ), upkeepRamp: {to: 3, from: 300, over: 600}},
	rr_in3: {edits: range(0.05, 0.20, 3).concat(stocks(8, 16, 3) ), upkeepRamp: {to: 3, from: 300, over: 600}},
	rr_out4_8_in3: {edits: range(0.05, 0.20, 3).concat(stocks(4, 8, 3) ), upkeepRamp: {to: 3, from: 300, over: 600}},
	rr_out2_4_in2: {edits: range(0.05, 0.20, 3).concat(stocks(2, 4, 2) ), upkeepRamp: {to: 3, from: 300, over: 600}},
	rentNoGrace005cap: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.05, rentGrace: 0, capital: REPLACE6},
	rentNoGrace01cap: {edits: range(0.05, 0.20), startMix: FEWER, rent: 0.1, rentGrace: 0, capital: REPLACE6},
	rangeFewerRent1cap: {edits: range(0.05, 0.20), startMix: FEWER, rent: 1, capital: REPLACE6},
});

// how fast a firm's idea of how busy it's been changes: about a season's memory
const BUSY_MEMORY = 1/75;

// Expansion by savings and demand. A firm (not a household) wants another once it has the money for it, as now, and it's been
// busy at least `threshold` of the time lately. Busy already says the lot is worth making, since a firm only buys inputs when
// it is. A master's family opens a workshop on the same test of the parent workshop, in place of the guild margin
function addBusyExpansion(r, threshold) {
	const wantsToExpand = r('wantsToExpand');
	r.busyEnough = (firm)=> (firm.busyLately || 0) >= threshold;
	r('(w)=> { wantsToExpand = w; }')( (firm)=> {
		if(firm.type() == 'pop') return wantsToExpand(firm);
		return !firm.village.isAtCap(firm.type() ) && firm.mayGrow() && r.busyEnough(firm)
			&& firm.inventory.money - firm.rainyDay() >= r('EXPAND_SAVINGS') * r('expansionCost')(firm);
	});
	r('(busy)=> { foundWorkshop = function(parent, child) {' +
		'let workshop = parent.workshop, money = startupMoney(workshop);' +
		'if(workshop.village.isAtCap(workshop.type() ) || !busy(workshop) || !parent.has("money", money) ) return;' +
		'let shop = newFirm(workshop.type(), workshop.village);' +
		'Object.assign(shop.sell, workshop.sell); shop.parent = workshop; parent.give(shop, "money", money); appoint(child, shop); }; }')(r.busyEnough);
}
// Expansion that looks at the whole trade (Claude, 2026-12-21): a firm opens another only when the game's own test passes (a
// lot worth making at EXPAND_MARGIN, and the savings) and the village's firms of its trade, together, have been busy at least
// `threshold` of the time over about a year (busyMemory 1/300). onlyFor: a list of trades it applies to, or all. A firm sees its own good spell; this asks whether the trade
// as a whole has run out of room. Households, and masters' families opening workshops, keep their own rules
function addTradeBusyExpansion(r, threshold, types) {
	const wantsToExpand = r('wantsToExpand');
	r('(w)=> { wantsToExpand = w; }')( (firm)=> {
		if(firm.type() == 'pop' || (types && !types.includes(firm.type() ) ) || !wantsToExpand(firm) ) return wantsToExpand(firm);
		const same = firm.village.firms().filter(f => f.type() == firm.type() );
		return same.reduce( (s, f)=> s + (f.busyLately || 0), 0) / same.length >= threshold;
	});
}
// Meeting the expansion test again and again (the author's idea, 2026-12-21): the game's own test (a lot worth making at
// EXPAND_MARGIN, and the savings) has to pass now and on at least `share` of the market days over about a year. Nothing is
// set aside for it: it's a record of how steadily the firm has done well, which savings alone can't show
function addSteadyExpansion(r, share, types) {
	const wantsToExpand = r('wantsToExpand');
	r('(w)=> { wantsToExpand = w; }')( (firm)=> {
		const met = wantsToExpand(firm);
		if(firm.type() == 'pop' || (types && !types.includes(firm.type() ) ) ) return met;
		firm.metLately = (firm.metLately || 0) + (met ? 1 : 0) / 100 - (firm.metLately || 0) / 100; // a market every 3 ticks: about a year
		return met && firm.metLately >= share;
	});
}
// or VARIANTS_FILE=path.json with more of them
if(process.env.VARIANTS_FILE) Object.assign(VARIANTS, JSON.parse(fs.readFileSync(process.env.VARIANTS_FILE, 'utf8') ) );

// edits: [{file, from, to}], text replaced in the loaded copy of js/ (the files on disk don't change). Each must be found
function load(edits=[]) {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'trips', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => {
		let text = fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8').replace(/\r\n/g, '\n'); // the files have Windows line endings
		for(let e of edits.filter(e => e.file == f) ) {
			if(!text.includes(e.from) ) throw new Error('edit not found in ' + f + '.js: ' + e.from);
			text = text.replace(e.from, e.to);
		}
		return text;
	}).join('\n');
	return vm.runInNewContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()', {console: {log(){}, error(){}}});
}
const patch = (r, name, wrap)=> r('(w)=> { const f = ' + name + '; ' + name + ' = w(f); }')(wrap);

const scaled = (amounts, x)=> { let out = {}; for(let k in amounts) out[k] = amounts[k] * x; return out; };
function applyRecipe(firm, change) {
	if(!change) return firm;
	if(change.scale) {
		let x = change.scale;
		firm.produceCost = scaled(firm.produceCost, x);
		firm.producedGoods = scaled(firm.producedGoods, x);
		firm.variance *= x;
		if(firm.harvest) firm.harvest = {season: firm.harvest.season, cost: scaled(firm.harvest.cost, x), goods: scaled(firm.harvest.goods, x)};
		if(firm.store) firm.store = scaled(firm.store, x);
	}
	if(change.produceCost) firm.produceCost = Object.assign({}, change.produceCost);
	if(change.producedGoods) firm.producedGoods = Object.assign({}, change.producedGoods);
	if(change.variance !== undefined) firm.variance = change.variance;
	if(change.harvest) firm.harvest = {season: firm.harvest.season, cost: change.harvest.cost, goods: change.harvest.goods};
	if(change.store) firm.store = Object.assign({}, change.store);
	if(change.upkeepCost) firm.upkeepCost = Object.assign({}, change.upkeepCost);
	return firm;
}

// one world: {seed, variant}
function run(job) {
	const recipes = VARIANTS[job.variant], r = load(recipes.edits);
	patch(r, 'newFirm', newFirm => (type, ...rest)=> { let f = newFirm(type, ...rest); return f ? applyRecipe(f, recipes[type]) : f; });
	Object.assign(r('START_MIX'), recipes.startMix); // firms of each trade at the start, per 100
	r('verbose=false;seedRandom(' + job.seed + ');start(undefined,THREE_VILLAGES);');
	for(let v of r('villages') ) Object.assign(v.caps, (recipes.caps || {})[v.name]); // most of a trade a village may have
	if(recipes.expandWhenBusy) addBusyExpansion(r, recipes.expandWhenBusy);
	if(recipes.tradeBusy) addTradeBusyExpansion(r, recipes.tradeBusy, recipes.onlyFor);
	if(recipes.steady) addSteadyExpansion(r, recipes.steady, recipes.onlyFor);
	if(recipes.capital) addCapital(r, recipes.capital);
	if(recipes.rent) addRent(r, recipes.rent, recipes.rentGrace === undefined ? 4 : recipes.rentGrace);
	if(recipes.upkeepRamp) rampUpkeep(r, recipes.upkeepRamp);
	if(recipes.inputLots || recipes.lotsPerMarket || recipes.costMemory)
		limitBuying(r, recipes.inputLots || r('INPUT_STOCK_LOTS'), recipes.lotsPerMarket || Infinity, recipes.costMemory || 0);

	const Firm = r('Firm'), produce = Firm.prototype.doProduction, isOverstocked = r('isOverstocked');
	// every closure: trade, village, year (0 = the year before the player arrives), and why: it had the money for the upkeep it
	// was missing at today's prices, so the goods weren't for sale ('notForSale'), or it hadn't ('noMoney')
	const closed = [], payUpkeep0 = Firm.prototype.payUpkeep;
	Firm.prototype.payUpkeep = function() {
		if(this.bankrupt || ['pop', 'noble'].includes(this.type() ) ) return payUpkeep0.call(this);
		let missing = 0;
		for(let g in this.upkeepCost) { let short = this.upkeepCost[g] - this.inventory[g]; if(short > 0) missing += short * (this.village.priceOf(g) || 0); }
		let money = this.inventory.money;
		payUpkeep0.call(this);
		if(this.bankrupt) closed.push({tick: r('ticks'), type: this.type(), village: this.village.name, year: Math.floor( (r('ticks') - ARRIVES) / 300) + 1, why: money >= missing ? 'notForSale' : 'noMoney'});
	};
	// every new firm: trade, year, where it came from (another firm expanding, a master's child, the noble), and how busy
	// the firm that paid for it had been lately (share of ticks it made a lot, over about a season)
	const births = [], newFirm0 = r('newFirm'), expand0 = Firm.prototype.expand, foundWorkshop0 = r('foundWorkshop');
	let parentBusy = null;
	Firm.prototype.expand = function() { let was = parentBusy; if(this.type() != 'pop') parentBusy = this.busyLately; try { return expand0.call(this); } finally { parentBusy = was; } };
	r('(w)=> { foundWorkshop = w; }')( (parent, child)=> { let was = parentBusy; parentBusy = parent.workshop && parent.workshop.busyLately; try { return foundWorkshop0(parent, child); } finally { parentBusy = was; } });
	r('(w)=> { newFirm = w; }')(function(type, village, ...rest) {
		let firm = newFirm0(type, village, ...rest);
		if(r('ticks') > 0 && !['pop', 'noble'].includes(type) ) births.push({firm, type, village: village.name, busy: parentBusy, year: Math.floor( (r('ticks') - ARRIVES) / 300) + 1});
		return firm;
	});
	const V = r('villages'), T = ()=> r('ticks'), step = r('step'), SEASON = r('SEASON_LENGTH');
	const stats = {}; // village -> trade -> season -> {ticks, ran, full}
	let measuring = false;
	Firm.prototype.doProduction = function() {
		let full = measuring && isOverstocked(this), ran = produce.call(this);
		this.busyLately = (this.busyLately || 0) + (recipes.busyMemory || BUSY_MEMORY) * ( (ran ? 1 : 0) - (this.busyLately || 0) );
		if(measuring) {
			let season = Math.floor( (T() - 1) / SEASON) % 4, v = stats[this.village.name] = stats[this.village.name] || {};
			let t = (v[this.type()] = v[this.type()] || [0, 1, 2, 3].map( ()=> ({ticks: 0, ran: 0, full: 0}) ))[season];
			t.ticks++; if(ran) t.ran++; else if(full) t.full++;
		}
		return ran;
	};

	// why a firm with no lot in stock didn't buy one at the last market: not worth making at its own price, can't afford it,
	// or the inputs weren't for sale
	const buyInputs = r('buyInputs'), isProfitable = r('isProfitable'), spendable = r('spendableMoney'), marginOf = r('marginOf');
	r('(w)=> { buyInputs = w; }')( (firm, costs)=> {
		buyInputs(firm, costs);
		let c = firm.lotCost;
		firm.whyNot = c === null ? 'unavailable' : !isProfitable(firm, firm.usualLotCost || c, marginOf(firm) ) ? 'notWorth' : c > spendable(firm) ? 'cantAfford' : 'other';
	});
	// sprint and wait: how long a firm's runs of work, and of idleness, last (final year; a run ends when it changes)
	const spells = {}; // trade -> {work: [lengths], idle: [lengths]}
	const why = {}; // trade -> reason -> idle ticks short of inputs
	const produce2 = Firm.prototype.doProduction;
	Firm.prototype.doProduction = function() {
		let full = measuring && isOverstocked(this), ran = produce2.call(this);
		if(measuring) {
			if(this.spellRan !== undefined && this.spellRan != ran) { let sp = spells[this.type()] = spells[this.type()] || {work: [], idle: []}; sp[this.spellRan ? 'work' : 'idle'].push(this.spellLength); this.spellLength = 0; }
			this.spellRan = ran; this.spellLength = (this.spellLength || 0) + 1;
		}
		if(measuring && !ran && !full) { let w = why[this.type()] = why[this.type()] || {}; w[this.whyNot] = (w[this.whyNot] || 0) + 1; }
		return ran;
	};

	// how sales spread over a trade's firms on a market day: of the firms offering a trade's main good, the share that sold
	// any, and the share of the trade's sales the top seller took. Final year
	const spread = {}; // trade -> {rounds, sellingShare, topShare}
	const prices = {}, at = {};
	let closures0 = 0, history = [];
	while(T() < END) {
		if(T() == ARRIVES) { closures0 = r('numBankrupt'); for(let v of V) at[v.name] = v.count('pop'); }
		measuring = T() >= END - 300;
		var market = V.map(v => v.ticksToMarket() == 0);
		step();
		if(T() % 75 == 0) history.push({tick: T(), villages: Object.fromEntries(V.map(v => [v.name, Object.fromEntries(['pop'].concat(TRADES).map(t => [t, v.count(t)]) )]) )});
		if(measuring) V.forEach( (v, i)=> { if(!market[i]) return;
			for(let t of TRADES) {
				let good = { farm: 'wheat', mill: 'flour', baker: 'bread', forester: 'lumber', mine: 'ore', refinery: 'metal', smith: 'tools', ranch: 'wool', tanner: 'leather', tailor: 'clothes', cobbler: 'shoes', hunter: 'meat', fletcher: 'arrows', armorer: 'armor', bookmaker: 'books' }[t];
				if(!good) continue;
				let fs = v.firms().filter(f => f.type() == t && (f.offered[good] || 0) > 0);
				if(fs.length < 2) continue;
				let sold = fs.map(f => f.sold[good] || 0), total = sold.reduce( (a, b)=> a + b, 0);
				if(!(total > 0) ) continue;
				let x = spread[t] = spread[t] || {rounds: 0, sellingShare: 0, topShare: 0};
				x.rounds++; x.sellingShare += sold.filter(q => q > 0).length / fs.length; x.topShare += Math.max(...sold) / total;
			}
		});
		if(measuring) for(let v of V) for(let g of GOODS) {
			let p = v.marketPrices[g];
			if(!(p > 0) ) continue;
			let pv = prices[v.name] = prices[v.name] || {}, s = pv[g] = pv[g] || {sum: 0, n: 0};
			s.sum += Math.log(p); s.n++;
		}
	}
	const out = {job, closures: r('numBankrupt') - closures0, villages: {}};
	for(let v of V) {
		let p = {};
		for(let g in prices[v.name] || {}) p[g] = Math.exp(prices[v.name][g].sum / prices[v.name][g].n);
		out.villages[v.name] = {households: v.count('pop'), growth: v.count('pop') / at[v.name], firms: Object.fromEntries(TRADES.map(t => [t, v.count(t)]) ), busy: stats[v.name] || {}, prices: p};
	}
	out.history = history;
	out.why = why;
	out.capitalLost = r.capitalLost || 0;
	out.salvaged = r.salvaged || 0;
	out.wornOut = r.wornOut || 0;
	out.toFull = r.toFull || [];
	out.closed = closed;
	out.spells = spells;
	out.rent = {paid: r.rentPaid || 0, closed: r.rentClosed || 0, levels: r.rentLevels || 0};
	out.births = births.map(b => ({type: b.type, village: b.village, year: b.year, busy: b.busy, from: !b.firm.parent ? 'noble' : r('hasMaster')(b.firm) ? 'workshop' : 'expansion'}) );
	out.spread = spread;
	out.lacking = {}; // village -> share of households that went without clothes, and shoes, at their last upkeep
	for(let v of V) { let pops = v.firms().filter(f => f.type() == 'pop'); out.lacking[v.name] = {clothes: pops.filter(f => f.lacking.includes('clothes') ).length / (pops.length || 1), shoes: pops.filter(f => f.lacking.includes('shoes') ).length / (pops.length || 1)}; }
	out.capital = {}; // trade -> average level at the end, all villages
	if(recipes.capital) for(let t of TRADES) { let fs = V.flatMap(v => v.firms().filter(f => f.type() == t && f.capital !== undefined) ); if(fs.length) out.capital[t] = fs.reduce( (a, f)=> a + f.capital, 0) / fs.length; }
	if(job.keep) out.r = r;
	return out;
}

if(require.main !== module) { module.exports = {load, run, VARIANTS, addCapital, addRent}; return; }
if(serveWorker(run) ) return;

const seeds = +(process.argv[2] || 6), variants = (process.argv[3] || 'base').split(','), jobs = [];
for(let variant of variants) { if(!VARIANTS[variant]) throw new Error('no variant ' + variant); for(let seed = 1; seed <= seeds; seed++) jobs.push({seed, variant}); }
const started = Date.now();
inParallel(__filename, jobs, done => process.stderr.write(done + '/' + jobs.length + '\r') ).then(results => {
	if(process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, 'capacity-results.json'), JSON.stringify(results) );
	const mean = xs => xs.length ? xs.reduce( (a, b)=> a + b, 0) / xs.length : NaN;
	const names = Object.keys(results[0].villages);
	const pct = x => isNaN(x) ? '-' : Math.round(100 * x) + '%';
	// sums the counts over worlds, villages and seasons given
	const busyOf = (rs, trade, vs=names, seasons=[0, 1, 2, 3])=> {
		let ticks = 0, ran = 0, full = 0;
		for(let w of rs) for(let v of vs) { let t = w.villages[v].busy[trade]; if(t) for(let s of seasons) { ticks += t[s].ticks; ran += t[s].ran; full += t[s].full; } }
		return {busy: ran / ticks, full: full / ticks, short: (ticks - ran - full) / ticks};
	};
	console.log('\n' + (END - ARRIVES) / 300 + ' years after the player arrives, ' + seeds + ' seeds; measured over the final year. ' + ((Date.now() - started) / 1000).toFixed(0) + 's');
	for(let variant of variants) {
		let rs = results.filter(w => w.job.variant == variant);
		console.log('\n=== ' + variant + ' ===   closures a world: ' + mean(rs.map(w => w.closures) ).toFixed(0) +
			'   households: ' + names.map(n => mean(rs.map(w => w.villages[n].households) ).toFixed(0) + ' (' + mean(rs.map(w => w.villages[n].growth) ).toFixed(2) + 'x)').join(' / ') +
			'   villages under 20 households: ' + rs.reduce( (s, w)=> s + names.filter(n => w.villages[n].households < 20).length, 0) + ' of ' + rs.length * names.length);
		console.log('trade'.padEnd(10) + 'busy  (shelves full / short of inputs)'.padEnd(40) + 'by season W Sp Su F'.padEnd(24) + names.map(n => (n + ' busy, firms').padStart(22) ).join('') );
		for(let t of TRADES) {
			let all = busyOf(rs, t);
			if(isNaN(all.busy) ) continue;
			console.log(t.padEnd(10) + (pct(all.busy).padStart(4) + '  (' + pct(all.full) + ' / ' + pct(all.short) + ')').padEnd(40) +
				[0, 1, 2, 3].map(s => pct(busyOf(rs, t, names, [s]).busy).padStart(5) ).join('').padEnd(24) +
				names.map(n => (pct(busyOf(rs, t, [n]).busy) + ', ' + mean(rs.map(w => w.villages[n].firms[t]) ).toFixed(1) ).padStart(22) ).join('') );
		}
		const toFull = [].concat(...rs.map(w => w.toFull || []) ).map(x => x.ticks).sort( (a, b)=> a - b);
		if(toFull.length) console.log('capital: from the first level to a full set, in ticks: median ' + toFull[Math.floor(toFull.length / 2)] + ', ' + Math.round(100 * toFull.filter(t => t <= 75).length / toFull.length) + '% within a season, ' + Math.round(toFull.length / rs.length) + ' full sets bought a world');
		if(rs[0].capital && Object.keys(rs[0].capital).length) console.log('capital: ' + mean(rs.map(w => w.capitalLost) ).toFixed(0) + ' levels lost for unpaid upkeep, ' + mean(rs.map(w => w.wornOut || 0) ).toFixed(0) + ' worn out, a world; average level at the end: ' + TRADES.filter(t => rs[0].capital[t] !== undefined).map(t => t + ' ' + mean(rs.map(w => w.capital[t] || 0) ).toFixed(1) ).join(', ') );
		// closures by trade: total a world, how many for want of money, and by year (0 = before the player arrives)
		let cl = rs.flatMap(w => w.closed), years = [...new Set(cl.map(c => c.year) )].sort( (a, b)=> a - b);
		console.log('closures a world by trade: total (no money) | by year ' + years.join(' '));
		for(let t of TRADES) { let c = cl.filter(x => x.type == t); if(!c.length) continue;
			console.log('  ' + t.padEnd(10) + (c.length / rs.length).toFixed(1).padStart(6) + ' (' + (c.filter(x => x.why == 'noMoney').length / rs.length).toFixed(1) + ')'.padEnd(4) + ' | ' + years.map(y => (c.filter(x => x.year == y).length / rs.length).toFixed(1).padStart(5) ).join('') ); }
		let bs = rs.flatMap(w => w.births || []);
		console.log('new firms a world by trade: firm expanding / master\'s child / noble | after arrival | parent busy lately (median) | by year ' + years.join(' '));
		for(let t of TRADES) { let b = bs.filter(x => x.type == t); if(!b.length) continue;
			let busy = b.map(x => x.busy).filter(x => x != null).sort( (a, c)=> a - c);
			let n = (f)=> (b.filter(f).length / rs.length).toFixed(1);
			console.log('  ' + t.padEnd(10) + n(x => x.from == 'expansion').padStart(6) + n(x => x.from == 'workshop').padStart(6) + n(x => x.from == 'noble').padStart(6)
				+ ' | ' + n(x => x.year >= 1).padStart(5) + ' | ' + (busy.length ? pct(busy[Math.floor(busy.length / 2)]) : '-').padStart(5)
				+ ' | ' + years.map(y => n(x => x.year == y).padStart(5) ).join('') ); }
		if(rs[0].rent && rs[0].rent.paid) console.log('rent a world: ' + mean(rs.map(w => w.rent.paid) ).toFixed(0) + ' paid, ' + mean(rs.map(w => w.rent.closed) ).toFixed(1) + ' firms closed for it, ' + mean(rs.map(w => w.rent.levels) ).toFixed(1) + ' levels lost for it');
		let farmsBy = names.map(n => n + ' ' + [0, 1, 2, 3, 4, 5, 6].map(y => { let i = y * 4 + 7; return mean(rs.map(w => (w.history[i] || w.history[w.history.length - 1]).villages[n].farm) ).toFixed(0); }).join('/') );
		console.log('farms at the start of each year after arrival: ' + farmsBy.join('   ') );
		console.log('households without clothes / shoes at the end: ' + names.map(n => n + ' ' + pct(mean(rs.map(w => w.lacking[n].clothes) )) + ' / ' + pct(mean(rs.map(w => w.lacking[n].shoes) )) ).join('   ') );
		console.log('sprint and wait: ticks a run of work / of idleness lasts, on average (weighted by ticks: what a tick is part of)');
		for(let t of TRADES) { let w = rs.flatMap(x => (x.spells[t] || {work: []}).work), i = rs.flatMap(x => (x.spells[t] || {idle: []}).idle);
			const wavg = (a)=> a.length ? (a.reduce( (s, x)=> s + x * x, 0) / a.reduce( (s, x)=> s + x, 0) ).toFixed(1) : '-';
			if(w.length || i.length) console.log('  ' + t.padEnd(10) + wavg(w).padStart(6) + ' / ' + wavg(i).padStart(6) ); }
		console.log('a market day, firms offering: share that sold anything / share of sales the top seller took (firms offering, typical)');
		for(let t of TRADES) { let xs = rs.map(w => w.spread && w.spread[t]).filter(Boolean); if(!xs.length) continue;
			let n = xs.reduce( (a, x)=> a + x.rounds, 0);
			console.log('  ' + t.padEnd(10) + pct(xs.reduce( (a, x)=> a + x.sellingShare, 0) / n).padStart(5) + ' / ' + pct(xs.reduce( (a, x)=> a + x.topShare, 0) / n) ); }
		console.log('short of inputs, why (share of those ticks): not worth making / can\'t afford / not for sale / other');
		for(let t of TRADES) {
			let w = {}; for(let x of rs) for(let k in (x.why[t] || {}) ) w[k] = (w[k] || 0) + x.why[t][k];
			let n = Object.values(w).reduce( (a, b)=> a + b, 0);
			if(n) console.log('  ' + t.padEnd(10) + ['notWorth', 'cantAfford', 'unavailable', 'other'].map(k => pct( (w[k] || 0) / n).padStart(6) ).join('') );
		}
		console.log('prices, final year (geometric mean): ' + names.map(n => '\n  ' + n.padEnd(10) + GOODS.map(g => g + ' ' + (mean(rs.map(w => w.villages[n].prices[g]).filter(x => x > 0) ) || 0).toPrecision(3) ).join('  ') ).join('') );
	}
});
