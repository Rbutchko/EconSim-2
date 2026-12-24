// What a simple trader's cartloads earn, route by route. Simulation only.
//   node tools/trip-routes.js [worlds]     default 6 worlds; 3 years from when the player arrives, every good open
//   STRATEGIES=towns-fresh node tools/trip-routes.js
//
// The trader is the 'towns' strategy from tools/trader.js: sell what's in the cart, then buy the good that looked dearest
// somewhere else when last seen (towns-fresh: knowing every price now), and take it there. It starts with STORY_START's
// money and sends no letters. Every sale is a cartload's line: what that part of the cargo cost, and what it sold for.
// "unsold" is the share of cartloads that still had some left after 30 ticks of trying. In gold (100 of the game's money).

'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const REPO = process.env.REPO = process.env.REPO || path.join(__dirname, '..');
const {inParallel, serveWorker} = require(REPO + '/tools/parallel.js');
const YEARS = 3;
const STRATEGIES = process.env.STRATEGIES ? process.env.STRATEGIES.split(',') : ['towns', 'towns-fresh'];
const SEASONS = ['winter', 'spring', 'summer', 'fall'];

function load() {
	const order = fs.readFileSync(REPO + '/index.html', 'utf8').match(/js\/[\w-]+\.js/g);
	const files = ['main', 'villages', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'trips', 'scenes', 'disasters', 'letters', 'road', 'people', 'player']
		.sort( (a, b)=> order.indexOf('js/' + a + '.js') - order.indexOf('js/' + b + '.js') );
	const code = files.map(f => fs.readFileSync(REPO + '/js/' + f + '.js', 'utf8') ).join('\n');
	return vm.runInNewContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()', {console: {log() {}, error() {}}});
}

function run({seed, strategy}) {
	const r = load();
	r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES);while(ticks<PLAYER_ARRIVES)step();player=new Player(villages[0]);player.inventory.money=STORY_START.money;player.lettersSent=[];player.letterCosts=[]`);
	const step = r('step'), V = r('villages'), p = r('player'), T = ()=> r('ticks'), EASY_SELL = r('EASY_SELL');
	const start = T(), end = start + YEARS * 300;
	const GOODS = Object.keys(r('WEIGHT') ).concat(['wheat', 'flour', 'bread', 'ore', 'lumber']).filter( (g, i, a)=> a.indexOf(g) == i);
	p.open = {villages: 'everything', goods: GOODS, tabs: 'everything', records: 'everything', people: 'everything', places: 'everything'};
	const sales = [], yearly = [];
	const tick = ()=> { step(); if( (T() - start) % 300 == 0) yearly.push(p.inventory.money + Object.values(p.cargo).reduce( (s, c)=> s + c.cost, 0) ); };
	const food = ()=> { if(p.village && p.carried('bread') < 6) try { r('buySupplies')(p, 'food'); } catch(e) {} if(p.village) r('buyFeed')(p, r('feedOffer')(p) ); };
	const trade = (g, side, most)=> {
		const had = p.inventory[g] || 0;
		if(!p.easyOrder(g, side) ) return 0;
		for(let i = 0; p.orders[g] && i < most && T() < end; i++) tick();
		p.clearOrders();
		return (p.inventory[g] || 0) - had;
	};
	const goTo = (v)=> { food(); p.travelTo(v); while(!p.village && T() < end) tick(); food(); };
	const known = (v, g)=> strategy == 'towns-fresh' || !p.news[v.name] ? v.marketPrices[g] : p.news[v.name].prices[g];
	while(T() < end) {
		const here = p.village;
		for(const g of p.goods() ) {
			const c = p.cargo[g];
			if(!c) continue;
			const cost = c.cost, amount = c.amount, from = c.from.name, money = p.inventory.money, at = T();
			trade(g, 'sell', 30);
			const left = p.cargo[g] ? p.cargo[g].amount : 0;
			sales.push({from, to: here.name, good: g, cost: cost * (amount - left) / amount, got: p.inventory.money - money, left, year: Math.floor( (at - start) / 300), season: Math.floor(at % 300 / 75)});
		}
		let best = null;
		for(const u of V) {
			if(u == here) continue;
			for(const g of GOODS) {
				const ph = here.marketPrices[g], pu = known(u, g);
				if(!(ph > 0 && pu > 0) ) continue;
				const amount = Math.min(p.roomFor(g), Math.floor(p.inventory.money / (ph * 1.1) ) ), gain = (pu * EASY_SELL - ph * 1.05) * amount;
				if(amount > 0 && gain > 0.1 * ph * amount && (!best || gain > best.gain) ) best = {u, g, gain};
			}
		}
		if(best) { trade(best.g, 'buy', 15); goTo(best.u); }
		else goTo(V.filter(u => u != here).sort( (a, b)=> (p.news[a.name] ? p.news[a.name].tick : 0) - (p.news[b.name] ? p.news[b.name].tick : 0) )[0]);
	}
	return {seed, strategy, sales, yearly};
}

const quantile = (a, q)=> { a = a.slice().sort( (x, y)=> x - y); return a.length ? a[Math.floor(q * (a.length - 1) )] : NaN; };
const gold = (x)=> (x / 100).toFixed(1) + 'g';
const profit = (s)=> s.got - s.cost;

async function main() {
	const n = +process.argv[2] || 6, jobs = [];
	for(const strategy of STRATEGIES) for(let s = 1; s <= n; s++) jobs.push({seed: s, strategy});
	const res = await inParallel(__filename, jobs, d => process.stderr.write(d + '/' + jobs.length + '\r') );
	for(const strategy of STRATEGIES) {
		const rs = res.filter(x => x.strategy == strategy), sales = [].concat(...rs.map(x => x.sales) ), all = sales.map(profit).sort( (a, b)=> b - a);
		const total = all.reduce( (s, x)=> s + x, 0), top = all.slice(0, Math.ceil(all.length / 10) ).reduce( (s, x)=> s + x, 0);
		console.log('\n== ' + strategy + ': ' + rs.length + ' worlds, ' + Math.round(sales.length / rs.length / YEARS) + ' cartloads a year');
		console.log('  money at the end of years 1-3 (cart at cost), median: ' + [0, 1, 2].map(i => gold(quantile(rs.map(x => x.yearly[i] || 0), 0.5) ) ).join(' / ') +
			'; after 3 years ' + gold(Math.min(...rs.map(x => x.yearly[2] || 0) ) ) + ' to ' + gold(Math.max(...rs.map(x => x.yearly[2] || 0) ) ) );
		console.log('  a cartload: median ' + gold(quantile(all, 0.5) ) + ', 10th percentile ' + gold(quantile(all, 0.1) ) + ', 90th ' + gold(quantile(all, 0.9) ) +
			', ' + Math.round(100 * all.filter(x => x < 0).length / all.length) + '% lose money; the best tenth earn ' + Math.round(100 * top / total) + '% of all profit');
		for(let y = 0; y < YEARS; y++) {
			const ys = sales.filter(s => s.year == y).map(profit);
			console.log('  year ' + (y + 1) + ': median ' + gold(quantile(ys, 0.5) ) + ', 90th percentile ' + gold(quantile(ys, 0.9) ) + ', ' + Math.round(100 * ys.filter(x => x < 0).length / ys.length) + '% lose');
		}
		console.log('  by season of sale: ' + SEASONS.map( (name, i)=> name + ' ' + gold(quantile(sales.filter(s => s.season == i).map(profit), 0.5) ) ).join(', ') );
		const routes = {};
		for(const s of sales) (routes[s.from + ' to ' + s.to] = routes[s.from + ' to ' + s.to] || []).push(s);
		console.log('  route (sold where it was bought: held)   cartloads  median  10th  90th  best   goods');
		for(const [route, ss] of Object.entries(routes).sort( (a, b)=> b[1].length - a[1].length) ) {
			const ps = ss.map(profit), goods = {};
			for(const s of ss) goods[s.good] = (goods[s.good] || 0) + 1;
			console.log('    ' + route.padEnd(36) + String(ss.length).padStart(5) + gold(quantile(ps, 0.5) ).padStart(9) + gold(quantile(ps, 0.1) ).padStart(7) +
				gold(quantile(ps, 0.9) ).padStart(7) + gold(Math.max(...ps) ).padStart(8) + '   ' + Object.entries(goods).sort( (a, b)=> b[1] - a[1]).slice(0, 4).map( ([g, c])=> g + ' ' + c).join(', ') );
		}
		const byGood = {};
		for(const s of sales) (byGood[s.good] = byGood[s.good] || []).push(s);
		console.log('  by good: ' + Object.entries(byGood).sort( (a, b)=> b[1].length - a[1].length).map( ([g, ss])=> g + ' ' + gold(quantile(ss.map(profit), 0.5) ) +
			(ss.some(s => s.left) ? ' (unsold ' + Math.round(100 * ss.filter(s => s.left).length / ss.length) + '%)' : '') ).join(', ') );
	}
}
if(!serveWorker(run) ) main();
