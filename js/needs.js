// Substitute goods.
// A need is something several goods can satisfy. Anywhere a firm lists goods it uses (upkeepCost, produceCost,
// expandReady, expandCost, comfortCost) it can name a need instead, and then it buys whichever of those goods
// is the best value that day, or a mix of them (MIXES below).
//
// To add one, list its goods here and use its name in a recipe, like the refinery's  this.produceCost = {'labor': 30, 'ore': 40, 'fuel': 5}
// The number is how much of the need one unit of that good covers: one coal does the work of two lumber.
// Goods are used up in the order they're listed, or in the mix people like. Firms sell goods, never needs.
const NEEDS = {
	// flour and wheat are milled and baked at home (the author, 2026-12-28), which wastes some: 4 wheat make 4 bread through a mill and a
	// baker, and at home as much food as 2.4. It takes work too, see HOME_WORK
	'food': {'bread': 1, 'meat': 1, 'flour': 0.8, 'wheat': 0.6},
	// an ordinary luxury (the author, 2026-12-24): when only meat would do, households paid anything for it, and in Riverside it
	// swung from about 12 silver to 300 or more and back, twice a year
	// wool is spun at home, into extra clothes (the author, 2026-12-26)
	'treat': {'ale': 1, 'meat': 1, 'wool': 1},
	// what a noble lives in style with (the author, 2026-12-26), each worth about what it costs next to the others: a book as much as ten
	// sets of clothes. Ale and not meat, which is food too
	'finery': {'ale': 0.5, 'clothes': 1, 'shoes': 2, 'books': 10},
	// what smiths, refineries and bakers burn (the author, 2026-12-30). See notes/steel-tools.md
	'fuel': {'lumber': 1, 'coal': 2}
};
// Work a household does for each unit of food it gets out of a good, for what it mills and bakes at home (the author, 2026-12-29:
// "home milling and baking reduce the amount of labor they produced"). One that lives on wheat alone loses about a fifth of its working time.
// Whoever chooses what to eat reckons that work at the day's wage (bestOffer in buy.js, cheapestIn in villages.js), so where there's a
// baker people nearly always buy bread. See notes/home-baking.md
const HOME_WORK = {'flour': 0.12, 'wheat': 0.24};
// A need people like a mix of (the author, 2026-12-26: "you want a ratio of meat to ale. Its okay to depart from it if you dont have
// enough or it isnt worth it"). It's the ratio they'd buy if all cost the same: six meat, two ale and one wool. The dearer one is, the less of it
// they take: at twice the price of meat it's six meat to one ale. When there's none of one for sale, they take the others. Before, everyone took
// only the cheaper, which was nearly always meat, and the ale stood unsold. A need that isn't listed here, like food, is still
// whichever is cheaper. See buyMix in buy.js, payMix in main.js, notes/meat-and-ale.md and notes/home-spun-wool.md
const MIXES = {
	'treat': {'ale': 2, 'meat': 6, 'wool': 1},
	'finery': {'ale': 1, 'clothes': 2, 'shoes': 2, 'books': 4} // by what they're worth, so 10 ale and 10 sets of clothes to 5 pairs of shoes and 2 books
};

// the goods that will do for `resource`: [good, what one is worth, the work a unit of the need takes at home]. An ordinary good only stands for itself
// is wheat the cheapest food in this village, the work at home counted? Then households eat what their strips grow instead of selling it
function homeBakingPays(village) {
	let {wheat, labor=0} = village.marketPrices;
	return wheat / NEEDS.food.wheat + HOME_WORK.wheat * labor <= village.priceOf('food');
}

const waysToGetCache = {};
function waysToGet(resource) {
	if(!waysToGetCache[resource])
		waysToGetCache[resource] = Object.entries(NEEDS[resource] || {[resource]: 1}).map( ([good, worth])=> [good, worth, resource == 'food' && HOME_WORK[good] || 0]);
	return waysToGetCache[resource];
}

// how much of a good is in these amounts, {good or need: amount}, if it's what covers the need: 10 fuel is 10 lumber, or 5 coal
function amountOf(amounts, good) { // a plain loop: this is asked for very often
	if(amounts[good]) return amounts[good];
	let sum = 0;
	for(let need in amounts)
		if(isNeed(need) && NEEDS[need][good]) sum += amounts[need] / NEEDS[need][good];
	return sum;
}
// the goods in these amounts, with each need as the goods that will do for it
const goodsIn = (amounts)=> [...new Set(Object.keys(amounts).flatMap(thing => waysToGet(thing).map( ([good])=> good) ) )];

const NEED_NAMES = new Set(Object.keys(NEEDS) );
const isNeed = (resource)=> NEED_NAMES.has(resource); // asked very often. Most of what a firm uses is an ordinary good
