// The people the player can visit, at the top of the Village tab. Only a few, and only once the story has introduced them (see opens in road.js).
// The words are in story/people.txt, under each person's name: about, the text of a visit, what they tell, their stock and season lines,
// the offer when they spot the player, and their idle talk. Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
// To add someone, copy a whole { ... }, block, add their name to opens: {people: [...]} in a letter or moment, and write them in story/people.txt.
//
// name, village: who they are, and where they live
// trade: what they do, which also gives them their picture
// about (in story/people.txt): a few words under their name. The text there: what the player sees when they visit
// stock (## stock there): what they say about how much their trade has left to sell. It's true: it comes from the village's real stock
//   'completely out' there is for when nobody here has any for the player to buy. Without it, that's their almost none line
// pitch: true if their text is about buying from them, so it's left out when they're completely out
// firstVisit (## first visit there): what comes after the text the first time the player visits, and never again
// season (## season there): what they say about the time of year. Leave it out for nothing
// rumors: true for someone who hears of disasters, and asks the player to help (disasters.js), and sees the weather coming (events.js)
// sells: 'food', 'tools' or 'armor', for the player to have on them (SUPPLIES in player.js). The player picks where it goes, if there's a choice
// sellsFeed: sells wheat for the horses, once the player has the Character tab. ## feed in story/people.txt: what they say about it, at the end of a visit
// sellsCart: has an old cart to sell, one more load for the caravan (see cartOffer below). After it's sold, a visit is the text under
//   '## sold' in story/people.txt, and the few words under their name are the about: line there
// spots: helps a player who has almost no money left with some of what they make, once a year at most. It comes out of
//   the village's real stock. {good, amount}, and under '## spots' in story/people.txt offer: what they say then, take: the button
// tells: what they have to tell the player once, in the story, at the start of a visit. {name: {ifSeen: [moments, see
//   road.js: after one of these], or ifDone: the name of a letter's quest, or when: as in happenings.js, opens: like a letter's (leave it out for nothing)}}.
//   The words are under '## tells' and its name in story/people.txt. With an 'intro' there, the visit starts with that instead of the text
//   A letter's quest can ask the player to come and hear it: {talk, tells}. ifSent: the id of a letter, once that has gone out. ifBack: true
//   for once they're home again (lends)
// lends: {type, price, tells}: they let the player run their firm for a year, for a price, while they're away (lendOffer below). type: its trade,
//   price: what they ask, tells: it's offered from when they've told of this. In story/people.txt, '## lends' has offer: what they
//   say on later visits until the player takes it, and take: the button, with {price}. '## leaving': what they say once it's taken. '## away':
//   what a visit starts with while they're gone, with about: the words under their name, with {until}. Someone there passes on the rest
// bank: {} for the bank, which lends the player money (bank.js). In story/people.txt, '## bank' has offer: what it says before they borrow, owing: while they
//   owe some, full: once that has stopped growing, empty: when it can't lend now, and the buttons borrow, part and all
// news: true for someone who tells the player when a trade has died out in a village they know, see TRADE_GONE
// goods, firms: the descriptions to read on with. Leave out what there isn't
// idle: for a visit when they have nothing particular to tell (nothing above, and no rumors): an opening ('## idle' in story/people.txt),
//   and then one of the sayings that fits now, or nothing. A saying not heard yet comes first; after that any that fits, at random.
//   {id, when, goods, firms, topics}, and its words under '## saying' and its id. topics are more to ask about, from TOPIC_DESCRIPTIONS in descriptions.js. when as in happenings.js, like {trading: 'wheat'} or {season: 'fall', before: 20, after: 40}.
//   Their stock and season lines above are idle talk too
//
// For a visit that's more than talk, like the inn and the mysterious sheep (the author, 2026-12-22):
// scenes: where a visit can go from here. {name: {choices, like the ones below}}, with the words under '## ' and the name in story/people.txt.
//   '## ' and the name and 'again' is what it says once the player has seen it. A scene without choices has only a button to leave
//   opens: what the player can do from the first time they see it, like a letter's. 'unlocks' in story/people.txt tells them
//   later: true for something that comes later at the inn, see innLater. stays: there again while this is true, after it's been seen
// choices: what the player can do, in the same order as the '> ' lines there. to: the scene it leads to. needs: only with this in the
//   cart or on them, like {wheat: 1}, which isn't used up. only: only when this is true
// stories: true for a place where people tell stories. Each '## story' and its name in story/people.txt is one, and nothing is
//   needed here: a button to listen to it, that's gone once the player has heard it. With 'later: yes' it turns up by chance
// after, until: only there once the player has seen this scene, or until they have: a person's name, ': ', and the scene's
// ranches (## ranches there): what they say about how the ranches are doing. It's true, see ranchNews
// answers (## answers there): what comes back, whichever of the '> ' lines under their name the player says
//
// later: staying with Jones to rest

const PEOPLE = [
	{
		name: 'Jones', village: 'Riverside', trade: 'farm',
		rumors: true, // tells the player of disasters, see disasters.js
		news: true,
		sellsFeed: true,
		tells: {
			strange: {ifSeen: AFTER_WHEEL},
			hideout: {ifDone: 'cart', opens: {places: ['The hideout'], people: ['The armorer'] } },
			farm: {ifSent: '8'},
			back: {ifBack: true}
		},
		lends: {type: 'farm', price: 42 * SILVER, tells: 'farm'}, // the author, 2026-12-26: for a small price, that grew with the money there is (notes/money-supply.md). It earns about 110 silver a year (16 test games of 7 years), but less than this price in 1 of 4, and a farm's rent is 72 silver a year (RENTS in holdings.js)
		spots: {
			good: 'wheat', amount: 25, // a start, not a living: the story starts the player with 100 wheat and a few coins
		},
		firms: ['farm'],
		idle: {
			sayings: [
				{id: 'wheat', when: {trading: 'wheat'}, goods: ['wheat'] },
				{id: 'flour', when: {trading: 'flour'}, goods: ['flour'], firms: ['mill'] },
				{id: 'bread', when: {trading: 'bread'}, goods: ['bread'], firms: ['baker'] },
				{id: 'ore', when: {trading: 'ore'}, goods: ['ore'] },
				{id: 'metal', when: {trading: 'metal'}, goods: ['metal'] },
				{id: 'wolves', when: {trading: 'meat'} }, // a warning: see wolves in road.js
				{id: 'coins', topics: ['coins'] },
				{id: 'winter', when: {season: 'winter', before: 20, after: 45} },
				{id: 'spring', when: {season: 'spring', before: 20, after: 40} },
				{id: 'summer', when: {season: 'summer', before: 20, after: 40} },
				{id: 'fall', when: {season: 'fall', before: 20, after: 40} }
			]
		}
	},
	{
		name: 'The armorer', village: 'Riverside', trade: 'armorer',
		sells: 'armor',
		goods: ['armor'], firms: ['armorer']
	},
	{
		name: 'The baker', village: 'Riverside', trade: 'baker',
		sells: 'food',
		pitch: true,
		goods: ['bread'], firms: ['baker']
	},
	{
		name: 'The smith', village: 'Red Rock', trade: 'smith',
		sells: 'tools',
	},

	{
		name: 'The mine lodge', village: 'Red Rock', trade: 'mine',
		goods: ['ore'], firms: ['mine']
	},
	{
		name: 'The carter', village: 'Crestwood', trade: 'forester',
		sellsCart: true // opened by letter 7, which Jones's word about the cart is in
	},

	// opened by letter 1
	{
		name: 'The bank', village: 'Riverside', trade: 'bank',
		bank: {}
	},

	// opened by arriving in Crestwood (scenes.js)
	{
		name: 'The inn', village: 'Crestwood', trade: 'inn',
		sells: 'food', // the author, 2026-12-24. Once the player has the Character tab
		stories: true,
		scenes: {
			// the wine he bought for the day the Lost King returns (the author, 2026-12-22). A player who got the wine merchant caught
			// at the merchant hall can tell him what it is, or not. If they hadn't when they saw it, they can come back to it once they have.
			// For reputation, once there is any: player.visitScenes has 'The inn: told' if they told him, 'The inn: kept' if they didn't
			bottle: {
				later: true,
				stays: (player)=> wineCaught(player) && !['told', 'kept'].some(name => player.visitScenes.includes('The inn: ' + name) ),
				choices: [{only: (player)=> wineCaught(player), to: 'told'}, {only: (player)=> wineCaught(player), to: 'kept'}]
			},
			told: {},
			kept: {}
		}
	},
	{
		name: 'Mysterious sheep', village: 'Crestwood', trade: 'ranch',
		until: 'Mysterious sheep: rancher',
		choices: [
			{to: 'runs'},
			{to: 'runs'},
			{needs: {wheat: 1}, to: 'grain'}
		],
		scenes: {
			runs: {},
			grain: {
				choices: [{to: 'rancher'}]
			},
			rancher: {opens: {goods: ['wool', 'skins', 'meat']} } // friends with Mr. Sheep, all three from the ranch at once (the author, 2026-12-27)
		}
	},
	{
		name: 'Mr. Sheep', village: 'Crestwood', trade: 'ranch', // the same sheep, with the rancher
		after: 'Mysterious sheep: rancher',
		tells: {wolves: {when: {trading: 'meat'}}}, // a warning, before there are any: see wolves in road.js
		sellsFeed: true // the rancher's own supplier (the author, 2026-12-24)
	}
];

// ---- the carter's old cart ----
const CART_TRIPS = 6; // what it costs, in good trips (goodTrip in letters.js), like the letters: so it keeps up with how much trading pays
// the few words under their name: others once their cart is sold
const aboutOf = (player, person)=> isAway(player, person) && person.away ? person.away.about.replace('{until}', dateOf(loanOf(player, person).until) ) : person.sellsCart && person.soldAbout && (player.cartsBought || []).includes(person.name) ? person.soldAbout : person.about;
// {price, sold}: worked out the first time the player hears it, so it doesn't change while they save up
function cartOffer(player, person) {
	player.cartsBought = player.cartsBought || [];
	player.cartPrices = player.cartPrices || {};
	if(!player.cartPrices[person.name]) player.cartPrices[person.name] = roundCoins(CART_TRIPS * goodTrip(player) );
	return {price: player.cartPrices[person.name], sold: player.cartsBought.includes(person.name)};
}
// the money goes to the foresters here, the wood the carter works with; with none, to the village's firms
function buyCart(player, person) {
	let offer = cartOffer(player, person);
	if(offer.sold || player.inventory.money < offer.price) return false;
	let village = player.village, paid = village.firms().filter(firm => firm.type() == 'forester');
	if(!paid.length) paid = village.firms();
	player.inventory.money -= offer.price;
	for(let firm of paid) firm.inventory.money += offer.price / paid.length;
	player.inventory.money = roundMoney(player.inventory.money);
	player.cartsBought.push(person.name);
	player.addCart();
	// both picked at first, so the next buy fills both (the author, 2026-12-21). Not if a cart already has plans of its own,
	// since those stay on their own (the cart picker in map-ui.js)
	if(!player.allCarts().some(i => player.cartBusy(i) ) ) player.picked = player.allCarts();
	return true;
}

// ---- a firm to run while they're away (the author, 2026-12-26) ----
const loanOf = (player, person)=> (player.loans || {})[person.name];
const isAway = (player, person)=> !!loanOf(player, person) && ticks < loanOf(player, person).until;
// {price}, or null when there's nothing to offer: before they've told of it, and once it's taken
function lendOffer(player, person) {
	if(!person.lends || !player.told || !player.told.includes(person.lends.tells) || loanOf(player, person) ) return null;
	return {price: person.lends.price};
}
// the money goes to the village's firms of their trade, or with none to all of them
function takeLoan(player, person) {
	let offer = lendOffer(player, person), {village} = player;
	if(!offer || player.inventory.money < offer.price) return null;
	let paid = village.firms().filter(firm => firm.type() == person.lends.type);
	if(!paid.length) paid = village.firms();
	player.inventory.money = roundMoney(player.inventory.money - offer.price);
	for(let firm of paid) firm.inventory.money += offer.price / paid.length;
	let firm = openWarehouses(player, 0, village).lendFirm(person.lends.type, person.name);
	player.loans = Object.assign(player.loans || {}, {[person.name]: {until: firm.lent.until} });
	return firm;
}

// What news-tellers say when a village has none of a trade left: {trade}, {village} and {good} are filled in
let TRADE_GONE = ''; // the words are in story/people.txt, under trade gone

// a line for each trade with nobody left in a village the player knows
function tradeNews(player) {
	let lines = [];
	for(let village of villages) {
		if(!isOpen(player, 'villages', village.name) ) continue;
		for(let type of village.missingTrades() ) {
			let good = Object.keys(RECIPES[type].producedGoods).find(good => good != 'money');
			lines.push(TRADE_GONE.replace('{trade}', type).replace('{village}', village.name).replace('{good}', good) );
		}
	}
	return lines.join('\n\n');
}

// ---- how it works. No DOM in here; village-ui.js lists them, and messages-ui.js shows a visit ----
const peopleIn = (player, village)=> PEOPLE.filter(person => person.village == village.name && isOpen(player, 'people', person.name)
	&& (!person.after || player.visitScenes.includes(person.after) ) && !player.visitScenes.includes(person.until) );

// something to tell, that the player has seen the moment for and not heard yet
const mayTell = (player, tells)=> !player.told || (tells.when ? holds(player, tells.when) : tells.ifSeen ? holds(player, {ifSeen: tells.ifSeen}) : tells.ifSent ? LETTERS.findIndex(letter => letter.id == tells.ifSent) < player.lettersSent.length : !tells.ifBack && questDone(player, tells.ifDone) );
function toTell(player, person) {
	if(isAway(player, person) ) return []; // it waits until they're home
	return Object.keys(person.tells || {}).filter(name => player.told && !player.told.includes(name) && (person.tells[name].ifBack ? !!loanOf(player, person) : mayTell(player, person.tells[name]) ) );
}

// is there nothing left here of what a trade makes, for the player to buy?
const isSoldOut = (village, type)=> !supplySellers(village, Object.keys(RECIPES[type].producedGoods).find(good => good != 'money') ).length;
// has the player not been to see them before? Asked once a visit: from then on they have
function isFirstVisit(player, person) {
	let id = person.name + ': first visit', first = !player.visitScenes.includes(id);
	if(first) player.visitScenes.push(id);
	return first;
}

// A visit with scenes, or one of its scenes: {title, text, replies: [{say, to}]}, where to is the next scene, or nothing to leave
const hasScenes = (person)=> !!(person.scenes || person.stories);
function sceneVisit(player, person, name) {
	let scene = name ? person.scenes[name] : person, id = person.name + ': ' + name;
	let text = scene.again && player.visitScenes.includes(id) ? scene.again : scene.text;
	if(name && !player.visitScenes.includes(id) ) {
		player.visitScenes.push(id);
		if(scene.story || scene.later) player.innTurns.met[name] = ticks;
		if(scene.opens && player.open) { // without the story it's all open
			let extra = (scene.opens.goods || []).filter(good => !isOpen(player, 'goods', good) );
			openUp(player, scene.opens);
			player.extraGoods = (player.extraGoods || []).concat(extra); // a bonus: letters don't cost more for it, see goodTrip in letters.js
			if(scene.opens.inWords) text = text.trim() + '\n\n' + scene.opens.inWords;
		}
	}
	let replies = choicesOf(player, scene).filter(choice => !choice.only || choice.only(player) );
	if(!replies.length) replies = (person.stories ? innOffers(player, person) : []).concat({say: scene.leave || person.leave || 'Leave'});
	return Object.assign({text, replies}, scene.story ? {title: name} : {});
}
// what there is to hear or see at the inn now: the first stories not heard yet, then what has turned up
function innOffers(player, person) {
	let scenes = person.scenes, names = Object.keys(scenes), seen = (name)=> player.visitScenes.includes(person.name + ': ' + name);
	let unseen = names.filter(name => !seen(name) ), later = innLater(player, person, unseen);
	return unseen.filter(name => isFirstStory(scenes[name]) )
		.concat(names.filter(name => name == later || (scenes[name].stays && seen(name) && scenes[name].stays(player) ) ) )
		.map(name => ({say: scenes[name].hear || (person.listen || '{story}').replace('{story}', name), to: name}) );
}
// What comes later at the inn (the author, 2026-12-24): once the player has heard every first story, one new thing half a year after
// the last of them, picked at random from what's left, and another half a year after they've heard that one. It waits until they
// have. The half year and the pick are the merchant hall's (YEAR_SLOTS and keepOne in hall.js)
function innLater(player, person, unseen) {
	let turns = player.innTurns, scenes = person.scenes, left = unseen.filter(name => scenes[name].later);
	let due = !unseen.some(name => isFirstStory(scenes[name]) ) && ticks - Math.max(...Object.values(turns.met) ) >= YEAR_LENGTH / YEAR_SLOTS;
	return keepOne(turns, left, due ? left : []);
}
const isFirstStory = (scene)=> scene.story && !scene.later;
// did the player get the wine merchant taken away, at the merchant hall? Only that answer settles it as 'drink' (hall.js)
const wineCaught = (player)=> !!player.hall && player.hall.answered.wine == 'drink';

// How a village's ranches are doing, in one of a rancher's lines. True: from the ranches there really are, whether they can work,
// and what grain costs
function ranchNews(village, lines) {
	let report = tradeReport(village, 'ranch'), {count, stopped, waiting} = report, grain = priceReport(village, 'wheat');
	let which = count == 0 ? 'none' : count == 1 ? 'one'
		: stopped >= count / 4 ? (report.reason.includes('wheat') ? 'hungry' : 'stopped')
		: waiting >= count / 2 ? 'unsold'
		: grain && grain.level != 'normal' ? 'grain ' + grain.level : 'steady';
	return (lines[which] || '').replace('{count}', count).replace('{stopped}', stopped == count ? 'all' : stopped);
}

// A visit: {text, goods, firms, story}, what they say today and the descriptions to read on with. What they tell the player in
// the story comes first, and alone (story: true): news, rumors, requests and offers wait for the next visit, so it isn't lost
// among them (the author). Without a story, news and rumors come after the greeting. With none of that, it's idle talk (see idle above)
function visitOf(player, person, village) {
	if(hasScenes(person) ) return Object.assign(sceneVisit(player, person), {start: true}); // not one of its scenes, so what they sell is there too
	if(person.sellsCart && cartOffer(player, person).sold && person.sold) return {text: person.sold}; // after the cart is sold
	if(person.bank) return {text: person.text + '\n\n' + bankSays(player, person.bank)};
	let made = tradeReport(village, person.trade).makes[0], tells = toTell(player, person);
	for(let name of tells) {
		player.told.push(name);
		openUp(player, person.tells[name].opens || {});
	}
	if(tells.length)
		return {story: true, goods: person.goods, firms: person.firms, text: [person.tells[tells[0]].intro || person.text].concat(tells.map(name => person.tells[name].text.trim() +
			(person.tells[name].opens && person.tells[name].opens.inWords ? '\n\n' + person.tells[name].opens.inWords : '') ) ).join('\n\n')};
	let none = isSoldOut(village, person.trade) && person.stock && person.stock['completely out'];
	let away = isAway(player, person) && person.away;
	let opening = [none && person.pitch ? '' : away ? away.text : person.text, isFirstVisit(player, person) && person.firstVisit];
	let stock = none || (made && person.stock && person.stock[made.level]), season = person.season && person.season[getSeasonName(currentSeason)];
	let particular = [lendOffer(player, person) && person.lends.offer, person.news && tradeNews(player), person.ranches && ranchNews(village, person.ranches), askFrom(player, person) && textFor(DISASTERS[askFrom(player, person).kind].asks.offer, askFrom(player, person) ), spotOffer(player, person) > 0 && person.spots.offer]
		.concat(person.rumors ? hearRumors(player, village).concat(hearOfEvents(player, village) ) : []).filter(part => part);
	if(particular.length || !person.idle || away)
		return {text: opening.concat(particular, stock, season, hasFeedFor(player, person) && person.feed).filter(part => part).join('\n\n'), goods: person.goods, firms: person.firms};
	let saying = idleSaying(player, person, [stock, season].filter(line => line).map(text => ({text}) ) );
	return {text: [person.idle.opening].concat(saying ? saying.text : []).join('\n\n'), goods: (saying && saying.goods) || person.goods, firms: (saying && saying.firms) || person.firms, topics: saying && saying.topics};
}
// one of their sayings that fits now, or of the lines given, or nothing: one not heard yet first, then any at random
function idleSaying(player, person, lines) {
	player.sayingsHeard = player.sayingsHeard || [];
	let fits = person.idle.sayings.filter(saying => holds(player, saying.when) && (saying.goods || []).every(good => isOpen(player, 'goods', good) ) );
	let fresh = fits.find(saying => !player.sayingsHeard.includes(saying) );
	if(fresh) {
		player.sayingsHeard.push(fresh);
		return fresh;
	}
	let any = fits.concat(lines, [null]); // null: nothing in particular today
	return any[Math.floor(Math.random() * any.length)]; // not the simulation's rng, so watching the people doesn't change the world
}

// ---- a friend's help, for a player who's almost out of money ----
const SPOT_EVERY = YEAR_LENGTH; // at most this often
// They help a player whose money and goods together are worth no more than the amount they'd give, at the prices here. The money in their
// holdings counts too. Only a player who owes the bank (the author, 2026-12-26): anyone else can borrow there. Before the bank is open, anyone

// how much they'd give now: 0, or as much as there's room for in the cart and in the village's stock, up to the amount
function spotOffer(player, person) {
	let spots = person.spots;
	if(!spots || !player.spotted || (isOpen(player, 'people', 'The bank') && !player.debt) || ticks - (player.spotted[person.name] || -SPOT_EVERY) < SPOT_EVERY) return 0;
	let price = Math.max(player.village.marketPrices[spots.good] || 0, MIN_PRICE);
	if(player.worth(player.village) + player.holdings.reduce( (sum, holding)=> sum + holding.money, 0) > spots.amount * price) return 0;
	let stock = supplySellers(player.village, spots.good).reduce( (sum, firm)=> sum + firm.inventory[spots.good], 0);
	return Math.max(0, Math.floor(Math.min(spots.amount, player.roomFor(spots.good, player.allCarts() ), stock) ) ); // into any cart with room
}

// from the farms (or whoever makes it) here, the ones with the most first. Free: it costs the cart nothing
function takeSpot(player, person) {
	let good = person.spots.good, left = spotOffer(player, person);
	if(left <= 0) return;
	player.spotted[person.name] = ticks;
	loadCargo(player, good, left, 0);
	for(let firm of supplySellers(player.village, good).sort( (a, b)=> b.inventory[good] - a.inventory[good]) ) {
		let share = Math.min(left, Math.floor(firm.inventory[good]) );
		firm.give(player, good, share);
		left -= share;
		if(left <= 0) break;
	}
}

// ---- things for the player themselves, not for the business ----
// What the village could sell them now, to have on them (SLOTS in player.js): {amount, cost, price, why}. At the market price, with no
// markup (the author). As much as there's room and money for, and no more than most. why: with none, what's in the way
// room: for more of it, on them unless it goes somewhere else
function ownOffer(player, good, most=Infinity, room=player.ownRoom(good) ) {
	let price = Math.max(player.village.marketPrices[good] || 0, MIN_PRICE);
	let stock = supplySellers(player.village, good).reduce( (sum, firm)=> sum + Math.floor(firm.inventory[good]), 0);
	let amount = Math.max(0, Math.floor(Math.min(room, player.inventory.money / price, stock, most) ) );
	return {amount, cost: roundMoney(amount * price), price, why: amount ? '' : most <= 0 ? 'enough' : !stock ? 'stock' : !room ? 'room' : 'money'};
}
// what the people they visit sell them: until they have enough of it, or there's no more room. slot: only for this place, by its place in SLOTS
function supplyOffer(player, kind, slot) {
	let {good, enough=Infinity, perBuy=Infinity} = SUPPLIES[kind];
	return ownOffer(player, good, Math.min(enough - player.carried(good), perBuy), slot === undefined ? undefined : player.slotRoom(slot, good) );
}
const supplySellers = (village, good)=> village.firms().filter(firm => firm.producedGoods[good] && firm.inventory[good] >= 1);

// right away, not on market day. It comes out of what the village's bakers or smiths really have, and they get the money
function buySupplies(player, kind, slot) {
	let {good} = SUPPLIES[kind], offer = supplyOffer(player, kind, slot);
	return buyOwn(player, good, offer, (amount)=> player.takeAlong(good, amount, offer.cost, slot === undefined ? undefined : [slot]) );
}
// wheat for the horses (feed in player.js), from Jones: as much as fits, or as they can pay for (the author, 2026-12-23)
const feedOffer = (player)=> ownOffer(player, 'wheat', Infinity, player.feedRoom() );
const hasFeedFor = (player, person)=> !!person.sellsFeed && isOpen(player, 'tabs', 'character') && player.feedRoom() > 0; // not once it's full
function buyFeed(player) {
	let offer = feedOffer(player);
	return buyOwn(player, 'wheat', offer, (amount)=> player.addFeed(amount, offer.cost) );
}
// putAway: puts it where it goes
function buyOwn(player, good, {amount, cost}, putAway) {
	if(amount <= 0) return 0;
	let left = amount;
	for(let firm of supplySellers(player.village, good) ) {
		let bought = Math.min(left, Math.floor(firm.inventory[good]) );
		if(bought <= 0) break;
		firm.inventory[good] -= bought;
		player.give(firm, 'money', roundMoney(cost * bought / amount) );
		left -= bought;
	}
	player.inventory.money = roundMoney(player.inventory.money);
	return putAway(amount);
}
