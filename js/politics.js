// Politics by class (the author, 2027-01-01): what a town would decide, from how much power each class has and how much it wants or doesn't want each thing.
// It reads the economy, works out a decision and shows it on the Village tab (The town's choice, in village-subjects.js). Of the town's choice only war is carried out so far (decideOnWar in
// parties.js). Besides that it votes on two laws of their own, and both are carried out: LAWS, at the bottom. What was measured, and what's left to decide, is in
// notes/class-politics.md and notes/market-tax.md. No DOM in here.
//
//   power: the luxuries a class used up in the last year
//   wants: a class's interests are fixed (POLICIES below; the author: "we can hardcode what a class wants"). How much it wants each is worked out from
//     its dealings, prices elsewhere, and hunger
//   the vote: power times want, for and against. A town keeps what it chose last until something else clearly beats it
//
// Peace, tribute and monopolies get a place in POLICIES once there are treaties. Tolls on another town's merchants go there too: "tolls are a peace concession or war demand" (the author)

// The men at arms' luxuries count for the nobles, who pay for them
const CLASSES = ['worker', 'craftsman', 'artisan', 'noble'];
const classOf = (kind)=> kind == 'soldier' ? 'noble' : kind;

// ---- power ----
// Luxuries are everything a household uses but food: clothes, shoes, treats and books, and the finery of nobles and of rich families with a shop. Each counts for what it's worth next to the
// others (NEEDS.finery in needs.js) and not for what it cost, or dear clothes would give more power than cheap ones. Arms don't count
const TREAT_WORTH = NEEDS.finery.ale;
// what a household or a noble used in its last upkeep period, in luxuries worth a set of clothes each
function luxuriesOf(firm) {
	if(firm.typeName == 'noble') return firm.fineryUsed;
	let sum = firm.has('books', 1) ? NEEDS.finery.books / BOOK_LASTS : 0;
	for(let good in COMFORTS)
		if(!firm.lacking.includes(good) ) sum += COMFORTS[good] * (good == 'treat' ? TREAT_WORTH : NEEDS.finery[good]);
	return sum + firm.fineryUsed;
}

// how much food it's short of, to get by for a season on what it has and what its money buys. 0: it isn't hungry
function foodShort(pop, price) {
	return price > 0 ? Math.max(0, RECIPES.pop.store.food - pop.stock('food') - pop.inventory.money / price) : 0;
}

// for livesLog (market.js), with the other counts there: {luxuries: {class: how many}, hungry: workers' families, short: the food all families are short of,
// laws: which it has, taxed and fed: what the nobles have had from the market tax and given to the hungry so far, yearTaxed and yearFed: in the last year}
function politicalCount(village) {
	let {taxed, fed} = village, before = village.livesLog.find( ({tick})=> tick >= ticks - YEAR_LENGTH), then = before ? before.politics : {taxed: 0, fed: 0};
	let count = {luxuries: {}, hungry: 0, short: 0, laws: Object.assign({}, village.laws), taxed, fed, yearTaxed: taxed - then.taxed, yearFed: fed - then.fed}, price = village.priceOf('food');
	for(let name of CLASSES) count.luxuries[name] = 0;
	for(let firm of village.firmList) {
		if(firm.bankrupt || (firm.typeName != 'pop' && firm.typeName != 'noble') ) continue;
		let name = firm.typeName == 'noble' ? 'noble' : classOf(kindOf(firm) );
		count.luxuries[name] += luxuriesOf(firm);
		if(firm.typeName == 'noble' || firm.isSoldier) continue;
		let short = foodShort(firm, price);
		count.short += short;
		if(short && name == 'worker') count.hungry++;
	}
	return count;
}

// ---- what each class lives on ----
// What each class has bought and sold over about the last year, its shops too, and the land's firms by themselves: they pay the nobles rent.
// Kept like usualPrices: every day it's noted fades it a little. Only one market day in five, which is plenty to go by, and saves work
const DEALS_EVERY = 15; // ticks
const DEALERS = CLASSES.concat('land');
const newDealings = ()=> Object.fromEntries(DEALERS.map(name => [name, {bought: {}, sold: {}, spent: 0, got: 0}]) );
function dealerOf(firm) {
	if(firm.typeName == 'pop') return firm.isSoldier ? null : kindOf(firm); // men at arms buy gear with the noble's money
	return firm.owner ? null : TRADE_DEALERS[firm.typeName]; // not a player's, nor the player
}
const TRADE_DEALERS = {'noble': 'noble'};
for(let type in FIRM_CLASSES)
	TRADE_DEALERS[type] = GUILD_TRADES.includes(type) ? 'artisan' : CRAFT_TRADES.includes(type) ? 'craftsman' : 'land';
function noteDeal(seller, buyer, good, cost) {
	let {dealings} = seller.village, from = dealings[dealerOf(seller)], to = dealings[dealerOf(buyer)];
	if(from) {
		from.sold[good] = (from.sold[good] || 0) + cost;
		from.got += cost;
	}
	if(to) {
		to.bought[good] = (to.bought[good] || 0) + cost;
		to.spent += cost;
	}
}
function nextDealings(village) { // after each market day
	village.notesDeals = ticks % DEALS_EVERY < TRADE_INTERVAL;
	if(!village.notesDeals) return;
	let keep = 1 - DEALS_EVERY / YEAR_LENGTH;
	for(let name in village.dealings) {
		let dealer = village.dealings[name];
		for(let good in dealer.bought) dealer.bought[good] *= keep;
		for(let good in dealer.sold) dealer.sold[good] *= keep;
		dealer.spent *= keep;
		dealer.got *= keep;
	}
}

// How much less a good costs in the cheapest other town, as a share of what it costs here, and how much less it costs here than in the dearest, as a share of
// what it costs there. Both by the usual prices of the last year, and 0 to 1
const pricesElsewhere = (village, good)=> villages.filter(other => other != village && ticks - other.lastSold[good] <= YEAR_LENGTH).map(other => other.usualPrices[good]);
function cheaperElsewhere(village, good) {
	let here = village.usualPrices[good], there = Math.min(...pricesElsewhere(village, good) );
	return here > 0 && there < here ? 1 - there / here : 0;
}
function dearerElsewhere(village, good) {
	let here = village.usualPrices[good], there = Math.max(...pricesElsewhere(village, good) );
	return here > 0 && there > here ? 1 - here / there : 0;
}
// the share of all a class pays, or gets, that's at stake if these goods cost what they do elsewhere
function atStake(village, dealer, side, goods, gap) {
	let deals = village.dealings[dealer], all = side == 'bought' ? deals.spent : deals.got;
	return all > 0 ? goods.reduce( (sum, good)=> sum + (deals[side][good] || 0) * gap(village, good), 0) / all : 0;
}

// ---- what they want ----
const FROM_LAND = ['wheat', 'meat', 'ore', 'lumber', 'coal', 'wool', 'skins'];
const RAW_MATERIALS = ['ore', 'lumber', 'coal', 'wool', 'skins'];
const CRAFT_GOODS = ['flour', 'bread', 'metal', 'tools', 'leather', 'arrows']; // the craftsmen's
const GUILD_GOODS = ['clothes', 'shoes', 'ale', 'armor', 'books', 'steel']; // the artisans'

// War (the author, 2027-01-01): nobles want the hamlet's goods, less if they have fewer men than the town that holds it, and craftsmen want its raw materials. Artisans and
// craftsmen want peace, as it's their sons who serve: the more of them are rich, the more there is to lose, and the more men a town has lost, the more they're against it.
// Workers have no say in it until there's a militia that pays them
const FEARS_WAR = 0.25; // how much a class that's all rich would be against it
function fearOfWar(village, kind) {
	let families = village.firmList.filter(pop => pop.typeName == 'pop' && !pop.bankrupt && kindOf(pop) == kind);
	let rich = families.filter(pop => pop.inventory.money - pop.rainyDay() >= EXPAND_SAVINGS * expansionCost(pop) || pop.wantsToArm() );
	return Math.min(1, (families.length ? rich.length / families.length * FEARS_WAR : 0) + lostLately(village) );
}

// what it would bring the nobles, next to what the land does
function landToWin(village) {
	let hamlet = hamletWanted(village), theirs = townCalled(hamlet.owner).menAtArms();
	return Math.min(1, yearOfHamlet(village, hamlet) / Math.max(1, village.dealings.land.got) ) * Math.min(1, village.menAtArms() / Math.max(1, theirs) );
}

// Each policy, and how much each class that cares wants it: 0 to 1, the share of its living that's at stake. Below 0 it's against.
// about: the hamlet it's for. Without one they can't choose it now. also: what everyone wants it for besides, in the same numbers.
// Who wants what is the author's (2027-01-01). Who's against it is ours, whoever pays for it: take a line out, and that class no longer minds
const POLICIES = {
	war: {
		name: 'Go to war for a hamlet',
		about: hamletWanted,
		also: warSpirit,
		wants: {
			noble: landToWin,
			craftsman: (village)=> atStake(village, 'craftsman', 'bought', RAW_MATERIALS.filter(good => good in hamletWanted(village).place.hamlet.makes), cheaperElsewhere) - fearOfWar(village, 'craftsman'),
			artisan: (village)=> -fearOfWar(village, 'artisan')
		}
	},
	food: {
		name: 'Bring in food',
		wants: {
			worker: (village)=> atStake(village, 'worker', 'bought', FOOD_GOODS, cheaperElsewhere),
			noble: (village)=> -atStake(village, 'land', 'sold', ['wheat', 'meat'], cheaperElsewhere) // their farms' rents
		}
	},
	materials: {
		name: 'Bring in raw materials',
		wants: {
			craftsman: (village)=> atStake(village, 'craftsman', 'bought', RAW_MATERIALS, cheaperElsewhere),
			noble: (village)=> -atStake(village, 'land', 'sold', RAW_MATERIALS, cheaperElsewhere)
		}
	},
	goods: {
		name: 'Sell the craftsmen\'s goods abroad',
		wants: {
			craftsman: (village)=> atStake(village, 'craftsman', 'sold', CRAFT_GOODS, dearerElsewhere),
			worker: (village)=> -atStake(village, 'worker', 'bought', CRAFT_GOODS, dearerElsewhere), // their bread
			artisan: (village)=> -atStake(village, 'artisan', 'bought', CRAFT_GOODS, dearerElsewhere) // their metal and leather
		}
	},
	tolls: {
		name: 'Put tolls on finished goods',
		wants: {
			artisan: (village)=> atStake(village, 'artisan', 'sold', GUILD_GOODS, cheaperElsewhere),
			worker: (village)=> -atStake(village, 'worker', 'bought', GUILD_GOODS, cheaperElsewhere) // the nobles pay more for their finery too, but the tolls are theirs
		}
	},
	exports: {
		name: 'Sell grain and raw materials abroad',
		wants: {
			noble: (village)=> atStake(village, 'land', 'sold', FROM_LAND, dearerElsewhere),
			worker: (village)=> -atStake(village, 'worker', 'bought', FOOD_GOODS, dearerElsewhere), // dearer bread
			craftsman: (village)=> -atStake(village, 'craftsman', 'bought', RAW_MATERIALS, dearerElsewhere),
			artisan: (village)=> -atStake(village, 'artisan', 'bought', RAW_MATERIALS, dearerElsewhere)
		}
	}
};
// Momentum (the author, 2027-01-01: "a momentum effect stopping immediate changes sounds good"): a town keeps what it chose, or nothing, until something else
// beats it by this much. 1 would be a whole town wanting it more than anything. How often they vote is every year for now: "that will be a play and feel thing,
// once we actually do these actions"
// A war has no momentum but its spirit, which fades (warSpirit in parties.js): it goes on for as long as it's what they want most
const VOTE_EVERY = 1; // years
const MOMENTUM = 0.03;
const momentumOf = (id)=> id == 'war' ? 0 : MOMENTUM;

// The politics of a town, from the counts of the last year: {power: {class: its share, 0 to 1}, policies: [{id, wants: {class: -1 to 1}, votes: {class: power
// times want}, extra: what everyone wants it for besides, score, hamlet, closed: if they can't choose it now}], the most wanted first, choice: the id of what they'd
// choose if they voted now, or null for nothing, laws: {id: how it stands, see lawStands}}. null until there's anything to go by
// gifts: {class: money a merchant puts behind it, in a year}. It counts as the luxuries it would buy there. Nobody can give any yet
function politicsOf(village, gifts={}) {
	let log = village.livesLog.filter(entry => entry.tick > ticks - YEAR_LENGTH), power = {};
	if(!log.length) return null;
	let worst = worstSeason(log);
	let finery = village.mixPriceOf('finery') * YEAR_LENGTH / UPKEEP_PERIOD; // what one a period costs for a year
	for(let name of CLASSES) {
		power[name] = meanOf(log, entry => entry.politics.luxuries[name]) + (gifts[name] && finery > 0 ? gifts[name] / finery : 0);
	}
	let all = CLASSES.reduce( (sum, name)=> sum + power[name], 0);
	if(!(all > 0) ) return null;
	for(let name of CLASSES) power[name] /= all;
	let policies = Object.keys(POLICIES).map(id => {
		let {about, also} = POLICIES[id], hamlet = about && about(village), wants = {}, votes = {}, extra = also ? also(village) : 0, score = extra;
		if(about && !hamlet) return {id, closed: true, wants, votes, extra: 0, score: 0};
		for(let name in POLICIES[id].wants) {
			wants[name] = POLICIES[id].wants[name](village, worst);
			votes[name] = power[name] * wants[name];
			score += votes[name];
		}
		return {id, hamlet, wants, votes, extra, score};
	}).sort( (a, b)=> b.score - a.score);
	let best = policies.find( ({closed, score})=> !closed && score > 0) || {id: null, score: 0}, keeps = policies.find( ({id, closed})=> id == chosenBy(village) && !closed) || {id: null, score: 0};
	return {power, policies, choice: best.score - keeps.score >= momentumOf(keeps.id) ? best.id : keeps.id,
		laws: Object.fromEntries(Object.keys(LAWS).map(id => [id, lawStands(village, id, power, worst)]) )};
}
// for livesLog, with what politicalCount put there: {power: {class: its share}, support: {policy: its score} }, both null until there's anything to go by
function addStanding({politics: count}, politics) {
	count.power = politics && politics.power;
	count.support = politics && Object.fromEntries(politics.policies.map( ({id, score})=> [id, score]).concat(Object.entries(politics.laws).map( ([id, {score}])=> [id, score]) ) );
}
// Hunger counts as it was in the worst season: a town decides as the year ends, with the harvest just in, when last spring's hunger would hardly show.
// {hungry: the share of workers' families, short: the food all families were short of}
function worstSeason(log) {
	let seasons = [0, 1, 2, 3].map(ago => log.filter(({tick})=> Math.floor( (ticks - tick) / SEASON_LENGTH) == ago) ).filter(season => season.length);
	return seasons.map(season => ({short: meanOf(season, ({politics})=> politics.short), hungry: meanOf(season, ({politics, kinds})=> politics.hungry / Math.max(1, kinds.worker) )}) )
		.reduce( (worst, season)=> season.hungry > worst.hungry ? season : worst);
}
const meanOf = (log, number)=> log.reduce( (sum, entry)=> sum + number(entry), 0) / log.length;

// Every VOTE_EVERY years, as the year ends, each town votes: {year, choice, and for each law whether it has it}, the last ones in village.decisions. The laws come after the choice,
// so a war that has just begun counts
const DECISIONS_KEPT = 5;
// what it chose last: the id of a policy, or null for nothing
const chosenBy = (village)=> village.decisions.length ? village.decisions[village.decisions.length-1].choice : null;
function voteIfDue(village) {
	let year = yearOf(ticks) - 1, last = village.decisions[village.decisions.length-1];
	if(year < 1 || year % VOTE_EVERY || (last && last.year == year) ) return;
	let politics = politicsOf(village);
	village.decisions.push({year, choice: politics && politics.choice});
	decideOnWar(village, chosenBy(village) == 'war');
	if(politics) voteOnLaws(village);
	Object.assign(village.decisions[village.decisions.length-1], village.laws);
	if(village.decisions.length > DECISIONS_KEPT) village.decisions.shift();
}

// ---- laws ----
// Two votes of their own, beside the town's choice (the author, 2027-01-01): a town can only choose one thing a year, and then it couldn't feed anyone while it's at war. Each is there or not.
// It comes with MOMENTUM points for it, goes with as many against, and otherwise stays as it was. Measured in notes/market-tax.md
//   tax: a high market tax in place of a low one. "An increased tax (2 vs 5) would be something nobles wanted and craftsmen opposed"
//   bread: the nobles feed the hungry out of their own money
// wants: as in POLICIES, from -1 to 1
const LAWS = {
	tax: {
		name: 'A high market tax',
		wants: {
			noble: menItWouldPay,
			craftsman: (village)=> -shareTaxed(village, 'craftsman'),
			artisan: (village)=> -shareTaxed(village, 'artisan')
		}
	},
	// what it would take to see everyone through a season, out of the nobles' purse
	bread: {
		name: 'Feed the hungry',
		wants: {
			worker: (village, {hungry})=> hungry,
			noble: (village, {short})=> -Math.min(1, short * village.priceOf('food') / Math.max(1, nobleWealth(village).money) )
		}
	}
};
// how a law stands: {wants, votes: {class: power times want}, score, passes: would they have it if they voted now?}
function lawStands(village, id, power, worst) {
	let {wants: who} = LAWS[id], wants = {}, votes = {}, score = 0;
	for(let name in who) {
		wants[name] = who[name](village, worst);
		votes[name] = power[name] * wants[name];
		score += votes[name];
	}
	return {id, wants, votes, score, passes: score >= MOMENTUM || (village.laws[id] && score > -MOMENTUM)};
}
function voteOnLaws(village) {
	let {laws} = politicsOf(village);
	for(let id in LAWS) village.laws[id] = laws[id].passes;
	village.taxRate = village.laws.tax ? TAX_RATES.high : TAX_RATES.low;
}

// ---- the market tax ----
// The nobles take a share of everything sold at the market but work and food (the author, 2027-01-01: "a market tax low or high sounds promising", and "2% is the low end, it would go to
// 5% on high tax"). The seller pays it, a player too. Shops reckon with it in what they ask and in whether a lot is worth making (keptFrom), or they'd sell at a loss. The king gets none of it.
// Food is left out because its tax mostly comes out of the farms' rents, which the nobles get anyway, and bread got dearer
const TAX_RATES = {low: 0.02, high: 0.05};
const UNTAXED = new Set(['money', 'labor', 'wheat', 'flour', 'bread', 'meat']);
const isTaxed = (good)=> !UNTAXED.has(good);
// the part of a price that's left to whoever sells it
const keptFrom = (village, good)=> isTaxed(good) ? 1 - village.taxRate : 1;
// what's due on a sale, for doTrade
function taxOn(village, good, cost) {
	if(!isTaxed(good) ) return 0;
	let due = roundMoney(cost * village.taxRate);
	village.taxDue += due;
	return due;
}
// after each market day every house gets the same part. Nobles spend it like their rents
function collectTax(village) {
	let {nobles, taxDue} = village;
	village.taxDue = 0;
	village.taxed += taxDue;
	for(let noble of nobles) noble.inventory.money = roundMoney(noble.inventory.money + taxDue / nobles.length);
}

const PERIODS_A_YEAR = YEAR_LENGTH / UPKEEP_PERIOD;
// what a class, or the land, sold in the last year that's taxed. Only one market day in so many is noted, see nextDealings
const taxedSales = (village, dealer)=> Object.entries(village.dealings[dealer].sold).reduce( (sum, [good, money])=> sum + (isTaxed(good) ? money : 0), 0) * DEALS_EVERY / TRADE_INTERVAL;
// how much more of what a class's families earn a high tax would take than a low one. They can pass some of it on to their buyers, but that's not how they see it
function shareTaxed(village, kind) {
	let earned = village.firmList.reduce( (sum, pop)=> sum + (pop.typeName == 'pop' && !pop.bankrupt && kindOf(pop) == kind ? Math.max(0, pop.usualEarnings || 0) : 0), 0) * PERIODS_A_YEAR;
	return Math.min(1, (TAX_RATES.high - TAX_RATES.low) * taxedSales(village, kind) / Math.max(1, earned) );
}
// How many more men at arms it would pay the nobles for, next to those they have. At war they want all they can get. In peace no more than they could use: for the families with arms who wait to
// serve, and to make up for the men they lost in the last year. So war pushes the tax up, and it comes down again in peace
function menItWouldPay(village) {
	let {nobles} = village, more = (TAX_RATES.high - TAX_RATES.low) * DEALERS.reduce( (sum, dealer)=> sum + taxedSales(village, dealer), 0), serving = village.menAtArms();
	let men = nobles.length ? more / (nobles[0].soldierPay() * PERIODS_A_YEAR) : 0;
	if(!warOf(village) )
		men = Math.min(men, village.firmList.filter(pop => pop.typeName == 'pop' && wouldServe(pop) ).length + lostLately(village) * serving);
	return Math.min(1, men / Math.max(1, serving) );
}

// ---- bread for the hungry ----
// Where that's the law, each market day opens with the nobles giving every family that has neither food nor the money for it the price of MEALS_GIVEN upkeeps of food, which it then buys like
// anyone. So it costs them nothing while nobody goes hungry. Each family goes to the house it belongs to, like rents, and a house gives no more than FEED_SPENDING of its money in a day
const MEALS_GIVEN = 2;
const FEED_SPENDING = 0.5;
function feedHungry(village) {
	if(!village.laws.bread || !village.nobles.length) return;
	let {nobles} = village, price = village.priceOf('food'), meals = MEALS_GIVEN * RECIPES.pop.upkeepCost.food, left = nobles.map(noble => noble.inventory.money * FEED_SPENDING);
	for(let pop of village.firmList) {
		if(pop.typeName != 'pop' || pop.bankrupt || pop.isSoldier) continue;
		let gift = roundMoney( (meals - pop.stock('food') ) * price - pop.inventory.money), house = pop.firmNum % nobles.length;
		if(!(gift > 0) || gift > left[house]) continue;
		nobles[house].give(pop, 'money', gift);
		left[house] -= gift;
		village.fed += gift;
	}
}
