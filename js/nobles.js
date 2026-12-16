// The noble: one per village, living off its rents. Not a business: a noble sells nothing, never duplicates
// and can't go bankrupt. When money is short, the household simply goes without.

// part of every rent that goes to the king and leaves the village for good.
// This is the economy's money sink: whatever the noble spends goes straight back to the people selling,
// so without it prices keep climbing for as long as the mints work
const KINGS_SHARE = 0.5;

// what the household uses up every upkeep period, as far as it has it
const NOBLE_HOUSEHOLD = {'food': 40, 'meat': 30, 'clothes': 20, 'shoes': 8, 'armor': 2};

// share of its purse a noble is willing to spend in one trading round, so it buys steadily
// instead of clearing out the market whenever the rents come in
const NOBLE_SPENDING = 0.05;

// Men at arms are pops rich enough to own their own arms. They serve the noble instead of working, and buy their
// food, comforts and new gear out of the pay. If the noble can't pay or their gear runs out, they go back to work.
const SOLDIER_KIT = {'armor': 5, 'arrows': 20};    // a full set: what a pop must own to join, and tries to keep up
const SOLDIER_UPKEEP = {'armor': 1, 'arrows': 10}; // worn out and shot every upkeep period
const ARMING_SAVINGS = 2;      // a pop buys a kit once it has the money for this many
const SOLDIER_STATUS = 2;      // they expect to live this many times better than a typical working pop,
                               // or with a single employer their pay would sink to a peasant's
const PAY_IN_RESERVE = 10;     // take on another only with this many upkeep periods' pay for all of them in the purse

class Noble extends Firm {
	constructor() {
		super({'money': 60000}); // to live on until the rents come in
		this.sell = {};
		this.upkeepCost = {};
		this.produceCost = {};
		this.producedGoods = {};
		this.variance = 0;
		this.expandReady = {};
		this.expandCost = {};

		this.soldiers = []; // the pops serving as men at arms
	}
	tick() {
		this.ticks++;
		if(this.ticks % UPKEEP_PERIOD == 0) {
			this.runHousehold();
			let pay = this.soldierPay();
			this.payArmy(pay);
			this.sizeArmy(pay);
		}
	}
	runHousehold() {
		for(let resource in NOBLE_HOUSEHOLD)
			this.pay(resource, Math.min(NOBLE_HOUSEHOLD[resource], this.stock(resource) ) );
	}
	// what a man at arms is paid each upkeep period: the gear they wear out, plus the living they expect.
	// Never less than food, however little others earn
	soldierPay() {
		let earnings = this.workers().map(pop => pop.usualEarnings || 0).sort( (a, b)=> a-b);
		let typical = earnings[Math.floor(earnings.length/2)] || 0;
		let living = Math.max(SOLDIER_STATUS * typical, this.village.costOf({'food': 10}) );
		return roundMoney(living + this.village.costOf(SOLDIER_UPKEEP) );
	}
	workers() {
		return this.village.firms().filter(firm => firm.type()=='pop' && !firm.isSoldier && !firm.bankrupt);
	}
	payArmy(pay) {
		this.soldiers = this.soldiers.filter(soldier => !soldier.bankrupt);
		for(let soldier of this.soldiers.slice() ) {
			if(this.has('money', pay) && soldier.hasAll(SOLDIER_UPKEEP) ) {
				soldier.payAll(SOLDIER_UPKEEP);
				this.give(soldier, 'money', pay);
			}
			else
				this.dismiss(soldier);
		}
		this.inventory.money = roundMoney(this.inventory.money);
	}
	// one at a time, up or down, so armies grow and shrink gradually.
	// There is no limit but the noble's purse and how many pops can afford arms
	sizeArmy(pay) {
		let reserve = pay * PAY_IN_RESERVE;
		if(this.soldiers.length > 0 && !this.has('money', reserve * this.soldiers.length / 2) )
			this.dismiss(this.soldiers[this.soldiers.length-1]);

		let volunteers = this.workers().filter(pop => pop.hasAll(SOLDIER_KIT) );
		let canAfford = this.has('money', reserve * (this.soldiers.length+1) );
		if(canAfford && volunteers.length > 0)
			this.recruit(volunteers.reduce( (a, b)=> b.inventory.money > a.inventory.money ? b : a) );
	}
	recruit(pop) {
		pop.isSoldier = true;
		this.soldiers.push(pop);
	}
	dismiss(soldier) {
		soldier.isSoldier = false;
		this.soldiers = this.soldiers.filter(other => other!=soldier);
	}
	buy(purchaseCosts) {
		this.moneyToSave = this.inventory.money * (1 - NOBLE_SPENDING);
		let wanted = {};
		for(let resource in NOBLE_HOUSEHOLD)
			wanted[resource] = NOBLE_HOUSEHOLD[resource] * UPKEEP_PAYMENTS_HELD;
		buyResources(this, purchaseCosts, wanted);
	}
	// no prices to set and no expansion to plan
	adjust() {}
}
FIRM_CLASSES['noble'] = Noble;

// A capped firm (farms by land, mints by licence, hunters by game) can't invest its profits in more of its kind.
// What it would have spent on a new firm is rent instead: the king takes his share, the noble gets the rest.
function collectRent(firm) {
	let village = firm.village;
	if(!village.isAtCap(firm.type()) || !hasMoneyToInvest(firm) ) return;
	let rent = roundMoney(expansionCost(firm) );
	let kingsPart = roundMoney(rent * KINGS_SHARE);
	firm.inventory.money = roundMoney(firm.inventory.money - rent);
	village.noble.inventory.money = roundMoney(village.noble.inventory.money + rent - kingsPart);
	village.paidToKing = roundMoney(village.paidToKing + kingsPart);
	village.rentsCollected[firm.type()] = roundMoney((village.rentsCollected[firm.type()] || 0) + rent);
}
