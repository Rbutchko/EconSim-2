#!/usr/bin/env node
// Do a player's warehouses (js/holdings.js) keep to their rules? No goods or money may be lost or come from nothing.
//
//   npm run holdings               4 worlds, 2 years each with a warehouse trading at whatever the prices are
//   node tools/holdings.js --worlds 8
//
// On every market day the goods and money of everyone who trades are counted before and after. It exits 1 if anything is off.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player', 'holdings'];
const PAGE_ORDER = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a + '.js') - PAGE_ORDER.indexOf('js/' + b + '.js') );
const YEARS = 2;

function load() {
	const errors = [];
	const code = FILES.map(file => fs.readFileSync(path.join(__dirname, '..', 'js', file + '.js'), 'utf8') ).join('\n');
	const run = vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })')({log() {}, error: (...words)=> errors.push(words.join(' '))});
	return {run, errors};
}

function world({seed}) {
	const {run, errors} = load(), wrong = [];
	const say = (what)=> { if(wrong.length < 10) wrong.push('tick ' + run('ticks') + ': ' + what); };
	run('verbose = false; seedRandom(' + seed + '); start(undefined, THREE_VILLAGES); while(ticks < PLAYER_ARRIVES) step(); player = new Player(villages[0]); openHolding(player)');
	const player = run('player'), holding = player.holdings[0], step = run('step'), home = holding.village;
	if(holding.paidTo - run('ticks') != 900 || holding.rent() != 2.5 * 2073.6 + 2 * 576) wrong.push('not three free years, or another rent: ' + holding.rent() );
	holding.paidTo = Infinity; // without rent, until its own test at the end

	// everyone in the village, before and after its market, with every holding there. A holding's money is counted once, not for each warehouse
	const count = ()=> {
		let total = {money: home.holdings.reduce( (sum, one)=> sum + one.money, 0)};
		for(const one of home.firms().concat(home.visitors, ...home.holdings.map(one => one.warehouses.concat(one.firms) ) ) )
			for(const good in one.inventory)
				if(good != 'money' || !one.owner) total[good] = (total[good] || 0) + one.inventory[good];
		return total;
	};
	let trades = 0;
	run('(wrap)=> { let real = doTrade; doTrade = (...args)=> wrap(real, args); }')( (real, args)=> {
		const [seller, buyer, good, amount, price] = args, own = (firm)=> firm.owner || firm;
		if(own(seller) == own(buyer) ) say('they traded ' + good + ' with themselves');
		if(buyer.owner && price > (good == 'labor' ? buyer.hiring.price() : buyer.orders.buy.price) ) say(buyer.name() + ' paid more than it may');
		if(seller.owner && price < seller.orders.sell.price) say(seller.name() + ' sold for less than it may');
		if(seller.owner || buyer.owner) trades++;
		return real(...args);
	});
	run('(wrap)=> { let real = doTrades; doTrades = (village)=> wrap(real, village); }')( (real, village)=> {
		if(village != home) return real(village);
		const before = count();
		real(village);
		const after = count();
		const finery = run('MIXES.finery'); // rich families use that up as they buy it, see buyFinery
		for(const good in after)
			if(Math.abs(after[good] - before[good]) > 0.01 && !(good in finery && after[good] < before[good]) ) say(good + ' went from ' + before[good] + ' to ' + after[good]);
	});
	const rules = ()=> {
		if(!(holding.money >= 0) ) say('the holding has ' + holding.money);
		for(const warehouse of holding.warehouses) {
			let weight = 0, kinds = 0;
			for(const good in warehouse.inventory) {
				if(good == 'money') continue;
				const amount = warehouse.inventory[good];
				if(!(amount >= 0) ) say(warehouse.name() + ' has ' + amount + ' ' + good);
				if(amount > 0) { kinds++; weight += amount * run('weightOf')(good); }
			}
			if(weight > run('WAREHOUSE_SIZE') ) say(warehouse.name() + ' holds ' + weight);
			if(kinds > 1) say(warehouse.name() + ' holds ' + kinds + ' goods');
			if(!(warehouse.cost > -0.01) ) say(warehouse.name() + ' cost ' + warehouse.cost);
		}
	};
	const pass = (ticks, each)=> { for(let i = 0; i < ticks; i++) { step(); rules(); if(each) each(); } };
	const expect = (what, holds)=> { if(!holds) say(what); };
	const market = (good)=> home.marketPrices[good];

	// ---- money: only what they have, and only while they're there ----
	player.inventory.money = 3000;
	expect('put in 2000', holding.putIn(2000) == 2000 && holding.money == 2000 && player.inventory.money == 1000);
	expect('put in no more than they have', holding.putIn(5000) == 1000 && player.inventory.money == 0);
	expect('take out no more than there is', holding.takeOut(Infinity) == 3000 && holding.money == 0);
	holding.putIn(2500);

	// ---- the board: wherever the boxes are put, none lies on another or off the board ----
	const spots = ()=> holding.boxes().map(box => box.at.col + ' ' + box.at.row);
	expect('side by side at first', spots().join() == '0 0,1 0,2 0,3 0,1 2');
	for(let i = 0; i < 300; i++) {
		const box = holding.boxes()[i % 5], col = (i * 7 % 23) / 2 - 2, row = (i * 5 % 13) / 2 - 1;
		if(i % 10 == 9) holding.fitBoard(4 + i % 7); // the window gets wider or narrower
		else holding.moveBox(box, col, row);
		expect('each box has its own place: ' + spots(), new Set(spots() ).size == 5 && holding.boxes().every( ({at})=> at.col >= 0 && at.col < holding.board.cols && at.row >= 0 && at.row < holding.board.rows) );
	}
	holding.fitBoard(9);
	holding.boxes().forEach( (box, i)=> holding.moveBox(box, 8 - i, i) );
	const put = spots();
	expect('they go where they are put', put.join() == '8 0,7 1,6 2,5 3,4 4');
	holding.fitBoard(4);
	expect('there are enough places on a phone', holding.board.cols * holding.board.rows >= 24 && holding.boxes().every(box => box.at.col < 4) );
	holding.fitBoard(9);
	expect('and back once there is room again', spots().join() == put.join() );

	// ---- it fills up, and keeps its order. Then it sells out, and once that's stopped it's free for another good ----
	const [one, two, , four] = holding.warehouses;
	one.setOrder('wheat', 'buy', market('wheat') * 1.5);
	pass(12);
	expect('nobody to carry it in, so it buys nothing', one.amount() == 0 && one.waitsFor() == 'price' && holding.money == 2500);
	one.clearOrder('buy');
	const payWell = ()=> holding.hiring.setPrice(home.usualPrices.labor * 3), PER_LOAD = run('WAREHOUSE_HANDS'), hired = ()=> holding.log.filter(entry => entry.side == 'hire').reduce( (sum, entry)=> sum + entry.amount, 0);
	payWell();
	expect('a price it can have', one.setOrder('wheat', 'buy', market('wheat') * 1.5) );
	expect('it buys or it sells', one.setOrder('wheat', 'sell', market('wheat') ) && !one.orders.buy && one.side() == 'sell');
	one.turn();
	expect('turned around', !one.hasOrders() && one.side() == 'buy' && one.setOrder('wheat', 'buy', market('wheat') * 1.5) );
	pass(60);
	expect('one good at a time', !one.setOrder('flour', 'buy', market('flour') ) && one.good == 'wheat');
	expect('full of wheat, holds ' + one.amount(), one.amount() == 50 && !!one.orders.buy);
	expect('carried in by ' + hired(), hired() == PER_LOAD && one.work < 1e-6 && Math.abs(one.workCost) < 0.01 && one.inventory.labor == 0);
	// it's the cheapest seller now, and their other warehouse and their cart want wheat: they still don't buy it from themselves
	one.setOrder('wheat', 'sell', market('wheat') * 0.5);
	two.setOrder('wheat', 'buy', market('wheat') * 1.5);
	player.easyOrder('wheat', 'buy');
	pass(60);
	expect('sold out, holds ' + one.amount(), one.amount() == 0 && !!one.orders.sell && one.good == 'wheat');
	one.clearOrder('sell');
	expect('free again', one.good === null);
	expect('the other bought elsewhere', two.amount() == 50);

	// ---- again and again, all four, beside a cart in the same goods, while the player comes and goes ----
	const goods = ['tools', 'wheat', 'meat', 'wheat']; // the last one sells what the second one buys, when the player is there to carry it over
	holding.warehouses.forEach( (warehouse, i)=> {
		warehouse.setOrder(goods[i], i == 3 ? 'sell' : 'buy', home.usualPrices[goods[i]] * 0.95);
	});
	player.inventory.money = 2000;
	const crestwood = run('villages')[1];
	let away = 0;
	pass(YEARS * 300, ()=> {
		if(player.village == home) run('moveGoods')(player, {warehouse: 1}, {warehouse: 3});
		if(player.village == home && !player.busy() ) {
			if(player.inventory.wheat > 0) player.easyOrder('wheat', 'sell');
			else if(run('ticks') % 100 == 50) player.travelTo(crestwood);
			else if(run('ticks') % 7 == 0) player.easyOrder('wheat', 'buy');
		}
		else if(player.village == crestwood) player.travelTo(home);
		if(!player.village) {
			const sent = player.inventory.money;
			away++;
			expect('no money in or out from the road', holding.putIn(100) == 0 && holding.takeOut(100) == 0 && player.inventory.money == sent);
			expect('no orders from the road', !four.setOrder('wheat', 'buy', 1) );
		}
	});
	expect('they still have their orders', holding.warehouses.every(warehouse => Object.keys(warehouse.orders).length == 1) );
	expect('it was away some of the time', away > 50);
	expect('they traded', trades > 20 && holding.log.length > 0);

	// ---- no money: they stop, and nobody owes anything ----
	while(player.village != home) step();
	holding.takeOut(Infinity);
	for(const warehouse of holding.warehouses) warehouse.clearOrder('sell');
	const held = holding.warehouses.map(warehouse => warehouse.amount() ).join();
	pass(30);
	expect('nothing bought without money', holding.warehouses.map(warehouse => warehouse.amount() ).join() == held && holding.money == 0);

	// ---- the farm: tools come from one warehouse, wheat goes to another, and it hires ----
	{
		const [farm] = holding.firms, onLines = (good, what)=> holding.lines.reduce( (total, line)=> total + (good && line.good != good ? 0 : line.moving.reduce( (all, load)=> all + load[what], 0) ), 0);
		const sum = (good)=> onLines(good, 'amount') + holding.boxes().reduce( (total, box)=> total + box.inventory[good], 0), costOfAll = ()=> onLines(null, 'cost') + holding.boxes().reduce( (total, box)=>
			total + ('cost' in box ? box.cost : Object.values(box.costs).reduce( (all, cost)=> all + cost, 0) ), 0);
		// every tick: the lines only move goods, and a run uses up just what it takes
		run('(wrap)=> { let carry = Holding.prototype.carry; Holding.prototype.carry = function() { wrap(this, ()=> carry.call(this) ); }; }')( (it, carry)=> {
			const goods = Object.keys(home.marketPrices), had = goods.map(sum), cost = costOfAll();
			carry();
			goods.forEach( (good, i)=> { if(sum(good) != had[i]) say('the lines made ' + (sum(good) - had[i]) + ' ' + good); });
			if(Math.abs(costOfAll() - cost) > 0.01) say('the lines changed what was paid from ' + cost + ' to ' + costOfAll() );
		});
		const empty = ()=> { // everything thrown out, so each test starts clean
			for(const line of holding.lines.slice() ) {
				line.moving = [];
				holding.removeLine(line);
			}
			for(const warehouse of holding.warehouses) {
				warehouse.callOff();
				if(warehouse.amount() ) warehouse.unload(warehouse.good, warehouse.amount() );
			}
			for(const good in farm.inventory) if(good != 'money') farm.inventory[good] = 0;
			farm.costs = {};
		};
		empty();
		player.inventory.money = 3000;
		holding.putIn(3000);
		const [tools, wheat, more, spare] = holding.warehouses;
		holding.hiring.stop();
		expect('no wheat line into a farm', holding.whyNotLine(wheat, farm, 'wheat') == 'takes' && !holding.addLine(wheat, farm, 'wheat') );
		expect('no tools out of a farm', holding.whyNotLine(farm, tools, 'tools') == 'sends');
		expect('lines drawn', holding.addLine(tools, farm, 'tools') && holding.addLine(farm, wheat, 'wheat') );
		expect('not twice', holding.whyNotLine(farm, wheat, 'wheat') == 'already');
		expect('a line keeps an empty warehouse for its good', wheat.good == 'wheat');
		pass(12);
		expect('nothing without tools', farm.waitsFor().why == 'input' && !farm.made.wheat);
		tools.setOrder('tools', 'buy', home.usualPrices.tools * 2);
		tools.load('tools', 3, 3 * home.usualPrices.tools, home); // by hand, since nobody carries any in
		pass(12);
		expect('nothing without a price for work', farm.waitsFor().why == 'price' && !farm.made.wheat && farm.inventory.labor == 0);
		holding.hiring.setPrice(home.marketPrices.labor * 2.5); // work is dear in some springs
		// what a chain should make, before it has made anything
		{
			const outlook = run('outlookOf'), {labor: pay, tools: tool, wheat: grain} = home.usualPrices, seen = [1, 2, 3, 4].map(season => outlook(wheat, season) );
			const near = (a, b)=> Math.abs(a - b) < 0.01 * Math.abs(b), wage = Math.min(pay, holding.hiring.price() ), grows = (season)=> run('SEASONS')[season].wheat, bushels = 35 * home.outputOf('farm') * grows(2);
			expect('no outlook at the start of a chain', !outlook(tools) );
			expect('the parts add up', seen.every( ({parts, cost, sells, gain})=> near(parts.labor + parts.tools, cost) && near(sells, 50 * grain) && near(gain, sells - cost) ) );
			expect('a run in spring: ' + JSON.stringify(seen[1].parts), near(seen[1].parts.labor, 50 * 10 * wage / bushels) && near(seen[1].parts.tools, 50 * tool / bushels) );
			expect('winter costs the most, by as much as less grows, and summer the least', near(seen[0].cost, grows(2) / grows(1) * seen[1].cost) && seen[2].cost < 0.7 * seen[1].cost);
			expect('sell is what the end of a line is for', wheat.usualSide() == 'sell' && tools.usualSide() == 'buy' && wheat.amount() == 0);
			const lines = run('breakEvens')(wheat, 'wheat');
			expect('breaks even in summer and in winter: ' + JSON.stringify(lines), lines.length == 2 && near(lines[0].cost * 50, seen[2].cost) && lines[0].seasons.join() == '3' && near(lines[1].cost * 50, seen[0].cost) && lines[1].seasons.join() == '1');
			const steps = run('costSteps')(wheat, 'wheat', 2), all = steps.reduce( (sum, {adds})=> sum + Object.values(adds).reduce( (some, cost)=> some + cost, 0), 0);
			expect('step by step, it adds up to the same: ' + steps.map(step => step.box.name() ), near(all * 50, seen[1].cost) && steps.map(step => step.box).indexOf(tools) == 0 && steps[1].box == farm);
			// the most it can pay for work: at that price, what's made in that season sells for just what it cost
			wheat.setOrder('wheat', 'sell', grain);
			const most = run('mostToPay')(farm.hiring, 'labor'), left = (season)=> outlook(wheat, season).gain / outlook(wheat, season).cost;
			expect('work is worth the least in winter and the most in summer: ' + JSON.stringify(most), most.length == 2 && most[0].seasons.join() == '1' && most[1].seasons.join() == '3');
			if(most[0].cost < pay) {
				farm.hiring.setPrice(most[0].cost);
				expect('and for that much nothing is left: ' + left(1), Math.abs(left(1) ) < 0.02 && left(3) > 0.02);
				farm.hiring.stop();
			}
			wheat.clearOrder('sell');
			expect('nothing for one that sells', run('mostToPay')(wheat, 'wheat').length == 0);
			const dear = run('dearestPart')(wheat);
			expect('the farm\'s work is the dearest: ' + dear.share, dear.box == farm && dear.good == 'labor' && dear.share > 0.5 && dear.share < 1);
			expect('looking changes nothing', !farm.harvesting && farm.produceCost.labor == 10);
		}
		// one with its own price for work: the others still pay the holding's
		farm.hiring.setPrice(0.01);
		expect('its own price', farm.hiring.price() == 0.01 && tools.hiring.price() == holding.hiring.price() && holding.hiring.price() > 1);
		pass(12);
		expect('nobody works on the farm for that', farm.waitsFor().why == 'hands' && !farm.made.wheat);
		farm.hiring.stop();
		expect('back to what the others pay', farm.hiring.price() == holding.hiring.price() );
		const paidFrom = holding.money;
		pass(60);
		expect('it made wheat: ' + farm.made.wheat, farm.made.wheat > 50);
		expect('the wheat got to the warehouse: ' + wheat.amount(), wheat.amount() == 50);
		expect('full, it stops', farm.waitsFor().why == 'full' && farm.isFull() );
		expect('and it says so: ' + JSON.stringify(run('fullStop')(farm) ), (run('fullStop')(farm) || {}).calm === false );
		// how much it worked, and what stops it
		{
			const uptime = ()=> run('uptimeOf')(wheat), now = uptime(), share = farm.days.filter(day => day).length / farm.days.length;
			expect('worked on some days: ' + now.part, now.part > 0 && now.part < 1 && now.part == share && now.last == farm.lastMade);
			expect('stopped for want of a price: ' + JSON.stringify([now.stop.why, now.stop.box.name()]), now.stop.box == wheat && now.stop.why == 'order' && !now.stop.calm);
			wheat.setOrder('wheat', 'sell', home.marketPrices.wheat * 50);
			const dear = uptime().stop, best = Math.max(...home.priceLog.filter(entry => entry.tick > run('ticks') - 300).map(entry => entry.prices.wheat || 0) );
			expect('or because it asks too much', dear.box == wheat && dear.why == 'low' && !dear.calm);
			if(best > home.marketPrices.wheat) {
				wheat.setOrder('wheat', 'sell', best);
				expect('which is fine if it does sell for that in some season', uptime().stop.why == 'low' && uptime().stop.calm);
			}
			wheat.clearOrder('sell');
			expect('only for the end of a chain', !run('uptimeOf')(tools) );
		}
		const stopped = farm.made.wheat, moneyThen = holding.money;
		pass(30);
		expect('and hires nobody', farm.made.wheat == stopped && farm.inventory.labor == 0 && Math.abs(holding.money - moneyThen) < 20 * home.marketPrices.tools);
		const spent = paidFrom - holding.money, inGoods = costOfAll();
		expect('what was spent is in the goods, or was lost: ' + spent + ', ' + inGoods, inGoods > 0 && inGoods <= spent + tools.cost + 200 + 3 * home.usualPrices.tools);
		// shared by two lines, while it sells
		expect('a second line', holding.addLine(farm, more, 'wheat') );
		wheat.setOrder('wheat', 'sell', 0.1);
		more.setOrder('wheat', 'sell', 0.1);
		const [one1, two2] = [holding.lines[1], holding.lines[2] ], before1 = one1.carried;
		pass(150);
		expect('both carry: ' + (one1.carried - before1) + ' and ' + two2.carried, two2.carried > 50 && Math.abs(two2.carried - (one1.carried - before1) ) <= 0.35 * two2.carried);
		// a higher priority: all it has room for first, and the other gets the rest
		{
			holding.addLine(farm, wheat, 'wheat');
			const get = (low, high)=> {
				for(const box of [wheat, more]) if(box.amount() ) box.unload('wheat', box.amount() );
				for(const line of holding.lines) line.moving = [];
				farm.inventory.wheat = 0;
				for(const box of [wheat, more]) box.setOn(false);
				farm.setOn(false);
				wheat.setPriority(low);
				more.setPriority(high);
				farm.load('wheat', 60, 600);
				holding.carry();
				const [first, second] = [wheat, more].map(box => holding.coming(box, 'wheat') );
				for(const line of holding.lines) line.moving = [];
				return first + ' ' + second;
			};
			const shares = [get(1, 1), get(1, 2), get(0, 1), get(2, 0), get(2, 2)];
			expect('shared by priority: ' + shares, shares.join() == '30 30,10 50,10 50,50 10,30 30');
			expect('off, it does not sell', !wheat.isOpen('sell') && !!wheat.orders.sell && wheat.forSale('wheat') == 0 && !holding.traders().includes(wheat) );
			for(const box of [wheat, more, farm]) box.setOn(true);
			expect('and on again it does', wheat.isOpen('sell') && holding.traders().includes(wheat) );
			// at the market: the others keep their places, and these change theirs between them
			const others = [1, 2, 3].map(i => ({i})), buyers = [wheat, others[0], farm, others[1], more, others[2]];
			farm.setPriority(2);
			wheat.setPriority(0);
			holding.inTurn(buyers);
			expect('in turn at the market', [farm, others[0], more, others[1], wheat, others[2]].every( (buyer, i)=> buyer == buyers[i]) );
			for(const box of [wheat, more, farm]) box.setPriority(1);
		}
		// off, and the money gone
		farm.setOn(false);
		pass(6);
		const off = farm.made.wheat;
		pass(20);
		expect('off means off', farm.made.wheat == off && farm.waitsFor().why == 'off');
		farm.setOn(true);
		// a line that's removed while goods are on their way: they still get there, and then it's gone. And a box keeps room for them
		empty();
		const LINE_TICKS = run('LINE_TICKS');
		holding.addLine(farm, wheat, 'wheat');
		farm.load('wheat', 45, 450);
		pass(1);
		const [last] = holding.lines;
		expect('all 45 on their way: ' + onLines('wheat', 'amount'), onLines('wheat', 'amount') == 45 && wheat.amount() == 0 && farm.inventory.wheat == 0);
		player.takeAlong('wheat', 25, 250);
		const bag = {slot: player.own.findIndex(thing => thing && thing.good == 'wheat')}, had = player.own[bag.slot].amount;
		expect('only 5 more fit, of ' + had, had > 5 && run('moveGoods')(player, bag, {warehouse: 1}) == 5 && player.own[bag.slot].amount == had - 5);
		player.own.forEach( (thing, slot)=> { if(thing && thing.good == 'wheat') player.own[slot] = null; });
		holding.removeLine(last);
		expect('it ends when they are there', holding.lines.includes(last) && !holding.openLines().includes(last) );
		farm.load('wheat', 5, 50);
		pass(LINE_TICKS - 1);
		expect('not there yet', wheat.amount() == 5 && holding.lines.length == 1);
		pass(1);
		expect('there: ' + wheat.amount(), wheat.amount() == 50 && Math.abs(wheat.cost - 500) < 0.01 && holding.lines.length == 0 && last.carried == 45 && farm.inventory.wheat == 5);
		// an empty one can be for another good at any time: the lines with the old one go, and so does the price, and what's on its way turns back
		{
			empty();
			holding.addLine(farm, wheat, 'wheat');
			wheat.setOrder('wheat', 'sell', 500);
			farm.load('wheat', 45, 450);
			pass(1);
			const there = sum('wheat'), paid = costOfAll();
			expect('on its way', onLines('wheat', 'amount') == 45);
			expect('changed on the Market', wheat.setOrder('bread', 'buy', 0.01) && wheat.good == 'bread' && wheat.orders.buy.price == 0.01 && !wheat.orders.sell);
			expect('its line is gone, and nothing is lost', holding.lines.length == 0 && farm.inventory.wheat == 45 && sum('wheat') == there && Math.abs(costOfAll() - paid) < 0.01);
			expect('changed by a line', holding.addLine(farm, wheat, 'wheat') && wheat.good == 'wheat' && !wheat.hasOrders() );
			pass(1);
			wheat.keepFor('flour');
			expect('changed by hand, and it stays so', wheat.good == 'flour' && holding.lines.length == 0 && !wheat.inUse() );
			pass(6);
			expect('still', wheat.good == 'flour' && farm.inventory.wheat == 45);
			// from another warehouse
			more.load('tools', 10, 100, home);
			expect('from one to another', holding.addLine(more, spare, 'tools') );
			pass(1);
			expect('back to a warehouse', spare.changeTo('bread') && more.amount() == 10 && Math.abs(more.cost - 100) < 0.01 && holding.lines.length == 0);
			holding.addLine(more, spare, 'tools');
			pass(1);
			more.load('tools', more.size(), 10, home);
			expect('unless that is full', spare.whyNot('bread') == 'coming' && !spare.changeTo('bread') && spare.good == 'tools');
			more.unload('tools', more.amount() );
			pass(LINE_TICKS);
			expect('not while it holds any', spare.amount() > 0 && spare.whyNot('bread') == 'holds' && !spare.setOrder('bread', 'buy', 1) && holding.whyNotLine(farm, spare, 'wheat') == 'holds');
			empty();
			holding.addLine(farm, wheat, 'wheat');
			farm.load('wheat', 50, 500);
			pass(LINE_TICKS + 1);
			farm.load('wheat', 5, 50);
		}
		// and one that's drawn again in time goes on
		wheat.unload('wheat', wheat.amount() );
		holding.addLine(farm, wheat, 'wheat');
		pass(1);
		holding.removeLine(holding.lines[0]);
		expect('drawn again', holding.addLine(farm, wheat, 'wheat') && holding.lines.length == 1 && !holding.lines[0].ending);
		pass(LINE_TICKS);
		expect('and it goes on', wheat.amount() == 5 && holding.lines.length == 1);
		// round and round: between two warehouses, nothing is made or lost (carry checks it)
		empty();
		expect('a loop', holding.addLine(more, spare, 'wheat') && holding.addLine(spare, more, 'wheat') );
		more.load('wheat', 31, 310, home);
		pass(33);
		more.setOrder('wheat', 'sell', 5);
		expect('a loop has an outlook too', run('outlookOf')(more).cost > 0);
		more.clearOrder('sell');
		expect('all still there', more.amount() + spare.amount() + onLines('wheat', 'amount') == 31 && Math.abs(more.cost + spare.cost + onLines('wheat', 'cost') - 310) < 0.01);
		// one buys and sends to one that sells
		empty();
		player.inventory.money += 1000;
		holding.putIn(1000);
		holding.addLine(more, spare, 'wheat');
		payWell();
		more.setOrder('wheat', 'buy', home.usualPrices.wheat * 3);
		spare.setOrder('wheat', 'sell', home.usualPrices.wheat * 4);
		const bought = run('outlookOf')(spare).parts;
		expect('what it costs: ' + JSON.stringify(bought), Math.abs(bought.wheat - 50 * home.usualPrices.wheat) < 0.01 && bought.labor > 0);
		expect('breaks even at that', Math.abs(run('breakEven')(spare, 'wheat') * 50 - bought.wheat - bought.labor) < 0.01 && run('breakEven')(more, 'wheat') === null);
		const worth = run('mostToPay')(more, 'wheat');
		expect('worth what it sells for, less the work: ' + JSON.stringify(worth), worth.length == 1 && Math.abs(worth[0].cost - (spare.orders.sell.price - bought.labor / 50) ) < 0.01);
		expect('the same all year, so one line', run('breakEvens')(spare, 'wheat').length == 1 && run('breakEvens')(more, 'wheat').length == 0);
		pass(40);
		expect('sent on: ' + spare.amount(), spare.amount() > 0);
		empty();
		expect('free again without lines and goods', holding.warehouses.every(warehouse => warehouse.good === null) );
		// and then back to work for the rest, with a line at each end
		holding.addLine(tools, farm, 'tools');
		holding.addLine(farm, wheat, 'wheat');
		tools.setOrder('tools', 'buy', home.usualPrices.tools * 2);
	}

	// ---- at a time of year instead of a price ----
	{
		const now = ()=> run('ticks'), YEAR = run('YEAR_LENGTH'), LASTS = run('ORDER_LASTS'), [, , timed, other] = holding.warehouses;
		player.inventory.money = 8000; // the tools warehouse goes on too, for the farm, and in some worlds tools are dear
		holding.putIn(8000);
		const buyAt = now() + 30;
		expect('no time that has gone by', !timed.setOrder('wheat', 'buy', undefined, now() ) );
		expect('a time', timed.setOrder('wheat', 'buy', undefined, buyAt) );
		pass(29);
		expect('nothing before its time', timed.amount() == 0);
		pass(LASTS + 6);
		expect('bought at its time: ' + timed.amount(), timed.amount() == 50 && timed.orders.buy.times.join() == String(buyAt + YEAR) );
		timed.clearOrder('buy');
		const sellAt = now() + 60;
		expect('full, so a time to sell', timed.side() == 'sell' && timed.setOrder('wheat', 'sell', undefined, sellAt) );
		pass(sellAt - now() - 1);
		expect('kept until its time', timed.amount() == 50);
		pass(LASTS + 6);
		expect('sold at its time: ' + timed.amount(), timed.amount() == 0 && timed.orders.sell.times.join() == String(sellAt + YEAR) );
		timed.clearOrder('sell');
		expect('free then', timed.good === null);
		// again every year. Work can get very dear for a while, and then a warehouse that pays less finds nobody to carry
		holding.hiring.setPrice(home.usualPrices.labor * 20);
		const first = now() + 5, again = now() + 40;
		other.setOrder('wheat', 'sell', undefined, first); // empty then, so it waits a year
		timed.setOrder('wheat', 'buy', undefined, again);
		pass(12);
		expect('nothing to sell: next year', other.orders.sell.times[0] == first + YEAR);
		pass(80);
		expect('it has bought, and will next year', timed.amount() == 50 && timed.orders.buy.times[0] == again + YEAR && !timed.orders.buy.until);
		expect('carried over by hand', run('moveGoods')(player, {warehouse: 2}, {warehouse: 3}) == 50);
		pass(YEAR);
		expect('sold and bought again', other.orders.sell.times[0] == first + 2 * YEAR && other.amount() == 0 && timed.orders.buy.times[0] == again + 2 * YEAR && timed.amount() == 50);
		for(const warehouse of [timed, other]) warehouse.callOff();
		// several times a year for one warehouse, which still only buys or only sells. Both are full first
		run('moveGoods')(player, {warehouse: 2}, {warehouse: 3});
		timed.setOrder('wheat', 'buy', undefined, now() + 1);
		pass(LASTS + 6);
		expect('there was money left for it: ' + holding.money, holding.money > 1000);
		expect('both full', timed.amount() == 50 && other.amount() == 50);
		const spots = [now() + 100, now() + 20, now() + 60];
		for(const at of spots) expect('one more time', timed.setOrder('wheat', 'sell', undefined, at) );
		const sorted = spots.slice().sort( (a, b)=> a - b), times = ()=> timed.orders.sell ? timed.orders.sell.times.join(' ') : 'none';
		expect('the next one first: ' + times(), times() == sorted.join(' ') );
		timed.clearOrder('sell', sorted[1]);
		expect('one taken away', times() == [sorted[0], sorted[2]].join(' ') );
		pass(LASTS + 25);
		expect('sold at the first of them, and the other is next: ' + times() + ', ' + timed.amount(), timed.amount() == 0 && times() == sorted[2] + ' ' + (sorted[0] + YEAR) );
		run('moveGoods')(player, {warehouse: 3}, {warehouse: 2});
		pass(sorted[2] - now() + LASTS + 6);
		expect('and at the other: ' + timed.amount(), timed.amount() == 0 && times() == (sorted[0] + YEAR) + ' ' + (sorted[2] + YEAR) );
		timed.clearOrder('sell');
		timed.clearOrder('sell', sorted[2] + YEAR);
		const later = [now() + 10, now() + 80];
		for(const at of later) timed.setOrder('wheat', 'buy', undefined, at);
		pass(later[1] - now() + LASTS + 6);
		expect('all of them come again: ' + timed.orders.buy.times.join(' '), timed.amount() == 50 && timed.orders.buy.times.join(' ') == later.map(at => at + YEAR).join(' ') );
		timed.setOn(false);
		pass(later[1] + YEAR - now() + 6);
		expect('what comes while it is off is for the year after: ' + timed.orders.buy.times.join(' '), timed.orders.buy.times.join(' ') == later.map(at => at + 2 * YEAR).join(' ') && !timed.orders.buy.until);
		timed.setOn(true);
		timed.setOrder('wheat', 'sell', 500);
		expect('a price takes their place', !timed.orders.sell.times && timed.orders.sell.price == 500);
		for(const warehouse of [timed, other]) warehouse.callOff();
	}

	// ---- what the third letter gives and asks: two warehouses, one that buys wheat, a line, and one that sells it ----
	{
		const newcomer = run('new Player(villages[0])'), theirs = run('openWarehouses')(newcomer, 2), [buyer, seller] = theirs.warehouses;
		const far = ()=> Object.values(run('tradeSetUp')(theirs, 'wheat') ).map(Number).join('');
		expect('two of them, and a price for work: ' + theirs.hiring.price(), theirs.warehouses.length == 2 && theirs.firms.length == 0 && theirs.hiring.price() > 0.5 * home.usualPrices.labor && theirs.boxes().every(box => box.at) );
		expect('nothing yet', far() == '000' && Object.values(run('tradeSetUp')(null, 'wheat') ).every(done => !done) );
		buyer.setOrder('wheat', 'buy', 0.01); // so nothing is ever traded
		expect('buys', far() == '100');
		theirs.addLine(buyer, seller, 'wheat');
		expect('sends', far() == '110');
		buyer.setOn(false);
		expect('not while it is off', far() == '000');
		buyer.setOn(true);
		seller.setOrder('wheat', 'sell', 500);
		const goal = ()=> run('checkQuest')(newcomer, {warehouse: 'sell', good: 'wheat'}, 0);
		expect('an order to sell is not a sale', far() == '110' && !goal().done && goal().text.includes('money') );
		const {paidTo} = theirs;
		theirs.paidTo = run('ticks');
		expect('it asks for the rent once that has run out, and that can be paid then', goal().text.includes('rent') && theirs.rentOpen() );
		newcomer.inventory.money = theirs.rent();
		expect('and paid it goes on', theirs.payRent() && !goal().text.includes('rent') );
		theirs.paidTo = paidTo;
		newcomer.inventory.money = 3000;
		seller.setOrder('wheat', 'sell', 0.01);
		theirs.putIn(3000);
		expect('it no longer asks for money', !goal().text.includes('money') );
		seller.load('wheat', 5, 5, home);
		pass(6);
		expect('nor is selling what they brought themselves', theirs.log.some(entry => entry.side == 'sell') && far() == '110');
		buyer.setOrder('wheat', 'buy', Math.max(home.usualPrices.wheat, home.marketPrices.wheat) * 5); // whatever a hard spring asks
		theirs.hiring.setPrice(home.usualPrices.labor * 3);
		pass(18);
		expect('sold what the other one bought', far() == '111' && goal().done);
		seller.clearOrder('sell');
		theirs.removeLine(theirs.lines[0]);
		expect('done is done', far() == '111');
		run('openHolding')(newcomer);
		expect('the button for testing adds the rest', newcomer.holdings.length == 1 && theirs.warehouses.length == 4 && theirs.firms.length == 1);
		home.holdings.splice(home.holdings.indexOf(theirs), 1); // and they leave again
	}

	// ---- goods moved by hand, anywhere they fit, between market days: none are lost or made, and what was paid for them goes along ----
	const {moveGoods, goodsAt, whyNotMove, SLOTS} = run('({moveGoods, goodsAt, whyNotMove, SLOTS})');
	player.clearOrders();
	player.addCart();
	const places = SLOTS.map( (slot, i)=> ({slot: i}) ).concat(player.carts.map( (cart, i)=> ({cart: i}) ), holding.warehouses.map( (warehouse, i)=> ({warehouse: i}) ), {feed: true});
	const theirs = ()=> {
		let total = {cost: 0};
		for(const place of places) {
			const there = goodsAt(player, place);
			if(!there) continue;
			total[there.good] = (total[there.good] || 0) + there.amount;
			total.cost += there.cost;
		}
		return total;
	};
	let moves = 0, fed = 0;
	const pick = (list)=> list[Math.floor(run('rng')() * list.length)];
	holding.putIn(player.inventory.money);
	for(const [good, amount] of [['bread', 8], ['tools', 5]]) player.takeAlong(good, amount, amount * 10);
	player.addFeed(20, 200);
	const hand = {slot: player.own.findIndex(thing => thing && thing.good == 'tools')}, other = {warehouse: holding.warehouses.findIndex(warehouse => !warehouse.good)};
	holding.warehouses[other.warehouse].setOrder('leather', 'buy', 0.01);
	expect('old orders stop it', whyNotMove(player, hand, other) == 'set' && !moveGoods(player, hand, other) && holding.warehouses[other.warehouse].hasOrders() );
	holding.warehouses[other.warehouse].callOff();
	expect('unless they say so', whyNotMove(player, hand, other, true) == '');
	expect('until they are called off', !whyNotMove(player, hand, other) );
	for(let i = 0; i < 1500; i++) {
		if(i % 50 == 0) { // some trading in between, so there's something to move
			const warehouse = pick(holding.warehouses), good = warehouse.good || pick(['wheat', 'bread', 'tools', 'leather', 'metal']);
			warehouse.setOrder(good, 'buy', home.usualPrices[good] * 1.2);
			if(player.feed <= 0) player.addFeed(20, 200);
			if(i % 100 == 0) player.easyOrder('wheat', player.holding('wheat', [0]).length ? 'sell' : 'buy', [0]);
			pass(6);
			if(warehouse.room() == 0) warehouse.clearOrder('buy'); // or it fills up again at once, and there's soon no room to move anything to
		}
		const full = places.filter(place => goodsAt(player, place) ), from = i % 5 && full.length ? pick(full) : pick(places), to = pick(places), had = theirs(), there = goodsAt(player, from);
		if(whyNotMove(player, from, to) == 'set') { // empty, but with orders for something else: nothing goes in until those are called off
			const warehouse = holding.warehouses[to.warehouse];
			expect('nothing goes over its orders', warehouse.amount() == 0 && warehouse.inUse() && !moveGoods(player, from, to) && warehouse.inUse() );
			warehouse.changeTo(goodsAt(player, from).good);
			expect('and then it does', !warehouse.hasOrders() && !whyNotMove(player, from, to) ); // a line can still be there, until what's on it arrives
		}
		const why = whyNotMove(player, from, to);
		const moved = moveGoods(player, from, to), has = theirs(), what = JSON.stringify(from) + ' to ' + JSON.stringify(to);
		if(!!why == moved > 0) say(what + ' moved ' + moved + ' though ' + why);
		if(moved > (there ? there.amount : 0) ) say(what + ' moved more than there was');
		if(moved) moves++;
		if(moved && from.feed) fed++;
		for(const key of new Set(Object.keys(had).concat(Object.keys(has) ) ) )
			if(key != 'cost' && Math.abs( (had[key] || 0) - (has[key] || 0) ) > 1e-6) say(what + ': ' + key + ' went from ' + had[key] + ' to ' + has[key]);
		if(Math.abs(had.cost - has.cost) > 0.01) say(what + ': what was paid went from ' + had.cost + ' to ' + has.cost);
		for(const good of player.goods() ) {
			const carried = player.inCarts(good), cargo = player.cargo[good];
			if(Math.abs(player.inventory[good] - carried) > 1e-6 || Math.abs( (cargo ? cargo.amount : 0) - carried) > 1e-6) say(what + ': the carts don\'t match for ' + good);
		}
		player.carts.forEach(cart => { if(cart.good && cart.amount * run('weightOf')(cart.good) > run('CART_SIZE') ) say('a cart holds ' + cart.amount + ' ' + cart.good); });
		player.own.forEach( (thing, slot)=> { if(thing && thing.amount > run('slotSize')(SLOTS[slot], thing.good) ) say(SLOTS[slot].name + ' holds ' + thing.amount + ' ' + thing.good); });
		if(!(player.feed >= 0 && player.feed <= player.feedSize() && player.feedCost > -0.01) ) say('the feed is ' + player.feed + ', and cost ' + player.feedCost);
		rules();
	}
	expect('goods were moved: ' + moves, moves > 50); // enough to mean something. How many goes by what a world has to move, 98 to 400
	expect('some of them out of the horse feed: ' + fed, fed > 5);
	// on the road, or in a village with no warehouses of theirs, nothing but what they could always do
	player.clearOrders();
	player.needsFood = ()=> true;
	player.own = SLOTS.map( ()=> null);
	player.takeAlong('bread', 10);
	player.useFeed(Infinity);
	const hungry = player.timeToTravel(crestwood), wheat = player.roadNeeds(crestwood).feed;
	player.addFeed(wheat, wheat);
	const well = player.timeToTravel(crestwood), left = run('ticks');
	expect('fed horses are faster', well < hungry);
	player.travelTo(crestwood);
	expect('nothing to move on the road but what they have on them', places.every(place => place.slot !== undefined || place.feed || !goodsAt(player, place) ) );
	// wheat taken out of the feed on the way isn't there for the horses: the trip takes as long as if it had never been in
	expect('some of the feed goes into the backpack', moveGoods(player, {feed: true}, {slot: 1}) > 0 && player.carried('wheat') + player.feed == wheat);
	const short = wheat - player.feed;
	while(!player.village) step();
	const took = run('ticks') - left;
	expect('it takes longer without that feed: ' + took + ', not ' + (well + player.feedDelay(short) ), took == well + player.feedDelay(short) );

	// ---- one firm of each trade, fed by each other and four warehouses, for a year ----
	player.travelTo(home);
	while(!player.village) step();
	for(const line of holding.lines.slice() ) { line.moving = []; holding.removeLine(line); }
	for(const warehouse of holding.warehouses) {
		warehouse.callOff();
		if(warehouse.amount() ) warehouse.unload(warehouse.good, warehouse.amount() );
	}
	player.inventory.money = 10000;
	holding.putIn(10000);
	holding.hiring.setPrice(home.usualPrices.labor * 1.5);
	const [tools, lumber, bread, ale] = holding.warehouses, [farm, mill, baker, brewer] = [holding.firms[0], ...run('OWN_TRADES').slice(1, 4).map(type => holding.addFirm(type) )];
	const before = [farm, mill, baker, brewer].map(firm => Object.assign({}, firm.made) );
	expect('all the lines drawn', [[tools, farm, 'tools'], [farm, mill, 'wheat'], [farm, brewer, 'wheat'], [mill, baker, 'flour'], [lumber, baker, 'lumber'], [baker, bread, 'bread'], [brewer, ale, 'ale']].every( ([from, to, good])=> holding.addLine(from, to, good) ) );
	{
		const only = run('onlyTakers');
		expect('all the wheat goes to firms, and the bread to a warehouse', only(farm, 'wheat').length == 2 && only(mill, 'flour')[0] == baker && !only(baker, 'bread') && !only(farm, 'flour') );
	}
	expect('no wheat to a baker', holding.whyNotLine(farm, baker, 'wheat') == 'takes');
	tools.setOrder('tools', 'buy', home.usualPrices.tools * 2);
	lumber.setOrder('lumber', 'buy', home.usualPrices.lumber * 2);
	bread.setOrder('bread', 'sell', home.usualPrices.bread / 2);
	ale.setOrder('ale', 'sell', home.usualPrices.ale / 2);
	for(const firm of holding.firms) { // a run uses just what it takes, and makes only its own goods
		const work = firm.doProduction;
		firm.doProduction = function() {
			const had = Object.assign({}, firm.inventory), ran = work.call(firm);
			if(ran) for(const good in had) {
				const more = firm.inventory[good] - had[good], uses = firm.produceCost[good] || 0;
				if(good != 'money' && !(good in firm.producedGoods ? more >= 0 : Math.abs(more + uses) < 1e-6) ) say(firm.name() + ' has ' + more + ' ' + good + ' after a run');
			}
			for(const good in firm.inventory) if(!(firm.inventory[good] >= 0) ) say(firm.name() + ' has ' + firm.inventory[good] + ' ' + good);
			return ran;
		};
	}
	const sales = holding.earned;
	let spareFarm;
	pass(300);
	[farm, mill, baker, brewer].forEach( (firm, i)=> { const [good] = firm.products(); expect('the ' + firm.name() + ' worked', firm.made[good] > (before[i][good] || 0) ); });
	// the records of whole years, for the two ends of the chain
	{
		const made = run('yearMade'), sold = (warehouse)=> warehouse.years.concat(warehouse.year || []).reduce( (sum, year)=> sum + year.money - year.cost, 0);
		for(let i = 0; i < 60 && !(bread.years.length && ale.years.length); i++) pass(3);
		for(const warehouse of [bread, ale]) {
			const [year] = warehouse.years;
			expect('a full year of ' + warehouse.good, year && year.end - year.start >= 300 && year.days == 101 && year.worked > 0 && year.worked <= year.days && year.sold > 0 && year.money > 0 && year.lost >= 0 && Math.abs(made(year) - (year.money - year.cost - year.lost) ) < 0.01);
		}
		expect('none for one that buys', !tools.year && !lumber.year);
		const {years: [first]} = bread;
		expect('its plan: ' + JSON.stringify(first.plan), first.plan.sell == bread.orders.sell.price && first.plan.buys.tools == tools.orders.buy.price && first.plan.buys.lumber == lumber.orders.buy.price && first.trades.slice().sort().join() == 'baker,farm,mill' && first.changes == 0);
		pass(12);
		const {year} = bread;
		if(year) {
			bread.setOrder('bread', 'sell', home.usualPrices.bread / 3);
			pass(6);
			expect('another price is the same year', bread.year == year && year.changes == 1);
			holding.addLine(tools, spareFarm = holding.addFirm('farm'), 'tools');
			pass(6);
			expect('and so is a firm that is not part of it', bread.year == year);
			holding.addLine(spareFarm, mill, 'wheat');
			pass(3);
			expect('another chain is a new one', bread.year != year && bread.years[0] == first);
		}
	}
	expect('what it says it costs', [bread, ale].every(warehouse => run('outlookOf')(warehouse).cost > 0) && holding.earned != sales);

	// ---- and one of every trade a player can have, with a warehouse for each good that no firm here makes or takes ----
	{
		const types = run('OWN_TRADES');
		expect('the holding is empty again', holding.lines.slice().every(line => { line.moving = []; holding.removeLine(line); return true; }) && !holding.lines.length);
		for(const warehouse of holding.warehouses) { if(warehouse.amount() ) warehouse.unload(warehouse.good, warehouse.amount() ); warehouse.callOff(); }
		const every = types.map(type => holding.firms.find(firm => firm.type() == type) || holding.addFirm(type) ), made = every.map(firm => Object.assign({}, firm.made) ), all = (what)=> [...new Set([].concat(...every.map(firm => firm[what]() ) ) )];
		const free = holding.warehouses.slice(), next = ()=> free.shift() || holding.addWarehouse(), usual = home.usualPrices;
		player.inventory.money = 30000;
		holding.putIn(30000);
		for(const good of all('inputs').filter(good => !all('products').includes(good) ) ) { // brought in
			const warehouse = next();
			warehouse.setOrder(good, 'buy', usual[good] * 2);
			for(const firm of every) if(firm.inputs().includes(good) ) expect('a line with ' + good, holding.addLine(warehouse, firm, good) );
		}
		for(const from of every) for(const good of from.products() ) for(const to of every) if(to != from && to.inputs().includes(good) ) expect(from.name() + ' to ' + to.name(), holding.addLine(from, to, good) );
		for(const good of all('products').filter(good => !all('inputs').includes(good) || good == 'tools') ) { // sold
			const warehouse = next();
			for(const from of every) if(from.products().includes(good) ) expect('a line with ' + good, holding.addLine(from, warehouse, good) );
			expect('and a price', warehouse.setOrder(good, 'sell', usual[good] / 2) );
		}
		const [smith, forester] = ['smith', 'forester'].map(type => every[types.indexOf(type)]);
		forester.load('tools', 6, 60); // the smith needs lumber, and the forester needs tools: one of them has to have some first. Not the smith, whose tools are shared with all who take them
		pass(300);
		every.forEach( (firm, i)=> expect('the ' + firm.name() + ' worked: ' + JSON.stringify(firm.waitsFor() ), firm.products().some(good => firm.made[good] > (made[i][good] || 0) ) ) );
		expect('nothing piles up', every.every(firm => firm.products().every(good => firm.inventory[good] < 3 * firm.shelf(good) + 10) ) );
		const places = holding.boxes().map(box => box.at.col + ' ' + box.at.row);
		expect('each box still has its own place', new Set(places).size == holding.boxes().length);
		holding.fitBoard(4);
		expect('also on a phone', new Set(holding.boxes().map(box => box.at.col + ' ' + box.at.row) ).size == holding.boxes().length);
		expect('what they cost', holding.warehouses.filter(warehouse => warehouse.side() == 'sell').every(warehouse => run('outlookOf')(warehouse).cost > 0) );
		// a ranch whose skins and meat nobody takes: it goes on with the wool, and that carries the cost
		const ranch = every[types.indexOf('ranch')];
		for(const line of holding.lines.filter(line => line.from == ranch && line.good != 'wool') ) holding.removeLine(line);
		expect('skins thrown out', ranch.throwsOut('skins') && !ranch.throwsOut('wool') );
		pass(60);
		expect('no more than it has room for: ' + ranch.inventory.skins, ranch.inventory.skins < ranch.shelf('skins') + 10);
	}

	// ---- the rent: it can be paid in the last year, and once it has run out everything waits, and nothing is lost ----
	{
		const YEAR = 300, tick = ()=> run('ticks'), rent = holding.rent(), told = ()=> player.finished.filter(entry => entry.holdings).length, money = ()=> holding.money + player.inventory.money;
		const goods = ()=> JSON.stringify(holding.boxes().map(box => Object.keys(box.inventory).filter(good => good != 'money' && good != 'labor').map(good => box.inventory[good]) ).concat(holding.lines.map(line => line.moving.map( ({amount, cost, at})=> [amount, cost, at]) ) ) );
		expect('a ranch takes more land than a baker', run('rentOf')('ranch') > run('rentOf')('farm') && run('rentOf')('farm') > run('rentOf')('baker') );
		expect('the rent is for all that is there: ' + rent, rent == holding.boxes().reduce( (sum, box)=> sum + run('rentOf')(box.number ? 'warehouse' : box.type() ), 0) );
		const heard = told();
		holding.paidTo = tick() + YEAR + 6;
		player.inventory.money = 2 * rent;
		expect('not sooner than a year before', !holding.payRent() );
		pass(9);
		expect('they hear of it once', told() == heard + 1);
		holding.takeOut(Infinity);
		holding.putIn(1000);
		player.inventory.money = rent - 1001;
		expect('not with a little less', Math.abs(holding.rentShort() - 1) < 0.001 && !holding.payRent() );
		player.inventory.money += 501;
		const had = money(), {paidTo} = holding;
		expect('the player pays first, and the holding the rest', holding.payRent() && Math.abs(had - rent - money() ) < 0.001 && player.inventory.money == 0 && Math.abs(holding.money - 500) < 0.001 && holding.rentPaid == rent);
		expect('five more years', holding.paidTo == paidTo + 5 * YEAR && !holding.payRent() );
		// and it runs out
		player.inventory.money = 30000 + rent;
		holding.putIn(Infinity);
		holding.paidTo = tick() + 31;
		pass(30);
		pass(3); // its last market day too
		const cost = holding.earned, there = goods(), then = holding.money, made = JSON.stringify(holding.firms.map(firm => firm.made) );
		expect('they hear that it has', holding.ranOut() && told() >= heard + 2);
		pass(60);
		expect('nothing moves, works or trades', goods() == there && holding.money == then && JSON.stringify(holding.firms.map(firm => firm.made) ) == made && holding.earned <= cost + 1e-6);
		expect('and it says why', holding.firms.every(firm => firm.waitsFor().why == 'rent') );
		const from = tick();
		expect('paid again, from then on', holding.payRent() && holding.paidTo == from + 5 * YEAR);
		pass(60);
		expect('and it all goes on', goods() != there && JSON.stringify(holding.firms.map(firm => firm.made) ) != made);
	}
	wrong.push(...lentFarm(seed) );
	return {seed, trades, moves, earned: Math.round(holding.earned), wrong: wrong.concat(errors.slice(0, 5) )};
}

// Jones's farm, which the player runs for a year (the eighth letter): it costs no rent, goes back when he's home, and nothing is lost by that
function lentFarm(seed) {
	const {run, errors} = load(), wrong = [], expect = (what, fine)=> { if(!fine) wrong.push('the lent farm: ' + what); };
	run('verbose = false; seedRandom(' + seed + '); start(undefined, THREE_VILLAGES); while(ticks < PLAYER_ARRIVES) step(); player = new Player(villages[0]); player.lettersSent = LETTERS.map( ()=> ticks)');
	const player = run('player'), jones = run('PEOPLE').find(person => person.lends), step = run('step'), home = player.village;
	const letter = run('LETTERS').find(letter => letter.id == '8'), quests = ()=> letter.quests.map(quest => run('checkQuest')(player, quest, 0).done);
	player.inventory.money = 30000;
	expect('nothing on offer yet', !run('lendOffer')(player, jones) && !run('takeLoan')(player, jones) );
	run('remember')(player, 'visit', run('onVisit')(jones, jones.lends.tells) );
	run('openWarehouses')(player, 4);
	const [holding] = player.holdings, rent = holding.rent(), {price} = run('lendOffer')(player, jones);
	const total = (good)=> home.firms().concat(player, holding.warehouses, holding.firms).reduce( (sum, one)=> sum + (good == 'money' && one.owner ? 0 : one.inventory[good] || 0), 0) +
		(good == 'money' ? holding.money : holding.lines.reduce( (sum, line)=> sum + (line.good != good ? 0 : line.moving.reduce( (all, load)=> all + load.amount, 0) ), 0) );
	const before = total('money'), farm = run('takeLoan')(player, jones);
	expect('the price is paid: ' + price, Math.abs(price - 42 * run('SILVER') ) < 0.01 && Math.abs(player.inventory.money + price - 30000) < 0.01 && Math.abs(before - total('money') ) < 0.01);
	expect('only once, and he is away', !run('lendOffer')(player, jones) && run('isAway')(player, jones) && !run('toTell')(player, jones).length);
	expect('no rent for it', holding.rent() == rent && farm.name() == 'Jones\'s farm');
	expect('the first two goals', quests().join() == 'true,true,false,false');
	const [tools, wheat] = holding.warehouses, usual = home.usualPrices;
	holding.putIn(20000);
	holding.hiring.setPrice(usual.labor * 1.5);
	tools.setOrder('tools', 'buy', usual.tools * 2);
	holding.addLine(tools, farm, 'tools');
	holding.addLine(farm, wheat, 'wheat');
	wheat.setOrder('wheat', 'sell', usual.wheat);
	step();
	expect('and the others', quests().join() == 'true,true,true,true');
	while(run('ticks') < farm.lent.until - 1) step();
	expect('it worked: ' + farm.made.wheat, farm.made.wheat > 100);
	expect('they heard of it a season before', player.finished.filter(entry => entry.holdings).length == 1);
	// one with something left in it, on the way and in store
	if(farm.inventory.wheat < 5) farm.load('wheat', 40, 10);
	holding.carry();
	const goods = ['tools', 'wheat', 'money'], had = goods.map(total);
	holding.giveBack(farm);
	expect('nothing is lost when it goes back: ' + goods.map( (good, i)=> total(good) - had[i]), goods.every( (good, i)=> Math.abs(total(good) - had[i]) < 0.02) );
	expect('it is gone, with its lines', !holding.firms.length && !holding.lines.length && holding.boxes().every(box => box.inventory.money == holding.money) );
	step();
	expect('he is back', !run('isAway')(player, jones) && run('toTell')(player, jones).includes('back') && !run('lendOffer')(player, jones) );
	for(let i = 0; i < 30; i++) step();
	return wrong.concat(errors.slice(0, 5) );
}

async function main() {
	const at = process.argv.indexOf('--worlds'), worlds = at > 0 ? Number(process.argv[at + 1]) : 4;
	const results = await inParallel(__filename, [...Array(worlds).keys()].map(i => ({seed: i + 1}) ) );
	for(const {seed, trades, moves, earned, wrong} of results)
		console.log('world ' + seed + ': ' + trades + ' trades, ' + moves + ' moves by hand, sales made ' + earned + '. ' + (wrong.length ? 'WRONG:\n  ' + wrong.join('\n  ') : 'all in order') );
	if(results.some(result => result.wrong.length) ) process.exit(1);
}
if(!serveWorker(world) ) main();
