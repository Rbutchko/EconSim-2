// What the Village tab tells of a village, a subject at a time, laid out like the Market (the author, 2027-01-01: "the player likes to look at data like market data,
// why not have that be the way the player primarily interacts with information about the state of the village?", with the words "above the graphs just and be related
// to the specific highlighted subject"). Each subject is a row in the list, with a tag and a small graph, and the one that's picked shows its words above its graph.
// It reads only records (writeUp in village-report.js) and what the player knows, never the simulation itself. Drawn by village-ui.js and village-graphs.js.
// The words in here are Claude's for now (WIP)

let records = null; // the write-up on the page, see writeUp

// from the years in notes/town-numbers.md: the best and the worst fifth or so, and what tended to follow them
const FOOD_LOW = 0.7, FOOD_PLENTY = 1.5; // seasons the food in the village lasts
const NOBLES_TOO_RICH = 0.3; // the nobles' share of everyone's savings, when it leaves too little for the rest

// ---- reading it ----
const lastOf = (list)=> list[list.length-1];
const sumOf = (numbers)=> numbers.reduce( (sum, number)=> sum + number, 0);
const today = ()=> lastOf(records.log);
const aYearAgo = ()=> records.log.filter(({tick})=> tick <= records.tick - YEAR_LENGTH).pop(); // undefined if it's not been counted for that long
const overTime = (number)=> records.log.map(number); // one for each count, oldest first

// up 1, down -1 or 0, for the arrow: by this share or more. then: undefined or null where nobody knows
const CHANGED = 0.05;
const wayOf = (now, then, by=CHANGED)=> !then ? 0 : now / then - 1 >= by ? 1 : now / then - 1 <= -by ? -1 : 0;
function inAYear(now, then) {
	if(!then) return '';
	let change = Math.round( (now / then - 1) * 100);
	return change == 0 ? 'about the same as a year ago' : (change > 0 ? 'up ' : 'down ') + Math.abs(change) + '% in a year';
}
const whole = (amount)=> Math.round(amount).toLocaleString('en-US');
const inPercent = (share)=> share > 0 && share < 0.005 ? 'under 1%' : Math.round(share * 100) + '%';
const countOf = (count, one, many=one + 's')=> (count || 'no') + ' ' + (count == 1 ? one : many);
const listed = (words)=> words.length > 1 ? words.slice(0, -1).join(', ') + ' and ' + lastOf(words) : words[0] || '';
// of a list of counts, lowest first: the one the middle one falls in
function middleStep(counts) {
	let half = sumOf(counts) / 2, soFar = 0;
	return Math.max(0, counts.findIndex(count => (soFar += count) > half) );
}

// how numbers are written: in the words beside the graph, and short along its side
const PLAIN = {text: whole, side: whole, whole: true};
const TENTHS = {text: (number)=> number.toFixed(1), side: (number)=> String(round(number, 2) )};
const IN_GOLD = {text: (gold)=> coins(gold * GOLD, 1), side: (gold)=> whole(gold) + 'g'}; // the numbers on the graph are in gold
const IN_PERCENT = {text: (number)=> Math.round(number) + '%', side: (number)=> number + '%'};

// ---- the classes ----
// the same colors everywhere. In savings the nobles' is lighter, so it's not the men at arms'
const CLASS_LOOKS = {
	worker: {name: 'Workers', icon: 'labor', color: '#2a78d6'},
	craftsman: {name: 'Craftsmen', icon: 'smith', color: '#0f8a6a'},
	artisan: {name: 'Artisans', icon: 'tailor', color: '#c2410c'},
	soldier: {name: 'Men at arms', icon: 'soldier', color: '#4a3aa7'},
	noble: {name: 'Nobles', icon: 'noble', color: '#4a3aa7', savings: '#a79ae0'}
};
const nameOfClass = (kind)=> CLASS_LOOKS[kind].name.toLowerCase();
// the steps of livesOf (market.js): what most of them have, its tag, and how it looks
const STEP_LOOKS = [
	{name: 'Short of food', about: 'can\'t pay for a season\'s food', most: 'are short of food', tag: 'hungry', tone: 'worst', color: '#b3261e'},
	{name: 'Food, and little else', most: 'have food and little else', tag: 'only food', tone: 'bad', color: '#ead2a0'},
	{name: 'Some clothes, shoes or treats', most: 'have a few comforts', tag: 'a few comforts', tone: 'even', color: '#cf9c54'},
	{name: 'Clothes and shoes', most: 'have clothes and shoes', tag: 'well dressed', tone: 'good', color: '#94591f'},
	{name: 'Their own arms too', most: 'own arms', tag: 'armed', tone: 'good', color: '#4a2c0e'}
];

// ---- the trades ----
const NAMES = {'pop': 'Households', 'noble': 'The nobles', 'soldier': 'Men at arms', 'all': 'Every trade'};
const tradeName = (type)=> NAMES[type] || capitalize(tradesCalled(type, villageOnPage() ) );
const villageOnPage = ()=> villages.find(({name})=> name == records.village) || viewed;
let recipes = {}; // type -> {uses: [goods], makes: [goods]}, set by setupVillageTab
// who uses a good, besides the trades that make something out of it
const OTHER_USERS = {'bread': 'pop', 'meat': 'pop', 'ale': 'pop', 'wool': 'pop', 'clothes': 'pop', 'shoes': 'pop', 'books': 'noble', 'armor': 'noble', 'tools': 'all', 'steel': 'all'};

const knowsGood = (good)=> seesEverything() || isOpen(player, 'goods', good);
const knowsTrade = (type)=> type == 'mint' ? seesEverything() : type in recipes && recipes[type].makes.some(knowsGood);
const tradesHere = ()=> TRADES.filter(type => type != 'pop' && knowsTrade(type) && records.trades[type].cap !== 0); // not one that never opens here
const goodsMade = (type)=> records.trades[type].makes.filter(({good})=> knowsGood(good) );
// from each trade to everyone who needs what it makes: [{from, to, good, level}]
function dealsHere() {
	let trades = tradesHere(), deals = [];
	for(let from of trades)
		for(let {good, level} of goodsMade(from) ) {
			let users = trades.filter(type => recipes[type].uses.includes(good) );
			if(good in OTHER_USERS) users.push(OTHER_USERS[good]);
			for(let to of users) deals.push({from, to, good, level});
		}
	return deals;
}

// how busy its shops were over the last season, see livesOf. From the one at the bottom of the graph up
const WORK_LOOKS = [
	{key: 'idle', name: 'Idle', about: 'worked less than 1 day in 10', color: '#b3261e', tone: 'worst', look: 'stuck', now: 'mostly idle this season'},
	{key: 'slow', name: 'Slow', about: 'under half the days', color: '#cf9c54', tone: 'even', look: '', now: 'not much work this season'},
	{key: 'busy', name: 'Busy', about: 'half the days or more', color: '#5f3a12', tone: 'good', look: '', now: 'busy this season'}
];
const NO_SHOPS = {busy: 0, slow: 0, idle: 0, worked: 0};
const shopsAt = (entry, type)=> entry.trades[type] || NO_SHOPS;
const shopCount = ({busy, slow, idle})=> busy + slow + idle;
// by its middle shop: {tag, tone, look, now}
function tradeState(type) {
	let shops = shopsAt(today(), type);
	if(shopCount(shops) ) {
		let state = WORK_LOOKS[middleStep(WORK_LOOKS.map(({key})=> shops[key]) )];
		return Object.assign({tag: state.key}, state);
	}
	return records.missing.includes(type) ? {tag: 'none left', tone: 'worst', look: 'stuck', now: 'none left'} : {tag: 'none here', tone: '', look: '', now: 'none here'};
}

// the few things worth knowing before anything else, the worst first
function whatStandsOut() {
	let news = tradesHere().filter(type => tradeState(type).look == 'stuck').map(type => {
		let none = tradeState(type).tag == 'none left', {reason} = records.trades[type];
		return {worked: none ? -1 : shopsAt(today(), type).worked, text: none ? '<b>No ' + tradeName(type).toLowerCase() + ' left.</b>' : '<b>' + tradeName(type) + ' are mostly idle' + (reason ? ':</b> ' + reason + '.' : '.</b>')};
	}).sort( (a, b)=> a.worked - b.worked);
	return news.length ? news.slice(0, 2).map(({text})=> text).join(' ') : 'Every trade had at least some work this season.';
}

// ---- politics ---- (how it's worked out is in politics.js. Of the policies only war is carried out yet, and the two laws are)
// each policy has its own color, apart from the classes', and a short name for a tag
const POLICY_LOOKS = {
	war: {short: 'war', color: '#a8321f'},
	food: {short: 'bring in food', color: '#c98500'},
	materials: {short: 'raw materials in', color: '#8a6a55'},
	goods: {short: 'sell craft goods', color: '#5f5a8c'},
	tolls: {short: 'tolls', color: '#0090b5'},
	exports: {short: 'sell grain', color: '#4d6b00'}
};
// why each class is for or against it, and {share}: how much of its living is at stake
const WHY_WANTED = {
	war: {noble: 'what the hamlet makes would bring them {share} of what the land does now (WIP)', craftsman: 'the hamlet makes raw materials they need, or they fear for their sons. It comes to {share} of what they live on (WIP)', artisan: 'it\'s their sons who would serve, and they have much to lose (WIP)'},
	food: {worker: 'food is cheaper elsewhere. They\'d save {share} of what they spend', noble: 'their farms\' grain would sell for less. {share} of what the land brings in is at stake'},
	materials: {craftsman: 'raw materials are cheaper elsewhere. They\'d save {share} of what they spend', noble: 'what the land gives would sell for less. {share} of what it brings in is at stake'},
	goods: {craftsman: 'what they make sells for more elsewhere. They get {share} less than they could', worker: 'bread would get dearer. That puts {share} of what they spend at stake', artisan: 'the metal and leather they work with would get dearer. That puts {share} of what they spend at stake'},
	tolls: {artisan: 'goods like theirs are cheaper elsewhere, and could take {share} of their sales\' worth', worker: 'clothes and shoes from outside would save them {share} of what they spend'},
	exports: {noble: 'what the land gives sells for more elsewhere. They get {share} less than they could', worker: 'bread would get dearer. That puts {share} of what they spend at stake', craftsman: 'raw materials would get dearer. That puts {share} of what they spend at stake', artisan: 'raw materials would get dearer. That puts {share} of what they spend at stake'},
	// the laws
	tax: {noble: 'it would pay for {share} more men at arms (WIP)', craftsman: 'it could take up to {share} of what their families earn (WIP)', artisan: 'it could take up to {share} of what their families earn (WIP)'},
	bread: {worker: '{share} of their families couldn\'t pay for a season\'s food at the year\'s worst', noble: 'seeing them through it would take {share} of their money'}
};
let chosenPolicy = null; // the one explained with the graph. null: what the town chose, or with nothing chosen what it wants most

const policyName = (id)=> !id ? 'Nothing' : policyNow(id).hamlet ? 'Go to war for ' + hamletName(policyNow(id).hamlet) : POLICIES[id].name;
const policyShort = (id)=> id ? POLICY_LOOKS[id].short : 'nothing';
const standingChoice = ()=> records.decisions.length ? lastOf(records.decisions).choice : null;
const policyNow = (id)=> records.politics.laws[id] || records.politics.policies.find(policy => policy.id == id); // or a law
// Support is counted in points: 100 would be a whole town wanting it more than anything
const supportFor = (id, entry=today() )=> id && entry.politics.support ? entry.politics.support[id] * 100 : 0;
const signed = (points)=> (Math.round(points) > 0 ? '+' : Math.round(points) < 0 ? '&minus;' : '') + Math.abs(Math.round(points) );
const mostWanted = (entry=today() )=> Object.keys(POLICIES).sort( (a, b)=> supportFor(b, entry) - supportFor(a, entry) );
const policyShown = ()=> chosenPolicy || standingChoice() || mostWanted()[0];
const strongestRival = ()=> mostWanted().find(id => id != standingChoice() );
// the classes for it, or against it with -1, the strongest first
function votersOf(id, sign) {
	let {votes} = policyNow(id);
	return CLASSES.filter(name => votes[name] * sign > 0.0005).sort( (a, b)=> (votes[b] - votes[a]) * sign);
}
function whoWants(id) {
	if(policyNow(id).closed) return 'They can\'t go to war now.'; // too few men, nobody to attack, or attacked themselves
	let [wanting, against] = [1, -1].map(sign => votersOf(id, sign).map(name => 'the ' + nameOfClass(name) ) );
	return capitalizeFirst(wanting.length ? listed(wanting) + ' want it' : 'nobody wants it') + (against.length ? ', and ' + listed(against) + ' are against.' : ', and nobody is against.');
}
// how it stands against the others: something else only wins if it's well ahead (MOMENTUM)
function howItStands(id) {
	let standing = standingChoice(), rival = strongestRival(), lead = supportFor(rival) - supportFor(standing), enough = momentumOf(standing) * 100, name = '"' + policyName(rival).toLowerCase() + '"';
	if(policyNow(id).closed) return '';
	if(standing == 'war') return lead > 0 ? 'But they want ' + name + ' more, so there will be peace as the year ends.' : 'It goes on for as long as it\'s what they want most.';
	if(id != standing && standing) return 'It has ' + signed(supportFor(id) ) + ' points, and what they chose has ' + signed(supportFor(standing) ) + '. To win it has to be ' + enough + ' ahead as the year ends.';
	if(!standing) return 'It has ' + signed(supportFor(id) ) + ' points, and needs ' + enough + ' to win.';
	return lead >= enough ? 'But ' + name + ' is ' + Math.round(lead) + ' points ahead, enough to win the next vote.'
		: lead > 0 ? capitalizeQuote(name) + ' is a little ahead, but it has to lead by ' + enough + ' points to win.'
		: 'Next comes ' + name + ', ' + (lead > -0.5 ? 'just' : countOf(Math.round(-lead), 'point') ) + ' behind, and it has to lead by ' + enough + ' to win.';
}
// a law has a vote of its own (LAWS): it comes with so many points for it, and goes with as many against
function howLawStands(id) {
	let {score, passes} = policyNow(id), points = score * 100, enough = MOMENTUM * 100, has = today().politics.laws[id], it = 'It has ' + signed(points) + (Math.abs(Math.round(points) ) == 1 ? ' point' : ' points');
	return it + (has ? (passes ? ', and stays until that falls to ' + signed(-enough) + '.' : ', so it ends with the next vote.') : passes ? ', enough to win the next vote.' : ', and needs ' + enough + ' to win.');
}
// how this town voted on it before
function lawBefore(id, yes, no) {
	return records.decisions.length ? '<b>The last votes:</b> ' + records.decisions.map(decision => 'year ' + decision.year + ' ' + (decision[id] ? yes : no) ).join(', ') + '.' : '';
}
const nextVote = ()=> 'next vote as year ' + Math.ceil(yearOf(records.tick) / VOTE_EVERY) * VOTE_EVERY + ' ends';
const capitalizeQuote = (text)=> text[0] + capitalizeFirst(text.slice(1) );

// ---- the subjects ----
// id -> {group, icon, name, look: ()=> what it says now}. look gives:
//   value, way: the number on its row and its arrow. tag, tone: in a word, and its color. spark: the numbers of its small graph
//   title, since: how it compares with a year ago. words: above the graph. lines: below it
//   graph: what it's drawn from, for drawGraph in village-graphs.js:
//     {parts: [{name, color, about, number: entry -> number}], numbers}: here only, piled up from the first one. most: the top of the graph
//     {number: entry -> number, numbers, unit}: a line for this town, and for each other one whose records the player has seen
//     {draw: box -> ...}: one that's drawn in its own way
const SUBJECT_GROUPS = {town: 'The town', classes: 'How each class lives', power: 'Power and arms', trades: 'Trades'};
const growthLook = (way, up='growing', down='shrinking', neither='steady')=> ({tag: way > 0 ? up : way < 0 ? down : neither, tone: way > 0 ? 'good' : way < 0 ? 'bad' : 'even'});
const allFamilies = ({kinds})=> sumOf(Object.values(kinds) );
const inGold = (money)=> money / GOLD;

const SUBJECTS = {
	families: {group: 'town', icon: 'pop', name: 'Families', look() {
		let count = allFamilies(today() ), then = aYearAgo() && allFamilies(aYearAgo() ), way = wayOf(count, then), {ready, lived} = records.classes.worker;
		return Object.assign(growthLook(way), {
			value: whole(count), way, spark: overTime(allFamilies), since: inAYear(count, then),
			title: way > 0 ? 'more than a year ago' : way < 0 ? 'fewer than a year ago' : then ? 'about as many as a year ago' : countOf(count, 'family', 'families'),
			words: 'A family grows once it has lived well for long enough, and can pay for it. ' + (ready ? countOf(ready, 'workers\' family is', 'workers\' families are') + ' ready now.'
				: lived ? countOf(lived, 'workers\' family has', 'workers\' families have') + ' waited long enough, but none has the money.' : 'No workers\' family is ready now.'),
			graph: {numbers: PLAIN, parts: KINDS.map(kind => ({name: CLASS_LOOKS[kind].name, color: CLASS_LOOKS[kind].color, number: ({kinds})=> kinds[kind]}) )}
		});
	}},
	food: {group: 'town', icon: 'bread', name: 'Food', look() {
		let food = today().food || 0, before = records.log.filter(({tick})=> tick <= records.tick - SEASON_LENGTH / 2).pop(), then = aYearAgo(), {bread} = records;
		let plenty = food >= FOOD_PLENTY, low = food < FOOD_LOW, seasons = food.toFixed(1);
		return {
			value: seasons + ' <small>seasons</small>', way: wayOf(food, before && before.food, 0.1), tag: plenty ? 'plenty' : low ? 'low' : 'enough', tone: plenty ? 'good' : low ? 'bad' : 'even',
			spark: overTime(({food})=> food), since: then ? then.food.toFixed(1) + ' a year ago' : '',
			title: plenty ? 'plenty in store' : low ? 'running low' : 'enough in store for now',
			words: 'All the grain, flour, bread and meat here would last everyone about ' + (seasons == '1.0' ? 'a season' : seasons + ' seasons') + '.' +
				(bread ? ' Bread costs ' + coins(bread.price, 2) + (bread.level == 'normal' ? ', about what it usually does.' : ', which is ' + bread.level + ' for ' + records.village + '.') : ''),
			graph: {numbers: TENTHS, unit: 'seasons', number: ({food})=> food}
		};
	}},
	gdp: {group: 'town', icon: 'money', name: 'GDP', look() {
		let {gdp} = today(), then = aYearAgo() && aYearAgo().gdp, way = wayOf(gdp, then);
		if(gdp === null) return {value: '', tag: 'not known yet', tone: 'even', title: 'not known yet', since: '', words: 'It takes a year of markets to add up what people here buy.', graph: null};
		return Object.assign(growthLook(way), {
			value: coins(gdp, 1), way, spark: overTime(({gdp})=> gdp), since: inAYear(gdp, then), title: growthLook(way).tag,
			words: 'The food, clothes, books and arms that people here bought in a year. It comes to ' + coins(gdp / allFamilies(today() ), 2) + ' a family.',
			graph: {numbers: IN_GOLD, number: ({gdp})=> gdp === null ? null : inGold(gdp)}
		});
	}},
	savings: {group: 'town', icon: 'bank', name: 'Savings', look() {
		let all = ({money})=> sumOf(Object.values(money) ), {money, kinds} = today(), held = all(today() ), then = aYearAgo() && all(aYearAgo() );
		let most = Object.keys(money).sort( (a, b)=> money[b] - money[a])[0], nobles = money.noble / held, tooMuch = nobles >= NOBLES_TOO_RICH;
		return {
			value: coins(held, 1), way: wayOf(held, then), tag: 'nobles ' + Math.round(nobles * 100) + '%', tone: tooMuch ? 'bad' : 'even', spark: overTime(all), since: inAYear(held, then),
			title: nameOfClass(most) + ' hold the most',
			words: 'Workers are ' + inPercent(kinds.worker / allFamilies(today() ) ) + ' of the families and hold ' + inPercent(money.worker / held) + ' of the money. The nobles hold ' + inPercent(nobles) +
				(tooMuch ? ', so there\'s less for families to live and grow on.' : '.'),
			graph: {numbers: IN_GOLD, parts: KINDS.concat('noble').map(kind => ({name: CLASS_LOOKS[kind].name, color: CLASS_LOOKS[kind].savings || CLASS_LOOKS[kind].color, number: ({money})=> inGold(money[kind])}) )}
		};
	}},
	// how far the town is industrialized, and what keeps it from more. Not until the player knows of steel. The author, 2026-12-31: "information that would be useful for seeing
	// this new dimension"
	industry: {group: 'town', icon: 'steelsmith', name: 'Industry', open: ()=> knowsGood('steel'), look() {
		let {have, shops} = today().steel, then = aYearAgo(), change = then ? have - then.steel.have : 0, share = shops ? have / shops : 0;
		let trades = records.steel.trades.filter(({count})=> count);
		return {
			value: have + ' <small>of ' + shops + '</small>', way: Math.sign(change), tag: !have ? 'no steel' : share < STEEL_SPREAD ? 'a little steel' : 'steel', tone: share >= STEEL_SPREAD ? 'good' : 'even',
			spark: overTime(({steel})=> steel.have), since: !then ? '' : change ? (change > 0 ? 'up ' : 'down ') + Math.abs(change) + ' in a year' : 'as many as a year ago',
			title: have ? have + ' of ' + shops + ' shops have steel tools' : 'no shop has steel tools',
			words: steelWords(records.steel),
			lines: trades.length ? ['<b>With steel tools:</b> ' + trades.map(({type, count, steel})=> steel + ' of ' + countOf(count, tradeWord(type), tradesCalled(type, villageOnPage() ) ) ).join(', ') + '.'] : [],
			graph: {numbers: PLAIN, parts: [{name: 'With steel tools', color: '#6b2407', number: ({steel})=> steel.have}, {name: 'Without', color: '#e59a6f', number: ({steel})=> steel.shops - steel.have}]}
		};
	}},
	worker: classSubject('worker'),
	craftsman: classSubject('craftsman'),
	artisan: classSubject('artisan'),
	noble: {group: 'classes', icon: 'noble', name: 'Nobles', look() {
		let {money} = records.nobles, then = aYearAgo() && aYearAgo().money.noble, way = wayOf(money, then);
		return Object.assign(growthLook(way, 'richer', 'poorer'), {
			value: coins(money, 1), way, spark: overTime(({money})=> money.noble), since: inAYear(money, then),
			title: way > 0 ? 'richer than a year ago' : way < 0 ? 'poorer than a year ago' : then ? 'about as rich as a year ago' : 'living on rents',
			words: capitalizeFirst(countOf(records.houses, 'house') ) + '. They live on rents from the land and the market tax, and hold ' + inPercent(records.nobles.share) + ' of everyone\'s savings. That pays for the ' + countOf(records.army.serving, 'man', 'men') + ' at arms.',
			graph: {numbers: IN_GOLD, number: ({money})=> inGold(money.noble)}
		});
	}},
	power: {group: 'power', icon: 'hall', name: 'Political power', open: ()=> !!records.politics, look() {
		let {power} = records.politics, then = aYearAgo() && aYearAgo().politics.power, top = CLASSES.slice().sort( (a, b)=> power[b] - power[a])[0];
		let moved = then ? CLASSES.slice().sort( (a, b)=> (power[b] - then[b]) - (power[a] - then[a]) ) : [], up = moved[0], down = lastOf(moved);
		return {
			value: inPercent(power[top]), way: wayOf(power[top], then && then[top]), tag: nameOfClass(top) + ' lead', tone: 'even', spark: overTime(({politics})=> politics.power && politics.power[top]),
			title: 'the ' + nameOfClass(top) + ' have the most', since: then ? nameOfClass(top) + ' had ' + inPercent(then[top]) + ' a year ago' : '',
			words: 'Power comes from the clothes, shoes, treats and books a class used in the last year.' + (!then ? '' : power[up] - then[up] > 0.02 ? ' The ' + nameOfClass(up) + ' gained the most, and the ' + nameOfClass(down) + ' lost the most.' : ' Little has changed in a year.'),
			graph: {numbers: IN_PERCENT, most: 100, parts: CLASSES.map(name => ({name: CLASS_LOOKS[name].name, color: CLASS_LOOKS[name].color, about: name == 'noble' ? 'with their men at arms' : '',
				number: ({politics})=> politics.power ? politics.power[name] * 100 : null}) )}
		};
	}},
	choice: {group: 'power', icon: 'letter', name: 'The town\'s choice', open: ()=> !!records.politics, look() {
		let standing = standingChoice(), shown = policyShown(), {decisions} = records;
		return {
			value: '', tag: policyShort(standing), tone: 'even', spark: overTime(entry => supportFor(standing || mostWanted()[0], entry) ),
			name: records.village + '\'s choice', title: standing ? policyName(standing).toLowerCase() : decisions.length ? 'nothing, as no side was strong enough' : 'no vote yet',
			since: nextVote(),
			words: warInWords(records.village) + (shown == standing ? '' : '<b>' + policyName(shown) + ':</b> ') + whoWants(shown) + ' ' + howItStands(shown),
			graph: {draw: drawSupport}
		};
	}},
	tax: {group: 'power', icon: 'money', name: 'Market tax', open: ()=> !!records.politics, look() {
		let {laws, yearTaxed} = today().politics, high = laws.tax, then = aYearAgo();
		return {
			value: inPercent(high ? TAX_RATES.high : TAX_RATES.low), way: then ? high - then.politics.laws.tax : 0, tag: high ? 'high' : 'low', tone: 'even', spark: overTime(({politics})=> politics.yearTaxed),
			title: high ? 'high' : 'low', since: nextVote(),
			words: 'Whoever sells at the market pays the nobles ' + inPercent(high ? TAX_RATES.high : TAX_RATES.low) + ' of the price, but not for food or work. ' + (yearTaxed > 0 ? 'In the last year that was ' + coins(yearTaxed, 1) + '. ' : '') +
				'<b>A high tax, ' + inPercent(TAX_RATES.high) + ':</b> ' + whoWants('tax') + ' ' + howLawStands('tax'),
			lines: [reasonsFor('tax'), lawBefore('tax', 'high', 'low')],
			graph: {numbers: IN_GOLD, number: ({politics})=> inGold(politics.yearTaxed)}
		};
	}},
	bread: {group: 'power', icon: 'bread', name: 'Bread for the hungry', open: ()=> !!records.politics, look() {
		let {laws, yearFed} = today().politics, gives = laws.bread, then = aYearAgo();
		return {
			value: yearFed > 0 ? coins(yearFed, 1) : '', way: 0, tag: gives ? 'given' : 'not given', tone: gives ? 'good' : 'even', spark: overTime(({politics})=> politics.yearFed),
			title: gives ? 'the nobles feed them' : 'nobody has to feed them', since: nextVote(),
			words: (gives ? 'A family with no food and no money gets enough from the nobles to buy some. ' : 'If this is voted for, the nobles have to give a family with no food and no money enough to buy some. ') +
				(yearFed > 0 ? 'In the last year they gave ' + coins(yearFed, 1) + '. ' : gives ? 'Nobody needed it in the last year. ' : '') + whoWants('bread') + ' ' + howLawStands('bread'),
			lines: [reasonsFor('bread'), lawBefore('bread', 'given', 'not given')],
			graph: {numbers: IN_GOLD, number: ({politics})=> inGold(politics.yearFed)}
		};
	}},
	soldier: {group: 'power', icon: 'soldier', name: 'Men at arms', look() {
		let {serving} = records.army, then = aYearAgo() && aYearAgo().kinds.soldier, way = wayOf(serving, then), {text, tag, tone} = armyWords();
		return {
			value: whole(serving), way, tag, tone, spark: overTime(({kinds})=> kinds.soldier), since: inAYear(serving, then),
			title: way > 0 ? 'more than a year ago' : way < 0 ? 'fewer than a year ago' : then ? 'about as many as a year ago' : countOf(serving, 'man', 'men') + ' serving',
			words: text, lines: [couldntFindWords('soldier')],
			graph: {numbers: PLAIN, number: ({kinds})=> kinds.soldier}
		};
	}},
	web: {group: 'trades', icon: 'farm', name: 'Every trade', look() {
		let trades = tradesHere(), idle = trades.filter(type => tradeState(type).look == 'stuck').length;
		return {value: whole(trades.length), tag: idle ? idle + ' idle' : 'all at work', tone: idle ? 'bad' : 'good', full: 'The trades of ' + records.village,
			title: idle ? idle + ' of ' + trades.length + ' mostly idle' : 'all at work', words: whatStandsOut(), graph: {draw: drawWeb}};
	}}
};
const STEEL_SPREAD = 0.3; // this share of the shops with steel tools is a good deal of steel

// the workers, craftsmen and artisans: what their families have
function classSubject(kind) {
	let {icon, name} = CLASS_LOOKS[kind];
	return {group: 'classes', icon, name, look() {
		let steps = today().steps[kind], count = sumOf(steps), then = aYearAgo(), before = then && then.kinds[kind], middle = STEP_LOOKS[middleStep(steps)], most = steps.indexOf(Math.max(...steps) );
		let {earns, books, inStyle} = records.classes[kind], shod = today().shod[kind];
		if(!count) return {value: '0', tag: 'none here', tone: '', title: 'none here', since: '', words: 'Nobody here lives by that now.', graph: null};
		return {
			value: whole(count), way: wayOf(count, before), tag: middle.tag, tone: middle.tone, spark: overTime(({kinds})=> kinds[kind]), since: inAYear(count, before),
			title: (steps[most] > count / 2 ? 'most ' : 'many ') + STEP_LOOKS[most].most,
			words: (earns === null ? '' : 'They earn ' + (earns < 1.05 ? inPercent(earns) + ' of' : earns.toFixed(1) + ' times') + ' what a decent living costs. ') +
				capitalizeFirst(countOf(shod, 'family has', 'families have') ) + ' shoes' + (then ? ', against ' + then.shod[kind] + ' a year ago' : '') + '.' + (books ? ' ' + books + (books == 1 ? ' owns' : ' own') + ' a book.' : '') +
				(inStyle ? ' ' + inStyle + (inStyle == 1 ? ' is' : ' are') + ' rich enough to live in style, and' + (inStyle == 1 ? ' buys' : ' buy') + ' more fine things than they need.' : ''),
			lines: [readyWords(kind), couldntFindWords(kind)],
			graph: {numbers: PLAIN, parts: STEP_LOOKS.map( ({name, about, color}, i)=> ({name, about, color, number: ({steps})=> steps[kind][i]}) )}
		};
	}};
}
// the author, 2027-01-01: "families ready to expand", and "families with money for a good that's run out"
function readyWords(kind) {
	let {ready, lived, money} = records.classes[kind], saving = kind == 'worker' ? '' : ' A family with a shop saves up for the child\'s shop too.';
	return '<b>Ready to start a family:</b> ' + (ready ? countOf(ready, 'family', 'families') : 'none') + '. ' + (!lived ? 'None has lived well for long enough.'
		: capitalizeFirst(countOf(lived, 'has', 'have') ) + ' lived well for long enough, and ' + (money ? money + (money == 1 ? ' has' : ' have') + ' the money for a child.' + saving : 'none has the money for a child.') );
}
const GOODS_AS_SAID = {'treat': 'treats'}; // a need, and not a good
function couldntFindWords(kind) {
	let {couldntFind} = records.classes[kind], goods = Object.keys(couldntFind).filter(good => good in GOODS_AS_SAID || good == 'food' || knowsGood(good) ).sort( (a, b)=> couldntFind[b] - couldntFind[a]);
	return '<b>Money, but nothing to buy:</b> ' + (goods.length ? goods.map(good => couldntFind[good] + (couldntFind[good] == 1 ? ' wants ' : ' want ') + (GOODS_AS_SAID[good] || good) + ' and can\'t find any').join(', ') + '.'
		: 'nobody. Everything they can pay for is for sale.');
}

// each trade is one too: how many shops it has, and how busy they are. The author, 2027-01-01: "it should display the number of firms, but it would be good if it could also indicate the uptime"
const tradeWord = (type)=> villageOnPage().called[type] || type;
function tradeLook(type) {
	let {cap, steel, stopped, waiting, reason} = records.trades[type], shops = shopsAt(today(), type), then = aYearAgo(), before = then && shopsAt(then, type);
	let count = shopCount(shops), countThen = before && shopCount(before), state = tradeState(type), made = goodsMade(type);
	let against = !countThen ? '.' : Math.abs(shops.worked - before.worked) < CHANGED ? ', about as many as a year ago.' : ', against ' + inPercent(before.worked) + ' a year ago.';
	return {
		value: whole(count), way: wayOf(count, countThen), tag: state.tag, tone: state.tone, title: state.now, since: count ? inAYear(count, countThen) : '', spark: overTime(entry => shopCount(shopsAt(entry, type) ) ),
		words: !count ? (type == 'steelsmith' ? 'A noble opens a steel mill once enough shops would buy its steel.' : records.missing.includes(type) ? 'The last one has closed.' : 'Nobody works at it here.')
			: 'They worked ' + inPercent(shops.worked) + ' of the days in the last season' + against + (cap ? ' There\'s only room for ' + cap + '.' : '') + (steel && knowsGood('steel') ? ' ' + steel + (steel == 1 ? ' has' : ' have') + ' steel tools.' : ''),
		lines: !count ? [] : (made.length ? ['<b>Left to sell:</b> ' + made.map( ({good, amount, level})=> whole(amount) + ' ' + good + ', ' + level).join('; ') + '.'] : [])
			.concat('<b>What holds them back:</b> ' + (stopped ? stopped + ' of ' + count + ' can\'t work today' + (reason ? ', mostly because ' + reason : '') + '.'
				: waiting ? waiting + ' of ' + count + (waiting == 1 ? ' has' : ' have') + ' so much unsold that they stopped for now.' : 'nothing today.') ),
		graph: {numbers: PLAIN, parts: WORK_LOOKS.map( ({key, name, about, color})=> ({name, about, color, number: (entry)=> shopsAt(entry, type)[key]}) )}
	};
}

// any subject, by its id: one above, or a trade
const isTrade = (id)=> !(id in SUBJECTS);
const subjectOf = (id)=> isTrade(id) ? {group: 'trades', icon: id, name: tradeName(id), look: ()=> tradeLook(id)} : SUBJECTS[id];
const subjectsIn = (group)=> Object.keys(SUBJECTS).filter(id => SUBJECTS[id].group == group && (!SUBJECTS[id].open || SUBJECTS[id].open() ) ).concat(group == 'trades' ? tradesHere() : []);
const allSubjects = ()=> [].concat(...Object.keys(SUBJECT_GROUPS).map(subjectsIn) );
