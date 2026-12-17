// Scenes: short vignettes of what the player sees, the first time they arrive somewhere or buy something.
// Under each one the player can read on: those are the longer texts in descriptions.js.
// These are placeholders Claude wrote from the descriptions, marked (WIP) until the author has rewritten or approved them. To change one, edit the text between the backticks (`).
// To add one, copy a whole { ... }, block. If several are due at once, they come in the order they have here.
//
// when: {arrive: 'Red Ridge'} or {buy: 'flour'}
// goods, firms: the descriptions to read on with. Leave out what there isn't

const SCENES = [
	{
		title: 'The Fields of Riverside',
		when: {arrive: 'Riverside'},
		firms: ['farm'],
		text: `
Little canals glint between the fields, and everyone you can see is at work in them: parents, grandparents, children. Beyond the last field stands the noble house. It lives on whatever they can grow beyond their own supper. (WIP)
`
	},
	{
		title: 'A Handful of Grain',
		when: {buy: 'wheat'},
		goods: ['wheat'],
		text: `
You run the wheat through your fingers before the sacks are tied. It's only the seed of a grass, really, after thousands of years of farmers keeping the best of it. Cathedrals have been built on this. (WIP)
`
	},
	{
		title: 'The Road Turns Red',
		when: {arrive: 'Red Ridge'},
		firms: ['mine'],
		text: `
The road turns red long before you see the town. Men are climbing out of a hole in the hillside, blinking at the daylight. It's hot down there, one of them tells you, and cramped, and you never stop listening to the roof. Then he notices the wheat. (WIP)
`
	},
	{
		title: 'Not Much of a Forest',
		when: {arrive: 'Woodside'},
		goods: ['lumber'],
		text: `
You had expected a dark forest, with spirits in it. Instead the trees stand apart in the dry grass, each with its own patch of shade, and somebody here could tell you which branch will make a good axe handle. The houses are mud brick. Wood is for tools, and for the fire. (WIP)
`
	},
	{
		title: 'The Daily Grind',
		when: {buy: 'flour'},
		goods: ['flour'],
		firms: ['mill'],
		text: `
One heavy stone turns over another, all day long, and the whole mill hums with it. The miller weighs everything twice and explains nothing. On your way out, a woman with a small grindstone under her arm looks at the mill, then at you, and keeps walking. (WIP)
`
	},
	{
		title: 'A Warm Loaf',
		when: {buy: 'bread'},
		goods: ['bread'],
		firms: ['baker'],
		text: `
You smell the bakery well before you see it. Someone cut this wheat, someone threshed it, someone ground it, and the baker has been up since the middle of the night to bring it all together. You eat one loaf before the cart is loaded. It was still warm. (WIP)
`
	},
	{
		title: 'Just a Rock',
		when: {buy: 'ore'},
		goods: ['ore'],
		text: `
It looks like any other rock. The foreman turns a piece over in his enormous hand until a dull streak catches the light. Useless, he says, and drops it in your cart. For now. (WIP)
`
	},
	{
		title: 'Nothing Thrown Away',
		when: {buy: 'metal'},
		goods: ['metal'],
		text: `
The bar is small, and much heavier than it looks. In the corner of the refinery is a heap of broken hinges and worn-out blades, waiting to be melted down and made into something again. Nobody here throws metal away. (WIP)
`
	}
];

// ---- how it works. No DOM in here; scenes-ui.js shows them ----
// Only where it happens: nothing is due on the road, and a scene about buying something belongs to the village it was bought in.
// If the player leaves before seeing that one, it waits until they buy it again
function isDue(player, scene) {
	if(player.village === null) return false;
	if(scene.when.arrive)
		return player.village.name == scene.when.arrive;
	return player.log.some(entry => entry.side == 'buy' && entry.good == scene.when.buy && entry.tick >= player.visit.tick);
}

// The scene to show now, or undefined. It stays until the player closes it or leaves the village, and is never shown again
function currentScene(player) {
	if(!player.scene)
		player.scene = SCENES.find(scene => !player.scenesSeen.includes(scene) && isDue(player, scene) );
	if(player.scene && !player.scenesSeen.includes(player.scene) )
		player.scenesSeen.push(player.scene);
	return player.scene;
}

// the longer texts to read on with
function descriptionsOf(scene) {
	return (scene.goods || []).map(good => GOOD_DESCRIPTIONS[good]).concat( (scene.firms || []).map(type => FIRM_DESCRIPTIONS[type]) );
}
