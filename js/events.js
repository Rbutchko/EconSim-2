const SEASON_LENGTH = 75; // ticks. About one round trip between Riverside and Red Rock
const YEAR_LENGTH = SEASON_LENGTH*4;
const MAX_SHORT_EVENT_LENGTH = 600; //evntually will be more complicated than this, different lengths in different places

const WINTER = 1;
const SPRING = 2;
const SUMMER= 3;
const FALL = 4;

let currentSeason = WINTER;

// the year a tick falls in, counting from 1
const yearOf = (tick)=> Math.floor(tick / YEAR_LENGTH) + 1;

//increments currentSeason variable
function changeSeason() {
	currentSeason++;
	if(currentSeason > 4) {
		currentSeason = 1;
	}
}

function getSeasonName(seasonNum) {
	return ['winter','spring','summer','fall'][seasonNum-1];
}

// inventory numbers are multiplied against the produced good
// Mills turn by the river: it freezes in winter, runs high in spring and low in summer. Dough rises slowly in the cold,
// and forges are hard to bear in the heat. Keep these mild: much stronger ones starve a quarter of the people
const SEASONS = {
	[WINTER]: {
	   'money' : 1.1,
		'bread' : 0.9,
		'ore'   : 1.1,
		'lumber': .9,
		'metal' : 1.2,
		'wheat' : .5,
		'flour' : 0.8,
		'tools' : 1,
		'labor' : 1,
		'wool'  : .9,
		'clothes': 1,
		'skins' : 1,
		'leather': 1,
		'shoes' : 1,
		'meat'  : 1.1,
		'arrows': 1,
		'armor' : 1,
		'books' : 1,
		'ale'   : 1,
		'coal'  : 1,
		'steel' : 1
	},
	[SPRING]: {
		'money' : 1,
		'bread' : 1,
		'ore'   : 1,
		'lumber': 1.2,
		'metal' : 1,
		'wheat' : 1,
		'flour' : 1.3,
		'tools' : 1,
		'labor' : 1,
		'wool'  : 1.3,
		'clothes': 1,
		'skins' : 0.9,
		'leather': 1,
		'shoes' : 1,
		'meat'  : .9,
		'arrows': 1,
		'armor' : 1,
		'books' : 1,
		'ale'   : 1,
		'coal'  : 1,
		'steel' : 1
	},
	[SUMMER]: {
		'money' : .9,
		'bread' : 1.1,
		'ore'   : .8,
		'lumber': 1.1,
		'metal' : 0.8,
		'wheat' : 2,
		'flour' : 0.7,
		'tools' : 0.9,
		'labor' : 1,
		'wool'  : 1,
		'clothes': 1,
		'skins' : 0.9,
		'leather': 1,
		'shoes' : 1,
		'meat'  : .9,
		'arrows': 1,
		'armor' : 1,
		'books' : 1,
		'ale'   : 1,
		'coal'  : 1,
		'steel' : 1
	},
	[FALL]: {
		'money' : 1,
		'bread' : 1,
		'ore'   : 1.1,
		'lumber': 1,
		'metal' : 1.1,
		'wheat' : 1,
		'flour' : 1.1,
		'tools' : 1.1,
		'labor' : 1,
		'wool'  : .9,
		'clothes': 1,
		'skins' : 1.2,
		'leather': 1,
		'shoes' : 1,
		'meat'  : 1.1,
		'arrows': 1,
		'armor' : 1,
		'books' : 1,
		'ale'   : 1,
		'coal'  : 1,
		'steel' : 1
	}
};

// How strong the seasons are: 1 is the table above, 0.5 is half as far from each good's average over the year, so about as much is made
// in a year either way. With gentler seasons, prices differ less through the year and more steadily between the villages, so carrying goods
// pays better next to waiting (the author's idea, 2026-12-24)
const SEASON_STRENGTH = 0.75;
for(let good in SEASONS[WINTER]) {
	let all = [WINTER, SPRING, SUMMER, FALL].map(season => SEASONS[season]), usual = all.reduce( (sum, season)=> sum + season[good], 0) / all.length;
	for(let season of all) season[good] = usual + (season[good] - usual) * SEASON_STRENGTH;
}

// frequency is odds event occurs relative to other events
const YEAR_EVENTS = {
	// ---- weather and other events (the author, 2026-12-25) ----
	// One a year on average, by chance: some years have none, and some have two. Weather comes to every village at once, like the
	// seasons. A vein, an accident or a wedding comes to one, so its prices part from the others'. Bigger and rarer things that need
	// help are in disasters.js. The words are in story/events.txt, under each event's name.
	//
	// season: when it can come. Leave it out for any. It lasts a season, unless there's a lasts: in ticks
	// signs: true if Jones sees it coming, a season ahead. An accident comes without warning, some time in its season
	// place: true if it comes to one village only. villages: only these
	// What it does while it lasts, as a share of what's normal:
	//   goods: how much of each good everyone makes. Wheat is also what grows on the households' strips
	//   trades: how much a trade makes, whatever it makes. With accident: true it's only the village's own firms, never a player's
	//   like: the season it's like, for everything that's made, or only for some goods: {good: season}
	//   lostWithout: the share of its work a household loses without a comfort, in place of WORK_LOST_WITHOUT in firms.js
	//   comforts: how much of one a household uses up each upkeep period, in place of COMFORTS there
	//   guests: what a noble house uses up besides its usual household, each upkeep period

	'warm winter':  {season: WINTER, frequency: 1, signs: true, like: {'wheat': SPRING}, goods: {'wheat': 0.9}},
	'snow':         {season: WINTER, frequency: 1, signs: true, lostWithout: {'clothes': 0.5}, comforts: {'clothes': 10}},

	'good lambing': {season: SPRING, frequency: 1, signs: true, trades: {'ranch': 1.5}},
	'high river':   {season: SPRING, frequency: 1, signs: true, goods: {'flour': 1.3, 'ore': 0.6}},

	'dry summer':   {season: SUMMER, frequency: 1, signs: true, goods: {'wheat': 0.6, 'ore': 0.7}},
	'wet summer':   {season: SUMMER, frequency: 1, signs: true, goods: {'wheat': 1.4}},

	'wet fall':     {season: FALL, frequency: 0.6, signs: true, goods: {'wheat': 0.6, 'lumber': 0.75}},
	'warm fall':    {season: FALL, frequency: 0.6, signs: true, like: SUMMER},
	'sick herds':   {season: FALL, frequency: 0.6, signs: true, trades: {'ranch': 0.65}},
	'windstorm':    {season: FALL, frequency: 0.6, signs: true, goods: {'lumber': 1.7}},
	'deer':         {season: FALL, frequency: 0.6, signs: true, trades: {'hunter': 1.8}},

	'rich vein':     {frequency: 0.25, place: true, signs: true, trades: {'mine': 1.7}},
	'mill accident': {frequency: 0.25, place: true, accident: true, lasts: 45, trades: {'mill': 0.5}},
	'bakery fire':   {frequency: 0.25, place: true, accident: true, lasts: 45, trades: {'baker': 0.5}},
	'wedding':       {frequency: 0.25, place: true, villages: ['Riverside'], signs: true, lasts: 45, guests: {'ale': 400, 'meat': 400, 'clothes': 120, 'shoes': 40}}
};
const EVENT_CHANCE = 0.25;     // of one in each season, so one a year
const EVENT_FIRST = 2 * YEAR_LENGTH + SEASON_LENGTH; // spring of year 3: a new player's first fall and winter are ordinary ones
const EVENTS_APART = 4;        // one that has come doesn't come again until this many others have

let yearEvents = []; // every one so far, coming ones too, the latest last: {kind, village (null: everywhere), starts, ends}
const eventPhase = (event)=> ticks < event.starts ? 'coming' : ticks < event.ends ? 'now' : 'over';
const isIn = (event, village)=> !event.village || event.village == village;

// every tick. What comes next season is settled as this one begins, so there's time for signs
function updateEvents() {
	if(yearEvents.some(event => event.starts == ticks || event.ends == ticks) )
		noteEvents();
	if(ticks % SEASON_LENGTH == 0 && ticks + SEASON_LENGTH >= EVENT_FIRST && rng() < EVENT_CHANCE)
		planEvent(ticks + SEASON_LENGTH);
}
// each village keeps a list of what's going on there, since it's asked for very often
function noteEvents() {
	for(let village of villages)
		village.events = yearEvents.filter(event => eventPhase(event) == 'now' && isIn(event, village) );
}
function planEvent(starts) {
	if(disasters.some(disaster => disaster.starts >= starts && disaster.starts < starts + SEASON_LENGTH) ) return; // trouble enough
	let season = Math.floor(starts % YEAR_LENGTH / SEASON_LENGTH) + 1, latest = yearEvents.slice(-EVENTS_APART).map(event => event.kind);
	let kinds = Object.keys(YEAR_EVENTS).filter(kind => (YEAR_EVENTS[kind].season || season) == season && !latest.includes(kind) );
	let pick = rng() * kinds.reduce( (sum, kind)=> sum + YEAR_EVENTS[kind].frequency, 0);
	let kind = kinds.find(kind => (pick -= YEAR_EVENTS[kind].frequency) < 0), type = YEAR_EVENTS[kind];
	let places = villages.filter(village => !type.villages || type.villages.includes(village.name) );
	if(!places.length) return;
	startEvent(kind, type.place ? places[random(0, places.length - 1)] : null, starts + (type.signs ? 0 : random(0, SEASON_LENGTH - 1) ) );
}
// also for testing: startEvent('snow') starts it now, and startEvent('mill accident', villages[2]) in Red Rock
function startEvent(kind, village=null, starts=ticks) {
	let event = {kind, village, starts, ends: starts + (YEAR_EVENTS[kind].lasts || SEASON_LENGTH)};
	yearEvents.push(event);
	noteEvents();
	return event;
}

// ---- what they change ----
// how much of a good a firm makes this season, next to normal: the season, and anything going on. Firms know about both, unlike a
// blight (luckOf in disasters.js)
function seasonal(firm, resource, season=currentSeason) {
	return SEASONS[seasonIn(firm.village, resource, season)][resource] * eventsOn(firm, resource, season);
}
// the season it's like there, for making this good: fall can go on like summer
function seasonIn(village, resource, season=currentSeason) {
	if(season == currentSeason)
		for(let event of village.events) season = likeSeason(event, resource) || season;
	return season;
}
function likeSeason({kind}, resource) {
	let {like} = YEAR_EVENTS[kind];
	return like instanceof Object ? like[resource] : like;
}
function eventsOn(firm, resource, season=currentSeason) {
	let share = 1;
	if(season != currentSeason) return share; // nobody counts on one beforehand
	for(let event of firm.village.events) {
		let {goods, trades, accident} = YEAR_EVENTS[event.kind];
		if(goods && resource in goods) share *= goods[resource];
		if(trades && firm.type() in trades && !(accident && firm.owner) ) share *= trades[firm.type()];
	}
	return share;
}
function lostWithout(village, comfort) {
	let event = village.events.find(event => comfort in (YEAR_EVENTS[event.kind].lostWithout || {}) );
	return event ? YEAR_EVENTS[event.kind].lostWithout[comfort] : WORK_LOST_WITHOUT[comfort] || 0;
}
// what a household there uses up each upkeep period
const comfortsIn = (village)=> Object.assign({}, COMFORTS, ...village.events.map(event => YEAR_EVENTS[event.kind].comforts) );
// the goods there's more or less of, for the page: [[good, share]]. Guests and cold households take more, so there's less left
function changedGoods(event) {
	let {goods={}, trades={}, guests={}, comforts={}, season=currentSeason} = YEAR_EVENTS[event.kind], changed = {};
	for(let good in SEASONS[season]) changed[good] = (goods[good] || 1) * SEASONS[likeSeason(event, good) || season][good] / SEASONS[season][good];
	for(let trade in trades)
		for(let good in RECIPES[trade].producedGoods) changed[good] = trades[trade];
	for(let good in Object.assign({}, guests, comforts) ) changed[good] = 0;
	delete changed.money;
	return Object.entries(changed).filter( ([good, share])=> Math.abs(share - 1) >= 0.15).sort( (a, b)=> Math.abs(b[1] - 1) - Math.abs(a[1] - 1) );
}

// ---- what the player knows ----
// Weather, anyone can see. What's in one village they see while they're there. And whatever Jones has told them of, coming or going on
const eventsKnown = (player)=> yearEvents.filter(event => eventPhase(event) != 'over' && (player.heard.includes(event)
	|| (eventPhase(event) == 'now' && (!event.village || event.village == player.village) ) ) );
// what Jones tells of them, each thing only once: what's coming, and what's going on in another village, once a cart can have
// brought the news from there
function hearOfEvents(player, village) {
	let lines = [];
	for(let event of yearEvents) {
		let phase = eventPhase(event), {signs, coming, elsewhere} = YEAR_EVENTS[event.kind];
		if(phase == 'coming' && signs && !player.heard.includes(event) ) {
			player.heard.push(event);
			lines.push(eventText(coming, event) );
		}
		else if(phase == 'now' && event.village && event.village != village && !player.heard.includes(event) && ticks - event.starts >= roadLength(event.village, village) ) {
			player.heard.push(event);
			lines.push(eventText(elsewhere, event) );
		}
	}
	return lines;
}
const eventText = (text, event)=> (text || '').replace(/\{village\}/g, event.village ? event.village.name : '');
