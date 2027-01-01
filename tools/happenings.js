#!/usr/bin/env node
// Checks the system for what happens to a player (js/happenings.js): when, how often, to whom, and what their answers do. About a quarter of a minute:
//
//   npm run happenings
//
// Exits 1 if anything is wrong.

'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'events', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'village-report', 'politics', 'trips', 'happenings', 'scenes', 'disasters', 'letters', 'road', 'people', 'hall', 'player'];
const code = FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file + '.js'), 'utf8') ).join('\n');

let wrong = 0;
const expect = (what, right)=> { if(!right) wrong++; console.log( (right ? '  ok     ' : '  WRONG  ') + what); };

// a small world with the story on, and as many players in Riverside
function world(players=1, size=8) {
	const run = vm.runInNewContext('(function(){"use strict";' + code + '\nreturn c=>eval(c)})()', {console});
	run('verbose = false; seedRandom(1); start(' + size + ', THREE_VILLAGES)');
	const make = ()=> {
		const player = run('new Player(villages[0])');
		Object.assign(player, {begun: true, lettersSent: [], scenesSeen: [], newTabs: [], unread: [], quietUntil: Infinity,
			open: {villages: ['Riverside', 'Crestwood', 'Red Rock'], goods: ['wheat'], tabs: [], records: [], people: [], places: [], abilities: []}});
		player.dice = 1;
		return player;
	};
	const all = Array.from({length: players}, make);
	return {run, all, player: all[0], moments: run('MOMENTS'), scenes: run('SCENES'), villages: run('villages'), ticks: ()=> run('ticks'), step: run('step'), wild: run('wildPlace'),
		begin: run('begin'), finish: run('finishMoment'), look: run('lookOnHex'), holds: run('holds'), choicesOf: run('choicesOf')};
}
const on = ({player, step}, limit=Infinity)=> { for(let i = 0; player.destination && !player.happening && i < limit; i++) step(); };
// of what waits on the road by itself, only these
const onlyThese = ({moments}, ...names)=> { for(const name in moments) if(moments[name].when && !names.includes(name) ) delete moments[name]; };
const nameOf = (record)=> record && record.name;

console.log('When');
{
	const w = world(), {player, holds, villages: [riverside, crestwood, redRock]} = w;
	const known = Object.keys(w.run('TRIGGERS') ).concat('before', 'after', 'ago');
	const whens = Object.values(w.moments).concat(w.scenes, w.run('HALL_ASKS'), w.run('HALL_ASKS').map(({paysWhen})=> ({when: paysWhen}) ), ...w.run('PEOPLE').map(person => ( (person.idle || {}).sayings || []).concat(Object.values(person.tells || {}) ) ) ).map(({when})=> when).filter(when => when);
	expect('every when in the game uses names there are: ' + whens.length, whens.length > 5 && whens.every(when => Object.keys(when).every(name => known.includes(name) ) ) );
	expect('nothing always holds', holds(player, undefined) && holds(player, {}) );
	expect('in Riverside, on the plains', holds(player, {arrive: 'Riverside', land: 'The open plains', hexagon: [0, 0]}) && !holds(player, {arrive: 'Red Rock'}) );
	expect('all of it has to hold', !holds(player, {arrive: 'Riverside', land: 'The red waste'}) );
	expect('goods: in the cart isn\'t on them', (player.inventory.bread = 3, holds(player, {needs: {bread: 3}, ifCargo: true}) && !holds(player, {has: {bread: 1}}) && holds(player, {lacks: {bread: 1}}) && !holds(player, {needs: {bread: 4}}) ) );
	player.happened.push({name: 'wheel', tick: 0, people: []});
	expect('what they\'ve seen, one or any of some', holds(player, {ifSeen: 'wheel'}) && holds(player, {ifSeen: ['fixed', 'wheel']}) && !holds(player, {ifSeen: 'fixed'}) );
}

console.log('On the road');
{
	const w = world(), {player, moments, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w);
	moments.figure = {when: {hexagon: [-3, 1]}};
	player.travelTo(redRock);
	on(w);
	expect('something waits in one hexagon', nameOf(player.happening) == 'figure' && player.hexagon.join() == '-3,1' && player.stuck);
	const arrives = player.arrivesAt;
	for(let i = 0; i < 5; i++) w.step();
	expect('the cart stands still, and time goes on', player.arrivesAt - arrives == 5 && player.hexagon.join() == '-3,1' && !player.travelTo(riverside) );
	w.finish(player);
	expect('and goes on after it', !player.stuck && !player.happening);
	on(w);
	player.travelTo(riverside);
	on(w);
	expect('only once', player.village == riverside && player.happened.filter(({name})=> name == 'figure').length == 1);
	moments.figure.again = 20;
	player.travelTo(redRock);
	on(w);
	expect('unless it can come again', nameOf(player.happening) == 'figure');
	w.finish(player);
	const {look} = w;
	moments.figure.again = 1000;
	look(player);
	expect('but not before its time', !player.happening);
}
{
	const w = world(), {player, moments, wild} = w;
	onlyThese(w);
	moments.found = {when: {hexagon: [-3, 3]}, again: 0};
	player.travelTo(wild([-3, 3]) );
	on(w);
	expect('also where the trip ends', nameOf(player.happening) == 'found' && player.at == wild([-3, 3]) );
	w.finish(player);
	player.travelTo(wild([-3, 3]) );
	expect('but not by going to where they are', !player.happening);
}

console.log('By chance');
{
	const w = world(), {player, moments, villages: [riverside, crestwood, redRock], step, ticks} = w;
	const dark = {land: 'The dark forest'};
	onlyThese(w);
	Object.assign(moments, {
		wolves: {when: dark, again: 0, chance: 0.3, choices: [{}]}, merchant: {when: dark, again: 0, chance: 0.3, choices: [{}]},
		news: {when: dark, again: 0, chance: 0.1}, song: {when: dark, again: 0, chance: 0.1}
	});
	const seen = [];
	while(player.journeys < 1000) {
		if(player.happening) {
			seen.push({name: player.happening.name, tick: ticks(), journey: player.journeys, land: w.run('landAt')(player.hexagon).name});
			w.finish(player, w.choicesOf(player, w.run('momentNow')(player) )[0]);
		}
		else if(!player.destination) player.travelTo(player.village == redRock ? riverside : redRock);
		else player.tick(), w.run('ticks++'); // without the villages, to be quick
	}
	const choices = seen.filter(({name})=> moments[name].choices), small = seen.filter(({name})=> !moments[name].choices);
	expect('in 1000 trips, ' + choices.length + ' with a choice and ' + small.length + ' without', choices.length > 50 && small.length > 100);
	expect('all in the dark forest', seen.every(({land})=> land == 'The dark forest') );
	expect('never two choices in a season, or in a trip', choices.every( ({tick, journey}, i)=> !i || (tick - choices[i-1].tick >= w.run('SEASON_LENGTH') && journey != choices[i-1].journey) ) );
	expect('never the same twice in a row', seen.every( ({name}, i)=> !i || name != seen[i-1].name) );
}
{
	const play = (luck)=> { const w = world(); onlyThese(w); w.moments.news = {when: {land: 'The dark forest'}, again: 0, chance: 0.5}; w.player.dice = luck; w.player.travelTo(w.villages[2]); for(let i = 0; i < 40; i++) { if(w.player.happening) w.finish(w.player); w.step(); } return w; };
	const prices = (w)=> JSON.stringify(w.villages.map(village => village.marketPrices) ), [one, same, other] = [play(5), play(5), play(6)];
	const times = (w)=> w.player.happened.map(({tick})=> tick).join();
	expect('the same dice give the same trip: ' + times(one), times(one) == times(same) && one.player.happened.length > 0);
	expect('other dice another trip, in the same world', times(one) != times(other) && prices(one) == prices(other) );
}

console.log('The first two');
{
	const w = world(), {player, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w, 'figure');
	const go = (place)=> { player.travelTo(place); on(w); return nameOf(player.happening); };
	expect('nobody in the waste from Riverside', !go(redRock) && player.village == redRock && !go(riverside) );
	go(redRock);
	expect('but on the way to Crestwood, in the red waste', go(crestwood) == 'figure' && player.hexagon.join() == '-11,7' && w.run('landAt')(player.hexagon).name == 'The red waste');
	w.finish(player);
	on(w);
	expect('once', player.village == crestwood && !go(redRock) && player.village == redRock);
}
{
	const w = world(1, 100), {player, villages, step, ticks} = w; // big enough to last: a small world dies out, and then there are no prices to tell
	onlyThese(w, 'traveler');
	w.run('seeDisaster = ()=> {}'); // its words aren't loaded here
	for(let i = 0; i < 30; i++) step();
	let trips = 0, stopped = 0, wrongs = 0;
	const told = [];
	while(trips < 40) {
		if(!player.destination) {
			trips++;
			player.travelTo(villages.filter(village => village != player.village)[trips % 2]);
		}
		const heading = player.destination;
		step();
		if(player.happening || player.stuck) stopped++;
		for(const {line} of player.finished.splice(0) ) {
			if(!line) continue;
			told.push(line);
			const village = villages.find(({name})=> name == line.news.village), then = village.priceLog.filter(({tick})=> tick <= line.news.left).pop();
			if(village != heading || then.prices[line.news.good] != line.news.price || line.tick - line.news.left < 10) wrongs++;
		}
	}
	expect('a traveler on ' + told.length + ' of 40 trips', told.length > 8 && told.length < 32);
	expect('with a real price from where the player is going, as old as the road', !wrongs);
	expect('and the cart never stops for it', !stopped);
	player.travelTo(villages.find(village => village != player.village) );
	step();
	player.news[player.destination.name] = {tick: ticks(), prices: {}};
	expect('nobody tells what they know already', !w.run('newsAhead')(player) );
}

console.log('With a choice');
{
	const w = world(), {player, finish, begin, moments, villages: [riverside, crestwood, redRock]} = w;
	const answer = (i)=> finish(player, moments[player.happening.name].choices[i]);
	onlyThese(w, 'wolves');
	moments.wolves.chance = 1;
	player.inventory.meat = 50;
	const there = ()=> { player.travelTo(crestwood); on(w); return nameOf(player.happening); };
	expect('no wolves before a warning', !there() && player.village == crestwood);
	player.travelTo(riverside);
	on(w);
	w.run('remember')(player, 'visit', 'Jones: wolves');
	expect('but after it, in the dark forest', there() == 'wolves' && w.run('landAt')(player.hexagon).name == 'The dark forest');
	expect('no fire without lumber, no walk without armor', !answer(1) && !answer(2) );
	answer(0);
	expect('they take a fifth of the meat, no more', player.inventory.meat == 40 && nameOf(player.happening) == 'wolvesFed');
	finish(player);
	player.takeAlong('armor', 1);
	begin('wolves', [player]);
	const arrives = player.arrivesAt;
	answer(2);
	for(let i = 0; i < 10 && !player.happening; i++) w.step();
	expect('in armor it costs 5 ticks, and no meat', nameOf(player.happening) == 'wolvesWalked' && player.arrivesAt - arrives == 5 && player.inventory.meat == 40);
}
{
	const w = world(1, 100), {player, finish, moments, villages: [riverside, crestwood, redRock]} = w;
	w.run('seeDisaster = ()=> {}'); // its words aren't loaded here
	onlyThese(w, 'merchant');
	moments.merchant.chance = 1;
	for(let i = 0; i < 30; i++) w.step();
	w.run('loadCargo')(player, 'wheat', 101, 101);
	player.inventory.wheat = 101;
	const money = player.inventory.money;
	player.travelTo(crestwood);
	on(w);
	const {offer} = player.happening, usual = w.run('priceReport')(crestwood, 'wheat').usual;
	expect('a merchant wants half, for a bit less than usual there', offer.amount == 50 && offer.village == 'Crestwood' && Math.abs(offer.price / usual - 0.9) < 0.01);
	finish(player, moments.merchant.choices[0]);
	expect('and pays', player.inventory.wheat == 51 && Math.abs(player.inventory.money - money - 50 * offer.price) < 0.1 && Math.abs(player.cargo.wheat.cost - 51) < 0.01 && player.trades.length == 1 && player.deliveries.length == 1);
	const all = (what)=> crestwood.firms().reduce( (sum, firm)=> sum + (firm.inventory[what] || 0), 0), wheat = all('wheat'), coins = all('money');
	player.deliveries[0].at = 0;
	w.run('deliverGoods')(player);
	expect('the goods get to the village, and its people pay for them', all('wheat') == wheat + 50 && all('money') < coins && !player.deliveries.length);
}
{
	const w = world(), {player, finish, moments, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w, 'ditch', 'ditchThanks');
	moments.ditch.chance = moments.ditchThanks.chance = 1;
	player.travelTo(crestwood);
	on(w);
	expect('a cart in the ditch, and no tools to give', nameOf(player.happening) == 'ditch' && !finish(player, moments.ditch.choices[0]) );
	finish(player, moments.ditch.choices[1]);
	for(let i = 0; i < 10 && !player.happening; i++) w.step();
	finish(player);
	on(w);
	const back = ()=> { player.travelTo(player.village == riverside ? crestwood : riverside); on(w); return nameOf(player.happening); };
	expect('not again, and no thanks yet', player.village == crestwood && !back() );
	w.run('ticks += YEAR_LENGTH');
	expect('but a year later', back() == 'ditchThanks');
	finish(player);
	on(w);
	expect('once', !back() && player.carried('bread') == 4);
}

console.log('What the world starts');
{
	const w = world(2), {all: [ann, ben], begin, finish, moments, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w);
	moments.meeting = {choices: [{gives: {bread: 1}}, {needs: {armor: 1}, takesMoney: 1}, {}]};
	moments.caught = {};
	ann.travelTo(redRock);
	for(let i = 0; i < 4; i++) w.step();
	begin('meeting', [ann, ben]);
	expect('it happens to both, at once', nameOf(ann.happening) == 'meeting' && ann.happening == ben.happening && ann.stuck && !ben.stuck);
	const money = ann.inventory.money = 100, shield = moments.meeting.choices[1];
	expect('not an answer they don\'t have, or none', !finish(ann, shield) && !finish(ann) && !finish(ann, {gives: {bread: 9}}) && ann.happening && ann.inventory.money == money);
	begin('caught', [ann]);
	expect('something else meanwhile waits', nameOf(ann.happening) == 'meeting');
	finish(ann, moments.meeting.choices[0]);
	expect('and then it comes, with the cart still standing', nameOf(ann.happening) == 'caught' && ann.stuck && ann.carried('bread') == 1);
	expect('one doesn\'t wait for the other', nameOf(ben.happening) == 'meeting');
	finish(ann);
	finish(ben, moments.meeting.choices[2]);
	expect('the road goes on', !ann.stuck && !ann.happening && !ben.happening);
	const [mine, theirs] = [ann, ben].map(player => player.happened.find(({name})=> name == 'meeting') ), record = JSON.parse(JSON.stringify(mine) );
	expect('and both answers are remembered, in a record that can be saved', mine == theirs && record.people.map(({answer})=> answer).join() == '0,2');
	let refused = false;
	try { begin('nothing', [ann]); } catch(error) { refused = true; }
	expect('a name that isn\'t there is told at once', refused && !ann.happening);
}
{
	const w = world(), {player, begin, finish, moments, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w);
	moments.start = {then: [{to: 'later', after: 6}]};
	moments.later = {};
	moments.caught = {};
	player.travelTo(redRock);
	w.step();
	begin('start', [player]);
	finish(player);
	w.step();
	begin('caught', [player]);
	for(let i = 0; i < 10; i++) w.step();
	expect('what comes in a while waits too', nameOf(player.happening) == 'caught');
	finish(player);
	expect('and the cart stands still until it has', player.stuck);
	w.step();
	expect('it comes then', nameOf(player.happening) == 'later');
	finish(player);
	on(w);
	expect('and they get there', player.village == redRock);
}

console.log('At the hall and the inn');
{
	const w = world(), {player, run} = w, [waiting, hear, answer, free, askById, open] = ['waitingAsks', 'hearOffer', 'turnDown', 'slotFree', 'askById', 'openOffer'].map(name => run(name) );
	const at = (tick)=> run('ticks = ' + tick), year = run('YEAR_LENGTH'), random = ()=> waiting(player).filter(ask => ask.random);
	at(2 * year);
	const [first] = random();
	expect('one turns up, and is still there on another look', first && Array.from({length: 20}, ()=> random()[0]).every(ask => ask == first) );
	hear(player, first);
	const record = player.happened[player.happened.length - 1];
	expect('heard out, it\'s remembered as waiting for an answer', record.name == 'hall ' + first.id && record.place == 'hall' && record.people[0].answer === null && waiting(player)[0] == first);
	answer(player, first);
	expect('answered, it\'s over', record.people[0].answer == 'no' && open(player, first) === null && player.happened.length == 1);
	expect('and nobody else by chance in this half of the year', !free(player, 'hall') && !random().length);
	at(2.5 * year);
	expect('but in the next there\'s room, after Jones, who always goes first', free(player, 'hall') && waiting(player)[0].id == 'jones' && !random().length);
	for(const id of ['jones', 'miller']) player.happened.push({name: 'hall ' + id, tick: 0, people: [{who: 0, answer: 'no'}]}); // answered long ago
	expect('and then somebody by chance again', random().length == 1);
	player.happened.splice(-2);
	expect('all of it can be saved', JSON.stringify(JSON.parse(JSON.stringify(player.happened) ) ) == JSON.stringify(player.happened) && record.start === undefined);
	const jones = askById('jones');
	at(3 * year - 80);
	hear(player, jones);
	const {start} = player.happened[player.happened.length - 1];
	at(start);
	run('hallOf')(player);
	run('tickHall')(player);
	expect('a deadline goes by: Jones says so, and can ask again', player.hall.missed.join() == 'jones' && run('answerTo')(player, 'hall jones') === null && run('unanswered')(player, 'hall jones') === null);
}
{
	const w = world(), {player, run} = w, year = run('YEAR_LENGTH'), rested = run('isRested'), keep = run('keepOne');
	run('hearOut')(player, 'inn', 'a story');
	expect('at the inn, half a year after the last', !rested(player, 'inn') && (run('ticks += ' + (year / 2 - 1) ), !rested(player, 'inn') ) && (run('ticks++'), rested(player, 'inn') ) );
	const pick = keep(player, 'inn', ['b', 'c'], ['b', 'c']);
	expect('one waits until it\'s gone, and each place has its own', keep(player, 'inn', ['b', 'c'], []) == pick && keep(player, 'hall', ['d'], ['d']) == 'd' && keep(player, 'inn', ['d'], []) === null);
}

console.log('On a visit, and what the letters ask');
{
	const w = world(), {player, run, holds} = w, [jones, sheep] = ['Jones', 'Mr. Sheep'].map(name => run('personCalled')(name) ), tells = (person)=> run('toTell')(player, person).join();
	const names = ()=> player.happened.map(({name})=> name).join(), letters = run('LETTERS'), since = run('ticks'), goals = ()=> JSON.stringify(run('goalsOf')(player) );
	const upTo = (id)=> { player.lettersSent = letters.slice(0, letters.findIndex(letter => letter.id == id) + 1).map( ()=> since); };
	expect('nothing to tell at first', tells(jones) == '' && tells(sheep) == '');
	player.happened.push({name: 'stranger', tick: since, people: []}, {name: 'wheel', tick: since, people: []}, {name: 'impressed', tick: since, people: []}, {name: 'advice', tick: since, people: []}, {name: 'afterStranger', tick: since, people: []});
	upTo('6');
	expect('after the wheel, something strange, and the letter asks to hear it', tells(jones) == 'strange' && goals() == JSON.stringify([{place: 'Red Rock'}, {place: 'Riverside', person: 'Jones'}]) );
	run('remember')(player, 'visit', run('onVisit')(jones, 'strange') );
	expect('told once', tells(jones) == '' && goals() == JSON.stringify([{place: 'Red Rock'}]) && holds(player, {heard: 'strange'}) );
	player.happened = [];
	upTo('8');
	expect('after the eighth letter, his farm', tells(jones) == 'farm');
	run('remember')(player, 'visit', 'Jones: farm');
	player.loans = {Jones: {until: since + 10}};
	expect('nothing while he is away', tells(jones) == '');
	run('ticks += 10');
	expect('and about it when he is back', tells(jones) == 'back');
	run('ticks -= 10');
	upTo('5');
	const [riverside, crestwood, redRock] = w.villages, sell = (from, amount, more)=> player.trades.push(Object.assign({good: 'metal', from, village: riverside, tick: since, amount}, more) );
	sell(redRock, 120);
	sell(riverside, 50);
	sell(redRock, 50, {hall: 'a deal'});
	expect('a goal says what is left of it', goals() == JSON.stringify([{side: 'sell', amount: 80, good: 'metal', place: 'Riverside'}]) && run('questsOf')(player, 4)[0].text.includes('(120 so far)') );
	sell(crestwood, 80);
	expect('done, there is no goal', goals() == '[]' && run('questDone')(player, 'metal') );
	const kinds = Object.keys(run('QUESTS') );
	expect('every quest in the letters is of one kind', letters.every(letter => (letter.quests || []).every(quest => kinds.filter(kind => kind in quest).length == 1) ) );
	player.trades = [];
	upTo('4');
	expect('the stop at Riverside is no goal yet', goals() == JSON.stringify([{side: 'sell', amount: 100, good: 'ore', from: 'Red Rock'}]) );
}

console.log('In the world');
{
	const w = world(2), {all: [ann, ben], run, holds, villages: [riverside, crestwood, redRock]} = w, disasters = run('DISASTERS'), events = run('YEAR_EVENTS'), knows = run('knowsOf'), tick = (to)=> run('ticks = ' + to);
	// their words aren't loaded here
	Object.assign(disasters.collapse, {news: 'It fell in.', rumor: {homeComing: 'Soon.', homeNow: 'Now.', coming: '{village}, soon.', now: '{village}, now.'}, jones: {hurry: 'Hurry.', gave: 'You gave.', sold: 'You sold.', none: 'Nothing.'}, thanks: {gave: 'Thanks.', sold: 'Good trade.', none: 'Well.'}});
	events.snow.coming = 'Snow is coming.';
	const start = run('ticks'), snow = run('startEvent')('snow', null, start + 10), collapse = run('startDisaster')(riverside, 'collapse', 20), list = run('worldEvents');
	expect('one list for the weather and the disasters, that can be saved', list.length == 2 && list[0] == snow && list[1] == collapse && JSON.stringify(JSON.parse(JSON.stringify(list) ) ) == JSON.stringify(list) && collapse.village == 'Riverside');
	expect('nobody knows yet', !knows(ann, snow) && !knows(ann, collapse) && !holds(ann, {goingOn: 'snow'}) );
	run('hearRumors')(ann, riverside);
	expect('Jones tells of the snow once', run('hearOfEvents')(ann, riverside).join() == 'Snow is coming.' && !run('hearOfEvents')(ann, riverside).length && knows(ann, snow) && knows(ann, collapse) && !knows(ben, snow) );
	run('takeOnRelief')(ann, collapse);
	tick(collapse.starts);
	run('noteEvents')();
	run('updateDisasters')();
	expect('it strikes, and both are there to see it', [ann, ben].every(player => holds(player, {ifSeen: 'saw collapse', goingOn: 'collapse'}) && player.unread.length == 1) && holds(ann, {goingOn: 'snow'}) );
	run('takeAsk')(ann, collapse);
	ann.trades.push({good: 'ore', from: redRock, village: riverside, tick: run('ticks'), amount: 30});
	expect('what is asked for is a goal like a letter\'s', JSON.stringify(run('goalsOf')(ann) ) == JSON.stringify([{place: 'Riverside'}, {side: 'sell', amount: 70, good: 'ore', place: 'Riverside'}]) && !run('goalsOf')(ben).length);
	expect('helping is remembered, once', ann.happened.filter(({name})=> name == 'helps collapse').length == 1 && !ben.happened.some(({name})=> name == 'helps collapse') );
	tick(collapse.ends);
	run('updateDisasters')();
	expect('over, with thanks for the one who helped', !riverside.disaster && !run('sideQuests')(ann).length && ann.unread.length == 2 && ben.unread.length == 1 && ann.unread[1].text == 'Good trade.');
	expect('and Jones speaks of it once', run('hearRumors')(ann, riverside).join() == 'You sold.' && !run('hearRumors')(ann, riverside).length && !run('hearRumors')(ben, riverside).length);
	expect('and all they remember can be saved', JSON.stringify(JSON.parse(JSON.stringify(ann.happened) ) ) == JSON.stringify(ann.happened) );
}

console.log('Scenes');
{
	const w = world(), {player, villages: [riverside, crestwood, redRock]} = w;
	onlyThese(w);
	player.travelTo(redRock);
	const seen = ()=> player.scenesSeen.map(({id})=> id).join();
	expect('without the page: leaving Riverside, and night falls', seen() == 'leaving Riverside' && player.night);
	player.reading = true;
	on(w);
	expect('not while they\'re reading', player.village == redRock && seen() == 'leaving Riverside');
	player.reading = false;
	w.step();
	expect('but after it', seen() == 'leaving Riverside,arrive Red Rock' && player.open.people.includes('The mine lodge') );
	player.travelTo(riverside);
	on(w);
	player.travelTo(redRock);
	on(w);
	expect('each once, and day has come', seen() == 'leaving Riverside,arrive Red Rock' && !player.night);
}
console.log(wrong ? wrong + ' wrong' : 'All in order.');
process.exit(wrong ? 1 : 0);
