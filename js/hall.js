// The merchant hall in Riverside (the author's idea, 2026-12-21; see THE THINKING PUZZLE in todo2.txt). People come to it with
// a plan for the market a season ahead, and the player decides whether to put money into it. The first two are meant to win
// most years: they teach how prices move with the seasons, and gently show what a short and a loan are. Bad bets come later.
// No DOM in here, so it also runs in Node; the page is in hall-ui.js. Its words are in story/hall.txt.
//
// Time doesn't stop while the player thinks (the world will be shared one day), so each offer has a window: it can be heard
// from `opens` until the trade starts (`starts`), about three seasons (the author, 2026-12-22: one was too short to read and
// decide), and the player can ask the person to wait while they look at the charts. It's first heard at least a season before
// that, so nobody turns up at the last moment (TIME_TO_DECIDE).
// If the window closes while they were still thinking, the person says so on the next visit, and comes back the next year.
// Only an offer that shows its time running from the first moment can run out like that (hasDeadline). Anything else the
// player has seen waits until they answer it, however long that takes (the author, 2026-12-22)
//
// The deals are real trades with the trades of Riverside, at the market price, the way the people sell their supplies
// (buySupplies in people.js): the money comes out of the player's purse at once, and what it brings waits at the hall
// until they come to collect it.

const HALL_VILLAGE = 'Riverside';
const THIRD = SEASON_LENGTH / 3;  // early, mid or late in a season
// a time of year, in ticks from the start of the year: season WINTER to FALL, third 0 early, 1 mid, 2 late
const yearTick = (season, third)=> (season - 1) * SEASON_LENGTH + third * THIRD;

// The hall itself, as the Village tab shows it. Its words (text, nobody, results) are in story/hall.txt, under # hall
const HALL = {name: 'The merchant hall', village: HALL_VILLAGE, trade: 'hall', hall: true};
// the buttons' words, under # buttons in story/hall.txt
const HALL_BUTTONS = {};
// the hall's other short lines (the card, results, notes, why the price moved), under # lines in story/hall.txt.
// {name} and the rest are filled in; tools/story.js checks every one has its words
const HALL_LINE_KEYS = ['cardresult', 'cardwaiting', 'cardunsettled', 'cardnone', 'underwayloan', 'underwaydeal', 'countdown',
	'got', 'found', 'repaid', 'gain', 'loss', 'moved', 'cheaper', 'dearer', 'otherway', 'notefound', 'noteword', 'notedue', 'noteover'];
const HALL_LINES = {};
const hallLine = (key, values={})=> fillHall(HALL_LINES[key] || '', values);

// Who comes to the hall, and with what. Their words are in story/hall.txt, under their name.
//   name, trade: who they are, and their picture
//   kind: 'short' sells `amount` of the good now and buys it back later, so it pays when the price falls.
//         'loan' lends them the money to buy the good now and sell it later; they pay it back with a share on top.
//         'con' takes the money, and nothing comes of it (for now: the author means to meet them again later, see todo2.txt)
//         'event' isn't an offer but something that happens at the hall, with choices of its own (the raven's nest)
//         'debt' is lent for `due` ticks. When it's due it shows as a result to check on; it's only paid back once `paysWhen`
//         holds, and until then they put the player off
//   good, amount: what the deal is in. The money it takes is `amount` of the good at Riverside's usual price
//   ofMoney: instead, it takes this share of the player's money when they hear it, so it can never ruin them (the author)
//   share: for a loan, what they pay on top of it
//   opens, starts, ends: times of year. Heard from opens until starts; the trade starts at starts and ends at ends.
//         With a deadline, it can only be heard for the first time until TIME_TO_DECIDE before starts.
//         Without them, the offer can be heard any time, with no hurry. An 'event' only turns up from opens until starts:
//         once the player has seen it, it waits for them
// Someone the player has heard and not answered comes before everyone, and alone (waitingAsks). Otherwise, who comes first,
// in three tiers (the author, 2026-12-22):
//   window: the top of the hall for as long as its window lasts, ahead of everyone (the steward's loan)
//   (none): the top of the hall otherwise, in this list's order: Jones and the miller, and story beats to come
//   random: a random encounter, once nobody above is waiting. Which one comes is picked at random, and kept until it's
//           answered or gone, so the hall doesn't change its mind between two looks
//   needs: only when this holds (the ravens by the door wait for the Character tab)
//   atOnce: they need a yes or no there and then: no asking them to wait. With no money, the player can only say no
//   after: heard only once the letter quest with this name is done. closes: once this holds, it's gone for good if the
//         player hasn't heard it
const HALL_ASKS = [
	{id: 'jones', name: 'Jones', trade: 'farm', kind: 'short', good: 'wheat', amount: 20,
		opens: yearTick(SUMMER, 0), starts: yearTick(SPRING, 0), ends: yearTick(SUMMER, 1) + 5}, // wheat is dearest in early spring and cheapest in mid summer
	{id: 'miller', name: 'The miller', trade: 'mill', kind: 'loan', good: 'metal', amount: 10, share: 0.2,
		opens: yearTick(SPRING, 2) + 5, starts: yearTick(WINTER, 2) + 5, ends: yearTick(SUMMER, 0) + 5},   // metal is cheapest in late winter and dearest in early summer
	{id: 'merick', name: 'Merick', trade: 'mint', kind: 'con', ofMoney: 0.25, random: true}, // the sorcerer (the author, 2026-12-22)
	// the steward of Riverside (the author, 2026-12-22): at the top of the hall from when he has his metal until the trouble
	// on the Red Rock road (the cut pin, 'wheel' in road.js), and only for a player who comes to the hall then. He pays back
	// only once the player has come back from that trouble: what Jones calls strange (people.js) needs the same moments.
	// He needs the money now, so it's yes or no with what the player has on them; with nothing, it has to be no
	{id: 'steward', name: 'The steward', trade: 'noble', kind: 'debt', good: 'money', ofMoney: 0.5, window: true, atOnce: true, after: 'metal', due: YEAR_LENGTH,
		closes: (player)=> (player.momentsSeen || []).includes('wheel'),
		paysWhen: (player)=> AFTER_WHEEL.some(moment => (player.momentsSeen || []).includes(moment) )},
	// a raven's nest in the hall's little steeple (the author, 2026-12-22). It only turns up in spring, and then waits.
	// Reaching for the glint brings a little money now (small, in wheat at Riverside's usual price), and the raven leaves.
	// Letting it be, the coins under the nest are found at the next start of fall (found, the same way), a year later if need be (the author)
	{id: 'raven', name: 'The raven\'s nest', trade: 'noble', kind: 'event', good: 'money', random: true, small: 10, found: 50,
		opens: yearTick(SPRING, 0), starts: yearTick(SUMMER, 0), foundAt: yearTick(FALL, 0)},
	// a gang of ravens by the hall's door (the author, 2026-12-22), once the player can have bread on them (the Character tab).
	// Giving them a loaf makes the player a patron of the ravens of Riverside, for the story to use later (hall.badges)
	{id: 'ravens', name: 'The ravens by the door', trade: 'noble', kind: 'gift', good: 'bread', random: true,
		badge: 'Patron of the ravens of Riverside', needs: (player)=> isOpen(player, 'tabs', 'character')},
	// A dispute: two people arguing at the hall, and time for one question (the author, 2026-12-22). steps: what each step
	// leads to, the questions first: a step with nothing after it settles the dispute, with what it does under does
	// (letter: the letter of introduction; handOver: ore from the cart; sued, reward: a trip's worth, see tripWorth).
	// Asking a question is final: coming back to the hall returns to where the player stopped.
	// The ore: a woman makes a scene at a shopkeeper's stall over poor ore. Buyer beware, or handing over ore from the cart
	// (handOver: a load of it, a full cart, this far under Riverside's usual price, the proceeds to the player), wins the shopkeeper's
	// thanks: a letter of introduction to the miners of Red Rock (letterName; its words under ## letter), who give ore for
	// it once there's room for all of it in the cart (gift). Saying he has to make ends meet gets the player named in her lawsuit
	{id: 'ore', name: 'The ore dispute', trade: 'mine', kind: 'dispute', random: true,
		questions: ['promised', 'want', 'supply', 'why'],
		steps: {promised: ['beware', 'pay'], want: ['handover', 'notmine'], supply: ['endsmeet'], why: ['endsmeet']},
		does: {beware: {letter: true}, handover: {handOver: true, letter: true}, endsmeet: {charge: {trips: 1, share: 0.1} } }, // a trip's worth, or a tenth if they have less (the author)
		handOver: {load: 200, off: 0.25}, // a load is a full cart (the author): CART_SIZE in player.js, and ore weighs 1
		letterName: 'Letter of introduction to the miners of Red Rock', gift: {good: 'ore', amount: 200, from: 'The mine lodge'}, buttons: {} }, // buttons: from story/hall.txt
	// the wine: a woman says a wine merchant's foreign vintage is undrinkable. Asking how he knows it's good, then whether
	// he tried it, then why he won't have some now: he can't bring himself to, the authorities take him away, and she pays a
	// reward. Examining the wine, or asking why she bought it, gets nowhere
	{id: 'wine', name: 'High class wine', trade: 'noble', kind: 'dispute', random: true,
		questions: ['good', 'examine', 'bought'],
		steps: {good: ['tried'], tried: ['drink'] },
		does: {drink: {reward: true} }, buttons: {} },
	// the envoy of the Lost King (the author, 2026-12-22): he shows up suddenly, and a fellow merchant goes pale and asks the
	// player to hold onto a chest for him. Holding it, the envoy finds the king's property in it and fines the player two
	// trips' worth, or half their money if they have less (charge, as soon as it's found: there's no getting out of it).
	// Saying no, nothing happens
	{id: 'envoy', name: 'The envoy of the Lost King', trade: 'noble', kind: 'dispute', random: true,
		questions: ['hold', 'refuse'], steps: {hold: ['friends']}, quiet: ['friends'], // it ends at that answer, with nothing more said (the author)
		does: {hold: {charge: {trips: 2, share: 0.5} } }, buttons: {} },
	// two old tales the author heard (2026-12-22), as short dilemmas, all WIP until rewritten. The warehouse full of water:
	// a young cloth merchant was cheated in a foreign port by a woman who borrowed his earnings. Advising him to go back
	// looking rich, with barrels of seawater registered as valuable cargo, brings a share of what he gets back, later
	// (later: after this long, under Check on your decisions). The cheat's own trick, backed by collateral nobody inspects
	{id: 'warehouse', name: 'The warehouse full of water', trade: 'tailor', kind: 'dispute', random: true,
		questions: ['lesson', 'magistrate', 'barrels'],
		does: {barrels: {later: SEASON_LENGTH * 2, reward: true} }, steps: {}, buttons: {} },
	// the ten chests: a traveler left his savings with a man known for his honesty, who now denies ever meeting him.
	// Playing the wise woman's trick, carrying in the first of ten chests of stones, makes the cheat pay in full to keep
	// his good name, and the traveler shares his thanks. Lending him the fare home costs a little (pay: in wheat's worth)
	{id: 'chests', name: 'The ten chests', trade: 'noble', kind: 'dispute', random: true,
		questions: ['steward', 'fare', 'chests'],
		does: {fare: {pay: 10}, chests: {reward: true} }, steps: {}, buttons: {} },
	// the rotting doors (the author, 2026-12-22): the master of the house will auction the repair of "the whole thing".
	// Offering to do it for a gold piece (propose), he holds the player to the whole building. Standing by their word takes tools from
	// the cart (uses: the button waits until there are enough), and the other merchants raise money: the tools' worth at
	// Riverside's usual price back (refund) and a trip's worth. Only once tools are open in the story
	{id: 'doors', name: 'The rotting doors', trade: 'noble', kind: 'dispute', random: true, needs: (player)=> isOpen(player, 'goods', 'tools'),
		questions: ['propose', 'auction'], steps: {propose: ['stand', 'backout']},
		does: {stand: {uses: {good: 'tools', amount: 200}, refund: true, reward: true} }, buttons: {} }, // a load is a full cart (the author): CART_SIZE in player.js, and tools weigh 1
	// The glassblower (the author, 2026-12-23): one story over five visits, a year apart. The first is a random encounter. After
	// that he comes back by himself (returns), at the top of the hall. The player wants his spectacles, which cost far too much, and
	// can only get them by helping him until the price comes down. Talking him down ends it. So does a second no (no: true). After
	// one no the spectacles cost more. More in 'a story over several visits' below:
	//   next: the visit a step leads to, a year later. terms: the amounts of a visit, fixed when it's first heard
	//   recalls: which answer to which visit fills {last year}. words: its other parts in story/hall.txt
	//   price: the money a step takes, by its name in terms. lends: it's a loan. sells: his price for each of the goods in uses
	{id: 'glass', name: 'The glassblower', trade: 'refinery', kind: 'dispute', random: true,
		questions: ['trying'], steps: {trying: ['run', 'talkdown', 'encourage'], run: ['talkdown', 'encourage']},
		terms: (player)=> ({price: Math.max(player.inventory.money * 2, tripsWorth(player, 20) )}), // twice what they have, twenty trips' worth at least (the author)
		does: {encourage: {next: 'glasstools'} }, buttons: {} },
	{id: 'glasstools', name: 'The glassblower\'s tools', trade: 'refinery', kind: 'dispute', returns: true, needs: (player)=> isOpen(player, 'goods', 'tools'),
		questions: ['sell', 'refuse'], steps: {},
		terms: ()=> ({price: roundMoney( (hallVillage().usualPrices.tools || marketPrice(hallVillage(), 'tools') ) * 0.75), amount: 200}), // a full cart, at a quarter off
		does: {sell: {uses: {good: 'tools', amount: 200}, sells: 'price', next: 'glassletter'}, refuse: {no: true, next: 'glassletter'} }, buttons: {} },
	{id: 'glassletter', name: 'The glassblower\'s letter', trade: 'refinery', kind: 'dispute', returns: true, needs: (player)=> isOpen(player, 'goods', 'ore'), // from letter 4, with the miners
		questions: ['write', 'refuse'], steps: {}, recalls: {id: 'glasstools', step: 'sell'}, words: ['lastyearyes', 'lastyearno', 'refusetwice'],
		does: {write: {next: 'glassloan'}, refuse: {no: true, next: 'glassloan'} }, buttons: {} },
	{id: 'glassloan', name: 'The glassblower\'s loan', trade: 'refinery', kind: 'dispute', returns: true, needs: (player)=> player.inventory.money >= 1,
		questions: ['lend', 'refuse'], steps: {}, recalls: {id: 'glassletter', step: 'write'}, words: ['lastyearyes', 'lastyearno', 'underway', 'refusetwice'],
		terms: (player)=> ({loan: Math.min(tripsWorth(player, 2), roundMoney(player.inventory.money / 2) )}),
		does: {lend: {price: 'loan', lends: true, next: 'glassthanks'}, refuse: {no: true, next: 'glassthanks'} }, buttons: {} },
	{id: 'glassthanks', name: 'The glassblower\'s thanks', trade: 'refinery', kind: 'dispute', returns: true,
		questions: ['buy', 'nottoday'], steps: {}, recalls: {id: 'glassloan', step: 'lend'}, words: ['lastyearyes', 'lastyearno', 'hisprice', 'hispriceafterano', 'again'],
		terms: (player)=> ({price: tripsWorth(player, taleOf(player).noes ? 4 : 2)}), // two trips' worth (the author), and four after a no
		does: {buy: {price: 'price', keeps: 'spectacles'}, nottoday: {next: 'glassthanks'} }, buttons: {} }
];
// every step of a dispute, the last ones too
const disputeSteps = (ask)=> [...new Set(ask.questions.concat(...Object.values(ask.steps) ) )];
// has the player a reason to be suspicious of the steward? Shows 'What's it for?' (the author: nothing gives one yet)
const suspicious = (player)=> false;
const ANY_TIME = Infinity; // the start of an offer that has no window: never reached
// can it run out while the player thinks? Only one whose screen shows the time running (countdownHTML in hall-ui.js)
const hasDeadline = (ask)=> ask.starts !== undefined && ask.kind != 'event';
const askById = (id)=> HALL_ASKS.find(ask => ask.id == id);
// what each person has to say, in story/hall.txt: an offer with no window can't run out of time, and one that comes to
// nothing has no result
const hallParts = (ask)=> ask.kind == 'dispute' ? disputeSteps(ask).concat(ask.letterName ? ['letter'] : [], Object.values(ask.does || {}).some(does => does.later) ? ['later'] : [], ask.words || []) : ask.kind == 'gift' ? ['yes', 'no'] : ask.kind == 'event' ? ['up', 'reach', 'down', 'fall'] : ask.kind == 'debt' ? ['why', 'yes', 'no', 'stall', 'press', 'letgo', 'repaid'] : ask.kind == 'con' ? ['yes', 'no'] : ask.starts === undefined ? ['yes', 'no', 'gain', 'loss'] : ['yes', 'no', 'timeout', 'missed', 'gain', 'loss'];

const hallVillage = ()=> villages.find(village => village.name == HALL_VILLAGE);
// the hall's picture: a raven once the player let the nest be and the young flew (the author, 2026-12-22: the merchants
// made it their emblem), otherwise the hall's own
const hallSprite = (player)=> player && player.hall && player.hall.past.some(deal => deal.found) ? 'raven' : HALL.trade;
const atHall = (player)=> !!player.village && player.village.name == HALL_VILLAGE;

// the player's dealings at the hall, made the first time they're needed
//   heard: id -> {start, stake}, an offer they've heard and not answered, with its terms, which hold until it starts
//   answered: id -> the start of the offer they said yes or no to. Then it's over: they don't ask again
//   deals: those they said yes to, until the result is collected
//   missed: ids of offers they were still thinking about when the window closed, for the next visit
//   said: what the last person said as they left, for the top of the hall
//   paid: id -> {tick, stake}, money given to someone like Merick, which came to nothing. For meeting them again later
//   random: the id of the random encounter waiting now. badges: what the player is known for, like the ravens' patron
//   met: id -> the tick when they were heard, for the year's slots (slotFree)
function hallOf(player) {
	return player.hall = player.hall || {heard: {}, answered: {}, deals: [], missed: [], said: '', past: []};
}

// ---- when ----
const windowLength = (ask)=> (ask.starts - ask.opens + YEAR_LENGTH) % YEAR_LENGTH;
// the next time the trade starts, after now
function nextStart(ask, tick=ticks) {
	let start = tick - tick % YEAR_LENGTH + ask.starts;
	return start > tick ? start : start + YEAR_LENGTH;
}
const endOf = (ask, start)=> start + (ask.ends - ask.starts + YEAR_LENGTH) % YEAR_LENGTH;
// "late winter", in plain words, from getSeasonName so it runs in Node too
const hallTime = (tick)=> ['early ', 'mid ', 'late '][Math.floor(tick % SEASON_LENGTH / THIRD)] + getSeasonName(Math.floor(tick % YEAR_LENGTH / SEASON_LENGTH) + 1);
// the same, for a time still to come: "early summer next year" when it isn't this year
const hallTimeAhead = (tick)=> hallTime(tick) + (yearOf(tick) == yearOf(ticks) ? '' : yearOf(tick) == yearOf(ticks) + 1 ? ' next year' : ', year ' + yearOf(tick) );

// the start of the offer that can be heard now, or null: inside its window, and never answered. Each person asks once: a
// yes or a no is final (the author, 2026-12-21). If time runs out while the player thinks, they ask again the next year.
// Without a deadline, one they've seen stays open until it's answered, whatever the season or their money
function openOffer(player, ask) {
	let hall = hallOf(player);
	if(hall.answered[ask.id] !== undefined) return null;
	if(!hasDeadline(ask) && (hall.heard[ask.id] || hall.random == ask.id) ) return ANY_TIME; // random: its button has been on the page
	if(ask.after) return questOffer(player, ask);
	if(ask.returns) return isBack(player, ask) ? ANY_TIME : null; // a later visit of the glassblower's
	if(ask.needs && !ask.needs(player) || askAway(player, ask) ) return null;
	if(ask.starts === undefined) return ask.ofMoney && player.inventory.money < 1 ? null : ANY_TIME; // nothing to ask a share of
	let start = nextStart(ask);
	if(ticks < start - windowLength(ask) ) return null;
	if(!hasDeadline(ask) ) return ANY_TIME;
	let heard = hall.heard[ask.id] && hall.heard[ask.id].start == start;
	return heard || ticks < start - TIME_TO_DECIDE ? start : null;
}
// An offer with a deadline can't turn up at the last moment: it's first heard at least this long before it (the author,
// 2026-12-23, who left the length open; a season is three or four roads long). One already heard stays open until the deadline.
// Too late to hear it, they come the next year
const TIME_TO_DECIDE = SEASON_LENGTH;
// an offer that follows the story: from when its quest is done until it closes. Then it's gone for good, unheard
function questOffer(player, ask) {
	let hall = hallOf(player);
	if(!player.lettersSent || !questDone(player, ask.after) ) return null; // not without the story
	if(ask.closes(player) ) {
		hall.answered[ask.id] = 'gone';
		return null;
	}
	return ANY_TIME;
}

// the people waiting to be heard now, in order. Whoever the player has heard and not answered comes alone: they're settled
// before anyone new is heard (the author, 2026-12-22). Otherwise a window's first, then the top of the hall, and only when
// nobody there is waiting, one random encounter
function waitingAsks(player) {
	let open = HALL_ASKS.filter(ask => openOffer(player, ask) !== null);
	let left = open.filter(ask => leftForNow(player, ask) );
	if(left.length) return left;
	let top = open.filter(ask => ask.window).concat(open.filter(ask => !ask.window && !ask.random) );
	if(top.length) return top;
	let pick = randomPick(player, open);
	return pick ? [pick] : [];
}
// one they've heard, and haven't answered or settled yet
const leftForNow = (player, ask)=> !!hallOf(player).heard[ask.id];
// the random encounter waiting now: picked at random from those open, and kept while it's open.
// Math.random, not the simulation's rng, so it doesn't change the world
function randomPick(player, open) {
	let hall = hallOf(player), free = slotFree(hall) ? open : open.filter(ask => ask.starts !== undefined); // only those with a time of their own
	let pick = keepOne(hall, open.map(ask => ask.id), free.map(ask => ask.id) );
	return open.find(ask => ask.id == pick) || null;
}
// the one waiting now, by its name, in keeper.random: the one picked before while it's still open, or else a new one from those
// free to come, or null. The stories at the inn are picked this way too (innLater in people.js)
function keepOne(keeper, open, free) {
	if(!open.includes(keeper.random) ) keeper.random = free.length ? free[Math.floor(Math.random() * free.length)] : null;
	return keeper.random;
}
// A year has two slots, and one opens each half (the author, 2026-12-23: three random encounters a year went by too fast).
// Everyone heard at the hall takes one, the special ones too: the story's (the steward) and those with a limited time (Jones,
// the miller, the raven's nest in spring). But those come when they come, even past two. A random encounter only comes while
// one of the open slots is free. What a year leaves unused, or goes over, isn't carried into the next
const YEAR_SLOTS = 2;
// is there a slot free now? hall.met: when each one was heard (hearOffer)
function slotFree(hall) {
	let open = Math.floor(ticks % YEAR_LENGTH / (YEAR_LENGTH / YEAR_SLOTS) ) + 1;
	return Object.values(hall.met || {}).filter(tick => yearOf(tick) == yearOf(ticks) ).length < open;
}

// a gift, like bread for the ravens: one the player has on them, and a badge to remember it by. Without one it waits
const canGift = (player, ask)=> player.carried(ask.good) > 0;
function giveTo(player, ask) {
	let hall = hallOf(player);
	if(!canGift(player, ask) ) return;
	player.useOwn(ask.good, 1);
	(hall.badges = hall.badges || []).push(ask.badge);
	hall.answered[ask.id] = openOffer(player, ask);
	delete hall.heard[ask.id];
	hall.said = ask.yes || '';
}

// what the deal takes: amount of the good at the usual price. Fixed when the offer is first heard
function stakeFor(ask, player) {
	if(['event', 'gift', 'dispute'].includes(ask.kind) ) return 0; // no money is asked
	if(ask.ofMoney) return roundMoney(player.inventory.money * ask.ofMoney);
	let village = hallVillage(), price = village.usualPrices[ask.good] || village.marketPrices[ask.good] || MIN_PRICE;
	return roundMoney(ask.amount * price);
}
// the offer as the player hears it: {ask, start, end, stake}. Hearing it fixes its terms
function hearOffer(player, ask) {
	let start = openOffer(player, ask), hall = hallOf(player);
	if(start === null) return null;
	if(!hall.heard[ask.id] || hall.heard[ask.id].start != start) {
		hall.heard[ask.id] = {start, stake: stakeFor(ask, player)};
		(hall.met = hall.met || {})[ask.id] = ticks; // it takes one of the year's slots (slotFree)
	}
	return {ask, start, end: start == ANY_TIME ? ANY_TIME : endOf(ask, start), stake: hall.heard[ask.id].stake};
}
// is someone still waiting for the player's answer, after they asked for time to think?
const thinkingAbout = (player)=> HALL_ASKS.filter(ask => {
	let heard = hallOf(player).heard[ask.id];
	return heard && openOffer(player, ask) == heard.start;
});

// has the player the money for it? With nothing on them, there's no share of it to give
const LEAST_STAKE = 0.05; // less than this shows as 0 coppers (display.js)
const canGive = (player, offer)=> offer.stake >= LEAST_STAKE && player.inventory.money >= offer.stake;

// ---- answers ----
function agreeTo(player, ask) {
	if(['event', 'gift', 'dispute'].includes(ask.kind) ) return false; // they have their own choices: reachForIt, letItBe, giveTo, settle
	let offer = hearOffer(player, ask), hall = hallOf(player);
	if(!offer || !canGive(player, offer) ) return false;
	player.inventory.money = roundMoney(player.inventory.money - offer.stake);
	if(ask.kind == 'con') // gone, with nothing to show for it. Kept, for meeting them again later
		(hall.paid = hall.paid || {})[ask.id] = {tick: ticks, stake: offer.stake};
	else if(ask.kind == 'debt') // lent now, due in a while
		hall.deals.push({id: ask.id, start: ticks, end: ticks + ask.due, stake: offer.stake, phase: 'lent', good: 'money'});
	else hall.deals.push({id: ask.id, start: offer.start, end: offer.end, stake: offer.stake, phase: 'waiting'});
	hall.answered[ask.id] = offer.start;
	delete hall.heard[ask.id];
	hall.said = ask.yes || '';
	return true;
}
function turnDown(player, ask) {
	let offer = hearOffer(player, ask), hall = hallOf(player);
	if(!offer) return;
	hall.answered[ask.id] = offer.start;
	delete hall.heard[ask.id];
	hall.said = ask.no || '';
}

// ---- the raven's nest ----
const wheatWorth = (amount)=> roundMoney(amount * (hallVillage().usualPrices.wheat || hallVillage().marketPrices.wheat || MIN_PRICE) );
// taking the glint: a little money now, and the raven doesn't come back
function reachForIt(player, ask) {
	let hall = hallOf(player), got = wheatWorth(ask.small);
	player.inventory.money = roundMoney(player.inventory.money + got);
	hall.answered[ask.id] = openOffer(player, ask);
	delete hall.heard[ask.id];
	hall.said = ask.reach || '';
	return got;
}
// letting it be: what's under the nest waits until the start of fall
function letItBe(player, ask) {
	let hall = hallOf(player), fall = ticks - ticks % YEAR_LENGTH + ask.foundAt;
	if(fall <= ticks) fall += YEAR_LENGTH;
	hall.deals.push({id: ask.id, start: ticks, end: fall, stake: 0, phase: 'nesting', good: 'money'});
	hall.answered[ask.id] = openOffer(player, ask);
	delete hall.heard[ask.id];
	hall.said = ask.down || '';
}

// ---- a dispute, like the ore ----
// a step taken: kept, since there's only time for one question, even if the player leaves and comes back. Returns the step
// the player is at: this one, or where they were if they'd already gone another way
function takeStep(player, ask, step) {
	let hall = hallOf(player), at = (hall.asked = hall.asked || {})[ask.id];
	hearOffer(player, ask);
	if(at ? (ask.steps[at] || []).includes(step) : ask.questions.includes(step) ) hall.asked[ask.id] = step;
	return hall.asked[ask.id];
}
const askedOf = (player, ask)=> (hallOf(player).asked || {})[ask.id];
const isLastStep = (ask, step)=> !(ask.steps[step] || []).length;
// what one of the player's trips brings in (the author, 2026-12-22): the median profit of their last five that made
// money, or 0 before there's one
function tripWorth(player) {
	let profits = (player.trips || []).filter(visit => !visit.held).slice(0, 5).map(tripProfit).filter(profit => profit > 0).sort( (a, b)=> a - b);
	return profits.length ? roundMoney(profits[Math.floor(profits.length / 2)]) : 0;
}
const REWARD_BEFORE_TRIPS = 25; // in wheat at Riverside's usual price, for a reward before any trip has made money (WIP)
// can the player take this step now? Only with what it uses in the cart
const canTake = (player, ask, step)=> { let uses = ask.does && ask.does[step] && ask.does[step].uses; return !uses || (player.inventory[uses.good] || 0) >= uses.amount; };
// and the money for it, when it has a price of its own
const canPay = (player, ask, step)=> { let does = ask.does && ask.does[step]; return !does || !does.price || player.inventory.money >= termsOf(player, ask)[does.price]; };
// how much ore the player can hand over now, and for how much: {amount, price}
function handOverOffer(player, ask) {
	let good = ask.gift.good, village = hallVillage();
	let price = roundMoney( (village.usualPrices[good] || marketPrice(village, good) ) * (1 - ask.handOver.off) );
	return {amount: (player.inventory[good] || 0) >= ask.handOver.load ? ask.handOver.load : 0, price, load: ask.handOver.load}; // all of a load, or nothing
}
// a last step: what it does, and back to the hall. Returns the numbers for its words: {amount, money}, {cost} or {reward}
function settle(player, ask, end) {
	let hall = hallOf(player), values = doStep(player, ask, end);
	if(!values.later) hall.answered[ask.id] = end;
	delete hall.heard[ask.id];
	if( ( (ask.does || {})[end] || {}).next == ask.id) askAgain(player, ask); // it leads back to the same visit
	return values;
}
// what a step does, once: a last one as it settles the dispute, another as soon as it's taken (the envoy's fine).
// The numbers for its words are kept, for coming back to it: hall.stepValues
function doStep(player, ask, end) {
	let hall = hallOf(player), values = {}, does = (ask.does || {})[end] || {}, done = hall.stepValues = hall.stepValues || {};
	if(done[ask.id + ':' + end]) return done[ask.id + ':' + end];
	if(does.handOver) { // into the market under the usual price, and the money to the player
		let {amount, price} = handOverOffer(player, ask), sold = hallSell(hallVillage(), ask.gift.good, amount, price);
		useCargo(player, ask.gift.good, sold.sold);
		player.inventory.money = roundMoney(player.inventory.money + sold.money);
		Object.assign(values, {amount: sold.sold, money: sold.money});
	}
	if(does.charge) { // a lawsuit or a fine: so many trips' worth, or a share of their money if they don't have that much
		let trips = roundMoney(does.charge.trips * tripWorth(player) );
		let cost = roundMoney(trips > 0 && trips <= player.inventory.money ? trips : player.inventory.money * does.charge.share);
		player.inventory.money = roundMoney(player.inventory.money - cost);
		values.cost = cost;
	}
	if(does.uses) { // out of the cart, and their worth back if refund
		let {good, amount} = does.uses, worth = roundMoney(amount * (hallVillage().usualPrices[good] || marketPrice(hallVillage(), good) ) );
		useCargo(player, good, amount);
		if(does.refund) {
			player.inventory.money = roundMoney(player.inventory.money + worth);
			values.refund = worth;
		}
		values.amount = amount;
	}
	if(does.pay) { // in wheat at Riverside's usual price, as much as they have
		let cost = Math.min(wheatWorth(does.pay), player.inventory.money);
		player.inventory.money = roundMoney(player.inventory.money - cost);
		values.cost = cost;
	}
	if(does.later) { // it comes back later, under Check on your decisions
		hall.deals.push({id: ask.id, step: end, start: ticks, end: ticks + does.later, stake: 0, phase: 'later', good: 'money'});
		hall.answered[ask.id] = end;
		values.later = true;
	}
	else if(does.reward) { // a trip's worth
		let reward = tripWorth(player) || wheatWorth(REWARD_BEFORE_TRIPS);
		player.inventory.money = roundMoney(player.inventory.money + reward);
		values.reward = reward;
	}
	if(does.letter) (hall.badges = hall.badges || []).push(ask.letterName);
	if(ask.terms || does.next) tellOn(player, ask, does, values); // the glassblower's
	return done[ask.id + ':' + end] = values;
}

// ---- a story over several visits: the glassblower's ----
// where the player is in it (hall.tale): next: {id, from}, the visit to come and when. noes: how often they turned him down.
// lent: what they lent him, until he pays it back. terms: visit -> its amounts. again: they've put off the last visit before
const taleOf = (player)=> { let hall = hallOf(player); return hall.tale = hall.tale || {next: null, noes: 0, lent: 0, terms: {}, again: false}; };
const NOES_TO_END = 2; // one no raises the price, two are fatal (the author)
// so many trips' worth, or before any trip has made money, of what a reward is then
const tripsWorth = (player, trips)=> roundMoney(trips * (tripWorth(player) || wheatWorth(REWARD_BEFORE_TRIPS) ) );
// has the year gone by, and is the story far enough for what he asks?
function isBack(player, ask) {
	let next = player.hall.tale && player.hall.tale.next;
	return !!next && next.id == ask.id && ticks >= next.from && (!ask.needs || ask.needs(player) );
}
// the amounts he names, fixed the first time the player hears them, however long they think it over
function termsOf(player, ask) {
	if(!ask.terms) return {};
	let terms = taleOf(player).terms;
	return terms[ask.id] = terms[ask.id] || ask.terms(player);
}
// what's on the button to hear them: another one once he's been put off
const hearWords = (player, ask)=> ask.again && taleOf(player).again && ask.buttons.again || ask.hear;
// what a visit says: {last year} is what came of the player's last answer, {his price} what he asks at the end.
// If they lent him the money, he pays it back as he says so
function taleText(player, ask) {
	let tale = taleOf(player), terms = Object.assign({}, termsOf(player, ask) );
	if(ask.recalls && ask.recalls.step == 'lend' && tale.lent) {
		terms.loan = tale.lent;
		payBack(player, askById(ask.recalls.id) );
	} else if(tale.terms.glassloan) terms.loan = tale.terms.glassloan.loan; // on hearing him again
	let coins = coinTerms(terms), part = (name)=> fillHall(ask[name], coins).trim();
	let did = ask.recalls && hallOf(player).answered[ask.recalls.id] == ask.recalls.step;
	return fillHall(tale.again && ask.again ? ask.again : ask.offer, Object.assign(coins, {
		'last year': ask.recalls ? part(did ? 'lastyearyes' : 'lastyearno') : '',
		'his price': ask.hisprice ? part(tale.noes ? 'hispriceafterano' : 'hisprice') : ''}) );
}
const coinTerms = (terms)=> { let out = {}; for(let key in terms) out[key] = key == 'amount' ? terms[key] : coinsText(terms[key]); return out; };
// the loan comes back, whole, and into the player's trades like the steward's
function payBack(player, ask) {
	let tale = taleOf(player), village = hallVillage(), loan = tale.lent;
	tale.lent = 0;
	player.inventory.money = roundMoney(player.inventory.money + loan);
	player.trades.push({good: 'money', from: village, village, tick: ticks, amount: 1, cost: loan, revenue: loan, hall: ask.name});
}
// what an answer to him does, besides what any step does (doStep)
function tellOn(player, ask, does, values) {
	let hall = hallOf(player), tale = taleOf(player), terms = termsOf(player, ask);
	Object.assign(values, terms);
	if(does.sells) { // the goods in uses, sold to him at his price
		values.money = roundMoney(does.uses.amount * terms[does.sells]);
		player.inventory.money = roundMoney(player.inventory.money + values.money);
	}
	if(does.price) player.inventory.money = roundMoney(player.inventory.money - terms[does.price]);
	if(does.lends) tale.lent = terms[does.price];
	if(does.keeps) (hall.things = hall.things || []).push(does.keeps); // one of THINGS, on the Character tab. What the spectacles do is still to be decided (the author)
	if(does.no && ++tale.noes >= NOES_TO_END) values.over = true; // and he doesn't come back
	if(does.next || values.over) tale.next = values.over ? null : {id: does.next, from: ticks + YEAR_LENGTH};
}
// 'Not today' isn't an answer: he asks again, on the same terms
function askAgain(player, ask) {
	let hall = hallOf(player);
	taleOf(player).again = true;
	delete hall.answered[ask.id];
	delete hall.asked[ask.id];
	for(let step of disputeSteps(ask) ) delete hall.stepValues[ask.id + ':' + step];
}

// ---- for the Character tab ----
// Special things the player holds: they weigh nothing, take no place and can't be sold. What they say when tapped is in story/hall.txt,
// under # things and their name. A letter of introduction is there until it's handed over
const THINGS = {
	spectacles: {name: 'Spectacles', icon: 'spectacles'},
	letterofintroduction: {name: 'Letter of introduction', icon: 'letter'}
};
const THING_WORDS = {}; // id -> the line about it, from story/hall.txt
const isLetterName = (badge)=> HALL_ASKS.some(ask => ask.letterName == badge);
function thingsOf(player) {
	let hall = player.hall || {}, ids = (hall.things || []).slice();
	if( (hall.badges || []).some(badge => isLetterName(badge) && !(hall.shown || []).includes(badge) ) ) ids.push('letterofintroduction');
	return ids.map(id => Object.assign({id, about: THING_WORDS[id] || ''}, THINGS[id]) );
}
// what they're known for, like the ravens' patron: the badges that aren't a thing to hold
const accoladesOf = (player)=> player.hall ? (player.hall.badges || []).filter(badge => !isLetterName(badge) ) : [];

// the letter at the mine lodge: what's needed to show it now. {room, stock, can}. Asked again on each visit until it's shown
function letterOffer(player, person) {
	let ask = HALL_ASKS.find(ask => ask.gift && ask.gift.from == person.name);
	if(!ask || !player.hall || !(player.hall.badges || []).includes(ask.letterName) || (player.hall.shown || []).includes(ask.letterName) ) return null;
	let {good, amount} = ask.gift, village = player.village;
	let stock = supplySellers(village, good).reduce( (sum, firm)=> sum + firm.inventory[good], 0);
	let room = player.roomFor(good, player.allCarts() ) >= amount; // in any of the carts, not only those picked on the Market tab
	return {ask, room, stock: stock >= amount, can: room && stock >= amount};
}
// they take the letter and give the ore, out of what the mines here really have: free, like Jones's spot
function showLetter(player, person) {
	let offer = letterOffer(player, person);
	if(!offer || !offer.can) return false;
	let {good, amount} = offer.ask.gift, left = amount;
	(player.hall.shown = player.hall.shown || []).push(offer.ask.letterName);
	loadCargo(player, good, amount, 0);
	for(let firm of supplySellers(player.village, good).sort( (a, b)=> b.inventory[good] - a.inventory[good]) ) {
		let share = Math.min(left, Math.floor(firm.inventory[good]) );
		firm.give(player, good, share);
		left -= share;
		if(left <= 0) break;
	}
	return true;
}

// ---- trades with the village, at the market price ----
const marketPrice = (village, good)=> Math.max(village.marketPrices[good] || 0, MIN_PRICE);
const usersOf = (village, good)=> village.firms().filter(firm => firm.produceCost && firm.produceCost[good] && !firm.producedGoods[good]);

// buys up to amount of good from those who make it, with at most money: {bought, spent, price}
function hallBuy(village, good, amount, money) {
	let price = marketPrice(village, good), left = Math.min(amount, Math.floor(money / price) ), bought = 0;
	for(let firm of supplySellers(village, good).sort( (a, b)=> b.inventory[good] - a.inventory[good]) ) {
		let take = Math.min(left, Math.floor(firm.inventory[good]) );
		firm.inventory[good] -= take;
		firm.inventory.money = roundMoney(firm.inventory.money + take * price);
		bought += take;
		left -= take;
		if(left <= 0) break;
	}
	return {bought, spent: roundMoney(bought * price), price};
}
// sells up to amount of good to the trades that use it, as far as their money goes (half of it at most): {sold, money, price}
function hallSell(village, good, amount, price=marketPrice(village, good) ) {
	let left = amount, sold = 0;
	for(let firm of usersOf(village, good).sort( (a, b)=> b.inventory.money - a.inventory.money) ) {
		let take = Math.min(left, Math.floor(firm.inventory.money / 2 / price) );
		if(take <= 0) continue;
		firm.inventory.money = roundMoney(firm.inventory.money - take * price);
		firm.inventory[good] = (firm.inventory[good] || 0) + take;
		sold += take;
		left -= take;
		if(left <= 0) break;
	}
	return {sold, money: roundMoney(sold * price), price};
}
// the firm of a trade here with the most of good, or the most money: Jones's farm, the miller's mill
const firmOf = (village, type, good)=> village.firms().filter(firm => firm.type() == type)
	.sort( (a, b)=> (b.inventory[good] || 0) - (a.inventory[good] || 0) || b.inventory.money - a.inventory.money)[0];

// ---- as time goes on: called from the player's tick ----
function tickHall(player) {
	if(!player.hall) return;
	let hall = player.hall, village = hallVillage();
	// offers they were thinking about that closed before they answered
	for(let id in hall.heard)
		if(ticks >= hall.heard[id].start) {
			if(hall.answered[id] != hall.heard[id].start) hall.missed.push(id);
			delete hall.heard[id];
		}
	for(let deal of hall.deals) {
		if(deal.phase == 'nesting' && ticks >= deal.end) { // the young have flown: the coins under the nest
			Object.assign(deal, {phase: 'over', payout: wheatWorth(askById(deal.id).found), found: true, amount: 1});
			player.finished.push({hall: true, note: '<i class="fas fa-landmark"></i> ' + hallLine('notefound', {village: HALL_VILLAGE})});
		}
		else if(deal.phase == 'later' && ticks >= deal.end) { // a dispute's thanks, come back: a trip's worth, as of now
			Object.assign(deal, {phase: 'over', payout: tripWorth(player) || wheatWorth(REWARD_BEFORE_TRIPS), back: true, amount: 1});
			player.finished.push({hall: true, note: '<i class="fas fa-landmark"></i> ' + hallLine('noteword', {village: HALL_VILLAGE, name: askById(deal.id).name.replace(/^The /, 'the ')})});
		}
		else if(deal.phase == 'lent' && ticks >= deal.end) {
			deal.phase = 'due';
			player.finished.push({hall: true, note: '<i class="fas fa-landmark"></i> ' + hallLine('notedue', {village: HALL_VILLAGE, who: askById(deal.id).name})});
		}
		else if(deal.phase == 'waiting' && ticks >= deal.start) startDeal(deal, askById(deal.id), village);
		else if(deal.phase == 'going' && ticks >= deal.end) {
			endDeal(deal, askById(deal.id), village);
			player.finished.push({hall: true, note: '<i class="fas fa-landmark"></i> ' + hallLine('noteover', {village: HALL_VILLAGE, who: askById(deal.id).name, good: deal.good})});
		}
	}
}

function startDeal(deal, ask, village) {
	deal.phase = 'going';
	deal.good = ask.good;
	if(ask.kind == 'short') {
		// Jones sells some of his wheat now, at today's price, to the mills
		let lender = firmOf(village, ask.trade, ask.good), have = lender ? Math.floor(lender.inventory[ask.good]) : 0;
		let lent = Math.min(ask.amount, have);
		if(lender) lender.inventory[ask.good] -= lent;
		let sale = hallSell(village, ask.good, lent);
		if(lender) lender.inventory[ask.good] += lent - sale.sold; // what the mills couldn't take goes back to the barn
		Object.assign(deal, {lender, amount: sale.sold, cash: roundMoney(deal.stake + sale.money), startPrice: sale.price});
	} else {
		// the miller's loan buys the good now
		let buy = hallBuy(village, ask.good, ask.amount * 2, deal.stake); // as much as the loan buys at today's price
		Object.assign(deal, {amount: buy.bought, cash: roundMoney(deal.stake - buy.spent), startPrice: buy.price});
	}
}

function endDeal(deal, ask, village) {
	deal.phase = 'over';
	if(ask.kind == 'short') {
		// and buys as much back after the harvest, for his barn
		let buy = hallBuy(village, ask.good, deal.amount, deal.cash), lender = village.firms().includes(deal.lender) ? deal.lender : firmOf(village, ask.trade, ask.good);
		if(lender) lender.inventory[ask.good] += buy.bought;
		let left = roundMoney(deal.cash - buy.spent), most = roundMoney(deal.stake * 2);
		deal.payout = Math.min(left, most);
		if(left > most && lender) lender.inventory.money = roundMoney(lender.inventory.money + left - most); // past double, Jones keeps the rest
		deal.endPrice = buy.price;
	} else {
		// the miller sells it, and pays the loan back with his share on top, or all it brought if that's less
		let sale = hallSell(village, ask.good, deal.amount), brought = roundMoney(deal.cash + sale.money);
		let owed = roundMoney(deal.stake * (1 + ask.share) ), miller = firmOf(village, ask.trade, 'money');
		if(miller && sale.sold < deal.amount) miller.inventory[ask.good] = (miller.inventory[ask.good] || 0) + deal.amount - sale.sold; // what he couldn't sell, he keeps
		deal.payout = miller ? Math.min(brought, owed) : brought;
		if(miller && brought > owed) miller.inventory.money = roundMoney(miller.inventory.money + brought - owed);
		deal.endPrice = sale.price;
	}
	delete deal.lender; // a firm, not needed any more
	deal.why = seasonWhy(ask.good, deal.start, deal.end, deal.startPrice, deal.endPrice);
}

// why the price moved, from the seasons, when they explain it (SEASONS in events.js: how much of it is made)
function seasonWhy(good, start, end, startPrice, endPrice) {
	let from = Math.floor(start % YEAR_LENGTH / SEASON_LENGTH) + 1, to = Math.floor(end % YEAR_LENGTH / SEASON_LENGTH) + 1;
	let madeThen = SEASONS[from][good], madeNow = SEASONS[to][good];
	let values = {good, from: getSeasonName(from), to: getSeasonName(to)};
	if(endPrice < startPrice && madeNow > madeThen) return hallLine('cheaper', values);
	if(endPrice > startPrice && madeNow < madeThen) return hallLine('dearer', values);
	return hallLine('otherway', values);
}

// ---- results ----
const askAway = (player, ask)=> PEOPLE.some(person => person.name == ask.name && isAway(player, person) ); // Jones, while the player runs his farm: it waits until he's back
const resultsWaiting = (player)=> hallOf(player).deals.filter(deal => (deal.phase == 'over' || deal.phase == 'due') && !askAway(player, askById(deal.id) ) );
const dealsGoing = (player)=> hallOf(player).deals.filter(deal => deal.phase != 'over');

// pays the player what the finished deals brought, and returns them: [{deal, ask}]. Each goes into the player's trades too,
// so it shows with the others on the Letters tab (marked hall, so quests and relief don't count it as goods brought).
// A loan that's due is paid back if it can be; otherwise it stays, and is in stalled: [{deal, ask}]
function collectResults(player) {
	let hall = hallOf(player), village = hallVillage(), stalled = [];
	for(let deal of hall.deals.filter(deal => deal.phase == 'due') ) {
		let ask = askById(deal.id);
		if(ask.paysWhen(player) ) Object.assign(deal, {phase: 'over', payout: deal.stake, repaid: true, amount: 1});
		else stalled.push({deal, ask});
	}
	let done = resultsWaiting(player).filter(deal => deal.phase == 'over');
	for(let deal of done) {
		player.inventory.money = roundMoney(player.inventory.money + deal.payout);
		let ask = askById(deal.id);
		player.trades.push({good: deal.good || ask.good, from: village, village, tick: ticks, amount: deal.amount, cost: deal.stake, revenue: deal.payout,
			hall: ask.kind == 'event' || ask.kind == 'dispute' ? ask.name : ask.kind == 'debt' ? ask.name + '\'s loan' : ask.name + (ask.kind == 'short' ? '\'s short in ' : '\'s loan for ') + ask.good});
	}
	hall.deals = hall.deals.filter(deal => !done.includes(deal) );
	hall.past.push(...done);
	let results = done.map(deal => ({deal, ask: askById(deal.id)}) );
	results.stalled = stalled;
	return results;
}

// {name}, {good}, {last year} and the rest, filled in. Amounts as plain text (coinsText), since the message shows text, not HTML
function fillHall(text, values) {
	return (text || '').replace(/\{(\w[\w ]*)\}/g, (all, key)=> key in values ? values[key] : all);
}
