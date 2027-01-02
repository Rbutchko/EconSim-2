#!/usr/bin/env node
// Checks players meeting (js/meetings.js) with simulated ones, without a page or a server. Under a minute:
//
//   npm run meetings
//
// First the rules, one by one. Then two traders with a letter's quest each, for three years in each of a few worlds: how often they meet, where,
// and what comes of it. Exits 1 if anything is wrong.

'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILES = ['main', 'villages', 'ways', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'hall', 'player', 'holdings', 'meetings'];
const code = FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file + '.js'), 'utf8') ).join('\n');

let wrong = 0;
const expect = (what, right)=> { if(!right) wrong++; console.log( (right ? '  ok     ' : '  WRONG  ') + what); };

// a world with two players in it, both in Riverside. Nothing happens to them on the road but each other
function world(seed=1, size=8, days=0) {
	const run = vm.runInNewContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()', {console});
	run('verbose = false; seedRandom(' + seed + '); start(' + size + ', THREE_VILLAGES); for(const name in MOMENTS) delete MOMENTS[name].when; seeDisaster = ()=> {}; for(let i = 0; i < ' + days + '; i++) step()');
	const [ann, ben] = [1, 2].map(dice => Object.assign(run('new Player(villages[0])'), {begun: true, lettersSent: [], scenesSeen: [], newTabs: [], unread: [], quietUntil: Infinity, dice,
		open: {villages: ['Riverside', 'Crestwood', 'Red Rock'], goods: ['wheat', 'ore', 'metal'], tabs: [], records: [], people: [], places: [], abilities: []}}) );
	const letters = run('LETTERS'), met = []; // met: [tick, on the road?] for every meeting
	run('(wrap)=> { lookForMeetings = wrap(lookForMeetings); }')(look => ()=> { const now = look(); for(const [one] of now) met.push([run('ticks'), !one.village]); return now; });
	return Object.assign({run, met, ann, ben, both: [ann, ben], villages: run('villages'), ticks: ()=> run('ticks'), step: run('step'),
		// the quests of this letter, from now on
		quest: (player, id)=> { player.lettersSent = letters.slice(0, letters.findIndex(letter => letter.id == id) + 1).map( ()=> run('ticks') ); },
		give(player, good, amount, from) { player.inventory[good] = (player.inventory[good] || 0) + amount; run('loadCargo')(player, good, amount, amount); player.cargo[good].from = from; player.settleCarts(); }
	}, ...['openDeals', 'dealsOf', 'answerDeal', 'goalsOf', 'priceReport', 'areTogether', 'wildPlace'].map(name => ({[name]: run(name)}) ) );
}
const stock = (player)=> JSON.stringify([player.inventory, player.cargo.metal && player.cargo.metal.amount]);

console.log('Meeting');
const move = (w, player, to)=> { player.village.visitors = player.village.visitors.filter(visitor => visitor != player); player.village = null; player.from = to; player.getTo(to); };
{
	let tries = 0, met = 0, twice = 0;
	for(const [a, b] of [['Riverside', 'Crestwood'], ['Crestwood', 'Red Rock'], ['Red Rock', 'Riverside']])
		for(let late = 0; late < 14; late++) { // every way two carts can come at each other: they set out from both ends, one so many ticks after the other
			const w = world(), {ann, ben, step} = w, [from, to] = [a, b].map(name => w.villages.find(village => village.name == name) );
			move(w, ann, from);
			move(w, ben, to);
			step();
			w.met.length = 0;
			ann.travelTo(to);
			for(let i = 0; i < late; i++) step();
			ben.travelTo(from);
			while(ann.destination || ben.destination) step();
			tries++;
			if(w.met.length) met++;
			if(w.met.length > 1) twice++;
		}
	expect('two carts passing each other always meet, once: ' + met + ' of ' + tries, met == tries && !twice);
}
{
	// they change places in the very same tick
	const w = world(), {ann, ben, run} = w, look = run('lookForMeetings');
	[ann.hexagon, ben.hexagon] = [[0, 2], [0, 3]];
	look();
	w.met.length = 0;
	[ann.hexagon, ben.hexagon] = [[0, 3], [0, 2]];
	look();
	expect('also when they change places in one tick', w.met.length == 1);
	look();
	expect('and then they\'re apart', w.met.length == 1);
}
{
	const w = world(), {ann, ben, step, villages: [riverside, crestwood]} = w;
	step();
	expect('two in the same village have met, and it\'s written down for both', w.met.length == 1 && ann.happened.some(record => record.name == 'met' && ben.happened.includes(record) ) );
	ann.travelTo(crestwood);
	ben.travelTo(crestwood);
	while(ann.destination) step();
	expect('on the road together it\'s still the same meeting, and nobody stopped', w.met.length == 1 && !ann.happening && !ben.happening);
}

console.log('A deal');
// Ann has metal from Red Rock, and Ben needs 200 for the steward in Riverside (letter 5)
function dealing() {
	const w = world(1, 100, 30), {ann, ben, step, villages: [riverside, crestwood, redRock]} = w;
	w.give(ann, 'metal', 60, redRock);
	w.quest(ben, '5');
	ben.inventory.money = 1e5;
	for(let i = 0; i < 4 && !w.openDeals(ben).length; i++) step();
	return Object.assign(w, {deal: w.openDeals(ben)[0], riverside, crestwood, redRock});
}
{
	const w = dealing(), {ann, ben, deal, riverside, redRock} = w, [annHad, benHad] = [stock(ann), stock(ben)];
	expect('one carries what the other is after: an offer, for both of them', !!deal && deal.good == 'metal' && deal.amount == 60 && w.openDeals(ann)[0] == deal && w.openDeals(ann).length == 1);
	expect('a bit under the usual price', Math.abs(deal.price / w.priceReport(riverside, 'metal').usual - 0.9) < 0.05);
	expect('it says nothing of money, plans or places to go', Object.keys(deal).sort().join() == 'amount,good,hexagon,name,people,price,tick');
	expect('and can be saved', JSON.stringify(JSON.parse(JSON.stringify(deal) ) ) == JSON.stringify(deal) );
	expect('one yes takes nothing', w.answerDeal(ann, deal, 'yes') && stock(ann) == annHad && stock(ben) == benHad && deal.ended === undefined);
	const money = ann.inventory.money + ben.inventory.money;
	expect('with the other it\'s done', w.answerDeal(ben, deal, 'yes') && deal.done && ann.inventory.metal == 0 && ben.inventory.metal == 60 && ben.carts[0].amount == 60);
	expect('no coin made or lost', Math.abs(ann.inventory.money + ben.inventory.money - money) < 0.01 && Math.abs(1e5 - ben.inventory.money - 60 * deal.price) < 0.1);
	expect('no more answers after that', !w.answerDeal(ann, deal, 'no') && !w.answerDeal(ben, deal, 'yes') && deal.done);
	ben.easyOrder('metal', 'sell');
	for(let i = 0; i < 20 && ben.orders.metal; i++) w.step();
	expect('it comes from Red Rock still, so it counts for the quest when Ben sells it', w.goalsOf(ben)[0].amount == 200 - (60 - ben.inventory.metal) && ben.inventory.metal < 60);
}
{
	const w = dealing(), {ann, ben, deal, crestwood, riverside} = w;
	const other = {name: 'deal', people: [{who: 0, answer: null}]};
	expect('only these two can answer, and only yes or no', !w.answerDeal(ben, other, 'yes') && !w.answerDeal(ben, deal, 'maybe') );
	ben.inventory.money = 1;
	expect('no yes without the money', !w.answerDeal(ben, deal, 'yes') );
	ben.inventory.money = 1e5;
	w.answerDeal(ben, deal, 'yes');
	ann.travelTo(crestwood);
	while(ann.destination) w.step();
	expect('a yes waits for who has left', deal.ended === undefined && w.answerDeal(ann, deal, 'yes') && !deal.done && deal.ended === undefined && ann.inventory.metal == 60);
	ann.travelTo(riverside);
	while(ann.destination) w.step();
	w.step();
	expect('and when they\'re together again it\'s done', deal.done && ben.inventory.metal == 60);
}
{
	const w = dealing(), {ann, ben, deal, crestwood, riverside} = w;
	w.answerDeal(ann, deal, 'yes');
	ann.travelTo(crestwood);
	while(ann.destination) w.step();
	w.answerDeal(ben, deal, 'yes');
	w.run('useCargo')(ann, 'metal', 30);
	ann.travelTo(riverside);
	while(ann.destination) w.step();
	w.step();
	expect('it\'s off if one can\'t keep to it by then', deal.ended !== undefined && !deal.done && ann.inventory.metal == 30 && !ben.inventory.metal);
	const next = w.openDeals(ben)[0];
	expect('and what there still is can be offered', !!next && next.amount == 30);
	w.answerDeal(ben, next, 'no');
	for(let i = 0; i < 70; i++) w.step();
	expect('a no holds for a season', !w.openDeals(ben).length);
	for(let i = 0; i < 10; i++) w.step();
	expect('and then it may be asked again', w.openDeals(ben).length == 1);
}
{
	const w = dealing(), {ann, deal} = w;
	ann.setOrder('metal', 'sell', 60, 1e6);
	expect('what\'s for sale on the market isn\'t sold twice', !w.answerDeal(ann, deal, 'yes') );
}

{
	// on the road, going opposite ways
	const w = world(1, 100, 30), {ann, ben, step, villages: [riverside, crestwood, redRock]} = w;
	move(w, ann, redRock);
	w.give(ann, 'metal', 60, redRock);
	w.quest(ben, '5');
	ben.inventory.money = 1e5;
	ann.travelTo(riverside);
	ben.travelTo(redRock);
	while(!w.openDeals(ann).length && ann.destination) step();
	const deal = w.openDeals(ann)[0], arrives = ann.arrivesAt;
	for(let i = 0; i < 6; i++) step();
	expect('on the road both stop for an offer', !!deal && ann.arrivesAt == arrives + 6 && w.answerDeal(ann, deal, 'yes') && w.answerDeal(ben, deal, 'yes') && deal.done && ben.inventory.metal == 60);
	step();
	expect('and go on at once when it\'s settled', ann.arrivesAt == arrives + 6);
	w.give(ann, 'metal', 40, redRock);
	ann.travelTo(redRock);
	ben.travelTo(riverside);
	for(let i = 0; i < 8 && !w.openDeals(ann).length; i++) step();
	ann.travelTo(riverside);
	expect('a player can leave before it is', ann.standsUntil == 0);
}
{
	const w = world(1, 100, 30), {ann, ben, step, villages: [riverside, crestwood, redRock]} = w;
	move(w, ann, redRock);
	w.give(ann, 'metal', 60, redRock);
	w.quest(ben, '5');
	ann.travelTo(riverside);
	ben.travelTo(redRock);
	const should = [ann.arrivesAt, ben.arrivesAt];
	while(ann.destination || ben.destination) step();
	expect('nobody answers: 15 ticks later than planned, with everything they had', ann.arrivals.Riverside - should[0] == 15 && ben.arrivals['Red Rock'] - should[1] == 15 && ann.inventory.metal == 60);
}

console.log('Two traders');
// They carry goods between the towns, each with a quest of their own, for three years. They load one cart, and have an empty one beside it. Ann answers after a while, mostly yes. Ben the same, or in every other world never
function traders(seed, carts=2, money=5000) {
	const w = world(seed, 100, 60), {ann, ben, both, villages, run, step} = w, silent = seed % 2 == 0;
	let state = seed * 7919;
	const dice = ()=> { state = (state * 48271) % 2147483647; return state / 2147483647; };
	const out = {seed, silent, carts, road: 0, town: 0, deals: 0, done: 0, moved: 0, lost: false, ticksTogether: []};
	let sinceRoad = null;
	w.quest(ann, '4');
	w.quest(ben, '5');
	for(const player of both) { player.inventory.money = money; for(let i = 1; i < carts; i++) player.addCart(); }
	for(let t = 0; t < 900; t++) {
		const had = stock(ben);
		for(const player of both) {
			for(const deal of w.openDeals(player) )
				if(!(silent && player == ben) && run('myPart')(player, deal).answer === null && dice() < 0.2) w.answerDeal(player, deal, dice() < 0.8 ? 'yes' : 'no');
		}
		if(silent && stock(ben) != had) out.lost = true;
		step();
		for(const player of both) {
			if(!player.village || dice() > 0.1) continue;
			for(const good of player.goods() ) if(player.inventory[good] > 0) { // sold here, without the market
				const {cargo} = player, {from} = cargo[good];
				if(from == player.village) continue;
				player.trades.push({good, from, village: player.village, tick: run('ticks'), amount: player.inventory[good], cost: 0, revenue: 0});
				player.inventory.money += player.inventory[good] * player.village.marketPrices[good];
				run('useCargo')(player, good, player.inventory[good]);
			}
			player.settleCarts();
			const good = {'Red Rock': dice() < 0.5 ? 'ore' : 'metal', Riverside: 'wheat', Crestwood: 'wheat'}[player.village.name], amount = Math.min(player.roomFor(good, [0]), Math.floor(player.inventory.money / player.village.marketPrices[good]), 60);
			if(amount > 0) { w.give(player, good, amount, player.village); player.inventory.money -= amount * player.village.marketPrices[good]; }
			if(!w.goalsOf(player).length) w.quest(player, player == ann ? '4' : '5'); // done: once more
			player.travelTo(villages.filter(village => village != player.village)[dice() < 0.5 ? 0 : 1]);
		}
		if(ann.destination && ben.destination && w.areTogether(ann, ben) ) { if(sinceRoad === null) sinceRoad = t; }
		else if(sinceRoad !== null) { out.ticksTogether.push(t - sinceRoad); sinceRoad = null; }
	}
	for(const [, road] of w.met) out[road ? 'road' : 'town']++;
	const deals = w.dealsOf(ann);
	out.deals = deals.length;
	out.done = deals.filter(({done})=> done).length;
	out.moved = deals.filter(({done})=> done).reduce( (sum, {amount})=> sum + amount, 0);
	out.records = ann.happened.length;
	return out;
}
const results = [1, 2, 3, 4, 5, 6].map(seed => traders(seed) ), median = (list)=> list.slice().sort( (a, b)=> a - b)[Math.floor(list.length / 2)];
const single = [1, 3, 5].map(seed => traders(seed, 1) );
for(const {seed, silent, road, town, deals, done, moved, carts} of results.concat(single) )
	console.log('  world ' + seed + ': met ' + road + ' times on the road and ' + town + ' in a town, ' + deals + ' offers, ' + done + ' done' + (moved ? ' (' + moved + ' goods)' : '') + (silent ? ', Ben never answers' : '') + (carts == 1 ? ', with one cart each' : '') );
console.log('  on the road they were in the same hexagon for ' + median([].concat(...results.map(({ticksTogether})=> ticksTogether) ) ) + ' ticks (median)');
expect('they meet, and deals come of it', results.every(({road, town})=> road + town > 0) && results.some(({done})=> done) );
expect('who never answers loses no goods and no coins', results.filter(({silent})=> silent).every(({done, lost, deals})=> !done && !lost) && results.some(({silent, deals})=> silent && deals) );

console.log(wrong ? wrong + ' wrong' : 'All in order.');
process.exit(wrong ? 1 : 0);
