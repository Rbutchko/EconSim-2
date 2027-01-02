#!/usr/bin/env node
// What the towns would decide (js/politics.js), and how that changes when something happens to a town. See notes/class-politics.md
//
//   node tools/politics.js                  the three towns as they are: power, wants and decisions, 4 worlds, years 5 to 13
//   node tools/politics.js --event holding  the same worlds with and without an event in one town, for the five years after it (EVENTS below), each town in turn
//   node tools/politics.js --event all      every event
//   --seeds 8 --seed 1                      how many worlds, and the first
//   --town Crestwood                        an event only there
//   --json                                  the numbers of every year, for a script
//
// War isn't in the game yet, so "war" below is a try at it, in this tool only: see tryWar

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {inParallel, serveWorker} = require('./parallel');

const ROOT = path.join(__dirname, '..');
const CORE_FILES = ['main.js', 'villages.js', 'ways.js', 'parties.js', 'needs.js', 'events.js', 'firms.js', 'nobles.js', 'masters.js', 'pricing.js', 'trade.js', 'buy.js', 'market.js', 'village-report.js', 'politics.js', 'trips.js', 'happenings.js', 'scenes.js', 'disasters.js', 'letters.js', 'road.js', 'people.js', 'player.js'];
const PAGE_ORDER = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/js\/[\w-]+\.js/g);
CORE_FILES.sort( (a, b)=> PAGE_ORDER.indexOf('js/' + a) - PAGE_ORDER.indexOf('js/' + b) );

const YEAR = 300, TOWNS = ['Riverside', 'Crestwood', 'Red Rock'];
const START = 8 * YEAR, YEARS_AFTER = 5; // an event comes at the start of year 9

// what happens in the town: once, and on every market day there after that. In the words of the simulation's own code
const EVENTS = {
	holding: { // a place with farms of its own, that pays its rents to the town's nobles
		once: `village.caps.farm += 15; for(let i = 0; i < 15; i++) newFirm('farm', village);`
	},
	blight: {from: 150, once: `startDisaster(village, 'blight', 0);`}, // dear bread: in summer, as it does in the game
	defeat: { // most of its men at arms fall
		once: `village.lostMen = 0.7; lose(village.firms().filter(firm => firm.isSoldier), 0.7);`
	},
	clothes: { // a merchant brings clothes and shoes: about a third more than the town makes
		daily: `for(let firm of village.firms() ) { if(firm.type() == 'tailor') firm.get('clothes', 4); if(firm.type() == 'cobbler') firm.get('shoes', 1); }`
	},
	workshop: { // a town that buys raw materials and grain abroad and pays for them with its artisans' goods, through merchants
		daily: `let earned = 0, {marketPrices} = village;
		for(let firm of village.firms().filter(inGuild) )
			for(let good in firm.producedGoods) {
				let sold = Math.floor(firm.inventory[good] / 6), paid = roundMoney(sold * firm.sell[good]);
				firm.get(good, -sold);
				firm.get('money', paid);
				earned += paid;
			}
		for(let [type, good, share] of [['ranch', 'wool', 0.2], ['ranch', 'skins', 0.2], ['mine', 'ore', 0.2], ['farm', 'wheat', 0.4]]) { // who sells it on, and pays for it
			let firms = village.firms().filter(firm => firm.type() == type);
			for(let firm of firms) {
				let amount = Math.floor(Math.min(share * earned / firms.length, firm.inventory.money / 2) / (marketPrices[good] || 1) );
				firm.get(good, amount);
				firm.get('money', -roundMoney(amount * (marketPrices[good] || 1) ) );
			}
		}`
	}
};

// A try at the vote on a war for a holding, by the author's interests (2027-01-01): workers serve as paid militia, craftsmen want the raw materials, nobles the
// rents, and artisans and craftsmen want peace, the more so the more they have to lose and the more men are lost
const tryWar = `
	globalThis.richShare = (village, kind)=> { let them = village.firms().filter(pop => pop.type() == 'pop' && kindOf(pop) == kind);
		return them.length ? them.filter(pop => pop.inventory.money - pop.rainyDay() >= EXPAND_SAVINGS * expansionCost(pop) || pop.wantsToArm() ).length / them.length : 0; };
	let peace = (village, kind)=> Math.min(1, richShare(village, kind) + (village.lostMen || 0) );
	let wants = {
		worker: (village)=> village.idle || 0, // the share of their time nobody hires, which a war would pay for
		craftsman: (village)=> atStake(village, 'craftsman', 'bought', RAW_MATERIALS, cheaperElsewhere) - peace(village, 'craftsman'),
		artisan: (village)=> -peace(village, 'artisan'),
		noble: (village)=> 15 / village.firms().filter(firm => dealerOf(firm) == 'land').length // what a holding's 15 farms would add to their land
	};
	globalThis.warVote = (village, power)=> {
		let vote = {score: 0, wants: {}};
		for(let name in wants) {
			vote.wants[name] = wants[name](village);
			vote.score += power[name] * vote.wants[name];
		}
		return vote;
	};`;

function load(seed) {
	const code = CORE_FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file), 'utf8') ).join('\n');
	const run = vm.runInThisContext('(function(console) { "use strict";' + code + '\nreturn code => eval(code); })')({log() {}, error() {}});
	run('verbose = false; seedRandom(' + seed + '); start(100, THREE_VILLAGES);');
	run(tryWar);
	return run;
}

// one world: a list of {town, year, power, wants: {policy: {class: want}}, scores, choice, tax: low or high, taxPaid: in gold, gold: what it would take to win, see goldToWin}
function runWorld({seed, event, town}) {
	const run = load(seed), step = run('step'), villages = run('villages'), politicsOf = run('politicsOf'), politics = [];
	const {once, daily, from=0} = EVENTS[event] || {}, village = villages.find(v => v.name == town);
	const act = (code)=> code && run('(village => {' + code + '})')(village);
	for(let tick = 0; tick < START + YEARS_AFTER * YEAR + 3; tick++) {
		if(tick == START + from) act(once);
		if(daily && tick >= START && village.ticksToMarket() == 0) act(daily);
		step();
		for(const v of villages) {
			const {offered} = v.ledger.labor || {}, hired = (v.roundTrades.labor || {amount: 0}).amount;
			if(offered && v.lastSold.labor == tick) v.idle = (v.idle || 0) + (1 - hired / offered - (v.idle || 0) ) / 100; // about a year's average
			if(v.lostMen) v.lostMen *= 1 - 1 / YEAR; // a year's mourning or so
		}
		if( (tick + 1) % YEAR != 3 || tick + 1 < 5 * YEAR) continue; // a market day after the year ends, when they've voted
		for(const v of villages) {
			const {power, policies, tax} = politicsOf(v), {score, wants} = warVote(v, power);
			policies.push({id: 'war', score, wants}, Object.assign({id: 'high tax'}, tax) );
			politics.push({town: v.name, year: (tick - 2) / YEAR, power, choice: run('chosenBy')(v) || 'nothing', tax: v.tax, taxPaid: Object.values(v.taxPaid).reduce( (sum, paid)=> sum + paid, 0) / run('GOLD'),
				wants: Object.fromEntries(policies.map(policy => [policy.id, policy.wants]) ), scores: Object.fromEntries(policies.map(policy => [policy.id, policy.score]) ),
				bread: v.usualPrices.bread, clothes: v.usualPrices.clothes, artisans: v.firms().filter(firm => firm.type() in run('STEEL_SHOPS') ).length, families: v.count('pop'), army: v.menAtArms(), gold: event ? null : goldToWin(run, v)});
		}
	}
	return politics;
}
// the gold a merchant would have to put behind each class, in a year, for the next vote to choose something it wants, or keep it. null if no money could
function goldToWin(run, village) {
	const politicsOf = run('politicsOf'), GOLD = run('GOLD'), gold = {};
	for(const name of run('CLASSES') ) {
		const wins = (amount)=> { const {choice, policies} = politicsOf(village, {[name]: amount * GOLD}); const won = policies.find(policy => policy.id == choice); return won && won.wants[name] > 0; };
		gold[name] = [0, 5, 10, 20, 50, 100, 200, 500, 1000].find(wins);
		if(gold[name] === undefined) gold[name] = null;
	}
	return gold;
}

// ---- words ----
const mean = (numbers)=> numbers.reduce( (sum, number)=> sum + number, 0) / numbers.length;
const two = (number)=> (number < 0 ? '' : ' ') + number.toFixed(2), percent = (number)=> Math.round(number * 100) + '%';
const counted = (list)=> { const counts = {}; for(const item of list) counts[item] = (counts[item] || 0) + 1; return Object.keys(counts).sort( (a, b)=> counts[b] - counts[a]).map(item => item + ' ' + counts[item]).join(', '); };

function describe(title, years) {
	console.log('\n' + title);
	console.log('  power: ' + Object.keys(years[0].power).map(name => name + ' ' + percent(mean(years.map(year => year.power[name]) ) ) ).join(', ') );
	console.log('  years under each choice: ' + counted(years.map(year => year.choice) ) );
	console.log('  tax on savings: ' + counted(years.map(year => year.tax) ) + ', ' + Math.round(mean(years.map(year => year.taxPaid) ) ) + ' gold a year');
	for(const id in years[0].wants)
		console.log('  ' + id.padEnd(10) + two(mean(years.map(year => year.scores[id]) ) ) + '   ' + Object.keys(years[0].wants[id]).map(name => name + two(mean(years.map(year => year.wants[id][name]) ) ) ).join(', ') );
	if(years[0].gold) console.log('  gold a year to win: ' + Object.keys(years[0].gold).map(name => { const needed = years.map(year => year.gold[name] === null ? Infinity : year.gold[name]).sort( (a, b)=> a - b); return name + ' ' + needed[Math.floor(needed.length / 2)]; }).join(', ') );
}

async function main() {
	const argv = process.argv.slice(2), option = (name, usual)=> argv.includes('--' + name) ? argv[argv.indexOf('--' + name) + 1] : usual;
	const seeds = [...Array(Number(option('seeds', 4) ) ).keys()].map(i => i + Number(option('seed', 1) ) ), event = option('event', null), town = option('town', null);
	const events = event == 'all' ? Object.keys(EVENTS) : event ? [event] : [], towns = town ? [town] : TOWNS;
	const jobs = seeds.map(seed => ({seed}) ).concat(...events.map(event => [].concat(...towns.map(town => seeds.map(seed => ({seed, event, town}) ) ) ) ) );
	const results = await inParallel(__filename, jobs);
	if(argv.includes('--json') ) return console.log(JSON.stringify(jobs.map( (job, i)=> Object.assign({years: results[i]}, job) ) ) );
	const yearsOf = (test, town, from)=> [].concat(...results.filter( (years, i)=> test(jobs[i]) )).filter(year => year.town == town && year.year > from);
	if(!event)
		for(const town of TOWNS) describe(town, yearsOf(()=> true, town, 0) );
	for(const event of events)
		for(const town of towns) {
			describe(town + ' without ' + event, yearsOf(job => !job.event, town, START / YEAR) );
			describe(town + ' with ' + event, yearsOf(job => job.event == event && job.town == town, town, START / YEAR) );
		}
}
if(!serveWorker(runWorld) ) main();
