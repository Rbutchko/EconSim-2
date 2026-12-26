// What's going on in a village's trades: how many firms each has, whether they're working, and who holds the goods and the money.
// Only reads the simulation, never changes it. No DOM in here; village-ui.js shows it.

// in the order goods move: food, wood and metal, clothing, arms and books, then the households that work for all of them
const TRADES = ['farm', 'mill', 'baker', 'brewer', 'ranch', 'hunter', 'forester', 'mine', 'refinery', 'smith', 'tailor', 'tanner', 'cobbler',
	'fletcher', 'armorer', 'bookmaker', 'mint', 'pop'];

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

// one trade: {type, count, cap, makes: [{good, amount, level}], waiting, stopped, reason, holds}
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

// who holds the village's money: [{name, count, money, share}], most first
function moneyReport(village) {
	let groups = {};
	for(let firm of village.firms() ) {
		let name = firm.isSoldier ? 'soldier' : firm.type();
		let group = groups[name] = groups[name] || {name, count: 0, money: 0};
		group.count++;
		group.money += firm.inventory.money;
	}
	let total = Object.values(groups).reduce( (sum, group)=> sum + group.money, 0);
	return Object.values(groups).map(group => Object.assign(group, {share: group.money / total}) ).sort( (a, b)=> b.money - a.money);
}
