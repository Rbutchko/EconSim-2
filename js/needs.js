// Substitute goods.
// A need is something several goods can satisfy. Anywhere a firm lists goods it uses (upkeepCost, produceCost,
// expandReady, expandCost, comfortCost) it can name a need instead, and then it buys whichever of those goods
// is the best value that day, or a mix of them (MIXES below).
//
// To add one, list its goods here and use its name in a recipe. For example, once there are colliers:
//     'fuel': {'lumber': 1, 'coal': 2}        with  this.produceCost = {'ore': 40, 'fuel': 5}
// The number is how much of the need one unit of that good covers: here one coal does the work of two lumber.
// Goods are used up in the order they're listed, or in the mix people like. Firms sell goods, never needs.
const NEEDS = {
	'food': {'bread': 1, 'meat': 1},
	// an ordinary luxury (the author, 2026-12-24): when only meat would do, households paid anything for it, and in Riverside it
	// swung from about 12 silver to 300 or more and back, twice a year
	// wool is spun at home, into extra clothes (the author, 2026-12-26)
	'treat': {'ale': 1, 'meat': 1, 'wool': 1},
	// what a noble lives in style with (the author, 2026-12-26), each worth about what it costs next to the others: a book as much as ten
	// sets of clothes. Ale and not meat, which is food too
	'finery': {'ale': 0.5, 'clothes': 1, 'shoes': 2, 'books': 10}
};
// A need people like a mix of (the author, 2026-12-26: "you want a ratio of meat to ale. Its okay to depart from it if you dont have
// enough or it isnt worth it"). It's the ratio they'd buy if all cost the same: six meat, two ale and one wool. The dearer one is, the less of it
// they take: at twice the price of meat it's six meat to one ale. When there's none of one for sale, they take the others. Before, everyone took
// only the cheaper, which was nearly always meat, and the ale stood unsold. A need that isn't listed here, like food, is still
// whichever is cheaper. See buyMix in buy.js, payMix in main.js, notes/meat-and-ale.md and notes/home-spun-wool.md
const MIXES = {
	'treat': {'ale': 2, 'meat': 6, 'wool': 1},
	'finery': {'ale': 1, 'clothes': 2, 'shoes': 2, 'books': 4} // by what they're worth, so 10 ale and 10 sets of clothes to 5 pairs of shoes and 2 books
};

// the goods that will do for `resource`, and what each is worth. An ordinary good only stands for itself
const waysToGetCache = {};
function waysToGet(resource) {
	if(!waysToGetCache[resource])
		waysToGetCache[resource] = Object.entries(NEEDS[resource] || {[resource]: 1});
	return waysToGetCache[resource];
}

const NEED_NAMES = new Set(Object.keys(NEEDS) );
const isNeed = (resource)=> NEED_NAMES.has(resource); // asked very often. Most of what a firm uses is an ordinary good
