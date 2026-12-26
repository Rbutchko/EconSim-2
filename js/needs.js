// Substitute goods.
// A need is something several goods can satisfy. Anywhere a firm lists goods it uses (upkeepCost, produceCost,
// expandReady, expandCost, comfortCost) it can name a need instead, and then it buys whichever of those goods
// is the best value that day.
//
// To add one, list its goods here and use its name in a recipe. For example, once there are colliers:
//     'fuel': {'lumber': 1, 'coal': 2}        with  this.produceCost = {'ore': 40, 'fuel': 5}
// The number is how much of the need one unit of that good covers: here one coal does the work of two lumber.
// Goods are used up in the order they're listed. Firms sell goods, never needs.
const NEEDS = {
	'food': {'bread': 1, 'meat': 1},
	// an ordinary luxury (the author, 2026-12-24): when only meat would do, households paid anything for it, and in Riverside it
	// swung from about 12 silver to 300 or more and back, twice a year
	'treat': {'ale': 1, 'meat': 1}
};

// the goods that will do for `resource`, and what each is worth. An ordinary good only stands for itself
const waysToGetCache = {};
function waysToGet(resource) {
	if(!waysToGetCache[resource])
		waysToGetCache[resource] = Object.entries(NEEDS[resource] || {[resource]: 1});
	return waysToGetCache[resource];
}
