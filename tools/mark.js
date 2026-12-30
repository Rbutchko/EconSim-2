#!/usr/bin/env node
// Does working out a player's mark (js/mark.js) leave the economy exactly as it was? The same worlds with and without it, with a player
// who trades, and a holding that does too: every village has to come out the same to the last coin.
//
//   npm run mark                 4 worlds, a year and a half each
//   node tools/mark.js 8

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const FILES = ['main', 'villages', 'ways', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player', 'holdings'];
const PAGE_ORDER = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
const LASTS = 450;

function world({seed, marked}) {
	const files = FILES.concat(marked ? ['mark'] : []).sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a + '.js') - PAGE_ORDER.indexOf('js/' + b + '.js') );
	const code = files.map(file => fs.readFileSync(path.join(__dirname, '..', 'js', file + '.js'), 'utf8') ).join('\n'), errors = [];
	const run = vm.runInNewContext('(function() { "use strict";' + code + '\nreturn code => eval(code); })()', {console: {log() {}, error: (...words)=> errors.push(words.join(' '))} });
	run('verbose = false; seedRandom(' + seed + '); start(undefined, THREE_VILLAGES); while(ticks < PLAYER_ARRIVES) step(); player = new Player(villages[0]); openHolding(player); player.inventory.money = 20000');
	const [one, two] = [run('player'), run('new Player(villages[0])')], villages = run('villages'), step = run('step'), home = villages[0], holding = one.holdings[0];
	two.inventory.money = 20000;
	holding.paidTo = Infinity;
	holding.putIn(5000);
	holding.hiring.setPrice(home.usualPrices.labor * 1.2);
	const goods = ['wheat', 'bread', 'ore', 'tools', 'flour'];
	let marks = 0, wrong = [];
	for(let t = 0; t < LASTS; t++) {
		if(t % 30 == 0) {
			holding.warehouses[0].setOrder('wheat', t % 60 ? 'sell' : 'buy', home.usualPrices.wheat * (t % 60 ? 0.6 : 1.3) );
			[one, two].forEach( (player, i)=> { // in Riverside, both buy and then sell; the first goes to Red Rock with it now and then
				if(!player.village) return;
				const held = player.goods().find(good => player.inventory[good] > 0);
				if(held) player.easyOrder(held, 'sell');
				else player.easyOrder(goods[(t / 30 + i) % goods.length], 'buy');
			});
		}
		if(t % 120 == 45) one.travelTo(villages[t % 240 == 45 ? 2 : 0]);
		step();
		for(const player of [one, two])
			for(const good in player.marks || {}) {
				const mark = player.marks[good];
				marks++;
				if(!(mark.sold > 0) || mark.sold > mark.all) wrong.push('tick ' + run('ticks') + ': sold ' + mark.sold + ' ' + good + ' of ' + mark.all);
			}
	}
	return {marks, wrong, errors, rng: run('rng()'), trips: one.trips.length + two.trips.length,
		all: JSON.stringify([villages.map(village => [village.marketPrices, village.usualPrices, village.ledger, village.firms().map(firm => [firm.firmNum, firm.type(), firm.inventory, firm.sell, firm.sold, firm.offered])]),
			[one, two].map(player => [player.inventory, player.orders, player.log, player.trades.map( ({good, amount, cost, revenue})=> [good, amount, cost, revenue])]), holding.money, holding.log])};
}

async function main() {
	const worlds = Number(process.argv[2]) || 4, jobs = [];
	for(let seed = 1; seed <= worlds; seed++) jobs.push({seed, marked: false}, {seed, marked: true});
	const results = await inParallel(__filename, jobs);
	let bad = 0;
	for(let i = 0; i < jobs.length; i += 2) {
		const [without, marked] = [results[i], results[i+1]];
		const same = without.all === marked.all && without.rng === marked.rng, fine = same && marked.marks > 0 && !marked.wrong.length && !marked.errors.length;
		if(!fine) bad++;
		console.log('world ' + jobs[i].seed + ': ' + marked.marks + ' marks, ' + marked.trips + ' trips, ' + (same ? 'the same economy' : 'A DIFFERENT ECONOMY') + marked.wrong.concat(marked.errors).slice(0, 5).map(line => '\n  ' + line).join('') );
	}
	process.exitCode = bad ? 1 : 0;
}
if(!serveWorker(world) ) main();
