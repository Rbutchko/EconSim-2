// What happens to the player on the road: moments in the story with choices, where what's in the cart decides what they can do.
// The texts are placeholders Claude wrote to the author's plan, marked (WIP) until the author has rewritten or approved them.
// To change one, edit the text between the backticks (`).
//
// A letter in letters.js starts one with onRoad. While it lasts the cart stands still, and time goes on.
//
// title, text, art: like a scene in scenes.js
// choices: what the player can do. Without any there's only a button to go on
//   say: what the button says
//   needs: only there if this is in the cart, like {bread: 2}
// takes: goods it uses up, like {bread: 2}. For a choice, or for a moment that has none
// gives: for the player's own corner of the cart, like {food: 2, tools: 1}
// opens: what the player can do from now on, like in a letter. inWords tells them
// then: what comes next. The first one that fits: {to: name, after: ticks to wait, needs, ifSeen: only after that other moment}.
//   Without it, the road goes on

const MOMENTS = {
	wheel: {
		title: 'The Wheel',
		text: `
There's a crack, the cart drops to one side, and then it is very quiet. The wheel lies in the grass, still turning.

You find the iron pin that should have held it. It didn't snap. Somebody cut it halfway through, and let the road do the rest. (WIP)
`,
		choices: [
			{say: 'Fix it with tools from the cart', needs: {tools: 1}, takes: {tools: 1}, gives: {tools: 1}, then: [{to: 'fixed'}]},
			{say: 'Bend a new pin out of some metal', needs: {metal: 1}, takes: {metal: 1}, then: [{to: 'juryRigged', after: 3}]},
			{say: 'Wait for someone to come by', then: [{to: 'hungry', after: 8, needs: {bread: 2} }, {to: 'stranger', after: 15}]}
		]
	},
	fixed: {
		title: 'The Right Tool',
		text: `
You untie one of the bundles you meant to sell. A hammer, a punch, an old nail cut down to size, and the wheel is back on before the dust has settled. You decide not to sell this set. It can ride up front, with you.

Whoever cut that pin was counting on you not having it. (WIP)
`
	},
	juryRigged: {
		title: 'Good Enough',
		text: `
With a flat stone for an anvil and another for a hammer, you beat a piece of metal into something that looks a little like a pin. It's the ugliest thing you have ever made. It holds. You drive on slowly, listening to every creak. (WIP)
`
	},
	hungry: {
		title: 'An Empty Road',
		text: `
Nobody comes. The sun moves a little. There's bread in the cart behind you, and your stomach has noticed it too. (WIP)
`,
		choices: [
			{say: 'Eat some of the bread', needs: {bread: 2}, takes: {bread: 2}, then: [{to: 'critter'}]},
			{say: 'Save it for Red Ridge', then: [{to: 'stranger', after: 7}]}
		]
	},
	critter: {
		title: 'The Thief',
		gives: {tools: 1},
		text: `
You sit down against the good wheel and eat, and for a moment nothing is wrong at all. Then something small and brown shoots out of the grass, takes the other loaf, which is nearly as big as it is, and runs.

You run after it, through a ditch and under a hedge, where it drops the loaf, looks at you, and takes it up again. You let it. At your feet lies a bag of tools, dry and nearly new. Nobody loses a thing like that so close to the road.

You fix the wheel with them, and keep the bag. (WIP)
`
	},
	stranger: {
		title: 'A Stranger',
		text: `
The shadows are long when somebody finally comes along, leading a mule. They look at the wheel, then at the pin, and say nothing for a while. Then they take a hammer out of their bag and go to work.

"Keep some tools with you," they say when it's done, "and something to eat. Not for selling. For you. You're the second one this month." You ask who the first one was, but the mule is already walking. (WIP)
`
	},

	// in Red Ridge afterwards
	advice: {
		title: 'What the Foreman Said',
		gives: {food: 2},
		opens: {
			people: ['Jones', 'The baker', 'The smith', 'The mine lodge'],
			tabs: ['village'],
			inWords: 'You can now visit people: look at the top of the Village tab. There is a corner in your cart for your own things, so they take no room from your goods. Every trip you eat some food, and without any you travel slower. The smith here sells tools, the baker in Riverside sells food, and the miners have a lodge where you are welcome now. (WIP)'
		},
		text: `
The foreman is the first to see your cart come in. He turns the cut pin over in his enormous hand, and then he looks at you as if you were the one who did it.

"You got lucky. Next time there may be nothing in that cart to help you. What you sell is for other people. Keep some tools in there for yourself, and something to eat." He finds you a proper pin, and then, shaking his head, two loaves of bread from the lodge. "The smith down the row sells tools. When you're back in Riverside, go and see the baker. And come by the lodge, next time. The men will want to hear about this." (WIP)
`
	},
	afterStranger: {
		title: 'A Proper Pin',
		gives: {food: 2},
		opens: {
			people: ['Jones', 'The baker', 'The smith', 'The mine lodge'],
			tabs: ['village'],
			inWords: 'You can now visit people: look at the top of the Village tab. There is a corner in your cart for your own things, so they take no room from your goods. Every trip you eat some food, and without any you travel slower. The smith here sells tools, the baker in Riverside sells food, and the miners have a lodge where you are welcome now. (WIP)'
		},
		text: `
The foreman listens to your story with his arms folded, and fetches you a proper pin from the smith down the row. He doesn't know anyone with a mule. "But they were right," he says. "The smith sells tools, and the baker in Riverside will pack you something to eat."

He gives you two loaves of bread from the lodge to begin with, and won't hear of money. "Come by the lodge, next time. The men will want to hear about this." (WIP)
`
	}
};

// ---- how it works. No DOM in here; messages-ui.js shows them ----
const hasAll = (player, goods)=> Object.keys(goods || {}).every(good => player.inventory[good] >= goods[good]);
const choicesOf = (player, moment)=> (moment.choices || []).filter(choice => hasAll(player, choice.needs) );

// setting out: is there a letter with something waiting on this road?
function setOut(player, village) {
	if(!player.open) return;
	let letter = LETTERS.slice(0, player.lettersSent.length).find(letter => letter.onRoad && letter.onRoad.to == village.name && !player.momentsSeen.includes(letter.onRoad.moment) );
	if(!letter) return;
	player.roadStory = letter.onRoad;
	player.nextMoment = {name: letter.onRoad.moment, at: ticks + letter.onRoad.after};
	keepQuiet(player);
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
	if(!player.roadStory) return;
	comeNext(player, player.roadStory.arrival);
	player.roadStory = null;
}

function comeNext(player, options=[]) {
	let next = options.find(option => hasAll(player, option.needs) && (!option.ifSeen || player.momentsSeen.includes(option.ifSeen) ) );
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
	player.happening = null;
	player.momentsSeen.push(name);
	player.scenesSeen.push({title: moment.title, text: moment.text, art: moment.art}); // to read again
	for(let part of [moment, choice || {}]) {
		for(let good in part.takes)
			useCargo(player, good, part.takes[good]);
		for(let kind in part.gives)
			player.supplies[kind] = Math.min(SUPPLIES[kind].room, player.supplies[kind] + part.gives[kind]);
		openUp(player, part.opens || {});
	}
	comeNext(player, choice ? choice.then : moment.then);
	keepQuiet(player);
}
