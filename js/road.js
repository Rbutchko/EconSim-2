// What happens to the player on the road: moments in the story with choices, where what's in the cart decides what they can do.
// The words are in story/road.txt, under each moment's name: its title, text, its choices ('> ' lines, in the same order as
// choices below) and what it opens in words. Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
//
// A letter in letters.js starts one with onRoad. While it lasts the cart stands still, and time goes on.
//
// art: like a scene in scenes.js
// choices: what the player can do. Without any there's only a button to go on. What each button says is in story/road.txt
//   needs: only there if this is in the cart or on the player, like {bread: 2}. has: only if they have it on them (SLOTS in player.js),
//   like {armor: 1}. lacks: only if they don't
// takes: goods it uses up, like {bread: 2}: what the player has on them first, then the cart's. For a choice, or for a moment that has
//   none. takesAll: true takes everything in the cart, and nothing they have on them.
//   takesMoney: the share of the player's money it takes. uses: what it uses up of what they have on them, like {tools: 1}
// slows: ticks the next trip takes longer, until the player reaches a village
// gives: something to have on them, like {bread: 2, tools: 1}. feed: wheat for the horses
// opens: what the player can do from now on, like in a letter. 'unlocks' in story/road.txt tells them
// then: what comes next. The first one that fits: {to: name, after: ticks to wait, needs, has, ifSeen: only after that other moment,
//   ifCargo: only with something in the cart}.
//   Without it, the road goes on

const MOMENTS = {
	wheel: {
		choices: [
			{has: {tools: 1}, then: [{to: 'ownTools'}]}, // they thought ahead: on the road again at once, and nothing used up
			{needs: {tools: 1}, lacks: {tools: 1}, takes: {tools: 1}, gives: {tools: 1}, then: [{to: 'fixed'}]},
			{needs: {metal: 1}, takes: {metal: 1}, then: [{to: 'juryRigged', after: 3}]},
			{then: [{to: 'hungry', after: 8, needs: {bread: 2} }, {to: 'stranger', after: 15}]}
		]
	},
	ownTools: {},
	fixed: {},
	juryRigged: {},
	hungry: {
		choices: [
			{needs: {bread: 2}, takes: {bread: 2}, then: [{to: 'critter'}]},
			{then: [{to: 'stranger', after: 7}]}
		]
	},
	critter: {
		gives: {tools: 1},
	},
	stranger: {},

	// in Red Rock afterwards
	advice: {
		gives: {bread: 4},
		feed: 9, // with the bread, enough for the road to the next village
		opens: {
			people: ['The baker', 'The smith', 'The mine lodge'],
		},
	},
	afterStranger: {
		gives: {bread: 4},
		feed: 9, // with the bread, enough for the road to the next village
		opens: {
			people: ['The baker', 'The smith', 'The mine lodge'],
		},
	},
	impressed: { // they fixed the wheel with tools of their own
		gives: {bread: 4},
		feed: 9, // with the bread, enough for the road to the next village
		opens: {
			people: ['The baker', 'The smith', 'The mine lodge'],
		},
	},

	// The hideout (PLACES in villages.js), after Jones told of it. The player arrives, and this happens at once. Armor means nobody
	// wants a fight; without it they take what's in the cart, and break the cart if there's nothing. Either way the player finds
	// the plans, and hears what comes next
	hideout: {
		art: 'hideout-WIP.svg',
		then: [{to: 'hideoutArmed', has: {armor: 1}}, {to: 'hideoutCaught'}]
	},
	hideoutArmed: {
		art: 'hideout-WIP.svg',
		opens: {records: ['Red Rock', 'Crestwood'] },
	},
	hideoutCaught: {
		art: 'hideout-WIP.svg',
		choices: [
			{then: [{to: 'hideoutPaid'}]},
			{then: [{to: 'hideoutRobbed', ifCargo: true}, {to: 'hideoutBroken'}]}
		]
	},
	hideoutPaid: {
		art: 'hideout-WIP.svg',
		takesMoney: 0.3, // of what they have: it should hurt the same whatever money is worth
		then: [{to: 'hideoutRobbed', ifCargo: true}, {to: 'hideoutBroken'}]
	},
	hideoutRobbed: {
		art: 'hideout-WIP.svg',
		takesAll: true,
		opens: {records: ['Red Rock', 'Crestwood'] },
	},
	hideoutBroken: {
		art: 'hideout-WIP.svg',
		opens: {records: ['Red Rock', 'Crestwood'] },
		then: [{to: 'hideoutMended', has: {tools: 1}}, {to: 'hideoutLimping'}]
	},
	hideoutMended: {
		art: 'hideout-WIP.svg',
		uses: {tools: 1},
	},
	hideoutLimping: {
		art: 'hideout-WIP.svg',
		slows: 6,
	}
};

// ---- how it works. No DOM in here; messages-ui.js shows them ----
// what comes in Red Rock once the trouble with the wheel is over. The story goes on after any of these: Jones (people.js), the steward (hall.js)
const AFTER_WHEEL = ['advice', 'afterStranger', 'impressed'];
const hasAll = (player, goods)=> Object.keys(goods || {}).every(good => (player.inventory[good] || 0) + player.carried(good) >= goods[good]);
const hasOnThem = (player, goods)=> Object.keys(goods || {}).every(good => player.carried(good) >= goods[good]);
const fits = (player, option)=> hasAll(player, option.needs) && hasOnThem(player, option.has) && (!option.lacks || !hasOnThem(player, option.lacks) ) && (!option.ifCargo || player.load() > 0);
const choicesOf = (player, moment)=> (moment.choices || []).filter(choice => fits(player, choice) );

// setting out: is there a letter with something waiting on this road?
function setOut(player, village) {
	if(!player.open) return;
	let letter = LETTERS.slice(0, player.lettersSent.length).find(letter => letter.onRoad && letter.onRoad.to == village.name && !player.momentsSeen.includes(letter.onRoad.moment) );
	if(!letter) return;
	player.roadStory = letter.onRoad;
	player.nextMoment = {name: letter.onRoad.moment, at: ticks + Math.max(1, Math.min(letter.onRoad.after, player.tripTime - 1) )}; // before they're there, however close they set out from
	keepQuiet(player);
}

// they're going somewhere else instead: what was waiting on this road comes when they set out on it again
function leaveRoad(player) {
	if(!player.nextMoment) return;
	player.nextMoment = player.roadStory = null;
}

// every tick on the road. Returns whether the cart stood still
function waitOnRoad(player) {
	let stoodStill = player.stuck;
	if(player.nextMoment && ticks >= player.nextMoment.at) {
		player.happening = player.nextMoment.name;
		player.nextMoment = null;
		player.stuck = true;
	}
	return stoodStill;
}

function arriveAfterStory(player) {
	if(!player.roadStory || player.village.name != player.roadStory.to) return; // they turned around: it waits until they do get there
	comeNext(player, player.roadStory.arrival);
	player.roadStory = null;
}

function comeNext(player, options=[]) {
	let next = options.find(option => fits(player, option) && (!option.ifSeen || player.momentsSeen.includes(option.ifSeen) ) );
	if(next && next.after)
		player.nextMoment = {name: next.to, at: ticks + next.after};
	else if(next)
		player.happening = next.to;
	else
		player.stuck = false; // and the road goes on
}

// the player made a choice, or read a moment that has none. If something follows at once, it's in player.happening
function finishMoment(player, choice) {
	let name = player.happening, moment = MOMENTS[name];
	if(!moment) return; // a second tap on the button while its window is still closing
	player.happening = null;
	player.momentsSeen.push(name);
	player.scenesSeen.push({title: moment.title, text: moment.text, art: moment.art}); // to read again
	if(moment.takesAll)
		for(let good of player.goods() )
			if(player.inventory[good] > 0) useCargo(player, good, player.inventory[good]);
	for(let part of [moment, choice || {}]) {
		for(let good in part.takes) {
			let left = part.takes[good] - player.useOwn(good, part.takes[good]);
			if(left > 0) useCargo(player, good, left);
		}
		for(let good in part.gives)
			if(player.takeAlong(good, part.gives[good]) < part.gives[good])
				player.finished.push({note: 'No room on you: you leave the ' + good + ' behind. (WIP)'});
		player.addFeed(part.feed || 0);
		for(let good in part.uses)
			player.useOwn(good, part.uses[good]);
		if(part.takesMoney)
			player.inventory.money = roundMoney(player.inventory.money * (1 - part.takesMoney) );
		player.slowedBy += part.slows || 0;
		openUp(player, part.opens || {});
	}
	comeNext(player, choice ? choice.then : moment.then);
	keepQuiet(player);
}
