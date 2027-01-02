#!/usr/bin/env node
// Checks the map and traveling over it, hexagon by hexagon (js/ways.js, and "travel" in js/player.js). A few seconds:
//
//   npm run travel
//
// Exits 1 if anything is wrong.

'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'player'];
const code = FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file + '.js'), 'utf8') ).join('\n');

let wrong = 0;
const expect = (what, right)=> { if(!right) wrong++; console.log( (right ? '  ok     ' : '  WRONG  ') + what); };

// a small world. story: only what's told is known, as in the game. Otherwise the player knows all of it
function world(story, size=10) { // size: how many firms a village starts with
	const run = vm.runInThisContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()');
	run(`verbose = false; seedRandom(1); start(${size}, THREE_VILLAGES); player = new Player(villages[0])`);
	const player = run('player');
	if(story)
		run(`player.lettersSent = []; player.scenesSeen = []; player.newTabs = []; player.unread = [];
			player.open = {villages: ['Riverside', 'Crestwood', 'Red Rock'], goods: ['wheat'], tabs: [], records: [], people: [], places: [], abilities: []}`);
	return {run, player, villages: run('villages'), ticks: ()=> run('ticks'), step: run('step'), wild: run('wildPlace'), land: run('landAt')};
}
// on until they're somewhere, or something happens. Returns the ticks it took
function go({player, step, ticks}, limit=Infinity) {
	const from = ticks();
	while(player.destination && !player.happening && ticks() - from < limit) step();
	return ticks() - from;
}
// how long the roads are, by hexagons: the ticks for one are still being tried (ROAD_TICKS in ways.js)
const ROAD = world().run('ROAD_TICKS'), roadTicks = (from, to)=> (world().run('hexagonsBetween')(from, to).length - 1) * ROAD;
const TO_RED_ROCK = roadTicks('Riverside', 'Red Rock');
const nameOf = (record)=> record && record.name; // of what's happening
const same = (one, other)=> JSON.stringify(one) == JSON.stringify(other);

console.log('The map');
{
	const {run, villages: [riverside, crestwood, redRock]} = world();
	const rows = run('GROUND'), around = run('hexesAround'), land = run('landAt'), hexKey = run('hexKey'), all = [];
	rows.forEach( (row, r)=> row.split('').forEach( (letter, c)=> all.push([r + run('GROUND_ROW'), c + run('GROUND_COLUMN')]) ) );
	expect('every row is as long, and every letter is a land', rows.every(row => row.length == rows[0].length) && all.every(land) );
	expect('a hexagon is next to the ones that are next to it', all.every(hexagon => around(hexagon).every(near => around(near).some(back => same(back, hexagon) ) ) ) );
	expect('a point finds its hexagon', all.every(hexagon => { const {x, y} = run('hexAt')(hexagon); return same(run('hexNear')({x: x + 15, y: y - 12}), hexagon); }) );
	const ways = Object.values(run('WAYS') ).concat(run('TRACKS') );
	expect('roads go from hexagon to hexagon', ways.every(way => way.every( (hexagon, i)=> !i || around(way[i-1]).some(near => same(near, hexagon) ) ) ) );
	expect('and only the city\'s gates close them', ways.every(way => way.every( (hexagon, i)=> land(hexagon).ticks || ( (!i || i == way.length - 1) && land(hexagon) == run('LANDS').c) ) ) );
	for(const [name, way] of Object.entries(run('WAYS') ) ) {
		const [from, to] = name.split(' to ').map(run('placeCalled') ), found = run('quickestWay')(null, [{hexagon: from.hexagon, ticks: 0}], to.hexagon);
		expect(name + ' goes along the painted road, in ' + found.ticks + ' ticks', same(found.hexagons, way) && found.ticks == (way.length - 1) * run('ROAD_TICKS') );
	}
	const reached = new Set([hexKey([0, 0])]), next = [[0, 0]];
	while(next.length) for(const near of around(next.pop() ) ) if(land(near).ticks && !reached.has(hexKey(near) ) ) { reached.add(hexKey(near) ); next.push(near); }
	expect('nothing gets over the big river or the mountains', all.every(hexagon => !reached.has(hexKey(hexagon) ) || (hexagon[0] <= 1 && hexagon[1] >= -25) ) );
	expect('the far side of the ford can be reached', reached.has(hexKey([-14, -12]) ) && reached.has(hexKey([0, -20]) ) );
	console.log('         ' + reached.size + ' of ' + all.length + ' hexagons can be reached');
}

console.log('Traveling');
{
	const w = world(), {player, villages: [riverside, crestwood, redRock], wild, ticks} = w;
	player.needsFood = ()=> false;
	player.travelTo(redRock);
	expect('Riverside to Red Rock takes ' + TO_RED_ROCK + ' ticks', go(w) == TO_RED_ROCK && player.village == redRock);
	player.travelTo(riverside);
	go(w, 3 * ROAD);
	expect('three hexagons out, they\'re in the third', same(player.hexagon, w.run('hexagonsBetween')('Red Rock', 'Riverside')[3]) && player.hexNow()[0] == player.hexagon[0]);
	expect('back takes as long as it took', player.wayTo(redRock).length == 3 * ROAD);
	player.travelTo(redRock);
	expect('they turn around, and are there after that', go(w) == 3 * ROAD && player.village == redRock);
	player.travelTo(riverside);
	go(w, 1);
	player.travelTo(redRock);
	expect('also before the first hexagon', go(w) == 1 && player.village == redRock);

	player.travelTo(wild([-14, 15]) );
	const way = player.trip.steps.map(step => step.ticks);
	expect('off the road in the red waste, a hexagon takes 7: ' + way, way.length == 2 && way.every(ticks => ticks == 7) && go(w) == 14 && player.at == wild([-14, 15]) && !player.village);
	player.travelTo(wild([-14, 14]) );
	go(w, 3);
	player.travelTo(wild([-15, 14]) );
	expect('a new way in the middle of one goes on from there', player.trip.steps[0].start > 0 && player.trip.length < 14);
	go(w);
	expect('and gets there', player.at == wild([-15, 14]) );
	expect('not into a river or over the mountains', !player.travelTo(wild([1, -14]) ) && !player.travelTo(wild([-9, -22]) ) && !player.travelTo(wild([4, 4]) ) );
	player.travelTo(crestwood);
	go(w);
	player.travelTo(wild([-26, -2]) );
	expect('along the road and then into the forest: ' + player.tripTime, player.tripTime == ROAD + 8);

	// anywhere, changing their mind all the time: the cart never jumps, and always gets somewhere
	const all = [];
	for(let r = -31; r <= 1; r++) for(let c = -21; c <= 33; c++) if(w.land([r, c]) ) all.push([r, c]);
	const at = ()=> { if(!player.trip) return w.run('hexAt')(player.hexagon); const step = player.stepNow(), [a, b] = [step.from, step.to].map(w.run('hexAt') ); return {x: a.x + (b.x - a.x) * step.part, y: a.y + (b.y - a.y) * step.part}; };
	let jumps = 0, turns = 0, stops = 0, last = at(), seed = 7;
	const next = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
	for(let i = 0; i < 4000; i++) {
		if(!player.destination || next(12) == 0) { if(player.travelTo(w.run('placeOn')(player, all[next(all.length)]) ) ) turns++; }
		const before = at();
		if(Math.hypot(before.x - last.x, before.y - last.y) > 1) jumps++;
		w.step();
		last = at();
		if(Math.hypot(before.x - last.x, before.y - last.y) > 46 / ROAD + 0.1) jumps++;
		if(!player.destination) stops++;
	}
	expect('the cart never jumps, in ' + turns + ' changes of mind', jumps == 0 && turns > 300);
}

console.log('Food for the road');
{
	const w = world(), {player, villages: [riverside, crestwood, redRock], wild} = w;
	player.needsFood = ()=> true;
	const bread = Math.floor(TO_RED_ROCK / w.run('BREAD_EVERY') ), feed = Math.floor(TO_RED_ROCK / w.run('FEED_EVERY') );
	const slower = bread * w.run('HUNGRY_DELAY') + player.feedDelay(feed);
	const fill = ()=> { player.useOwn('bread', 99); player.takeAlong('bread', 10); player.useFeed(Infinity); player.addFeed(30); };
	fill();
	player.travelTo(redRock);
	go(w);
	expect(TO_RED_ROCK + ' ticks of road take ' + bread + ' bread and ' + feed + ' feed', player.carried('bread') == 10 - bread && player.feed == 30 - feed);
	player.travelTo(riverside);
	go(w);
	fill();
	let ticks = 0;
	for(const hexagon of w.run('WAYS')['Riverside to Red Rock'].slice(1, -1) ) { player.travelTo(wild(hexagon) ); ticks += go(w); }
	player.travelTo(redRock);
	ticks += go(w);
	expect('stopping at every hexagon takes as long and as much', ticks == TO_RED_ROCK && player.carried('bread') == 10 - bread && player.feed == 30 - feed);
	fill();
	player.travelTo(riverside);
	for(let i = 0; i < 6; i++) { go(w, 3); player.travelTo(i % 2 ? riverside : redRock); }
	expect('going back and forth isn\'t free', player.feed <= 30 - 3);
	go(w);
	player.useOwn('bread', 99); player.useFeed(Infinity);
	expect('without any it takes longer', player.timeToTravel(redRock) == TO_RED_ROCK + slower);
	player.travelTo(redRock);
	expect('as long as they\'re told', go(w) == TO_RED_ROCK + slower);
	player.slowedBy = 6;
	player.useOwn('bread', 99); player.takeAlong('bread', 10); player.addFeed(30);
	player.travelTo(riverside);
	go(w, 20);
	player.travelTo(wild([-4, 1]) );
	go(w);
	expect('a cart in a bad way is slower only once', player.slowedBy == 0 && player.timeToTravel(riverside) == 4 * ROAD);
}

console.log('What they know of the land');
{
	const w = world(true), {player, villages: [riverside, crestwood, redRock], wild} = w, city = wild([-9, -17]);
	player.travelTo(crestwood);
	expect('they know the roads between the villages', player.tripTime == roadTicks('Riverside', 'Crestwood'));
	expect('the river is in the way before they\'ve seen the ford', !player.wayTo(city) );
	go(w);
	expect('they notice the road that turns off on the way there', w.run('knowsRoad')(player, [-20, -2], [-19, -3]) && !w.run('knowsHex')(player, [-16, -6]) );
	player.travelTo(wild([-16, -5]) );
	go(w);
	expect('and at its end is a ford', w.run('knowsHex')(player, [-16, -6]) && !!player.wayTo(wild([-16, -7]) ) );
	expect('they can set out for what they take for plains', player.travelTo(city) );
	go(w);
	expect('and stop in front of the gates', player.at && player.at.wild && !w.land(city.hexagon).ticks && player.finished.some(({note})=> note && note.includes('gates') ) && !player.travelTo(city) );
	expect('nobody has told them of the hideout: that\'s only forest', w.run('placeOn')(player, [-6, 21]).wild && !w.run('knowsRoad')(player, [-3, 2], [-3, 3]) );
	w.run('player.open.places = ["The hideout"]');
	player.travelTo(riverside);
	go(w);
	const camp = player.timeToTravel(w.run('SPOTS')[0]);
	expect('once they\'re told, they can go there, without a road for the last part: ' + camp, camp > 100 && camp < 160 && !w.run('knowsRoad')(player, [-3, 2], [-3, 3]) );
	player.travelTo(w.run('SPOTS')[0]);
	go(w);
	expect('and what happens there', nameOf(player.happening) == 'hideout' && !player.travelTo(riverside) );
}

console.log('The broken wheel');
{
	const letter = w => { w.run('player.lettersSent = LETTERS.slice(0, LETTERS.findIndex(letter => letter.onRoad) + 1).map( ()=> 0)'); };
	const ride = w => { go(w); const {player} = w; const first = nameOf(player.happening); let guard = 0; while( (player.stuck || player.happening) && guard++ < 200) { if(player.happening) w.run('finishMoment(player, choicesOf(player, momentNow(player)).pop() )'); if(player.stuck && !player.happening) w.step(); } return first; };
	const AFTER = world().run('AFTER_WHEEL');
	{
		const w = world(true), {player, villages: [riverside, crestwood, redRock]} = w;
		letter(w);
		player.travelTo(redRock);
		expect('it breaks on the way to Red Rock', ride(w) == 'wheel');
		go(w);
		expect('and the foreman is there', player.village == redRock && player.happened.concat(player.happening || []).some(({name})=> AFTER.includes(name) ) );
	}
	{
		const w = world(true), {player, villages: [riverside, crestwood, redRock], wild} = w;
		letter(w);
		player.travelTo(wild([-12, 13]) );
		expect('nothing on the way to the hexagon before it', go(w) == TO_RED_ROCK - ROAD && !player.happening);
		player.travelTo(redRock);
		expect('but in the last one', ride(w) == 'wheel' && !player.village);
		go(w);
		expect('and then the foreman', player.village == redRock && player.happened.concat(player.happening || []).some(({name})=> AFTER.includes(name) ) );
	}
	{
		const w = world(true), {player, villages: [riverside, crestwood, redRock]} = w;
		letter(w);
		player.travelTo(redRock);
		go(w, 3);
		player.travelTo(crestwood);
		go(w);
		expect('it doesn\'t break if they go to Crestwood after all', player.village == crestwood && !player.happened.length && !player.happening);
		player.travelTo(redRock);
		expect('but it does on the way from there', ride(w) == 'wheel');
		player.travelTo(crestwood);
		go(w);
		expect('no foreman in Crestwood if they turn around then', player.village == crestwood && !player.happening);
		player.travelTo(redRock);
		go(w);
		expect('he\'s in Red Rock, when they get there', player.village == redRock && AFTER.includes(nameOf(player.happening) ) );
	}
}
console.log('Hunters');
{
	const w = world(false, 100), {run, player, villages, step, ticks, land} = w, apart = run('hexesApart'), parties = ()=> run('parties').filter(party => party.kind == 'hunters'), trips = new Map();
	expect('hexagons apart: as many as it takes to walk there', [[[0, 0], [0, 3], 3], [[0, 0], [-3, 1], 3], [[-1, 0], [0, 0], 1], [[-28, -1], [-12, 14], 23]].every( ([from, to, many])=> apart(from, to) == many && apart(to, from) == many) );
	let steady = true, allowed = true, seen = true, most = 0;
	run('camp = null'); // without bandits
	const last = new Map(), YEAR = run('YEAR_LENGTH'), luck = village => run('huntingLuck')(village), back = village => run('yearEvents')().filter(event => event.name == 'hunters return' && event.village == village.name);
	let due = 0; // now and then a town has none left for a while
	for(let i=0; i<3*YEAR; i++) {
		step();
		if(ticks() % YEAR == 3*YEAR/4) due += villages.filter(village => village.count('hunter') ).length;
		for(const village of villages) most = Math.max(most, parties().filter(party => party.faction == village.name).length);
		for(const party of parties() ) {
			const at = party.hexNow();
			if(last.has(party) && apart(last.get(party), at) > 1) steady = false;
			if(!land(at).ticks) allowed = false;
			if(run('seesParty')(player, party) != (apart(player.hexNow(), at) <= run('PARTY_SIGHT') ) ) seen = false;
			last.set(party, at);
			const trip = trips.get(party) || {from: ticks(), hunted: false, village: party.village, before: luck(party.village)};
			if(!party.trip && run('groundAt')(at) == 'd') trip.hunted = true;
			trips.set(party, trip);
		}
		for(const [party, trip] of trips) if(party.gone && !trip.home) Object.assign(trip, {home: ticks(), after: luck(trip.village), told: back(trip.village).some(event => event.starts == ticks() )});
	}
	const all = [...trips.values()], home = all.filter(trip => trip.home);
	expect('one party from every town with hunters, once a year, as fall begins', most == 1 && all.length == due && due > 6 && all.every(trip => trip.from % YEAR == 3*YEAR/4) && villages.every(village => back(village).length <= 4) );
	expect('a hexagon at a time, and never where nobody gets through', steady && allowed);
	expect('they hunt in the dark forest, and come home about when spring comes', home.length >= 6 && home.every(trip => trip.hunted && trip.home - trip.from < YEAR/2 + 15) );
	expect('their lodges do worse until then, and it is an event when they come', home.every(trip => trip.before < 0.9 && trip.after == 1 && trip.told) );
	expect('a player sees the ones near their cart', seen);
	run('village => { village.huntersBack = ticks - 10*YEAR_LENGTH; }')(villages[0]);
	expect('if they never come, it gets no worse than so much', luck(villages[0]) == run('HUNT_AGO_LEAST') );
}

console.log('Hamlets');
{
	const w = world(false, 100), {run, player, villages, step, ticks, land} = w, hamlets = run('hamlets'), nobles = ()=> run('parties').filter(party => party.hamlet && party.noble);
	const near = place => villages.filter(village => village.name != 'Riverside').sort( (a, b)=> run('roadLength')(a, place) - run('roadLength')(b, place) )[0].name;
	expect('every hamlet stands where a cart can go, and belongs to the closer of the two towns that start with some', hamlets.length == 5 && hamlets.every( ({place, owner})=> land(place.hexagon).ticks && owner == near(place) ) );
	let right = true, alone = true, home = 0, full = true;
	run('camp = null'); // without bandits
	const out = new Map();
	for(let i=0; i<600; i++) {
		const had = new Map(nobles().map(party => [party, Object.assign({}, party.noble.inventory)]) );
		step();
		for(const party of nobles() ) {
			if(party.hamlet.owner != party.faction) right = false;
			if(nobles().some(other => other != party && (other.noble == party.noble || (!other.load && !party.load && other.hamlet == party.hamlet) ) ) ) alone = false;
			if(party.load && !out.has(party) ) out.set(party, party.load);
		}
		for(const [party, before] of had) if(party.gone) {
			home++;
			if(Object.keys(party.load).some(good => party.noble.inventory[good] < before[good] + party.load[good] * 0.9 || !party.noble.sell[good]) ) full = false;
		}
		if(hamlets.some(hamlet => Object.entries(hamlet.store() ).some( ([good, amount])=> amount > hamlet.place.hamlet.makes[good] * run('HAMLET_HOLDS') ) ) ) full = false;
	}
	expect('nobles collect at their own town\'s, each on a trip of its own', out.size > 4 && right && alone && [...out.keys()].every(party => party.faction != 'Riverside') );
	expect('they bring home all there was, to sell', home > 5 && full);
	const selling = ()=> villages.flatMap(village => village.nobles).find(noble => Object.keys(noble.collected).length);
	for(let i=0; i<300 && !selling(); i++) step(); // by now they may have sold it all
	const noble = selling(), [good] = Object.keys(noble.collected);
	expect('a little each market day', good && noble.forSale(good) <= noble.collected[good].aDay && noble.forSale(good) <= noble.inventory[good]);
	const told = world(true), {placeOn} = {placeOn: told.run('placeOn')}, crossing = hamlets.find(hamlet => hamlet.place.name == 'The crossroads').place, at = ()=> placeOn(told.player, crossing.hexagon);
	expect('a player doesn\'t know of one they haven\'t been near', at().wild);
	told.player.travelTo(told.wild(crossing.hexagon) );
	go(told);
	expect('and finds it by going there', at().hamlet);
}

console.log('Patrols');
{
	const w = world(false, 100), {run, villages, step, ticks, land} = w, [riverside,, redRock] = villages, patrols = new Map(), nobles = ()=> run('parties').filter(party => party.kind == 'noble');
	let together = true;
	run('camp = null; decideOnWar = ()=> {}'); // without bandits, and without wars
	for(let i=0; i<600; i++) {
		step();
		for(const party of nobles() ) {
			if(party.men() != (party.faction == 'Riverside' ? party.noble.soldiers.length : Math[party.place ? 'floor' : 'ceil'](party.noble.soldiers.length / 2) ) || party.noble.away[party.place ? 'patrol' : 'collecting'] != party) together = false;
			if(party.place && !patrols.has(party) ) patrols.set(party, ticks() );
		}
	}
	const quiet = [...patrols.keys()].filter(party => party.faction == 'Riverside'), others = [...patrols.keys()].filter(party => party.faction != 'Riverside'), rounds = noble => quiet.filter(party => party.noble == noble).length;
	expect('a noble on the road has the men along: half of them, or all in a town without hamlets', together);
	expect('in the other towns a brother patrols the hamlets while the noble collects', others.length > 4 && others.some(party => !party.place.road) );
	expect('in quiet years each free noble goes out twice a year, to one place after the other', riverside.nobles.every(noble => rounds(noble) >= 3 && rounds(noble) <= 4) && new Set(quiet.map(party => party.place.name) ).size == 2);
	expect('where a cart can go, and back home', quiet.every(party => land(party.place.hexagon).ticks) && quiet.some(party => party.gone) );

	// an enemy, seen on the way
	const tell = run('tellOfSightings'), danger = run('dangerOn'), road = run('patrolled')(riverside).find(place => place.name == 'the road to Red Rock'), seen = ()=> ({who: -1, hexagon: road.hexagon, at: ticks()});
	const send = ()=> { for(const noble of riverside.nobles) { noble.away.patrol = null; noble.lastRound = ticks(); } run('parties = []'); return run('patrolFrom')(riverside.nobles[0]); };
	expect('with nobody seen and the round done, they stay at home', send() === null);
	tell(riverside, [seen()]);
	let patrol = send();
	for(let i=0; i<80 && !(patrol.place.name == road.name && run('isOnWay')(riverside, patrol.place.hexagon, seen() ) ); i++) patrol = send(); // the other road is in danger too, and they pick by chance, and how far they go
	expect('they ride out to where enemies were seen', danger(riverside, road.hexagon) == 1 && patrol.place.name == road.name);
	const before = danger(riverside, road.hexagon);
	run('parties').push(patrol);
	for(let i=0; i<60; i++) step();
	expect('an old sighting counts for less', danger(riverside, road.hexagon) < before && danger(riverside, road.hexagon) > 0);
	for(let i=0; i<200 && !patrol.gone; i++) step();
	expect('and for nothing, once a patrol has found nobody', patrol.gone && danger(riverside, road.hexagon) == 0);
	run("wars.push({sides: ['Riverside', 'Red Rock']})");
	const one = new (run('NobleParty'))(redRock.nobles[0], riverside.nobles[0] && run('hexOf')(riverside) ), two = new (run('NobleParty'))(riverside.nobles[1], run('hexOf')(redRock) );
	run('parties = []'); run('parties').push(one, two);
	for(let i=0; i<50; i++) { one.tick(); two.tick(); run('ticks++'); }
	expect('enemies on the same road see each other, and their towns only know once they are home', one.seen.length == 1 && two.seen.length == 1 && !redRock.sightings.some(({who})=> who == two.id) );
	one.comeHome();
	expect('and then they do', redRock.sightings.some(({who})=> who == two.id) && !riverside.sightings.some(({who})=> who == one.id) );
}

console.log('Bandits');
{
	const w = world(false, 100), {run, player, villages, step, ticks} = w, [riverside,, redRock] = villages, camp = run('camp'), hexOf = run('hexOf'), same = run('sameHex');
	const hamlet = name => run('hamlets').find(({place})=> place.name == name), pasture = hamlet('The pasture'), on = (limit, until)=> { for(let i=0; i<limit && !until(); i++) step(); return until(); };
	const money = ()=> [...villages.flatMap(village => village.firms() ), player].reduce( (sum, one)=> sum + one.inventory.money, 0);
	expect('three bands from one camp, at war with everyone', camp.bands.length == 3 && run('areEnemies')('Bandits', 'Riverside') && run('areEnemies')('Red Rock', 'Bandits') && !run('areEnemies')('Riverside', 'Red Rock') );
	const robbed = ()=> run('hamlets').find(hamlet => hamlet.robbed === ticks() - 1);
	on(1500, robbed);
	const first = robbed(), town = villages.find(village => village.name == first.owner), heard = ()=> town.sightings.some(({at})=> at == first.robbed);
	expect('it rides out to rob a hamlet', first.robbed == first.emptied && ticks() - first.robbed <= 1);
	expect('whose town hears of it when somebody gets there', !heard() && on(100, heard) && ticks() - first.robbed >= run('partyWay')(first.place.hexagon, hexOf(town) ).length);
	const targets = run('BANDS').flatMap(ground => run('raidTargets')(ground) );
	expect('each has its own hamlets', run('hamlets').every( ({place})=> run('BANDS').filter(ground => ground.hamlets.includes(place.name) ).length == 1) );
	expect('it leaves that one alone for a year, and looks for who comes from there', !targets.some(target => target.hamlet == first) && run('hamlets').some(hamlet => hamlet != first && hamlet.robbed === null) );

	// two parties, and nobody else
	const meet = (party, men)=> {
		run('wars.length = 0'); run('parties = []'); run('messengers = []'); run('hamlets').forEach(hamlet => { hamlet.emptied = ticks() - 149; });
		camp.men = 3 * men; camp.sightings = []; camp.bands.forEach(band => { band.out = null; band.backAt = ticks() + 2000; });
		const band = new (run('Band'))(camp.bands[0], {hexagon: pasture.place.hexagon, hamlet: pasture, stays: 5});
		if(run('hexesApart')(band.home, pasture.place.hexagon) > 1) { band.trip = null; band.goTo(pasture.place.hexagon); } // the quickest way
		run('parties').push(party, band);
		return band;
	};
	const play = (until, limit=200)=> { const log = []; for(let i=0; i<limit && !until(); i++) { run('ticks++'); run('parties').slice().forEach(party => { if(!party.gone) party.tick(); }); log.push(run('parties').filter(party => !party.gone).map(party => party.fight ? 'fight' : '') ); } return log; };
	const hunters = new (run('Hunters'))(redRock);
	redRock.hunters = hunters;
	hunters.hexagon = [-6, 19];
	hunters.goTo(hunters.home);
	let band = meet(hunters, 8), before = {men: camp.men, raids: camp.raids};
	const log = play(()=> hunters.gone);
	expect('it fights hunters it meets, for a while, and they never come home', hunters.gone && !redRock.hunters && log.filter(line => line.includes('fight') ).length == run('FIGHT_TAKES') && band.load);
	band.taken = 2; band.trip = null; band.goTo(band.home);
	play(()=> band.gone);
	expect('a raid makes the camp bigger', camp.raids == before.raids + 2 && camp.men == before.men + 2 * run('RAID_BRINGS') );

	const noble = redRock.nobles[0], ride = (soldiers, goal)=> {
		noble.soldiers = Array.from({length: 2 * soldiers}, ()=> ({}) );
		const party = new (run('NobleParty'))(noble, goal);
		party.home = hexOf(redRock);
		party.arrive = function() { if(same(this.hexagon, this.home) ) this.comeHome(); else this.goTo(this.home); };
		return party;
	};
	// 20 men at one place come upon 15 bandits at another, with so many ticks left for more than the ride home
	const upon = (left, at, there)=> {
		const party = ride(20, at);
		party.trip = null; party.hexagon = at; party.goTo(there);
		party.homeBy = ticks() + run('partyWay')(at, party.home).length + left;
		band = meet(party, 15);
		band.trip = null; band.hexagon = there; band.goTo(pasture.place.hexagon);
		return party;
	};
	let party = upon(200, [-10, 3], [-10, 5]), raids = camp.raids;
	play(()=> band.gone, 400);
	expect('a noble with more men who sees it early chases it down, and it is gone for half a year, with a third fewer men', band.gone && camp.men == 40 && camp.bands[0].backAt - ticks() == run('BEATEN_AWAY') && run('BEATEN_AWAY') == 150 && camp.raids == raids);
	party = upon(5, [-7, 15], [-6, 17]);
	party.trip = null; party.goTo(party.home);
	const due = party.homeBy;
	let back = 0;
	play(()=> { if(party.gone && !back) back = ticks(); return band.gone && party.gone; }, 500);
	expect('one who sees it late lets it go, and is home in time, while it runs home', camp.men == 45 && band.gone && back && back <= due);
	party = ride(2, pasture.place.hexagon);
	party.hexagon = pasture.place.hexagon; party.trip = null; party.load = {'wool': 400}; party.goTo(party.home);
	band = meet(party, 9);
	band.trip = null; band.hexagon = [-5, 17]; band.goTo(pasture.place.hexagon);
	play(()=> band.load || party.gone);
	expect('a weaker one with goods loses them, and rides home without', band.load && band.load.wool == 400 && !Object.keys(party.load).length && !party.gone);
	party = ride(20, pasture.place.hexagon);
	party.trip = null; party.hexagon = [-4, 19]; party.goTo(pasture.place.hexagon);
	band = meet(party, 9);
	band.load = {'wool': 100}; band.hexagon = pasture.place.hexagon; band.trip = null; band.goTo(band.home);
	play(()=> band.gone || party.gone);
	expect('whoever beats it takes what it had home', band.gone && party.load && party.load.wool == 100 && party.isGoingHome() );
	// too far behind it, near the camp already
	party = ride(20, band.home);
	party.hexagon = hexOf(redRock); party.trip = null; party.goTo(band.home);
	band = meet(party, 9); band.load = {}; band.trip = null; band.hexagon = pasture.place.hexagon; band.goTo(band.home);
	party.homeBy = ticks() + 40;
	play(()=> band.gone || party.gone, 400);
	expect('nobody chases for long', !party.chasing && camp.men == 27);
	// the far bands
	run('parties = []'); camp.sightings = [];
	const far = new (run('Band'))(camp.bands[1], {hexagon: hamlet('The forest\'s edge').place.hexagon, stays: 5});
	party = ride(20, hamlet('The forest\'s edge').place.hexagon);
	party.trip = null; party.hexagon = hexOf(redRock); party.goTo([-24, 6]);
	run('parties').push(party, far);
	play(()=> far.running || far.gone, 300);
	const ran = !!far.running; party.gone = true;
	play(()=> !far.running || far.gone, 300);
	expect('a far band that runs from someone stronger goes on prowling after that', ran && !far.gone && !far.isGoingHome() && far.target);
	run('hamlets').forEach(hamlet => { hamlet.emptied = ticks(); });
	far.trip = null; far.hexagon = [-20, 12]; far.setOutAt = ticks(); far.goOn();
	expect('with nothing to rob yet, it lies in wait', far.target && !far.target.hamlet);
	far.take({'wheat': 100}); far.goOn();
	expect('and once it has something, it goes home', far.isGoingHome() );
	far.gone = true; camp.bands[1].out = null;
	const coins = money(); camp.bands.forEach(band => { band.out = null; band.backAt = 0; });
	expect('and what it takes puts no coins into the world or out of it', Math.abs(money() - coins) < 1);
}

console.log('Marks and searches');
{
	const w = world(false, 100), {run, ticks, villages: [riverside,, redRock]} = w, hexOf = run('hexOf'), same = run('sameHex'), apart = run('hexesApart');
	const make = (kind, faction, from, to)=> { const party = new (run('Party'))(kind, redRock); party.faction = faction; party.hexagon = from; party.goTo(to); return party; };
	const clear = ()=> { run('camp = null'); run('parties = []'); run('marks.clear()'); };
	const all = ()=> [...run('marks').values()].flat();
	clear();
	const way = run('partyWay')([-12, 14], [-1, 1]), prey = make('bandits', 'Bandits', [-12, 14], [-1, 1]), been = [];
	for(let i=0; i<30; i++) { run('ticks++'); prey.tick(); been.push(prey.hexNow() ); }
	const left = all();
	expect('a party leaves marks where it goes, not in every hexagon', left.length > 2 && left.every(mark => been.some(hexagon => same(hexagon, mark.hexagon) ) ) && left.every( (mark, i)=> !i || apart(mark.hexagon, left[i - 1].hexagon) >= 2) );
	// someone stronger comes the same way, when it's far out of sight
	const hunter = make('noble', 'Red Rock', [-12, 14], [-10, 12]), TIME = 60;
	hunter.homeBy = ticks() + 300;
	hunter.hunts = ()=> true; hunter.follows = mark => mark.faction == 'Bandits'; hunter.isLooking = ()=> true;
	expect('which are all there is to see of it by then', apart(hunter.hexNow(), prey.hexNow() ) > run('PARTY_SIGHT') );
	run('parties').push(prey, hunter);
	run("wars.push({sides: ['Red Rock', 'Bandits']})");
	let searched = false;
	for(let i=0; i<120 && !hunter.fight; i++) { run('ticks++'); if(prey.trip) prey.tick(); hunter.tick(); searched = searched || !!hunter.search; }
	expect('whoever looks for it follows them, and catches up', searched && !!hunter.fight);
	const late = make('noble', 'Red Rock', [-12, 14], [-10, 12]);
	Object.assign(late, {hunts: hunter.hunts, follows: hunter.follows, isLooking: hunter.isLooking});
	late.homeBy = ticks() + TIME;
	run('parties = []'); run('parties').push(late);
	run('marks').forEach(here => here.forEach(mark => { mark.at = ticks() - 5; }) );
	let spent = 0;
	for(let i=0; i<150; i++) { run('ticks++'); late.tick(); if(late.search) spent++; }
	expect('but not for longer than they have: ' + spent, spent > 0 && spent <= TIME && !late.search && !late.chasing);
	run('wars.length = 0'); clear();
	const own = make('noble', 'Red Rock', [-12, 14], [-1, 1]);
	for(let i=0; i<10; i++) { run('ticks++'); own.tick(); }
	for(let i=0; i<run('MARK_LASTS') + 3; i++) { run('ticks++'); run('fadeMarks')(); }
	expect('marks fade', !all().length && !run('marks').size);
	const picks = Array.from({length: 2000}, ()=> run('pickByChance')([{worth: 3}, {worth: 1}, {worth: 0}], one => one.worth).worth), many = worth => picks.filter(pick => pick == worth).length;
	expect('the better places are likelier, and the worthless never picked: ' + many(3) + ' and ' + many(1), many(3) > 1350 && many(3) < 1650 && !many(0) && run('pickByChance')([{worth: 0}], one => one.worth) === null);
	const ways = Array.from({length: 300}, ()=> { const party = new (run('Party'))('noble', riverside); party.rideTo([-28, -1]); return party.trip.length; }), quickest = Math.min(...ways);
	expect('sometimes they go a longer way, but not by much', quickest == run('partyWay')([0, 0], [-28, -1]).length && ways.some(length => length > quickest) && ways.filter(length => length > quickest).length < 150 && Math.max(...ways) <= quickest * 1.25);
}

console.log('War');
{
	const w = world(false, 100), {run, step, ticks, villages} = w, [riverside,, redRock] = villages, on = (limit, until)=> { for(let i=0; i<limit && !until(); i++) { run('camp').rests = ticks() + 9; step(); } return until(); };
	const pasture = run('hamlets').find(({place})=> place.name == 'The pasture'), army = village => run('parties').find(party => party.kind == 'army' && party.village == village), men = ()=> villages.map(village => village.menAtArms() );
	expect('no town without men thinks of war', run('hamletWanted')(riverside) === null);
	run('decideOnWar = ()=> {}'); // no votes here
	on(1800, ()=> riverside.menAtArms() >= 20 && redRock.menAtArms() >= 8);
	expect('with men they do: ' + men().join(', '), !!run('hamletWanted')(riverside) );
	const along = run('menWith');
	run("menWith = ({village})=> village.name == 'Riverside' ? 12 : 6"); // whatever their armies are in this world
	pasture.owner = 'Red Rock'; redRock.sightings = []; redRock.marchedAt = ticks();
	run('startWar')(riverside, pasture);
	expect('the army marches, and the other side waits for word of it', on(300, ()=> army(riverside) ) && !army(redRock) && army(riverside).men() > 0);
	const attackers = army(riverside);
	expect('it gets there, and the hamlet sends word', on(300, ()=> !attackers.trip && run('messengers').some(({town, sighting})=> town == redRock && sighting.kind == 'army') ) );
	const came = ticks();
	expect('the other army comes', on(300, ()=> army(redRock) || pasture.owner == 'Riverside') );
	const taken = on(300, ()=> pasture.owner == 'Riverside');
	expect('the hamlet is taken once they have stood there for long enough: ' + (ticks() - came), taken && ticks() - came >= run('HAMLET_TAKES') );
	// a battle
	run('(real)=> { menWith = real; }')(along);
	const loser = run('new Army(villages[2], hamlets[0])'), before = redRock.menAtArms(), withIt = loser.men();
	loser.loses(attackers);
	expect('a beaten army loses a third of its men, and goes home', Math.abs(before - redRock.menAtArms() - withIt / 3) < 1 && loser.isGoingHome() && run('lostLately')(redRock) > 0);
	loser.comeHome();
	expect('where it rests', redRock.armyRests > ticks() + 50);
	run('endWar')(run('wars')[0]);
	expect('and with peace they all go home, and leave each other alone', run('parties').every(party => party.kind != 'army' || party.isGoingHome() ) && !run('areEnemies')('Riverside', 'Red Rock') && !['Red Rock'].includes( (run('hamletWanted')(riverside) || {}).owner) );
}

console.log('The pictures of the land');
{
	const w = world(true), {run, player, villages: [riverside, crestwood, redRock], wild} = w, on = (hexagon)=> run('isOnRoad')(player, hexagon);
	const pictures = run('Object.values(LANDS).filter(land => land.ticks).flatMap(land => [land.art, land.nightArt, land.offRoad.art, land.offRoad.nightArt])');
	expect('all are there, with the road and without', pictures.length == 20 && pictures.every(art => fs.existsSync(path.join(ROOT, 'img/places', art) ) ) );
	expect('a road where one goes, and none where none does', on([-3, 1]) && !on([-3, 3]) );
	player.travelTo(redRock);
	go(w, 8);
	expect('on the road on the way to Red Rock', on(player.hexNow() ) );
	player.travelTo(wild([-3, 3]) );
	go(w);
	expect('off it in the forest', player.at == wild([-3, 3]) && !on(player.hexagon) );
}
console.log(wrong ? wrong + ' wrong' : 'All in order.');
process.exit(wrong ? 1 : 0);
