// The Village tab: the trades of the village on screen as a web, from the land on the left to the people who use things on the right.
// A line runs from each trade to the ones that need what it makes, and is thicker the more of it is left to sell.
// The records are only written up now and then, so there's time to read them. For testing, it also shows where all goods and money are.

const NAMES = {'pop': 'Households', 'noble': 'The nobles', 'soldier': 'Men at arms', 'all': 'Every trade'};
const tradeName = (type)=> NAMES[type] || capitalize(tradesCalled(type, viewed) );
const whole = (amount)=> Math.round(amount).toLocaleString('en-US');

// for testing: the whole page works in every village at once
const seesEverything = ()=> !player.open || player.unlocked;

const RECORDS_EVERY = 15; // ticks between two write-ups

// where each trade stands in the web: [column, row]. Rows with nothing to show are left out
const WEB = {
	'mill': [1, 0], 'baker': [2, 0], 'brewer': [3, 0],
	'farm': [0, 1], 'ranch': [1, 1], 'tailor': [3, 1], 'pop': [4, 1],
	'hunter': [1, 2], 'tanner': [2, 2], 'cobbler': [3, 2],
	'forester': [0, 3], 'fletcher': [1, 3], 'bookmaker': [3, 3], 'noble': [4, 3],
	'mine': [0, 4], 'refinery': [1, 4], 'smith': [2, 4], 'steelsmith': [3, 4], 'all': [4, 4],
	'coalmine': [0, 5], 'collier': [1, 5], 'mint': [2, 5], 'armorer': [3, 5]
};
const WEB_COLUMNS = 5, ROW_HEIGHT = 134, CARD_WIDTH = 168, CARD_HEIGHT = 110; // the card's size is also in styles.css

// who uses a good, besides the trades that make something out of it
const OTHER_USERS = {'bread': 'pop', 'meat': 'pop', 'ale': 'pop', 'wool': 'pop', 'clothes': 'pop', 'shoes': 'pop', 'books': 'noble', 'armor': 'noble', 'tools': 'all', 'steel': 'all'};

let records = null;     // the write-up on the page: {village, tick, trades: type -> tradeReport, goods, money, living: livingSigns, army: armyReport, people: whoLives, steel: steelReport, politics: politicsOf, lives: an entry like livesLog's}
let chosenTrade = null; // the one described below the web
let recipes = {};       // type -> {uses: [goods], makes: [goods]}

function setupVillageTab() {
	for(let type of TRADES) {
		let firm = villages.reduce( (found, village)=> found || village.firms().find(firm => firm.type() == type), undefined);
		if(!firm) continue; // died out everywhere
		recipes[type] = {uses: type == 'pop' ? [] : goodsIn(firm.plainCost || firm.produceCost).filter(good => good != 'labor' && (good != 'tools' || type == 'steelsmith') ), makes: Object.keys(firm.producedGoods)};
	}
	$('#trade-web').on('click', '.trade-card', (evt)=> {
		let type = $(evt.currentTarget).data('trade');
		chosenTrade = type == chosenTrade ? null : type;
		drawWeb();
	});
	$('#village-who').on('click', '.who-fold', ()=> {
		whoShown = !whoShown;
		drawWho();
	});
	$('#politics-now').on('click', '.policy', (evt)=> {
		chosenPolicy = $(evt.currentTarget).data('policy');
		drawPolitics();
	});
	$('#people-list').on('click', '.person-card', (evt)=> {
		let which = $(evt.currentTarget).data('person');
		openMessage(which == 'hall' ? hallVisit(player) : visitTo(which == 'families' ? FAMILIES : PEOPLE[which]) );
	});
	$(window).resize( ()=> {
		if($('#village').hasClass('active') && records) drawWeb();
	});
}

// How a village is doing, from what anyone there can see: each sign counts for or against it. Compared with the village itself
// (a year ago, its usual prices, its size), so it means the same in a big village or a small one, whatever money is worth
const HEALTH_LEVELS = ['In trouble', 'Struggling', 'Getting by', 'Doing well', 'Thriving']; // from a score of -2 or less to 2 or more
const GROWTH = 0.05;        // households up or down this much in a year counts
const WELL_GUARDED = 0.05;  // men at arms for each household, to count as well guarded
// from the years in notes/town-numbers.md: the best and the worst fifth or so, and what tended to follow them
const POOR_WAGES = 0.5;     // of a decent living, earned by a typical family. All of it counts as good
const FOOD_LOW = 0.7, FOOD_PLENTY = 1.5; // seasons the food in the village lasts
const NOBLES_TOO_RICH = 0.3; // the nobles' share of everyone's savings, when it leaves too little for the rest

function villageHealth(village, living=livingSigns(village) ) {
	let signs = []; // {score, text}
	let households = village.count('pop'), log = village.priceLog.filter(entry => entry.households);
	let then = log.filter(entry => entry.tick <= ticks - YEAR_LENGTH).pop(); // none in the world's first year, while it settles
	if(then) {
		let growth = households / then.households - 1, since = 'a year';
		signs.push(growth >= GROWTH ? {score: 1, text: households + ' households, up ' + Math.round(growth*100) + '% in ' + since}
			: growth <= -GROWTH ? {score: -1, text: households + ' households, down ' + Math.round(-growth*100) + '% in ' + since}
			: {score: 0, text: households + ' households, about as many as ' + since + ' ago'});
	}
	let gdp = gdpOf(village);
	if(gdp) signs.push({score: 0, text: 'GDP: people here buy goods worth ' + coins(gdp, 1) + ' a year, ' + coins(gdp / households, 2) + ' for each household'});
	let soldiers = village.menAtArms();
	signs.push(soldiers == 0 ? {score: -1, text: 'No men at arms: the noble can\'t afford any'}
		: soldiers >= households * WELL_GUARDED ? {score: 1, text: soldiers + ' men at arms: the noble has money to spare'}
		: {score: 0, text: soldiers + (soldiers == 1 ? ' man' : ' men') + ' at arms'});
	let missing = village.missingTrades();
	signs.push(missing.length == 0 ? {score: 0, text: 'Every trade is still working'}
		: {score: -Math.min(2, missing.length), text: 'No ' + missing.map(type => village.called[type] || type).join(' or ') + ' left'});
	let disaster = disasterIn(village);
	if(disaster && phaseOf(disaster) == 'now')
		signs.push({score: -2, text: 'Struck by a ' + DISASTERS[disaster.name].name.toLowerCase()});
	let bread = priceReport(village, 'bread');
	if(bread && bread.level != 'normal')
		signs.push(bread.level == 'cheap' ? {score: 1, text: 'Bread is cheap, so families eat well'} : {score: -1, text: 'Bread is dear, so families go short'});
	signs.push(...living);
	let score = signs.reduce( (sum, sign)=> sum + sign.score, 0);
	return {level: HEALTH_LEVELS[Math.max(0, Math.min(4, score + 2) )], signs};
}

// how people live there: what families earn, the food in store, and what the nobles have (WIP, claude's words)
function livingSigns(village) {
	let signs = [], wages = livingEarned(village), food = foodLasts(village), nobles = nobleWealth(village);
	if(wages !== null) {
		let text = 'A typical family earns ' + (wages < 1.05 ? Math.round(wages*100) + '% of' : wages.toFixed(1) + ' times') + ' what a decent living costs: food, clothes, shoes and a few treats';
		signs.push({score: wages >= 1 ? 1 : wages < POOR_WAGES ? -1 : 0, text});
	}
	if(food !== null)
		signs.push({score: food >= FOOD_PLENTY ? 1 : food < FOOD_LOW ? -1 : 0, text: 'The food in store would last everyone about ' + (food.toFixed(1) == '1.0' ? 'a season' : food.toFixed(1) + ' seasons')});
	signs.push({score: 0, text: 'The nobles have ' + coins(nobles.money, 1) + ', which pays for the men at arms'});
	let share = Math.round(nobles.share*100) + '% of everyone\'s savings here';
	signs.push(nobles.share >= NOBLES_TOO_RICH ? {score: -1, text: 'The nobles hold ' + share + ', so there\'s less for families to live and grow on'}
		: {score: 0, text: 'The nobles hold ' + share});
	return signs;
}

function drawHealth() {
	let health = villageHealth(viewed, records.living);
	$('#village-health').html('<b>How ' + viewed.name + ' is doing: ' + health.level + '</b> (WIP)<ul>' +
		health.signs.map(sign => '<li class="sign-' + (sign.score > 0 ? 'good' : sign.score < 0 ? 'bad' : 'even') + '">' + sign.text + '</li>').join('') + '</ul>');
}

// ---- how the families live, over the last years ----
// Drawn here and not by Google's charts, so it's there right away. Darker is richer
const LIVES = [ // from the bottom of the graph up
	{kind: 'poor', name: 'Poor', about: 'all their money goes to food'},
	{kind: 'settled', name: 'Getting by', about: 'they can buy clothes and shoes'},
	{kind: 'rich', name: 'Rich', about: 'they could pay for armor, or for a child to start a family'}
];
const LIVES_HEIGHT = 200;

function drawLives() {
	let all = (entry)=> entry.poor + entry.settled + entry.rich;
	drawOverYears($('#village-lives'), {
		height: LIVES_HEIGHT,
		layers: LIVES.map( ({kind})=> ({kind: 'lives-' + kind, count: (entry)=> entry[kind]}) ),
		title: (entry, now)=> 'How the ' + all(entry) + ' families live' + (now ? '' : 'd in ' + dateOf(entry.tick) ),
		key: (entry)=> LIVES.slice().reverse().map( ({kind, name, about})=> '<li><i class="lives-' + kind + '"></i> <b>' + entry[kind] + ' ' + name.toLowerCase() + '</b>: ' + about + '</li>').join('')
	});
}

// A graph over the last years, out of the village's livesLog and up to the write-up: {height, layers: [{kind, count: entry -> how many}] from the bottom up, and the words of a time,
// title and key: (entry, is it now?) -> html}. A finger or the mouse on it tells of that time
function drawOverYears(box, {height, layers, title, key}) {
	let log = viewed.livesLog.filter(entry => entry.tick < records.tick).concat(records.lives), width = Math.round(box.width() ), drawn = box.data('years');
	box.toggle(log.length > 1);
	if(log.length < 2 || width < 50 || drawn && drawn.tick == records.tick && drawn.village == viewed && drawn.width == width) return;
	box.data('years', {tick: records.tick, village: viewed, width}); // what's on the page now

	let area = {left: 34, right: width - 4, top: 8, bottom: height - 24};
	let first = log[0].tick, now = log[log.length-1], all = (entry)=> layers.reduce( (sum, {count})=> sum + count(entry), 0), lines = Math.round( (area.bottom - area.top) / 34);
	let most = Math.max(round(Math.max(...log.map(all) ), 3), 1), step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(size => most / size <= lines) || 2000, top = Math.ceil(most / step) * step;
	let x = (tick)=> area.left + (tick - first) / (now.tick - first) * (area.right - area.left), y = (count)=> area.bottom - count / top * (area.bottom - area.top);
	let svg = '';
	for(let count = 0; count <= top; count += step)
		svg += '<line class="grid" x1="' + area.left + '" x2="' + area.right + '" y1="' + y(count) + '" y2="' + y(count) + '"/><text x="' + (area.left - 6) + '" y="' + (y(count) + 4) + '" text-anchor="end">' + count + '</text>';
	let under = log.map(()=> 0);
	for(let {kind, count: countOf} of layers) {
		let over = under.map( (count, i)=> count + countOf(log[i]) );
		let line = (counts)=> counts.map( (count, i)=> round(x(log[i].tick), 1) + ' ' + round(y(count), 1) );
		svg += '<path class="' + kind + '" d="M' + line(over).concat(line(under).reverse() ).join('L') + 'Z"/>';
		under = over;
	}
	for(let tick = Math.ceil(first / YEAR_LENGTH) * YEAR_LENGTH; tick <= now.tick; tick += YEAR_LENGTH)
		if(x(tick) < area.right - 20)
			svg += '<line class="year" x1="' + x(tick) + '" x2="' + x(tick) + '" y1="' + area.top + '" y2="' + (area.bottom + 5) + '"/><text x="' + (x(tick) + 4) + '" y="' + (height - 6) + '">Year ' + yearOf(tick) + '</text>';
	box.html('<b class="years-title">' + title(now, true) + '</b> (WIP)<svg width="' + width + '" height="' + height + '" role="img" aria-label="' + title(now, true) + '">' + svg +
		'<line class="cross" y1="' + area.top + '" y2="' + area.bottom + '" visibility="hidden"/></svg><ul>' + key(now, true) + '</ul>');

	// a finger or the mouse on the graph: the words tell of that time instead
	let tell = (entry, there)=> {
		box.find('.years-title').html(title(entry, entry == now) );
		box.find('ul').html(key(entry, entry == now) );
		box.find('.cross').attr({x1: x(entry.tick), x2: x(entry.tick), visibility: there ? 'visible' : 'hidden'});
	};
	box.find('svg').on('pointerdown pointermove', (evt)=> {
		let at = evt.clientX - evt.currentTarget.getBoundingClientRect().left;
		tell(log.reduce( (near, entry)=> Math.abs(x(entry.tick) - at) < Math.abs(x(near.tick) - at) ? entry : near), true);
	}).on('pointerleave', (evt)=> evt.pointerType == 'mouse' && tell(now, false) ); // what a finger pointed at stays, until the next write-up
}

// ---- the men at arms, and what keeps the nobles from having more ---- (WIP, claude's words)
function drawArmy() {
	let {serving, canPay, willing, masters, nobles} = records.army;
	let armed = serving + willing, most = Math.max(canPay, armed, 1), more = canPay - serving, who = nobles == 1 ? 'noble' : 'nobles';
	let short = more == willing ? '' : willing < more ? 'men' : 'coin';
	let bar = (name, count, low)=> '<div class="army-row"><span>' + name + '</span><div><i' + (low ? ' class="low"' : '') + ' style="width: ' + round(count / most * 100, 1) + '%"></i></div><b>' + count + '</b></div>';
	let text;
	if(short == 'men')
		text = '<b>Short of ' + (masters ? 'men' : 'arms') + '.</b> The ' + who + ' could pay ' + more + ' more, but ' + (willing ? 'only ' + willing + ' more would serve' : 'nobody else would serve') + '. ' +
			(masters ? (masters == 1 ? '1 family with a shop owns' : masters + ' families with a shop own') + ' arms too, but they stay in it, and only artisans\' sons serve' : 'Nobody else owns a full set of arms') + '.';
	else if(short == 'coin')
		text = '<b>Short of coin.</b> ' + willing + ' more ' + (willing == 1 ? 'family is' : 'families are') + ' armed and willing, but the ' + who + ' can pay ' + (more ? 'only ' + more + ' of them' : 'no more men') + '.';
	else
		text = more ? '<b>Growing.</b> The ' + who + ' can pay ' + more + ' more, and as many are armed and willing.'
			: '<b>Short of coin and arms.</b> The ' + who + ' can pay no more men, and nobody else is armed and willing.';
	setHTML($('#village-army'), '<b>Men at arms</b> (WIP)' + bar('Serving now', serving) + bar(capitalize(who) + ' could pay', canPay, short == 'coin') +
		bar('Armed and willing', armed, short == 'men') + '<p>' + text + '</p>');
}

// ---- who lives there, by what they do. Opens on a click (the author, 2026-12-30) ----
const WHO = {'worker': 'Workers', 'craftsman': 'Craftsmen', 'artisan': 'Artisans', 'soldier': 'Men at arms'};
const WHO_ONE = {'worker': 'worker', 'craftsman': 'craftsman', 'artisan': 'artisan', 'soldier': 'man at arms'};
let whoShown = false;
const changeWords = (growth)=> (growth < 0 ? '&minus;' : '+') + Math.abs(growth);

function drawWho() {
	let {people} = records, all = people.reduce( (sum, group)=> sum + group.count, 0);
	let html = '<button class="who-fold" aria-expanded="' + whoShown + '"><i class="fas fa-chevron-' + (whoShown ? 'down' : 'right') + '"></i> <b>Who lives here</b> (WIP)' +
		(whoShown ? '' : '<span>' + people.map( ({kind, count})=> count + ' ' + (count == 1 ? WHO_ONE[kind] : WHO[kind]).toLowerCase() ).join(', ') + '</span>') + '</button>';
	if(whoShown)
		html += '<div class="who-bar" aria-hidden="true">' + people.filter(group => group.count).map( ({kind, count})=> '<i class="who-' + kind + '" style="flex-grow: ' + count + '">' + (count > all / 5 ? Math.round(count / all * 100) + '%' : '') + '</i>').join('') + '</div>' +
			'<table><tr><th></th><th>Families, in a year</th><th>Typical savings</th><th>Own arms</th></tr>' +
			people.map( ({kind, count, growth, savings, armed})=> '<tr><td><i class="who-' + kind + '"></i> ' + WHO[kind] + '</td><td>' + count + (growth === null ? '' : ' <small>' + changeWords(growth) + '</small>') + '</td><td>' + (count ? coins(savings, 2) : '&ndash;') + '</td><td>' + armed + '</td></tr>').join('') + '</table>';
	setHTML($('#village-who'), html);
}

// ---- politics: how much power each class has, and what the town would decide ---- (WIP, claude's words)
// Nothing is carried out yet. How it's worked out is in politics.js
const POWER_HEIGHT = 150;
const CLASS_NAMES = {'worker': 'Workers', 'craftsman': 'Craftsmen', 'artisan': 'Artisans', 'noble': 'Nobles'};
const CLASS_COLORS = {'worker': 'who-worker', 'craftsman': 'who-craftsman', 'artisan': 'who-artisan', 'noble': 'who-soldier'}; // the men at arms' color: they count with the nobles
// why each class is for or against it, and {share}: how much of its living is at stake
const WHY_WANTED = {
	food: {worker: 'food is cheaper elsewhere. They\'d save {share} of what they spend', noble: 'their farms\' grain would sell for less. {share} of what the land brings in is at stake'},
	handouts: {worker: '{share} of their families can\'t pay for a season\'s food', noble: 'seeing them through it would take {share} of their money'},
	materials: {craftsman: 'raw materials are cheaper elsewhere. They\'d save {share} of what they spend', noble: 'what the land gives would sell for less. {share} of what it brings in is at stake'},
	goods: {craftsman: 'what they make sells for more elsewhere. They get {share} less than they could', worker: 'bread would get dearer. That puts {share} of what they spend at stake', artisan: 'the metal and leather they work with would get dearer. That puts {share} of what they spend at stake'},
	tolls: {artisan: 'goods like theirs are cheaper elsewhere, and could take {share} of their sales\' worth', worker: 'clothes and shoes from outside would save them {share} of what they spend'},
	exports: {noble: 'what the land gives sells for more elsewhere. They get {share} less than they could', worker: 'bread would get dearer. That puts {share} of what they spend at stake', craftsman: 'raw materials would get dearer. That puts {share} of what they spend at stake', artisan: 'raw materials would get dearer. That puts {share} of what they spend at stake'}
};
let chosenPolicy = null; // the one explained below the bars. null: the one that wins, or with none the one that's wanted most

function drawPolitics() {
	let {politics} = records, percent = (share)=> Math.round(share * 100) + '%';
	$('#village-politics').toggle(!!politics);
	if(!politics) return;
	let counted = viewed.livesLog.concat(records.lives); // like the vote, the graph goes by the year before each point: a class's luxuries come and go with the seasons
	let sharesOf = (entry)=> {
		let year = counted.filter(({tick})=> tick > entry.tick - YEAR_LENGTH && tick <= entry.tick);
		let used = CLASSES.map(name => meanOf(year, ({politics})=> politics.luxuries[name]) ), all = used.reduce( (sum, share)=> sum + share, 0) || 1;
		return Object.fromEntries(CLASSES.map( (name, i)=> [name, used[i] / all]) );
	};
	drawOverYears($('#politics-years'), {
		height: POWER_HEIGHT,
		layers: CLASSES.map(name => ({kind: CLASS_COLORS[name], count: (entry)=> sharesOf(entry)[name] * 100}) ),
		title: ({tick}, now)=> 'Power' + (now ? '' : ' in ' + dateOf(tick) ) + ', by the luxuries each class used in a year, in percent',
		key: (entry)=> CLASSES.map(name => '<li><i class="' + CLASS_COLORS[name] + '"></i> <b>' + percent(sharesOf(entry)[name]) + ' ' + CLASS_NAMES[name].toLowerCase() + '</b>' + (name == 'noble' ? ', with their men at arms' : '') + '</li>').join('')
	});

	// each policy: who's for it to the right of the middle, and who's against it to the left. As long as their power times how much they care
	let side = ({votes}, sign)=> CLASSES.filter(name => votes[name] * sign > 0.0005).sort( (a, b)=> (votes[b] - votes[a]) * sign);
	let sum = (policy, sign)=> side(policy, sign).reduce( (sum, name)=> sum + Math.abs(policy.votes[name]), 0);
	let most = Math.max(...politics.policies.map(policy => Math.max(sum(policy, 1), sum(policy, -1) ) ), 0.01);
	let listed = Object.keys(POLICIES).map(id => politics.policies.find(policy => policy.id == id) );
	let standing = chosenBy(viewed), nameOf = (id)=> id ? POLICIES[id].name.toLowerCase() : 'nothing';
	let chosen = listed.find(policy => policy.id == (chosenPolicy || standing || politics.choice) ) || listed.reduce( (most, policy)=> sum(policy, 1) > sum(most, 1) ? policy : most);
	let bar = (policy, sign)=> '<span class="' + (sign > 0 ? 'for' : 'against') + '">' + side(policy, sign).map(name => '<i class="' + CLASS_COLORS[name] + '" style="width: ' + round(Math.abs(policy.votes[name]) / most * 100, 1) + '%"></i>').join('') + '</span>';
	let rows = listed.map(policy => '<button class="policy' + (policy == chosen ? ' chosen' : '') + '" data-policy="' + policy.id + '" aria-pressed="' + (policy == chosen) + '">' +
		'<span class="policy-name">' + POLICIES[policy.id].name + (policy.id == standing ? ' <i class="fas fa-check" title="What they chose"></i>' : '') + '</span>' + bar(policy, -1) + bar(policy, 1) + '</button>').join('');
	let reasons = (sign)=> side(chosen, sign).map(name => '<li><i class="' + CLASS_COLORS[name] + '"></i> <b>' + CLASS_NAMES[name] + ' ' + (sign > 0 ? 'for' : 'against') + ':</b> ' + WHY_WANTED[chosen.id][name].replace('{share}', percent(Math.abs(chosen.wants[name]) ) ) + '.</li>').join('');
	let last = viewed.decisions[viewed.decisions.length-1], thisYear = yearOf(ticks), next = Math.ceil(thisYear / VOTE_EVERY) * VOTE_EVERY;
	let before = viewed.decisions.slice(-4, -1).reverse().map( ({year, choice})=> 'year ' + year + ', ' + nameOf(choice) ).join('; ');
	let now = !last ? 'If they voted today, they\'d choose ' + (politics.choice ? 'to ' : '') + nameOf(politics.choice) + '.'
		: politics.choice == standing ? 'If they voted today, they\'d keep to that.' : 'If they voted today, they\'d change to this: ' + nameOf(politics.choice) + '.';
	setHTML($('#politics-now'), '<p class="politics-choice"><b>' + (!last ? 'They haven\'t voted yet.' : 'As year ' + last.year + ' ended, they chose ' + (standing ? 'to ' : '') + nameOf(standing) + (standing ? '' : ', as no side was strong enough') + '.') + '</b> ' + now +
		' The next vote is as year ' + next + ' ends. Nothing is carried out yet. (WIP)</p>' +
		'<div class="policy-sides"><span>Against</span><span>For</span></div>' + rows + '<ul>' + (reasons(1) + reasons(-1) || '<li>Nobody here cares about it now.</li>') + '</ul>' + '<p>A bar is as long as the class\'s power, times how much of its living is at stake.' + ' A town keeps what it chose until something else clearly beats it.' + (before ? '<br>Votes before, as these years ended: ' + before + '.' : '') + '</p>');
}

// ---- how far the town is industrialized: the shops with steel tools, and what keeps it from more ---- (WIP, claude's words)
// Not until the player knows of steel. The author, 2026-12-31: "information that would be useful for seeing this new dimension"
const INDUSTRY_HEIGHT = 130;

function drawIndustry() {
	$('#village-industry').toggle(knowsGood('steel') );
	if(!knowsGood('steel') ) return;
	let since = (now, then)=> now == then ? ', as many as a year before' : (now > then ? ', up ' : ', down ') + Math.abs(now - then) + ' in a year';
	drawOverYears($('#industry-years'), {
		height: INDUSTRY_HEIGHT,
		layers: [{kind: 'with-steel', count: ({steel})=> steel.have}, {kind: 'without-steel', count: ({steel})=> steel.shops - steel.have}],
		title: ({tick, steel}, now)=> 'Industry' + (now ? '' : ' in ' + dateOf(tick) ) + ': ' + steel.have + ' of ' + steel.shops + ' shops ' + (now ? 'have' : 'had') + ' steel tools',
		key: ({tick, steel})=> {
			let then = yearBefore(viewed, tick), before = then && then.steel;
			return '<li><i class="with-steel"></i> <b>' + steel.have + ' with steel</b>' + (before && (steel.have || before.have) ? since(steel.have, before.have) : '') + (steel.pieces ? ': ' + steel.pieces + (steel.pieces == 1 ? ' piece' : ' pieces') : '') + '</li>' +
				'<li><i class="without-steel"></i> <b>' + steel.shops + ' that could use it</b>' + (before ? since(steel.shops, before.shops) : '') + '</li>';
		}
	});
	let {trades} = records.steel, most = Math.max(...trades.map(trade => trade.count), 1);
	setHTML($('#industry-now'), trades.filter(trade => trade.count).map( ({type, count, steel})=> '<div class="industry-row"><span>' + tradeName(type) + '</span><div style="width: ' + round(count / most * 100, 1) + '%">' +
		[['with-steel', steel], ['without-steel', count - steel]].map( ([kind, many])=> many ? '<i class="' + kind + '" style="flex-grow: ' + many + '"></i>' : '').join('') + '</div><b>' + steel + ' of ' + count + '</b></div>').join('') + '<p>' + steelWords(records.steel) + '</p>');
}

// whether the town has a steelsmith and what steel costs, or what's missing. By the rules the families and the nobles go by, see steelReport
function steelWords({makers, forSale, set, would, could, needed, mostly, mill}) {
	let price = set === null ? '' : coins(set, 2), shops = (count)=> (count || 'no') + (count == 1 ? ' shop' : ' shops'), more = (count)=> count + (count == 1 ? ' more shop' : ' more shops');
	let short = (could ? 'only ' + could + (could == 1 ? ' has' : ' have') : would == 1 ? 'it doesn\'t have' : 'none of them has') + ' the money';
	if(makers) {
		let text = '<b>' + (makers == 1 ? 'One steelsmith' : makers + ' steelsmiths') + '.</b> ';
		if(set === null) return text + 'No steel has been for sale yet.';
		text += forSale ? 'A set of tools costs ' + price + ' today. ' : 'No steel is for sale right now. The last was ' + price + ' a set. ';
		return text + (would == 0 ? 'It wouldn\'t pay for any other shop.' : could == would ? more(would) + ' would buy one.' : 'It would pay for ' + more(would) + ', but ' + short + '.');
	}
	if(set === null) return '<b>No steelsmith.</b> Not everything it needs has been sold here, so nobody can tell what steel would cost.';
	let text = (why)=> '<b>No steelsmith' + why + '</b> A set of tools would cost ' + price, takes = ' It takes ' + needed + ' before a noble opens a steel mill.';
	if(could >= needed) return text(', but there could be.') + ', and ' + shops(could) + ' would buy one. If it stays that way, a noble will open a steel mill.';
	if(would >= needed) return text(': too few have the money.') + '. It would pay for ' + shops(would) + ', but ' + short + '.' + takes;
	return text(': steel would be too dear.') + ', and ' + shops(could) + ' would buy one.' + takes + ' Cheaper ' + mostly.join(' and ') + (mill ? ', or more shops to share the mill,' : '') + ' would help.';
}

function canSeeRecords() {
	return seesEverything() || (viewed == player.village && isOpen(player, 'records', viewed.name) );
}

function drawVillageTab() {
	if(!$('#village').hasClass('active') ) return;
	drawPeople();
	let canSee = canSeeRecords();
	$('#village-title').html('The trades of ' + viewed.name);
	$('#village-records').toggle(canSee);
	$('#village-testing').toggle(canSee && seesEverything() );
	if(!canSee) {
		records = null;
		let open = villages.filter(village => isOpen(player, 'records', village.name) ).map(village => village.name);
		$('#village-note').html(open.length ? 'You can only look at the records in ' + open.join(' or ') + ', while you\'re there.' : '');
		return;
	}
	if(!records || records.village != viewed || ticks - records.tick >= RECORDS_EVERY) {
		records = {village: viewed, tick: ticks, trades: {}, goods: goodsReport(viewed), money: moneyReport(viewed), living: livingSigns(viewed),
			army: armyReport(viewed), people: whoLives(viewed), steel: steelReport(viewed), politics: politicsOf(viewed),
			lives: Object.assign({tick: ticks}, livesOf(viewed) )};
		for(let type of TRADES)
			records.trades[type] = tradeReport(viewed, type);
	}
	$('#village-note').html('Written up in ' + dateOf(records.tick) + ', and again every ' + RECORDS_EVERY + ' ticks.');
	drawHealth();
	drawLives();
	drawWho();
	drawPolitics();
	drawIndustry();
	drawArmy();
	drawWeb();
	if(seesEverything() )
		drawTestingTables();
}

let peopleHTML = ''; // who's on the page now, so clicks aren't lost when a tick passes

function drawPeople() {
	$('#village-people').toggle(PEOPLE.some(person => isOpen(player, 'people', person.name) ) || atHall(player) ); // the merchant hall is open from the start
	let people = player.village ? peopleIn(player, player.village) : [];
	let card = (person, which)=> '<button class="person-card' + (person.families ? ' families' : '') + '" data-person="' + which + '">' + getSprite(person.trade, 'md') +
		'<span><b>' + person.name + '</b><br><small>' + (person.families ? person.about : aboutOf(player, person) ) + '</small></span></button>';
	let sign = player.village ? signOf(player, player.village) : '';
	$('#village-trouble').toggle(sign != '').html('<i class="fas fa-exclamation-triangle"></i> ' + sign);
	let tmpHTML = hallCard(player) + people.map(person => card(person, PEOPLE.indexOf(person) ) ).join('') + (player.village && familiesIn(player, player.village) ? card(FAMILIES, 'families') : '') ||
		(player.village ? 'You don\'t know anyone in ' + player.village.name + ' yet.' : 'You\'re on the road.');
	if(tmpHTML == peopleHTML) return;
	peopleHTML = tmpHTML;
	$('#people-list').html(tmpHTML);
}

const knowsGood = (good)=> seesEverything() || isOpen(player, 'goods', good);
const knowsTrade = (type)=> type == 'pop' || (type == 'mint' ? seesEverything() : type in recipes && recipes[type].makes.some(knowsGood) );

let webHTML = ''; // what's on the page now, so it's only redrawn when something changed

function drawWeb() {
	let trades = TRADES.filter(type => knowsTrade(type) && records.trades[type].cap !== 0); // not one that never opens here
	// from a trade to everyone who needs what it makes
	let lines = [];
	for(let from of trades) {
		for(let made of records.trades[from].makes) {
			if(!knowsGood(made.good) ) continue;
			let users = trades.filter(type => recipes[type].uses.includes(made.good) );
			if(made.good in OTHER_USERS) users.push(OTHER_USERS[made.good]);
			for(let to of users)
				lines.push({from, to, good: made.good, level: made.level});
		}
	}
	let shown = Object.keys(WEB).filter(type => trades.includes(type) || lines.some(line => line.to == type) );
	if(!shown.includes(chosenTrade) ) chosenTrade = null;

	let rows = [...new Set(shown.map(type => WEB[type][1]) )].sort( (a, b)=> a - b);
	let width = Math.max($('#trade-web').parent().width(), WEB_COLUMNS * (CARD_WIDTH + 20) );
	let gap = (width - CARD_WIDTH) / (WEB_COLUMNS - 1);
	let place = (type)=> ({x: WEB[type][0] * gap, y: rows.indexOf(WEB[type][1]) * ROW_HEIGHT + 8});
	let touches = (line)=> !chosenTrade || line.from == chosenTrade || line.to == chosenTrade;
	let near = new Set(lines.filter(touches).reduce( (all, line)=> all.concat(line.from, line.to), [chosenTrade]) );

	let tmpHTML = '<svg width="' + width + '" height="' + (rows.length * ROW_HEIGHT) + '" aria-hidden="true">' +
		lines.map(line => webLine(place(line.from), place(line.to), LINE_CLASS[line.level] + (touches(line) ? '' : ' dim') ) ).join('') + '</svg>' +
		shown.map(type => tradeCard(type, place(type), chosenTrade && !near.has(type) ) ).join('');
	if(tmpHTML != webHTML) {
		webHTML = tmpHTML;
		$('#trade-web').css({width, height: rows.length * ROW_HEIGHT}).html(tmpHTML);
	}
	$('#village-news').html(whatStandsOut(trades).map(sentence => '<li>' + sentence + '</li>').join('') );
	$('#trade-detail').html(chosenTrade ? describeTrade(chosenTrade) : 'Click a trade to see who it deals with, and what it holds.');
}

const LINE_CLASS = {'almost none': 'line-none', 'running low': 'line-low', 'enough': 'line-enough', 'plenty': 'line-plenty'};

function webLine(from, to, className) {
	let path;
	if(to.x > from.x) { // to a later column: from the right side to the left side
		let x1 = from.x + CARD_WIDTH, y1 = from.y + CARD_HEIGHT/2, x2 = to.x, y2 = to.y + CARD_HEIGHT/2, bend = (x2 - x1) / 2;
		path = 'M' + x1 + ' ' + y1 + ' C' + (x1 + bend) + ' ' + y1 + ' ' + (x2 - bend) + ' ' + y2 + ' ' + x2 + ' ' + y2;
	}
	else { // in the same column: straight up or down
		let up = to.y < from.y, x = from.x + CARD_WIDTH/2;
		path = 'M' + x + ' ' + (from.y + (up ? 0 : CARD_HEIGHT) ) + ' L' + x + ' ' + (to.y + (up ? CARD_HEIGHT : 0) );
	}
	return '<path class="web-line ' + className + '" d="' + path.replace(/\d+\.\d+/g, Math.round) + '"></path>';
}

function tradeCard(type, at, dim) {
	let report = records.trades[type], state = report ? stateOf(report) : {text: type == 'all' ? 'uses tools' : 'lives on rents', look: ''};
	return '<button class="trade-card ' + state.look + (dim ? ' dim' : '') + (type == chosenTrade ? ' chosen' : '') + '" data-trade="' + type + '" style="left: ' + Math.round(at.x) + 'px; top: ' + at.y + 'px">' +
		(type == 'all' ? '' : getSprite(type, 'sm') ) + '<b>' + tradeName(type) + '</b>' + (report ? ' <small>' + report.count + '</small>' : '') +
		(report ? report.makes.filter(made => knowsGood(made.good) ).map(made => '<span class="stock">' + made.good + ': ' + made.level + '</span>').join('') : '') +
		'<span class="trade-state">' + state.text + '</span></button>';
}

// how a trade is doing, in a few words
function stateOf(report) {
	if(report.count == 0) return {text: 'none here', look: 'stuck'};
	let stopped = report.stopped / report.count, waiting = report.waiting / report.count;
	if(stopped >= 0.25)
		return {text: howMany(stopped) + ' stopped', look: 'stuck'};
	if(waiting >= 0.5)
		return {text: howMany(waiting) + ' waiting to sell', look: 'full'};
	return {text: 'working', look: ''};
}
const howMany = (share)=> share > 0.95 ? 'all' : share > 0.6 ? 'most' : share > 0.4 ? 'half' : 'some';

// the few things worth knowing before anything else, the worst first
function whatStandsOut(trades) {
	let news = [];
	for(let type of trades) {
		let report = records.trades[type];
		if(report.count == 0) continue;
		let stopped = report.stopped / report.count;
		if(stopped >= 0.25)
			news.push({weight: stopped, text: '<b>' + capitalize(howMany(stopped) ) + ' of the ' + tradeName(type).toLowerCase() + ' have stopped:</b> ' + report.reason + '.'});
		for(let made of report.makes) {
			if(knowsGood(made.good) && (made.level == 'almost none' || made.level == 'running low') )
				news.push({weight: made.level == 'almost none' ? 0.9 : 0.4, text: '<b>' + capitalize(made.good) + ' is ' + (made.level == 'almost none' ? 'nearly gone' : 'running low') + '.</b> The ' + tradeName(type).toLowerCase() + ' have little left to sell.'});
		}
	}
	news.sort( (a, b)=> b.weight - a.weight);
	return news.length ? news.slice(0, 3).map(item => item.text) : ['Nothing stands out. Everyone has work, and there is enough of everything.'];
}


// one trade in full
function describeTrade(type) {
	let report = records.trades[type];
	if(!report)
		return type == 'all' ? '<b>Every trade</b> wears out tools, so when they get dear, everything does. With steel tools, armorers, tailors, cobblers and bookmakers make two fifths more with the same work. (WIP)' : '<b>The nobles</b> live on rents, and buy fine clothes, books and armor with them.';
	let goods = Object.keys(report.holds).filter(good => report.holds[good] >= 1);
	let states = [];
	if(report.stopped) states.push(report.stopped + ' stopped' + (report.reason ? ' (mostly because ' + report.reason + ')' : '') );
	if(report.waiting) states.push(report.waiting + ' waiting to sell what they have');
	let working = report.count - report.stopped - report.waiting;
	if(working > 0) states.unshift(working + ' working');
	return '<b>' + tradeName(type) + ':</b> ' + report.count + (report.cap ? ', and there is only room for ' + report.cap : '') + '. ' + states.join(', ') + '.' + (report.steel === null || !report.count || !knowsGood('steel') ? '' : ' ' + (report.steel ? report.steel + ' of them ' + (report.steel == 1 ? 'has' : 'have') + ' steel tools, so' : 'None of them has steel tools. With a set,') + ' the same work makes ' + Math.round(STEEL_MORE*100) + '% more. (WIP)') + '<br>' +
		report.makes.filter(made => knowsGood(made.good) ).map(made => 'Left to sell: ' + whole(made.amount) + ' ' + made.good + '. ').join('') +
		'They hold ' + (goods.map(good => '<span class="held">' + getSprite(good, 'xs') + ' ' + whole(report.holds[good]) + ' ' + good + '</span>').join(' ') || 'nothing') + '.';
}

function drawTestingTables() {
	$('#goods-held').html('<tr><th>Good</th><th class="num">To sell</th><th class="num">To use in a trade</th><th class="num">In homes</th><th class="num">Total</th><th class="num">Lasts</th></tr>' +
		records.goods.map(held => '<tr><td>' + getSprite(held.good, 'xs') + ' ' + capitalize(held.good) + '</td>' +
			['makers', 'users', 'homes', 'total'].map(group => '<td class="num">' + whole(held[group]) + '</td>').join('') +
			'<td class="num">' + (held.marketDays === null ? '&ndash;' : round(held.marketDays, 1) + ' market days') + '</td></tr>').join('') );
	$('#money-held').html('<tr><th>Who</th><th class="num">How many</th><th class="num">Money</th><th class="num">Each</th><th>Share</th></tr>' +
		records.money.map(group => '<tr><td>' + (WHO[group.name] ? '<i class="who-' + group.name + '"></i> ' + WHO[group.name] : getSprite(group.name, 'xs') + ' ' + tradeName(group.name) ) + '</td><td class="num">' + group.count + '</td>' +
			'<td class="num">' + coins(group.money, 2) + '</td><td class="num">' + coins(group.money / group.count, 2) + '</td>' +
			'<td><div class="share-bar" style="width: ' + Math.round(group.share * 150) + 'px"></div> ' + Math.round(group.share * 100) + '%</td></tr>').join('') );
}

// for testing: opens all villages, goods and tabs (the story goes on as usual), gives the player 5 gold, to get through quests quickly, or opens a holding of their own (holdings.js)
function setupUnlockButton() {
	$('#testing-bar').toggle(!!player.open);
	$('#unlock-all').click( ()=> {
		player.open = {villages: EVERYTHING, goods: EVERYTHING, tabs: EVERYTHING, records: EVERYTHING, people: EVERYTHING, places: EVERYTHING, abilities: EVERYTHING};
		for(let kind in SUPPLIES)
			player.takeAlong(SUPPLIES[kind].good, Math.max(0, (SUPPLIES[kind].enough || 10) - player.carried(SUPPLIES[kind].good) ) );
		player.addFeed(player.feedRoom() );
		player.unlocked = true;
		$('#unlock-all').hide();
		drawAll();
	});
	$('#test-money').click( ()=> {
		player.inventory.money += 5 * GOLD;
		drawAll();
	});
	$('#unlock-firms').click(unlockHolding);
	// an event, right now: where the player is, if it comes to one village only
	$('#test-event').html('<select class="custom-select custom-select-sm w-auto" aria-label="For testing: start an event"><option value="">For testing: start an event</option>' +
		Object.keys(YEAR_EVENTS).map(kind => '<option value="' + kind + '">' + capitalize(kind) + '</option>').join('') + '</select>');
	$('#test-event select').change( (evt)=> {
		let kind = $(evt.target).val(), {place, villages: only} = YEAR_EVENTS[kind] || {};
		if(!kind) return;
		startEvent(kind, !place ? null : only ? villages.find(village => only.includes(village.name) ) : player.village || viewed);
		$(evt.target).val('');
		$('#market-tab').tab('show');
		drawAll();
	});
}
