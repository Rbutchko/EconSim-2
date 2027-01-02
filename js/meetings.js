// Players meeting: two in the same place, and a deal when one of them carries what the other is after. Only the rules. The page doesn't load this yet,
// since there's nobody else there, and nothing shows it: npm run meetings tries it with simulated players.
//
// A meeting doesn't stop a cart. An offer on the road does, like any choice there, or two carts going opposite ways would be gone before anyone could answer. But only
// for STAND_STILL ticks, and a player can set off again before that, so nobody is held up for long by one who's away. An offer takes nothing from either of them until
// both have said yes, each in their own time.
// An offer is one record (see happenings.js) that they both have: {name: 'deal', people: [the one who sells, the one who buys], good, amount, price, ended, done}.
// It gives away only that, never anyone's money or plans. ended: the tick it was over, and done: whether the goods changed hands

const DEAL_PAYS = 0.9;              // of what the good usually goes for where it's wanted, so there's something in it for both. Claude's numbers, 2027-01-01
const STAND_STILL = 15;            // ticks the carts wait at most for an answer, a third of a usual trip
const LOOK_EVERY = TRADE_INTERVAL;  // while two stay together, they look again what they could do for each other this often
const ASK_AGAIN = SEASON_LENGTH;    // after a no, the same good isn't offered between these two again for this long

// ---- where ----
// Two are together in the same hexagon, in a village or on the road. They've also met when each went into the hexagon the other came from, since
// carts going opposite ways can change places without ever being in the same one
let lastHexes = new Map(); // player -> the hexagon they were in a tick ago
let togetherSince = new Map(); // 'who,who' -> the tick they met, for those still together
const areTogether = (one, other)=> sameHex(one.hexagon, other.hexagon);
// stopped for each other, a hexagon apart after changing places
const standTogether = (one, other)=> [one, other].every(player => ticks < player.standsUntil) && hexesAround(one.hexagon).some(hexagon => sameHex(hexagon, other.hexagon) );
function passedBy(one, other) {
	let [oneWas, otherWas] = [lastHexes.get(one), lastHexes.get(other)];
	return !!oneWas && !!otherWas && !areTogether(one, other) && sameHex(one.hexagon, otherWas) && sameHex(other.hexagon, oneWas);
}
// every tick, once everybody has moved. Returns who met now: [[player, player]]
function lookForMeetings() {
	let met = [];
	travelers.forEach( (one, i)=> travelers.slice(0, i).forEach( (other, j)=> {
		let pair = j + ',' + i, together = areTogether(other, one), since = togetherSince.get(pair);
		if(!together) togetherSince.delete(pair);
		else if(since === undefined) togetherSince.set(pair, ticks);
		let isNew = together ? since === undefined : passedBy(other, one);
		if(isNew) {
			met.push([other, one]);
			if(mayMeetAgain(other, one) ) rememberBoth('met', [other, one]);
		}
		if(isNew || (together && (ticks - since) % LOOK_EVERY == 0) ) lookForDeals(other, one, isNew);
	}) );
	for(let player of travelers) lastHexes.set(player, player.hexagon);
	return met;
}
const isBetween = (record, players)=> record.people.length == players.length && players.every(player => myPart(player, record) );
// not written down more than once a season, for two who keep running into each other
const mayMeetAgain = (one, other)=> !one.happened.some(record => record.name == 'met' && isBetween(record, [one, other]) && ticks - record.tick < SEASON_LENGTH);
function rememberBoth(name, players, more={}) {
	let record = Object.assign(newRecord(name, players), more);
	for(let player of players) player.happened.push(record);
	return record;
}

// ---- what they could do for each other ----
const spareOf = (player, good)=> Math.floor( (player.inventory[good] || 0) - (player.orders[good] && player.orders[good].side == 'sell' ? player.orders[good].amount : 0) ); // not what's for sale on the market
// what the seller carries that the buyer still needs for a goal of theirs (goalsOf in letters.js), and has the room and the money for: {good, amount, price}, or null
function matchOf(seller, buyer) {
	for(let {side, good, amount, place, from} of goalsOf(buyer) ) {
		if(side != 'sell' || !good || !amount || !seller.cargo[good]) continue;
		let origin = seller.cargo[good].from.name;
		if(origin == place || (from && origin != from) ) continue; // it wouldn't count
		let wanted = Math.min(amount - Math.floor(buyer.inventory[good] || 0), spareOf(seller, good), buyer.roomFor(good, buyer.allCarts() ) );
		let market = [villages.find(({name})=> name == place), buyer.destination, buyer.village].find(village => villages.includes(village) && village.name != from), report = market && priceReport(market, good);
		if(wanted < 1 || !report || report.stale) continue;
		let price = roundMoney(Math.max(report.usual * DEAL_PAYS, MIN_PRICE) );
		if(buyer.inventory.money >= roundMoney(wanted * price) ) return {good, amount: wanted, price}; // all of it or nothing: a smaller amount would tell how much money they have
	}
	return null;
}
const dealsOf = (player)=> player.happened.filter(({name})=> name == 'deal');
const openDeals = (player)=> dealsOf(player).filter(({ended})=> ended === undefined);
function lookForDeals(one, other, isNew) {
	for(let [seller, buyer] of [[one, other], [other, one]]) {
		let between = dealsOf(seller).filter(deal => isBetween(deal, [seller, buyer]) && travelers[deal.people[0].who] == seller);
		let open = between.find(({ended})=> ended === undefined);
		if(open && open.people.every(({answer})=> answer == 'yes') ) closeDeal(open); // they agreed while they were apart
		else if(open && isNew && !open.people.some(({answer})=> answer) ) endOffer(open); // from an earlier meeting, and nobody has said anything to it: a fresh one takes its place, if there's still something in it
		if(open && open.ended === undefined) continue;
		let match = matchOf(seller, buyer);
		if(match && !between.some(({good, people, ended})=> good == match.good && people.some(({answer})=> answer == 'no') && ticks - ended < ASK_AGAIN) ) {
			rememberBoth('deal', [seller, buyer], match);
			for(let player of [seller, buyer]) if(player.destination) player.standsUntil = ticks + 1 + STAND_STILL;
		}
	}
}

// ---- their answers ----
// could this one keep their side of it now?
function canKeep(player, {people, good, amount, price}) {
	return travelers[people[0].who] == player ? spareOf(player, good) >= amount
		: player.inventory.money >= roundMoney(amount * price) && player.roomFor(good, player.allCarts() ) >= amount;
}
// 'yes' or 'no', at any time, and a yes can be taken back until the other has agreed too and they're together. Returns whether it was possible
function answerDeal(player, deal, answer) {
	let mine = myPart(player, deal);
	if(!mine || deal.ended !== undefined || !['yes', 'no'].includes(answer) || (answer == 'yes' && !canKeep(player, deal) ) ) return false;
	mine.answer = answer;
	if(answer == 'no') endOffer(deal);
	else if(deal.people.every(({answer})=> answer == 'yes') ) closeDeal(deal);
	return true;
}
function endOffer(deal) {
	deal.ended = ticks;
	for(let {who} of deal.people)
		if(!openDeals(travelers[who]).length) travelers[who].standsUntil = 0; // on the road again
}
// both have agreed. The goods change hands once they're together, and only if both can still keep their side then
function closeDeal(deal) {
	let [seller, buyer] = deal.people.map(({who})=> travelers[who]), {good, amount, price} = deal;
	if(!areTogether(seller, buyer) && !standTogether(seller, buyer) ) return;
	endOffer(deal);
	deal.done = canKeep(seller, deal) && canKeep(buyer, deal);
	if(!deal.done) return;
	let {from} = seller.cargo[good], money = roundMoney(amount * price), {destination} = seller;
	handOver(seller, good, amount, money, seller.village || (villages.includes(destination) ? destination : from), 'to another player');
	buyer.inventory.money = roundMoney(buyer.inventory.money - money);
	buyer.inventory[good] = (buyer.inventory[good] || 0) + amount;
	loadCargo(buyer, good, amount, money);
	let heard = buyer.destination && buyer.news[buyer.destination.name];
	Object.assign(buyer.cargo[good], {from}, buyer.destination && {hopedFor: heard && heard.prices[good], heardAt: heard ? heard.tick : ticks}); // it still comes from where it was made
	for(let player of [seller, buyer]) player.settleCarts();
}
