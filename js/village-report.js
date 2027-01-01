// What's going on in a village's trades: how many firms each has, whether they're working, and who holds the goods and the money.
// Only reads the simulation, never changes it. No DOM in here; village-ui.js shows it.

// in the order goods move: food, wood and metal, clothing, arms and books, then the households that work for all of them
const TRADES = ['farm', 'mill', 'baker', 'brewer', 'ranch', 'hunter', 'forester', 'mine', 'refinery', 'smith', 'tailor', 'tanner', 'cobbler',
	'fletcher', 'armorer', 'bookmaker', 'collier', 'coalmine', 'steelsmith', 'mint', 'pop'];

// adds up what firms hold: good -> amount, money included
function holdings(firms) {
	let total = {};
	for(let firm of firms) {
		for(let good in firm.inventory)
			total[good] = (total[good] || 0) + firm.inventory[good];
	}
	return total;
}

// unsold stock, in words. 1 is as much as the makers like to keep; they raise prices below that and cut them above it
function stockLevel(amount, comfortable) {
	let ratio = amount / comfortable;
	return ratio < 0.15 ? 'almost none' : ratio < 0.6 ? 'running low' : ratio <= 1.2 ? 'enough' : 'plenty';
}

// one trade: {type, count, cap, steel, makes: [{good, amount, level}], waiting, stopped, reason, holds}
// steel: how many have a full set of steel tools, null for a trade that has no use for them
// waiting: how many make nothing because they have plenty unsold. stopped: how many can't work, and reason is the commonest why
function tradeReport(village, type) {
	let firms = village.firms().filter(firm => firm.type() == type && !firm.isSoldier); // men at arms don't work
	let goods = firms.length ? Object.keys(firms[0].producedGoods).filter(good => good != 'money') : [];
	let reasons = {}, waiting = 0;
	for(let firm of firms) {
		let reason = whatStops(firm);
		if(isOverstocked(firm) ) waiting++;
		else if(reason) reasons[reason] = (reasons[reason] || 0) + 1;
	}
	return {
		type, waiting,
		count: firms.length,
		cap: village.caps[type],
		steel: type in STEEL_SHOPS ? firms.filter(firm => firm.hasSteel).length : null,
		makes: goods.map(good => {
			// work doesn't keep between markets: what was left of it is what nobody hired at the last one
			let left = (firm)=> good == 'labor' ? (firm.offered.labor || 0) - (firm.sold.labor || 0) : firm.forSale(good);
			let amount = firms.reduce( (sum, firm)=> sum + left(firm), 0);
			let comfortable = firms.reduce( (sum, firm)=> sum + TARGET_STOCK_LOTS * expectedOutput(firm, good), 0);
			return {good, amount, level: stockLevel(amount, comfortable)};
		}),
		stopped: Object.values(reasons).reduce( (sum, count)=> sum + count, 0),
		reason: Object.keys(reasons).sort( (a, b)=> reasons[b] - reasons[a])[0],
		holds: holdings(firms)
	};
}

// Where each good is: {good, makers, users, homes, total, marketDays}
// makers have it to sell, other trades to use, and homes (households, men at arms and the noble) to live on.
// marketDays: how long the makers' stock lasts at the last market day's sales. null if nothing was sold
function goodsReport(village) {
	let firms = village.firms();
	return Object.keys(firms[0].inventory).filter(good => good != 'money').map(good => {
		let held = {makers: 0, users: 0, homes: 0};
		for(let firm of firms) {
			let group = firm.producedGoods[good] ? 'makers' : firm.type() == 'pop' || firm.type() == 'noble' ? 'homes' : 'users';
			held[group] += firm.inventory[good];
		}
		let sold = (village.roundTrades[good] || {amount: 0}).amount;
		return Object.assign(held, {good, total: held.makers + held.users + held.homes, marketDays: sold > 0 ? held.makers / sold : null});
	});
}

// who holds the village's money: [{name, count, money, share}], most first. The households by what they live by (KINDS in market.js), without what's in their shops
function moneyReport(village) {
	let groups = {};
	for(let firm of village.firms() ) {
		let name = firm.type() == 'pop' ? kindOf(firm) : firm.type();
		let group = groups[name] = groups[name] || {name, count: 0, money: 0};
		group.count++;
		group.money += firm.inventory.money;
	}
	let total = Object.values(groups).reduce( (sum, group)=> sum + group.money, 0);
	return Object.values(groups).map(group => Object.assign(group, {share: group.money / total}) ).sort( (a, b)=> b.money - a.money);
}

// ---- how people live ----
// Three numbers historians use to tell how a town was doing before there were statistics (the author, 2026-12-29: "maybe some other obscure
// measures of wealth and productivity that are good for modeling pre modern societies?"). In tests each of them told something about the year
// after, in all three towns, see notes/town-numbers.md
const middleOf = (numbers)=> numbers.sort( (a, b)=> a - b)[Math.floor(numbers.length / 2)];

// What a typical family earns, as a share of a decent living: its own food, clothes, shoes and treats, at their usual prices. Historians call
// it the welfare ratio. Only families that work for wages, and after the food that work takes. null while nobody has earned anything yet
function livingEarned(village) {
	let earnings = village.firms().filter(firm => firm.type() == 'pop' && firm.works() && firm.usualEarnings !== null).map(pop => pop.usualEarnings);
	let needs = Object.assign({}, RECIPES.pop.upkeepCost, COMFORTS);
	let living = Object.keys(needs).reduce( (sum, good)=> sum + needs[good] * village.usualPriceOf(good), 0);
	return earnings.length && living > 0 ? middleOf(earnings) / living : null;
}

// How many seasons all the food in the village would last its households, whoever has it, with the grain and flour made into bread.
// They eat what they like to have at home in a season (Pop.store). In a bad year they eat less, so this isn't how long until it's gone
function foodLasts(village) {
	let {mill, baker} = RECIPES, held = holdings(village.firms() ), households = village.count('pop');
	let flour = held.flour + held.wheat * mill.producedGoods.flour / mill.produceCost.wheat;
	let food = held.bread + held.meat + flour * baker.producedGoods.bread / baker.produceCost.flour;
	return households ? food / households / RECIPES.pop.store.food : null;
}

// How far a village is industrialized, and what keeps it from more: {trades: [{type, count, steel}], makers, forSale, set, would, could, needed, mostly, mill}
// trades: of each that could use steel tools, how many have them. makers: steelsmiths. set: what a set costs, where there's none to buy what it would have to
// (steelSetCost), and null if nobody can tell. would: shops it would pay for, and could: how many of those have the money, both by the rules the families and the
// nobles go by. With a steelsmith, only shops without steel. needed: how many it takes before a noble founds one. mostly: the goods that make up
// most of what it would cost. mill: is that mainly the mill, which costs less the more shops share it?
function steelReport(village) {
	let firms = village.firms(), makers = village.count('steelsmith'), shops = firms.filter(firm => firm.type() in STEEL_SHOPS);
	let trades = Object.keys(STEEL_SHOPS).map(type => {
		let them = shops.filter(shop => shop.type() == type);
		return {type, count: them.length, steel: them.filter(shop => shop.hasSteel).length};
	});
	let set = makers ? STEEL_SET * steelPrice(village) || null : steelSetCost(village);
	let would = set === null ? [] : shops.filter(shop => !(makers && shop.hasSteel) && steelWouldPay(shop, set) );
	let recipe = village.recipeOf('steelsmith'), sales = steelNeeded(village), costs = {}, pieces = 0, mill = 0;
	for(let good of new Set(Object.keys(recipe.produceCost).concat(Object.keys(recipe.upkeepCost) ) ) ) {
		let inPiece = (recipe.produceCost[good] || 0) * village.priceOf(good), inMill = UPKEEP_RISE * (recipe.upkeepCost[good] || 0) * village.priceOf(good) / sales;
		costs[good] = inPiece + inMill;
		pieces += inPiece;
		mill += inMill;
	}
	let dearest = Object.keys(costs).sort( (a, b)=> costs[b] - costs[a]);
	return {
		trades, makers, set, needed: steelBuyers(village),
		forSale: firms.some(firm => firm.type() == 'steelsmith' && firm.inventory.steel >= 1),
		would: would.length,
		could: would.filter(shop => canPaySteel(shop, set) ).length,
		mostly: dearest.slice(0, costs[dearest[0]] > (pieces + mill) / 2 ? 1 : 2),
		mill: mill > pieces
	};
}

// What the nobles have, and what share that is of everyone's savings, the households' and theirs. Not what the trades have to work with
function nobleWealth(village) {
	let moneyOf = (type)=> village.firms().reduce( (sum, firm)=> sum + (firm.type() == type ? firm.inventory.money : 0), 0);
	let money = moneyOf('noble'), all = money + moneyOf('pop');
	return {money, share: all > 0 ? money / all : 0};
}

// Who lives there, by what they do (KINDS in market.js): [{kind, count, growth, savings, armed}]. growth: how many more than a year ago, null in the
// first year. savings: what the middle one has put by, not counting what's in an artisan's shop. armed: how many own a full set of arms; men at arms
// all have theirs, however worn
function whoLives(village) {
	let pops = village.firms().filter(firm => firm.type() == 'pop' && !firm.bankrupt), then = yearBefore(village, ticks);
	return KINDS.map(kind => {
		let them = pops.filter(pop => kindOf(pop) == kind);
		return {kind, count: them.length, growth: then ? them.length - then.kinds[kind] : null, savings: them.length ? middleOf(them.map(pop => pop.inventory.money) ) : null,
			armed: them.filter(pop => pop.isSoldier || pop.hasAll(SOLDIER_KIT) ).length};
	});
}

// What keeps the nobles from having more men at arms: {serving, canPay, willing, masters, nobles}
// canPay: how many they could keep, as in Noble.sizeArmy. willing: households that would serve if they were asked
// masters: artisans and craftsmen who own the arms too, but stay in their shops. Only the artisans' sons serve
function armyReport(village) {
	let {nobles} = village, pay = nobles.length ? nobles[0].soldierPay() : 0;
	let armed = village.firms().filter(pop => pop.type() == 'pop' && !pop.bankrupt && !pop.isSoldier && pop.hasAll(SOLDIER_KIT) );
	let willing = armed.filter(pop => wouldServe(pop) ).length;
	let canPay = nobles.reduce( (sum, noble)=> sum + Math.max(noble.soldiers.length, Math.floor(noble.inventory.money / (pay * PAY_IN_RESERVE) ) ), 0);
	return {serving: village.menAtArms(), canPay, willing, masters: armed.length - willing, nobles: nobles.length};
}
