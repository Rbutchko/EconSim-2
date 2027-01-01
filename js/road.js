// What happens to the player on the road: moments in the story with choices, where what's in the cart decides what they can do.
// The words are in story/road.txt, under each moment's name: its title, text, its choices ('> ' lines, in the same order as
// choices below) and what it opens in words. Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
//
// A letter in letters.js starts one with onRoad. While it lasts the cart stands still, and time goes on.
//
// when: for one that happens on a certain hexagon or kind of land, as the cart gets into it. With chance and again, see happenings.js.
//   Without it, only something else starts it: a letter, a place (PLACES in villages.js) or another moment
// art: like a scene in scenes.js
// line: true for a small one: a note at the bottom of the page, while the cart rolls on. Nothing else here works with it but when, chance and again
// choices: what the player can do. Without any there's only a button to go on. What each button says is in story/road.txt
//   needs: only there if this is in the cart or on the player, like {bread: 2}. has: only if they have it on them (SLOTS in player.js),
//   like {armor: 1}. lacks: only if they don't
// takes: goods it uses up, like {bread: 2}: what the player has on them first, then the cart's. For a choice, or for a moment that has
//   none. takesAll: true takes everything in the cart, and nothing they have on them.
//   takesShare: a share of what's in the cart, like {meat: 0.2}. By chance, nothing takes more than a fifth of one good (Claude's rule in the design, 2026-12-28)
//   takesMoney: the share of the player's money it takes. uses: what it uses up of what they have on them, like {tools: 1}
// buys: true for a merchant who wants part of the load (offerAhead in happenings.js), and sells: true for the choice that takes the offer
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
	},

	// Somebody out in the red waste, the first time from Red Rock to Crestwood or back (the author's idea: "where you think you see
	// someone (it still needs to be peaceful; who it is isn't known yet)"). The road from Riverside goes through here too, but has the wheel
	figure: {
		when: {hexagon: [-11, 7], between: ['Red Rock', 'Crestwood']},
		art: 'red-waste-WIP.svg',
	},

	// Travelers with news and prices from where they came from (the author, 2026-12-19), on about every other trip. How often is Claude's guess
	traveler: {
		when: {onRoad: true, newsAhead: true},
		chance: 0.03, // for every hexagon: it was 0.08 when the villages were half as far apart
		again: 30,
		line: true,
	},

	// ---- by chance, with a choice: one a season at most (Claude's numbers, 2026-12-30) ----
	// Wolves in the dark forest smell the meat. Only once somebody has warned the player: the rancher, or Jones (people.js)
	wolves: {
		when: {land: 'The dark forest', needs: {meat: 20}, heard: 'wolves'},
		chance: 0.1,
		again: 2 * YEAR_LENGTH,
		choices: [
			{takesShare: {meat: 0.2}, then: [{to: 'wolvesFed'}]},
			{needs: {lumber: 5}, takes: {lumber: 5}, then: [{to: 'wolvesFire'}]},
			{has: {armor: 1}, then: [{to: 'wolvesWalked', after: 5}]}
		]
	},
	wolvesFed: {},
	wolvesFire: {},
	wolvesWalked: {},

	merchant: {
		when: {onRoad: true, buyerAhead: true},
		chance: 0.08,
		again: 2 * SEASON_LENGTH,
		buys: true,
		choices: [{sells: true}, {}]
	},

	// Somebody else's trouble, once. If the player helped, they turn up again a year later
	ditch: {
		when: {onRoad: true},
		chance: 0.03,
		choices: [
			{needs: {tools: 1}, takes: {tools: 1}, then: [{to: 'ditchMended'}]},
			{then: [{to: 'ditchPulled', after: 4}]},
			{}
		]
	},
	ditchMended: {},
	ditchPulled: {},
	ditchThanks: {
		when: {onRoad: true, ifSeen: ['ditchMended', 'ditchPulled'], ago: YEAR_LENGTH},
		chance: 0.15,
		gives: {bread: 4},
		feed: 9,
	}
};

// ---- how it works: in happenings.js. Here is what a letter starts, on the way to a village ----
// what comes in Red Rock once the trouble with the wheel is over. The story goes on after any of these: Jones (people.js), the steward (hall.js)
const AFTER_WHEEL = ['advice', 'afterStranger', 'impressed'];

// setting out: is there a letter with something waiting on this road?
function setOut(player, village) {
	if(!player.open) return;
	let letter = LETTERS.slice(0, player.lettersSent.length).find(letter => letter.onRoad && letter.onRoad.to == village.name && !hasHappened(player, letter.onRoad.moment) );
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

function arriveAfterStory(player) {
	if(!player.roadStory || player.village.name != player.roadStory.to) return; // they turned around: it waits until they do get there
	comeNext(player, player.roadStory.arrival);
	player.roadStory = null;
}
