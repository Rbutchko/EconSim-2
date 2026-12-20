// The people the player can visit, at the top of the Village tab. Only a few, and only once the story has introduced them (see opens in road.js).
// The texts are placeholders Claude wrote, marked (WIP) until the author has rewritten or approved them. To change one, edit the text between the backticks (`).
// To add someone, copy a whole { ... }, block, and add their name to opens: {people: [...]} in a letter or moment.
//
// name, village: who they are, and where they live
// trade: what they do, which also gives them their picture
// about: a few words under their name
// text: what the player sees when they visit
// stock: what they say about how much their trade has left to sell. It's true: it comes from the village's real stock
// season: what they say about the time of year. Leave it out for nothing
// rumors: true for someone who hears of disasters, and asks the player to help (disasters.js)
// sells: 'food', 'tools' or 'armor', for the player's own corner of the cart (SUPPLIES in player.js)
// spots: helps a player who has almost no money left with some of what they make, once a year at most. It comes out of
//   the village's real stock. {good, amount, offer: what they say then, take: the button}
// tells: what they have to tell the player once, in the story, at the start of a visit. {name: {ifSeen: [moments, see
//   road.js: after one of these], or ifDone: the name of a letter's quest, opens: like a letter's (leave it out for nothing), text}}.
//   A letter's quest can ask the player to come and hear it: {talk, tells}
// news: true for someone who tells the player when a trade has died out in a village they know, see TRADE_GONE
// goods, firms: the descriptions to read on with. Leave out what there isn't
// idle: for a visit when they have nothing particular to tell (nothing above, and no rumors): an opening, and then one
//   of the sayings that fits now, or nothing. A saying not heard yet comes first; after that any that fits, at random.
//   {when, text, goods, firms, topics}: topics are more to ask about, from TOPIC_DESCRIPTIONS in descriptions.js. when as in scenes.js, like {has: 'wheat'} or {season: 'fall', before: 20, after: 40}.
//   Their stock and season lines above are idle talk too
//
// later: staying with Jones to rest

const PEOPLE = [
	{
		name: 'Jones', village: 'Riverside', trade: 'farm',
		about: 'A farmer, and a friend',
		rumors: true, // tells the player of disasters, see disasters.js
		news: true,
		tells: {
			strange: {ifSeen: ['advice', 'afterStranger'], text: `
You put the cut pin on the kitchen table. Jones picks it up, turns it over twice, and puts it down very carefully, as if it might go off.

"That's no accident. Somebody stood there with a saw." For a while there is only the clock. "I'll tell you something. It's not only the road. Things have been strange here too, since the spring. The steward buys up every bar of metal that comes in, and nobody's ever seen any of it again. There are men at the market who don't buy anything, they just watch who's selling. And last week someone asked me which carts go up to Red Ridge, and when. Nicely. Too nicely."

Jones pours you something warm, and doesn't pour one for himself.

"Keep your eyes open, and maybe don't tell the whole market when you're leaving. Whatever's going on, it started here, in Riverside. I'd stake the farm on it."

He taps the pin with one finger. "Men who cut a pin want you stopped somewhere quiet, where nobody will see. So don't stop where they'd choose. Not in a hollow, not where the trees come down close to the road, and never for a stranger waving you down. Keep moving, and be in before dark." He looks you up and down. "And get yourself some armor. A good leather coat, a cap with some iron in it. Nobody picks a fight with someone who looks ready for one. The armorer here doesn't sell to just anyone, but when the time comes, I'll put in a word." (WIP)
`},
			hideout: {ifDone: 'woodside', opens: {places: ['The hideout'], people: ['The armorer'], inWords: 'There is a new place on the Map tab: the old camp Jones told you about. The roads there go from Red Ridge and Riverside. You can also visit the armorer in Riverside now. (WIP)'}, text: `
Jones waits until the door is shut before he says anything.

"Remember what I said about the road? A carter told me something last week, and he made me promise not to say where I heard it. There's an old charcoal burners' camp up in the hills, off the Red Ridge road. Nobody's burned charcoal there in twenty years. But there've been fires there at night, and horses, and men who don't buy anything at the market." He looks at you for a long moment. "If it were me, I'd leave it alone. But you won't. So if you go, be careful." (WIP)
`}
		},
		spots: {
			good: 'wheat', amount: 25, // a start, not a living: the story starts the player with about 50 wheat's worth
			offer: '"You look like someone who\'s been counting the same coins twice. Take a few sacks of wheat, and pay me back when the road\'s been kinder. Or don\'t. It\'s only wheat." (WIP)',
			take: 'Take the wheat Jones offers (WIP)'
		},
		text: `
Jones is leaning on the gate as if it were the one holding still. There's a chair for you in the kitchen, as always, and a question about the road before you've sat down in it. (WIP)
`,
		stock: {
			'plenty': '"Wheat? I\'m tripping over it. All of us are. You won\'t find it much cheaper." (WIP)',
			'enough': '"There\'s wheat enough for whoever wants it. Nobody here is worried." (WIP)',
			'running low': '"We\'re selling it faster than we can grow it. Wouldn\'t surprise me if it got dearer." (WIP)',
			'almost none': '"The barns are just about empty. Whoever still has wheat can ask what they like for it." (WIP)'
		},
		season: {
			'winter': '"Not much grows now. Come spring it\'ll be worse, before it gets better." (WIP)',
			'spring': '"It\'s all green out there, and you can\'t eat green. Wait for the summer." (WIP)',
			'summer': '"Best time of the year. If my back holds, there\'ll be wheat for everyone." (WIP)',
			'fall': '"The harvest is in. Smart people buy now, and don\'t tell anyone." (WIP)'
		},
		firms: ['farm'],
		idle: {
			opening: `
The Jones household is in an uproar as usual as young ones scamper in and out with muddy feet, but Jones motions you over to the table.
`,
			sayings: [
				{when: {has: 'wheat'}, goods: ['wheat'], text: `
He takes a handful from your sacks and lets it run through his fingers. "Only the seed of a grass, really. Every farmer since the first one kept the best of the harvest to sow again, for thousands of years. Cathedrals have been built on this stuff." (WIP)
`},
				{when: {has: 'flour'}, goods: ['flour'], firms: ['mill'], text: `
"Been to the mill, then?" He laughs. "One stone turning over another, all day long, and the miller weighs everything twice and explains nothing. My mother ground her own with a hand stone, every morning. We pay him for it now, and I don't miss that stone." (WIP)
`},
				{when: {has: 'bread'}, goods: ['bread'], firms: ['baker'], text: `
He sniffs at your cart. "Bread. Somebody cut that wheat, somebody threshed it, somebody ground it, and the baker was up in the middle of the night to bring it all together. It's best warm. I won't tell anyone if a loaf goes missing on the road." (WIP)
`},
				{when: {has: 'ore'}, goods: ['ore'], text: `
He picks a lump of ore out of your cart and turns it over. "Looks like any other rock. I'd have thrown it at a crow. But there's a smith somewhere who'll make a plough out of it, so they tell me." (WIP)
`},
				{when: {has: 'metal'}, goods: ['metal'], text: `
He tries to lift one of your bars, and puts it straight back. "Heavier than it looks! Your axle will feel that. Nobody throws metal away, you know. Old hinges, broken blades, it all goes back in the fire and comes out as something else." (WIP)
`},
				{topics: ['coins'], text: `
He is sorting coins on the table into little towers: copper, silver, and one lonely gold. "Ten coppers make a silver, same as anywhere. But a gold is a hundred silver here, not ten like over the border. Some king decided that long ago, and nobody's dared change it since." He knocks the gold tower over. "Confusing, isn't it? You'll see a lot of copper and silver, and not much of this." (WIP)
`},
				{when: {season: 'winter', before: 20, after: 45}, text: `
"There was ice along the river this morning. The millwheels will turn slow now, and not much grows before spring. Behind every door in this village, somebody's counting sacks." (WIP)
`},
				{when: {season: 'spring', before: 20, after: 40}, text: `
"Hear the river? The snow's melting, and soon the millwheels will race. But the barns are nearly empty, and the new wheat's still only green. Nobody's hungrier than a village in spring." (WIP)
`},
				{when: {season: 'summer', before: 20, after: 40}, text: `
"The fields are turning gold. Soon everyone who can hold a sickle will be out there, and there'll be more wheat than anyone knows what to do with. The river's getting low, though, and a millwheel needs water." (WIP)
`},
				{when: {season: 'fall', before: 20, after: 40}, text: `
"The barns are full, and wheat's hardly worth the carrying. Nobody's worried about winter yet." He looks at you over his cup. "Somebody probably should be." (WIP)
`}
			]
		}
	},
	{
		name: 'The armorer', village: 'Riverside', trade: 'armorer',
		about: 'Sells armor to wear on the road',
		sells: 'armor',
		text: `
The armorer is a small, cheerful woman who talks with a mouthful of rivets. "Going somewhere you'd rather not get hit? Most people who come in here are. Nobody wants a fight, love. Not even the ones who start them. They just want to be sure they'll win." (WIP)
`,
		stock: {
			'plenty': '"I\'ve more than the soldiers can wear out. Have a look round." (WIP)',
			'enough': '"There\'s a good piece or two on the rack, if you\'re quick." (WIP)',
			'running low': '"The steward\'s men have been in again. There isn\'t much left." (WIP)',
			'almost none': '"Next week, maybe. Metal\'s hard to come by." (WIP)'
		},
		goods: ['armor'], firms: ['armorer']
	},
	{
		name: 'The baker', village: 'Riverside', trade: 'baker',
		about: 'Sells food for the road',
		sells: 'food',
		text: `
The baker has flour up to the elbows and is already wrapping something in a cloth for you. "You're the one who drives to Red Ridge. You need the kind with a thick crust. It keeps." (WIP)
`,
		stock: {
			'plenty': '"Take as much as you can carry, please. I baked for a village twice this size." (WIP)',
			'enough': '"Business is fine. People eat every day, that\'s the nice thing about them." (WIP)',
			'running low': '"The shelves empty faster than I can fill them, these days." (WIP)',
			'almost none': '"You\'re lucky. There were people at the door before it was light." (WIP)'
		},
		goods: ['bread'], firms: ['baker']
	},
	{
		name: 'The smith', village: 'Red Ridge', trade: 'smith',
		about: 'Sells tools',
		sells: 'tools',
		text: `
It's hot in the smithy, and the smith doesn't look up until the piece on the anvil is done. Then she looks at your wheels first, and at you second. (WIP)
`,
		stock: {
			'plenty': '"There\'s a wall full of hammers behind you. Tell your friends." (WIP)',
			'enough': '"I make them, they break them, I make them again. It\'s a living." (WIP)',
			'running low': '"Everyone wants tools at once. They could have thought of it last month." (WIP)',
			'almost none': '"I can hardly keep a hammer for myself." (WIP)'
		}
	},

	{
		name: 'The mine lodge', village: 'Red Ridge', trade: 'mine',
		about: 'Where the miners eat, and argue (WIP)',
		text: `
The lodge is long and low and smells of smoke and wet wool. Somebody shouts your name before you're through the door, and a dozen dusty hands wave you over to the long table. The foreman makes room on the bench beside him. (WIP)
`,
		goods: ['ore'], firms: ['mine']
	}
];

// What news-tellers say when a village has none of a trade left: {trade}, {village} and {good} are filled in
const TRADE_GONE = '"Heard it from a carter: there isn\'t a single {trade} left in {village}. Whoever brings {good} there now can name their price, for a while." (WIP)';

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
const peopleIn = (player, village)=> PEOPLE.filter(person => person.village == village.name && isOpen(player, 'people', person.name) );

// something to tell, that the player has seen the moment for and not heard yet
const mayTell = (player, tells)=> !player.momentsSeen || (tells.ifSeen ? tells.ifSeen.some(moment => player.momentsSeen.includes(moment) ) : questDone(player, tells.ifDone) );
function toTell(player, person) {
	return Object.keys(person.tells || {}).filter(name => player.told && !player.told.includes(name) && mayTell(player, person.tells[name]) );
}

// A visit: {text, goods, firms, story}, what they say today and the descriptions to read on with. What they tell the player in
// the story comes first, and alone (story: true): news, rumors, requests and offers wait for the next visit, so it isn't lost
// among them (the author). Without a story, news and rumors come after the greeting. With none of that, it's idle talk (see idle above)
function visitOf(player, person, village) {
	let made = tradeReport(village, person.trade).makes[0], tells = toTell(player, person);
	for(let name of tells) {
		player.told.push(name);
		openUp(player, person.tells[name].opens || {});
	}
	if(tells.length)
		return {story: true, goods: person.goods, firms: person.firms, text: [person.text].concat(tells.map(name => person.tells[name].text.trim() +
			(person.tells[name].opens && person.tells[name].opens.inWords ? '\n\n' + person.tells[name].opens.inWords : '') ) ).join('\n\n')};
	let stock = made && person.stock && person.stock[made.level], season = person.season && person.season[getSeasonName(currentSeason)];
	let particular = [person.news && tradeNews(player), askFrom(player, person) && textFor(DISASTERS[askFrom(player, person).kind].asks.offer, askFrom(player, person) ), spotOffer(player, person) > 0 && person.spots.offer]
		.concat(person.rumors ? hearRumors(player, village) : []).filter(part => part);
	if(particular.length || !person.idle)
		return {text: [person.text].concat(particular, stock, season).filter(part => part).join('\n\n'), goods: person.goods, firms: person.firms};
	let saying = idleSaying(player, person, [stock, season].filter(line => line).map(text => ({text}) ) );
	return {text: [person.idle.opening].concat(saying ? saying.text : []).join('\n\n'), goods: (saying && saying.goods) || person.goods, firms: (saying && saying.firms) || person.firms, topics: saying && saying.topics};
}
// one of their sayings that fits now, or of the lines given, or nothing: one not heard yet first, then any at random
function idleSaying(player, person, lines) {
	player.sayingsHeard = player.sayingsHeard || [];
	let fits = person.idle.sayings.filter(saying => fitsNow(player, saying.when) && (saying.goods || []).every(good => isOpen(player, 'goods', good) ) );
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
// they help a player whose money and goods together are worth no more than the amount they'd give, at the prices here

// how much they'd give now: 0, or as much as there's room for in the cart and in the village's stock, up to the amount
function spotOffer(player, person) {
	let spots = person.spots;
	if(!spots || !player.spotted || ticks - (player.spotted[person.name] || -SPOT_EVERY) < SPOT_EVERY) return 0;
	let price = Math.max(player.village.marketPrices[spots.good] || 0, MIN_PRICE);
	if(player.worth(player.village) > spots.amount * price) return 0;
	let stock = supplySellers(player.village, spots.good).reduce( (sum, firm)=> sum + firm.inventory[spots.good], 0);
	return Math.max(0, Math.floor(Math.min(spots.amount, player.roomFor(spots.good), stock) ) );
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

// What they can sell the player now: {amount, cost}. As much as there's room and money for
function supplyOffer(player, kind) {
	let supply = SUPPLIES[kind], price = Math.max(player.village.marketPrices[supply.good] || 0, MIN_PRICE);
	let stock = supplySellers(player.village, supply.good).reduce( (sum, firm)=> sum + firm.inventory[supply.good], 0);
	let amount = Math.max(0, Math.floor(Math.min(supply.room - player.supplies[kind], player.inventory.money / price, stock, supply.perBuy || Infinity) ) );
	return {amount, cost: roundMoney(amount * price)};
}
const supplySellers = (village, good)=> village.firms().filter(firm => firm.producedGoods[good] && firm.inventory[good] >= 1);

// right away, not on market day. It comes out of what the village's bakers or smiths really have, and they get the money
function buySupplies(player, kind) {
	let good = SUPPLIES[kind].good, {amount, cost} = supplyOffer(player, kind);
	let left = amount;
	for(let firm of supplySellers(player.village, good) ) {
		let bought = Math.min(left, Math.floor(firm.inventory[good]) );
		if(bought <= 0) break;
		firm.inventory[good] -= bought;
		player.give(firm, 'money', roundMoney(cost * bought / amount) );
		left -= bought;
	}
	player.inventory.money = roundMoney(player.inventory.money);
	player.supplies[kind] += amount;
	return amount;
}
