// note: currently none of the upkeep costs are things that they sell
// note: expandReady must be > expandCost
// a new firm's starting cash comes from its parent, see startupMoney() in pricing.js.
// the money below is only for the firms that exist at the start
// A household. It eats bread or meat, whichever is cheaper, and sells its work; every other firm hires it.
// It decides like any firm: wages that buy plenty of food make it grow, and without food it dies out.
// Work doesn't keep (the author, 2026-12-20), so a household works only when hired: at each market it offers what it can do
// before the next one, and eats for the work it was hired for. The time nobody hired goes into its own strip of land, which
// grows some grain but never enough to live on (GARDEN).
class Pop extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'bread': 100, 'clothes': 10, 'shoes': 4});

		this.sell = {'labor': sellPrice, 'wheat': 0}; // and the grain from its strip, at the going price (toMarket)

		// eaten whether or not there is work
		this.upkeepCost = {'food': 10};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'food': 10};
		this.producedGoods = {'labor': 12};
		this.variance = 2;

		this.expandReady = {'food': 300};
		this.expandCost = {'food': 200};

		// laid in while it's no dearer than usual, about a season's eating, so a dear spring costs it less. See buyStore
		this.store = {'food': 400};
		this.storeCost = {}; // resource -> what its stock cost, on average

		// worn out every upkeep period. Going without isn't deadly, but the household works less
		this.comfortCost = COMFORTS;
		this.lacking = Object.keys(this.comfortCost); // what it went without this period

		this.isSoldier = false; // a man at arms, see nobles.js: paid by the noble, so it does no other work
		this.workshop = null;   // the workshop it's master of, see masters.js: it works there first
		this.masterSince = 0;   // upkeeps it had paid when it became that
		this.forShop = 0;       // the work it keeps back for the shop at this market
		this.earned = 0;        // from work since the last upkeep, less the food that work took, and from its grain
		this.able = 0;          // the work it offered at the last market
		this.chores = 0;        // the work of milling and baking what it ate, not yet done (HOME_WORK in needs.js)
		this.busy = 0;          // and what it does of it before the next market
		this.grain = 0;         // grown on its strip, not yet a whole bushel
		this.upkeepsPaid = 0;
		this.usualEarnings = null; // running average of that, null until the first upkeep
		this.familyPoints = 0;     // towards its next child, see FAMILY_POINTS
		this.fineryDue = {};       // what it lives in style on, once it's rich: good -> how much it has the money for and hasn't bought yet, see buyFinery in masters.js
		this.fineryBought = 0;     // since the last upkeep,
		this.fineryUsed = 0;       // and in the upkeep period before that. Its class's power counts it, see politics.js
		this.couldntFind = {};     // good or need -> the tick it last had the money for more of it, and there was none left to buy
	}
	doProduction() { // it works when hired, see below
		return false;
	}
	works() { // a man at arms is paid by the noble
		return !this.isSoldier;
	}
	// what it can do before the next market: a run a tick, as far as its food goes
	toMarket() {
		this.inventory.labor = this.able = this.forShop = 0;
		this.sell.wheat = this.village.priceOf('wheat');
		if(!this.works() ) {
			this.chores = 0;
			return;
		}
		let food = this.produceCost.food, spare = this.stock('food') - this.keptToEat();
		let all = TRADE_INTERVAL * expectedOutput(this, 'labor');
		this.busy = Math.min(this.chores, all); // milling and baking come first
		this.chores -= this.busy;
		let runs = Math.max(0, Math.min(TRADE_INTERVAL * (1 - this.busy / all), Math.floor(spare / food) ) );
		this.inventory.labor = this.able = Math.round(runs * expectedOutput(this, 'labor') );
		if(!this.workshop) return;
		this.forShop = workForShop(this);
		// the rest at the going wage: it isn't out for hire often enough to find its own. Not less than its food costs, or it wouldn't buy any to work on
		if(inGuild(this.workshop) ) this.sell.labor = Math.max(this.village.priceOf('labor'), costPrice(this, 'labor') );
	}
	// The food it won't work on: its next two meals. One that can't pay for those keeps only a meal that comes before the next market, and works on the rest to earn the others.
	// It used to keep what it had, and starve without work
	keptToEat() {
		if(this.inventory.money >= this.upkeepCost.food * UPKEEP_PAYMENTS_HELD * this.village.priceOf('food') ) return this.reserve('food');
		let due = this.upkeepInterval - this.ticks % UPKEEP_PERIOD;
		return (due > 0 ? due : due + UPKEEP_PERIOD) <= TRADE_INTERVAL ? this.upkeepCost.food : 0;
	}
	// it eats for the work it was hired for, or did in its own shop, and the time nobody hired goes into its strip
	fromMarket() {
		if(!this.works() ) return;
		let all = TRADE_INTERVAL * expectedOutput(this, 'labor'), unhired = this.inventory.labor, done = this.able - unhired;
		this.grain += growsOnStrip(this) * Math.max(0, all - this.busy - done) / all; // hired a little past its time, by rounding: none
		let whole = Math.floor(this.grain);
		this.get('wheat', whole);
		this.grain -= whole;
		let food = done * this.produceCost.food / expectedOutput(this, 'labor');
		this.pay('food', food);
		this.earned -= food * this.village.priceOf('food');
		this.inventory.labor = 0;
	}
	// what it eats as flour or wheat it has to mill and bake first
	pay(resource, amount) {
		let {flour, wheat} = this.inventory;
		super.pay(resource, amount);
		if(resource == 'food' && flour + wheat > 0)
			this.chores += (flour - this.inventory.flour) * NEEDS.food.flour * HOME_WORK.flour + (wheat - this.inventory.wheat) * NEEDS.food.wheat * HOME_WORK.wheat;
	}
	// the grain from its strip, unless that's the cheapest food there is: then it eats it itself. Never all of it on one day (the author, 2027-01-01: "Maybe a limit on how many
	// you can sell at once"), or it has none left when the bread it meant to buy is sold out
	forSale(resource) {
		if(resource == 'wheat') return this.village.eatsWheat ? 0 : Math.ceil(this.inventory.wheat * GRAIN_SOLD_A_DAY);
		return super.forSale(resource) - (resource == 'labor' ? this.forShop : 0);
	}
	adjust() {
		this.earned += (this.sold.labor || 0) * this.sell.labor + (this.sold.wheat || 0) * this.sell.wheat;
		super.adjust();
	}
	buy(purchaseCosts) {
		super.buy(purchaseCosts);
		if(this.isSoldier || this.wantsToArm() )
			buyResources(this, purchaseCosts, SOLDIER_KIT);
		if(this.wantsBook() )
			buyResources(this, purchaseCosts, {'books': 1});
		if(this.workshop && !this.isSoldier)
			buyFinery(this, purchaseCosts);
	}
	// Only after living well enough for a while (FAMILY_POINTS), and a master's family only once it's wealthy, see masters.js
	mayGrow() {
		return this.familyPoints >= FAMILY_POINTS && (!this.workshop || isWealthyMaster(this) );
	}
	// and a child of an artisan may open a workshop of its own. If not, or if it's a craftsman's, it may serve a noble
	expand() {
		let child = super.expand();
		if(child) this.familyPoints = 0; // as the child's are
		if(child && this.workshop && !(inGuild(this.workshop) && foundWorkshop(this, child) ) )
			sendToServe(this, child);
		return child;
	}
	// well off enough to own arms? Only the richer households are, so the better a village does, the more it has
	wantsToArm() {
		return this.inventory.money - this.rainyDay() >= ARMING_SAVINGS * this.village.costOf(SOLDIER_KIT);
	}
	wantsBook() {
		let price = this.village.priceOf('books'); // 0 where none has ever been sold: then it doesn't think of buying one
		return price > 0 && this.inventory.money - this.rainyDay() >= BOOK_SAVINGS * price;
	}
	// money kept for hard times, before luxuries, arms, books and new families. In food, so it means the same whatever money is worth
	rainyDay() {
		return RAINY_DAY_UPKEEPS * this.upkeepCost.food * this.village.priceOf('food');
	}
	productivity() {
		let bonus = (this.lacking.includes('treat') ? 0 : TREAT_BONUS) + (this.has('books', 1) ? BOOK_BONUS : 0);
		return this.lacking.reduce( (total, resource)=> total - lostWithout(this.village, resource), 1 + bonus);
	}
	payUpkeep() {
		super.payUpkeep();
		if(this.bankrupt) return;
		if(this.workshop && this.workshop.bankrupt)
			this.workshop = null;
		if(!this.isSoldier)
			this.usualEarnings = this.usualEarnings === null ? this.earned
				: this.usualEarnings + EARNINGS_MEMORY * (this.earned - this.usualEarnings);
		this.earned = 0;
		if(this.workshop && earnsTooLittle(this) )
			giveUpShop(this);
		// arms kept at home last for years; men at arms go through them much faster, see SOLDIER_UPKEEP
		this.upkeepsPaid++;
		if(!this.isSoldier)
			wearOut(this, 'armor', 1, ARMOR_LASTS);
		wearOut(this, 'books', 1, BOOK_LASTS);
		this.lacking = [];
		for(let resource in this.comfortCost) {
			if(!wearOut(this, resource, this.comfortCost[resource], COMFORT_LASTS) )
				this.lacking.push(resource);
		}
		this.fineryUsed = this.fineryBought;
		this.fineryBought = 0;
		this.familyPoints++; // it has eaten
		for(let good of FAMILY_GOODS)
			if(!this.lacking.includes(good) ) this.familyPoints++;
		this.comfortCost = comfortsIn(this.village); // for the next one
	}
}
// Goods that wear out (the author, 2026-12-21): a firm keeps some goods and uses `amount` of them up every `lasts` of its
// upkeep periods (counted by upkeepsPaid): a household's clothes, shoes and treats every period, its armor and books once a
// year. One rule for all of them, so a good that should last longer (a coat for four periods) is a change of one number,
// and capital, if it comes into the game (tools/capacity.js), can wear out the same way.
// Returns false when it was due and the firm didn't have enough, so it went without
function wearOut(firm, good, amount, lasts) {
	if(firm.upkeepsPaid % lasts != 0) return true; // not due this period
	if(!firm.has(good, amount) ) return false;
	firm.pay(good, amount);
	return true;
}
// what a household uses up every upkeep period, when it can
const COMFORTS = {'clothes': 5, 'shoes': 2, 'treat': 4};
// Families grow slowly (the author, 2026-12-29), while firms come and go as fast as the market does, so looking after a village's people
// matters for years. Every upkeep period a household gets a point for having eaten and one for each of FAMILY_GOODS it had. With this
// many it may have a child, if it can also afford one, and then both start again from 0. With clothes and shoes all the time that takes
// nearly two years, on food alone over five. See notes/slow-families.md
const FAMILY_POINTS = 120;
const FAMILY_GOODS = ['clothes', 'shoes'];
// share of its work a household doesn't get done for lack of each comfort
const WORK_LOST_WITHOUT = {'clothes': 0.2, 'shoes': 0.1};
// Upkeeps of food a household keeps the money for. More makes villages safer in hard times, but smaller, because families wait
// longer to grow. 50 protects against a lack of work, and a real lack of food still hurts (see todo2.txt)
const RAINY_DAY_UPKEEPS = 50;
const ARMOR_LASTS = 14; // upkeep periods (about a year) before one piece of a household's armor needs replacing
const COMFORT_LASTS = 1; // upkeep periods a household's clothes, shoes and treats (comfortCost) last: they're used up every period
const EARNINGS_MEMORY = 0.1; // how fast a household's idea of its usual earnings changes, per upkeep period
// A household's strip (the author, 2026-12-20): with all its time there, it would grow this much wheat for each food it eats, so it can't
// live on its strip alone and still has to work for wages. A bigger upkeep means a bigger strip.
const GARDEN = 2 / 3;
// what a strip grows between markets with all the household's time: it grows with the seasons, and a blight hits it too
function growsOnStrip(pop) {
	return GARDEN * pop.upkeepCost.food * TRADE_INTERVAL / UPKEEP_PERIOD * seasonal(pop, 'wheat') * luckOf(pop.village, 'wheat');
}
const GRAIN_SOLD_A_DAY = 0.5; // the most of its grain a household sells on a market day. At a quarter, Red Rock had a quarter fewer men at arms, see notes/famine.md
const BOOK_SAVINGS = 20;  // a household buys a book once it has the money for this many
const BOOK_LASTS = 14;    // upkeep periods (about a year) before it needs a new one
const BOOK_BONUS = 0.1;  // extra work a household gets done when it can keep accounts and read up on its trade
const TREAT_BONUS = 0.05; // extra work a household gets done with its treats (meat, ale and wool to spin, see needs.js)

// Sheep, fed on wheat: wool (shorn mostly in spring), skins and meat from the same flock
class Ranch extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 30, 'wheat': 100, 'tools': 10});

		this.sell = {'wool': sellPrice, 'skins': sellPrice, 'meat': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'wheat': 16, 'labor': 5}; // little enough feed that a ranch can last a while when one of its goods won't sell
		this.producedGoods = {'wool': 8, 'skins': 2, 'meat': 3};
		// feed laid in while grain is cheap, about ten lots' worth, so a dear spring doesn't starve the herd. See buyStore
		this.store = {'wheat': 160};
		this.storeCost = {};
		this.variance = 2;

		this.expandReady = {'wheat': 200, 'labor': 80, 'tools': 25, 'lumber': 30};
		this.expandCost = {'wheat': 100, 'labor': 45, 'tools': 12, 'lumber': 30};
	}
}

// Spins, weaves and sews: a lot of work for a little cloth
class Tailor extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 60, 'wool': 40, 'leather': 8, 'tools': 10});

		this.sell = {'clothes': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'wool': 10, 'leather': 2, 'labor': 15};
		this.producedGoods = {'clothes': 10};
		this.variance = 4;

		this.expandReady = {'wool': 80, 'leather': 16, 'labor': 150, 'tools': 25, 'lumber': 20};
		this.expandCost = {'wool': 40, 'leather': 8, 'labor': 80, 'tools': 12, 'lumber': 20};
	}
}

// Soaks skins with oak bark, hence the lumber
class Tanner extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 20, 'skins': 16, 'lumber': 10, 'tools': 10});

		this.sell = {'leather': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'skins': 4, 'lumber': 1, 'labor': 4};
		this.producedGoods = {'leather': 4};
		this.variance = 2;

		this.expandReady = {'skins': 32, 'labor': 60, 'tools': 25, 'lumber': 30};
		this.expandCost = {'skins': 16, 'labor': 35, 'tools': 12, 'lumber': 25};
	}
}

class Cobbler extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 40, 'leather': 12, 'tools': 10});

		this.sell = {'shoes': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'leather': 3, 'labor': 8};
		this.producedGoods = {'shoes': 3};
		this.variance = 1;

		this.expandReady = {'leather': 24, 'labor': 80, 'tools': 25, 'lumber': 20};
		this.expandCost = {'leather': 12, 'labor': 45, 'tools': 12, 'lumber': 20};
	}
}

// Game: a lot of work, no feed. Limited by FIRM_CAPS, or it would push out the ranches
class Hunter extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 40, 'arrows': 30, 'tools': 10});

		this.sell = {'meat': sellPrice, 'skins': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor': 3, 'arrows': 4};
		this.producedGoods = {'meat': 4, 'skins': 1};
		this.variance = 1;

		this.expandReady = {'labor': 80, 'arrows': 60, 'tools': 25, 'lumber': 15};
		this.expandCost = {'labor': 45, 'arrows': 30, 'tools': 12, 'lumber': 15};
	}
	productivity() {
		return huntingLuck(this.village); // worse, the longer ago its hunters came home, see parties.js
	}
}

// Ale from grain (the author, 2026-12-24). An artisan, see masters.js, so that what's spent on ale makes room for more of them (2026-12-30)
class Brewer extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 40, 'wheat': 80, 'tools': 10});

		this.sell = {'ale': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'wheat': 16, 'labor': 8};
		this.producedGoods = {'ale': 10};
		this.variance = 2;

		this.expandReady = {'wheat': 160, 'labor': 80, 'tools': 25, 'lumber': 15};
		this.expandCost = {'wheat': 80, 'labor': 45, 'tools': 12, 'lumber': 15};
	}
}

class Fletcher extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 20, 'lumber': 30, 'metal': 5});

		this.sell = {'arrows': sellPrice};

		this.upkeepCost = {'lumber': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'lumber': 4, 'metal': 1, 'labor': 4};
		this.producedGoods = {'arrows': 20};
		this.variance = 4;

		this.expandReady = {'lumber': 70, 'metal': 10, 'labor': 60};
		this.expandCost = {'lumber': 40, 'metal': 5, 'labor': 35};
	}
}

// Arms and armor, for men at arms and households rich enough to own a set. It takes a lot of metal, so it's dear,
// and cheapest where the mines are good. Tools are only upkeep, so a big army doesn't take the ones farms need
class Armorer extends Firm {
	constructor(sellPrice) {
		// plenty of tools: it has few customers, so it has to sit out long spells without any sales
		super({'money': 3750, 'labor': 50, 'metal': 240, 'leather': 8, 'tools': 50});

		this.sell = {'armor': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'metal': 60, 'leather': 2, 'labor': 45}; // steel tools save some of the work, and none of the metal
		this.producedGoods = {'armor': 1};
		this.variance = 1;

		this.expandReady = {'metal': 480, 'leather': 16, 'labor': 160, 'tools': 60, 'lumber': 20};
		this.expandCost = {'metal': 240, 'leather': 8, 'labor': 80, 'tools': 50, 'lumber': 20};
	}
}

// Scrapes skins into parchment, then copies and binds. The customers are nobles and households with money to spare
class Bookmaker extends Firm {
	constructor(sellPrice) {
		// plenty of tools, for the same reason as the armorer
		super({'money': 3750, 'labor': 60, 'skins': 12, 'tools': 50});

		this.sell = {'books': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'skins': 3, 'labor': 25};
		this.producedGoods = {'books': 1};
		this.variance = 1;

		this.expandReady = {'skins': 18, 'labor': 125, 'tools': 45, 'lumber': 20};
		this.expandCost = {'skins': 12, 'labor': 75, 'tools': 30, 'lumber': 20};
	}
}

class Mine extends Firm {
	constructor(sellPrice) {
		super({'money':5000, 'labor':180, 'tools':80}); // starting inventory

		this.sell = {'ore': sellPrice}; // resource sold and its price

		this.upkeepCost = {'tools': 3};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor': 30, 'tools': 5}; // what it takes for this to produce
		this.producedGoods = {'ore': 100}; // what this is producing
		this.variance = 15; // amount production will vary from the value set in producedGoods

		// resources necessary to expand
		this.expandReady = {'labor': 400, 'tools': 220, 'lumber': 70};

		// resources deducted from inventory upon expansion
		// note: this is less than expandReady so that firm doesn't go bankrupt upon expansion
		this.expandCost = {'labor': 220, 'tools': 90, 'lumber': 70};
	}
}

class Smith extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'metal': 90, 'lumber': 60, 'labor': 40});

		this.sell = {'tools': sellPrice};

		this.upkeepCost = {'fuel': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'metal': 15, 'labor': 5, 'fuel': 10};
		this.producedGoods = {'tools': 20};
		this.variance = 10;
		
		this.expandReady = {'metal': 200, 'lumber': 140, 'labor': 160};
		this.expandCost = {'metal': 110, 'lumber': 80, 'labor': 60};
	}
}

class Forester extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 80, 'tools': 40});

		this.sell = {'lumber': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor': 10, 'tools': 2};
		this.producedGoods = {'lumber': 30};
		this.variance = 5;

		this.expandReady = {'labor': 300, 'tools': 110};
		this.expandCost = {'labor': 100, 'tools': 50};
	}
}

class Farm extends Firm {
	constructor(sellPrice) {
		super({'money': 2500, 'labor': 40, 'tools': 10});

		this.sell = {'wheat': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor': 10, 'tools': 1};
		this.producedGoods = {'wheat': 30};
		this.variance = 10;
		// at harvest more hands bring in more: in summer, this much more labor for this much more wheat
		this.harvest = {season: SUMMER, cost: {'labor': 10}, goods: {'wheat': 40}};

		this.expandReady = {'labor': 80, 'tools': 25, 'lumber': 15};
		this.expandCost = {'labor': 45, 'tools': 12, 'lumber': 15};
	}
}

// A third more flour than before 2026-12-29 (the author: "maybe baking and milling should be buffed?"), to keep mills well ahead of baking
// at home. 4 wheat make 4 flour, and a baker makes 4 bread of it. See notes/home-baking.md
class Mill extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 120, 'wheat': 1200, 'tools': 15});
		
		this.sell = {'flour': sellPrice};

		this.upkeepCost = {'tools': 4};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'wheat': 400, 'labor': 20};
		this.producedGoods = {'flour': 400};
		this.variance = 66;

		this.expandReady = {'labor': 200, 'wheat': 2400, 'tools': 50, 'lumber': 30};
		this.expandCost = {'wheat': 1200, 'labor': 120, 'tools': 25, 'lumber': 30};
	}
}

class Baker extends Firm {
	constructor(sellPrice) {
		super({'money': 5000, 'labor': 60, 'flour': 600, 'tools': 10, 'lumber': 30});

		this.sell = {'bread': sellPrice};

		this.upkeepCost = {'tools': 1, 'fuel': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'flour': 100, 'labor': 10, 'fuel': 2};
		this.producedGoods = {'bread': 100};
		this.variance = 20;

		this.expandReady = {'flour': 1200, 'labor': 100, 'tools': 70, 'lumber': 100};
		this.expandCost = {'flour': 600, 'labor': 80, 'tools': 30, 'lumber': 50};
	}
}

class Refinery extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 60, 'ore': 240, 'tools': 10, 'lumber': 40});

		this.sell = {'metal': sellPrice};

		this.upkeepCost = {'tools': 1, 'fuel': 2};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);
		
		this.produceCost = {'labor': 30, 'ore': 40, 'fuel': 5}; // a lot of work
		this.producedGoods = {'metal': 30};
		this.variance = 5;

		this.expandReady = {'labor': 140, 'ore': 480, 'tools': 50, 'lumber': 70};
		this.expandCost = {'labor': 80, 'ore': 240, 'tools': 30, 'lumber': 50};
	}
}

// Burns wood into charcoal (the author, 2026-12-30: "colliers are charcoalers. I thought they were burning wood to make coal, and just red rock
// was mining it"). A lot's 45 lumber comes out as coal worth about 65 as fuel (NEEDS in needs.js), but with the work it hardly ever pays only to keep
// warm: it's for steel, and for refineries' coal furnaces. Not limited by land: what limits it is lumber
class Collier extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 60, 'tools': 10, 'lumber': 120});

		this.sell = {'coal': sellPrice};

		this.upkeepCost = {'tools': 1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'lumber': 45, 'labor': 10};
		this.producedGoods = {'coal': 30};
		this.variance = 5;

		this.expandReady = {'labor': 100, 'tools': 25, 'lumber': 150};
		this.expandCost = {'labor': 50, 'tools': 12, 'lumber': 80};
	}
}

// Digs the same coal out of the ground, where there is any: only in Red Rock (caps in villages.js), and its mine is a very good one
class CoalMine extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 60, 'tools': 20, 'lumber': 10});

		this.sell = {'coal': sellPrice};

		this.upkeepCost = {'lumber': 2, 'tools': 1}; // the lumber props up the tunnels
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor': 20, 'tools': 2};
		this.producedGoods = {'coal': 30};
		this.variance = 5;

		this.expandReady = {'labor': 200, 'tools': 60, 'lumber': 40};
		this.expandCost = {'labor': 100, 'tools': 30, 'lumber': 40};
	}
}

// Makes ordinary tools into steel ones (the author, 2026-12-30: "turning tools, coal, and leather into steel tools"). An artisan, see masters.js
// Steel is what a town of well off artisans can afford (the author, 2026-12-31: steelsmiths "should probably not require a lot of labor, but require a lot of
// artisan and craftsman goods"): a piece takes little, but the mill it's made in burns a lot of ore and coal to stay open, however little it makes. So it only lives
// where many shops buy steel, and a piece gets cheaper the more of them there are. "The crafts themselves should also be needed- if in smaller numbers": so each piece
// takes two clothes. In the piece and not in the mill's upkeep, or one short of a few clothes has to close. No more than that, and plenty of ore: clothes are
// cheapest in Crestwood, and no town should get far ahead without a merchant bringing in what it's short of. See notes/steel-mills.md
class Steelsmith extends Firm {
	constructor(sellPrice) {
		super({'money': 3750, 'labor': 20, 'tools': 36, 'leather': 18, 'lumber': 10, 'coal': 268, 'ore': 300}); // and its first upkeep

		this.sell = {'steel': sellPrice};

		this.upkeepCost = {'lumber': 1, 'coal': 125, 'ore': 150}; // the mill. It doubles over the first three years, see UPKEEP_RISE
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'tools': 2, 'coal': 1, 'leather': 1, 'labor': 2, 'clothes': 2};
		this.producedGoods = {'steel': 1};
		this.variance = 0;

		this.expandReady = {'tools': 60, 'coal': 36, 'leather': 30, 'labor': 60, 'lumber': 20};
		this.expandCost = {'tools': 36, 'coal': 18, 'leather': 18, 'labor': 40, 'lumber': 20};
	}
}

// ---- steel tools (the author, 2026-12-30: "I want industrialization to really mean something") ----
// A set of steel tools is a big purchase for an artisan's shop, bought from the family's savings (wantsSteel in masters.js). With one, the same work makes
// two fifths more goods: 29% less work in each, and 4% less material. So it pays most where work is dear. It wears with time and not with work, and
// the family replaces worn pieces as they go, or every shop would buy at once and a steelsmith would sell nothing for two years. No shop needs one to
// open or to work.
const STEEL_SHOPS = {armorer: 1, tailor: 1, cobbler: 1, bookmaker: 1};
const STEEL_MORE = 0.4;   // more goods in a lot
const STEEL_USES = 0.35;  // and more material
const STEEL_SET = 20;     // pieces in a set
const STEEL_LASTS = 43;   // upkeep periods, about two years
const STEEL_PAYS = 1.25;  // a family buys one when it would bring in this many times its price before it's worn out

// before a market day: has it a set? It works until the last piece is worn out
function takeUpSteel(firm) {
	if(!firm.plainCost) {
		firm.plainCost = firm.produceCost;
		firm.plainGoods = firm.producedGoods;
		firm.steelCost = Object.assign({}, firm.plainCost);
		for(let good in firm.steelCost)
			if(good != 'labor') firm.steelCost[good] = Math.round(firm.plainCost[good] * (1 + STEEL_USES) );
		firm.steelGoods = {};
		for(let good in firm.plainGoods)
			firm.steelGoods[good] = firm.plainGoods[good] + STEEL_MORE * (firm.plainGoods[good] + firm.variance/2);
	}
	firm.hasSteel = firm.inventory.steel >= (firm.hasSteel ? 1 : STEEL_SET);
	firm.produceCost = firm.hasSteel ? firm.steelCost : firm.plainCost;
	firm.producedGoods = firm.hasSteel ? firm.steelGoods : firm.plainGoods;
}
// every upkeep period
function wearSteel(firm) {
	firm.steelWorn += STEEL_SET / STEEL_LASTS;
	let pieces = Math.min(firm.inventory.steel, Math.floor(firm.steelWorn) );
	firm.inventory.steel -= pieces;
	firm.steelWorn -= pieces;
}

// ---- coal furnaces (the author, 2026-12-30: "Should we have refineries also have coal for an advantage in productivity over wood?") ----
// A refinery can burn this much coal instead of its usual fuel, and then gets this much more out of the same ore and work. It takes whichever
// pays, every market day, like a farm with its harvest. Any town can: it only takes the coal. Measured, see notes/steel-tools.md
const COAL_FURNACES = {'refinery': {coal: 10, more: {'metal': 6}}};
// after takeUpSteel, which says what else a lot takes
function chooseFurnace(firm) {
	if(!firm.plainCost) firm.plainCost = firm.produceCost;
	firm.produceCost = firm.plainCost;
	let {village, plainCost} = firm, {coal, more} = COAL_FURNACES[firm.type()], furnace = {coal: coal * firm.batchSize, more: timesOver(more, firm.batchSize)}, price = village.priceOf('coal'), worth = 0;
	for(let good in furnace.more)
		worth += furnace.more[good] * village.priceOf(good);
	let isSold = village.count('collier') + village.count('coalmine') > 0 || (village.ledger.coal && village.ledger.coal.offered > 0) || firm.stock('coal') > furnace.coal;
	firm.burnsCoal = isSold && price > 0 && worth > furnace.coal * price - plainCost.fuel * village.priceOf('fuel');
	if(!firm.plainGoods) {
		firm.plainGoods = firm.producedGoods;
		firm.furnaceGoods = Object.assign({}, firm.plainGoods);
		for(let good in furnace.more) firm.furnaceGoods[good] += furnace.more[good];
	}
	firm.producedGoods = firm.burnsCoal ? firm.furnaceGoods : firm.plainGoods;
	if(!firm.burnsCoal) return;
	let {fuel, ...rest} = firm.produceCost;
	firm.produceCost = Object.assign(rest, {'coal': furnace.coal});
}

// The mint class actually isn't special. It will just not sell anything
// I imagine this working as each coin being individually molded metal like a piece of art, with
// very fine artwork making it valuable. Therefore, it will require metal and a lot of labor
// How much money a run makes sets the prices in the long run: mints work until the labor and metal for a run cost about that much.
// To change what money is worth, change this and the money at the start (at the top of this file, nobles.js, and STARTING_PRICES in
// main.js) by about as much, so firms' savings keep their worth. See notes/money-supply.md (the author, 2026-12-26)
class Mint extends Firm {
	constructor(sellPrice) {
		super({'money': 5000, 'labor': 120, 'tools': 10, 'metal': 120, 'lumber': 10,});

		this.sell = {'money': 1}; // sells 1 money for 1 money... might want to change later...

		this.upkeepCost = {'lumber': 1, 'tools':1};
		this.upkeepInterval = random(0, UPKEEP_PERIOD-1);

		this.produceCost = {'labor':20, 'metal': 20};
		this.producedGoods = {'money': 650};
		this.variance = 65;

		this.expandReady = {'labor': 260, 'tools': 35, 'metal': 220, 'lumber': 50};
		this.expandCost = {'labor': 140, 'tools': 20, 'metal': 120, 'lumber': 30};
	}
}

// ---- bigger shops ----
// A craftsman's shop is this many times its trade's recipe, so there are fewer of them, and most of the work is done by hired hands (the author, 2026-12-30).
// The player's own firms keep the plain recipe (RECIPES)
const CRAFT_SIZE = 2;
const timesOver = (amounts, times)=> Object.fromEntries(Object.entries(amounts).map( ([good, amount])=> [good, amount * times]) );
function makeBigger(firm, size) {
	firm.batchSize = size;
	for(let list of ['inventory', 'upkeepCost', 'produceCost', 'producedGoods', 'expandReady', 'expandCost'])
		firm[list] = timesOver(firm[list], size);
	firm.variance *= size;
}

const FIRM_CLASSES = {
	'mine': Mine, 'smith': Smith, 'forester': Forester, 'farm': Farm, 'mill': Mill, 'baker': Baker,
	'refinery': Refinery, 'mint': Mint, 'ranch': Ranch, 'tailor': Tailor, 'tanner': Tanner, 'cobbler': Cobbler,
	'hunter': Hunter, 'fletcher': Fletcher, 'brewer': Brewer, 'armorer': Armorer, 'bookmaker': Bookmaker,
	'collier': Collier, 'coalmine': CoalMine, 'steelsmith': Steelsmith, 'pop': Pop
};
