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
// sells: 'food' or 'tools', for the player's own corner of the cart
// spots: helps a player who has almost no money left with some of what they make, once a year at most. It comes out of
//   the village's real stock. {good, amount, offer: what they say then, take: the button}
// goods, firms: the descriptions to read on with. Leave out what there isn't
//
// later: staying with Jones to rest

const PEOPLE = [
	{
		name: 'Jones', village: 'Riverside', trade: 'farm',
		about: 'A farmer, and a friend',
		rumors: true, // tells the player of disasters, see disasters.js
		spots: {
			good: 'wheat', amount: 100,
			offer: '"You look like someone who\'s been counting the same coins twice. Take a cartload of wheat, and pay me back when the road\'s been kinder. Or don\'t. It\'s only wheat." (WIP)',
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
		firms: ['farm']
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
	}
];

// ---- how it works. No DOM in here; village-ui.js lists them, and messages-ui.js shows a visit ----
const peopleIn = (player, village)=> PEOPLE.filter(person => person.village == village.name && isOpen(player, 'people', person.name) );

// the text of a visit, with what they have to say today
function visitText(person, village) {
	let made = tradeReport(village, person.trade).makes[0];
	return [person.text, spotOffer(player, person) > 0 && person.spots.offer, made && person.stock[made.level],
		person.season && person.season[getSeasonName(currentSeason)] ].filter(part => part).join('\n\n');
}

// ---- a friend's help, for a player who's almost out of money ----
const SPOT_EVERY = YEAR_LENGTH; // at most this often
const ALMOST_BROKE = 10;        // they help a player with less money than this many of the good cost here

// how much they'd give now: 0, or as much as there's room for in the cart and in the village's stock, up to the amount
function spotOffer(player, person) {
	let spots = person.spots;
	if(!spots || !player.spotted || ticks - (player.spotted[person.name] || -SPOT_EVERY) < SPOT_EVERY) return 0;
	let price = Math.max(player.village.marketPrices[spots.good] || 0, MIN_PRICE);
	if(player.inventory.money >= ALMOST_BROKE * price) return 0;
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
	let amount = Math.max(0, Math.floor(Math.min(supply.room - player.supplies[kind], player.inventory.money / price, stock) ) );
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
