// The bank in Riverside (the author, 2026-12-26): it lends the player some money, and charges interest until it's paid back.
// It's one of the people to visit (people.js), from the first letter on. Before that a loan could pay for the first letter at once.
// Its words are in story/people.txt, under '# The bank'. No DOM in here; messages-ui.js shows a visit, and map-ui.js the loan in the top bar.
//
// One loan at a time. It can be paid back in part or all at once, on any visit, and once it's cleared the player can borrow again.
// The interest follows what trading earns (the author: "how much we think trips make"): each season a share of a good trip, as the letters
// count one (goodTrip in letters.js). It's only on the loan, never on interest, and it stops once they owe double, so nobody is trapped.
// Nothing is taken from someone who doesn't pay: they just can't borrow more.
// Not to be mixed up with player.loans, which is Jones's farm (lendOffer in people.js)

const BANK_LOAN = 72 * SILVER;
const INTEREST_TRIPS = 1 / 16;        // each season's interest, in good trips
const INTEREST_STEP = 2 * SILVER;     // the most that changes from one season to the next. Opening new goods can double a good trip at once
const MOST_OWED = 2;                  // times the loan: the interest stops there
const BANK_PARTS = [12 * SILVER, 1 / 2]; // what the player can pay at a time, besides all of it: this much, or this share of what they owe

// what a loan costs this season. It's set on the first day of each season, and holds until the next
function bankInterest(player) {
	let season = Math.floor(ticks / SEASON_LENGTH), last = player.interest;
	if(last && last.season == season) return last.amount;
	let amount = Math.max(1, Math.round(INTEREST_TRIPS * goodTrip(player) / SILVER) ) * SILVER;
	if(last) amount = Math.min(last.amount + INTEREST_STEP, Math.max(last.amount - INTEREST_STEP, amount) );
	player.interest = {season, amount};
	return amount;
}

// every tick, from when the bank is open: a loan grows by that tick's part of the season's interest
function tickBank(player) {
	if(!isOpen(player, 'people', 'The bank') ) return;
	let interest = bankInterest(player), {debt} = player;
	if(debt) debt.owed = Math.min(debt.loan * MOST_OWED, debt.owed + interest / SEASON_LENGTH);
}

// The money is the village's noble houses': they lend it, and get it back with the interest. So a loan adds no money to the valley.
// {loan, interest, most}, or null when there's nothing to offer: while they owe some, or when the houses can't spare it
function bankOffer(player) {
	let {nobles} = player.village, purses = nobles.reduce( (sum, noble)=> sum + noble.inventory.money, 0);
	if(player.debt || purses < 2 * BANK_LOAN) return null;
	return {loan: BANK_LOAN, interest: bankInterest(player), most: BANK_LOAN * MOST_OWED};
}

function borrow(player) {
	let offer = bankOffer(player), {nobles} = player.village;
	if(!offer) return false;
	let purses = nobles.reduce( (sum, noble)=> sum + noble.inventory.money, 0);
	for(let noble of nobles) noble.inventory.money = roundMoney(noble.inventory.money * (1 - offer.loan / purses) );
	player.inventory.money = roundMoney(player.inventory.money + offer.loan);
	player.debt = {to: 'The bank', loan: offer.loan, owed: offer.loan, since: ticks}; // to: who it's owed to, for when it could be someone else
	return true;
}

// Pays back this much, or what's owed or what they have if that's less. Returns what was paid
function payTheBank(player, amount=Infinity) {
	let {debt, village} = player;
	if(!debt) return 0;
	let paid = Math.max(0, Math.min(amount, debt.owed, player.inventory.money) );
	let to = village.nobles.length ? village.nobles : village.firms();
	player.inventory.money = roundMoney(player.inventory.money - paid);
	for(let firm of to) firm.inventory.money = roundMoney(firm.inventory.money + paid / to.length);
	debt.owed -= paid;
	if(debt.owed < 1 / COPPER_IN) player.debt = null; // less than a copper
	return paid;
}

// what they could pay on a visit: [{amount, all}], the smallest first. The last is all of it
function bankPayments(player) {
	let {owed} = player.debt;
	let parts = BANK_PARTS.map(part => part <= 1 ? Math.round(owed * part / SILVER) * SILVER : part).filter(amount => amount < owed);
	return [...new Set(parts)].sort( (a, b)=> a - b).map(amount => ({amount}) ).concat({amount: owed, all: true});
}

// what they say on a visit. words: from '## bank' in story/people.txt
function bankSays(player, words) {
	let {debt} = player, offer = bankOffer(player);
	let line = debt ? debt.owed < debt.loan * MOST_OWED ? words.owing : words.full : offer ? words.offer : words.empty;
	let amounts = Object.assign({loan: BANK_LOAN, most: BANK_LOAN * MOST_OWED, interest: bankInterest(player)}, debt);
	for(let key of ['loan', 'most', 'interest', 'owed']) line = line.replace('{' + key + '}', inSilver(amounts[key] || 0) );
	return line;
}
const inSilver = (amount)=> { let silver = Math.max(1, Math.round(amount / SILVER) ), inGold = GOLD / SILVER, gold = Math.floor(silver / inGold); // the words of a visit can't hold the little coins
	return [gold && gold + ' gold', (silver % inGold || !gold) && silver % inGold + ' silver'].filter(part => part).join(' '); };
