// Scenes: short vignettes of what the player sees, the first time they arrive somewhere or buy something.
// Under each one the player can read on: those are the longer texts in descriptions.js.
// These are placeholders Claude wrote from the descriptions, marked (WIP) until the author has rewritten or approved them. To change one, edit the text between the backticks (`).
// To add one, copy a whole { ... }, block.
//
// Reading should stay a reward, so scenes are spread out: only one waits at a time, and after each message it's quiet for a while.
// A scene that misses its moment isn't saved up. It comes the next time it fits. If several fit at once, the first one here wins.
//
// when: {arrive: 'Red Ridge'}, {buy: 'flour'}, or {season: 'spring', before: 20}, from so many ticks before it begins.
//   With after: 40, it still fits until so many ticks after
// now: true opens it right away, also when it should be quiet, because the player has to face it. Without it, it waits at the top of the page until they click it
// important: true gives it the seal that letters have, for a big moment in the story
// art: a picture in img/places. Placeholders have WIP in their name, and say so on the page. To replace one, add the final
//   picture without WIP in its name, and change the name here
// goods, firms: the descriptions to read on with. Leave out what there isn't

const QUIET_AT_START = 15;  // ticks after the opening until the first scene can come
const QUIET_TICKS = 150;    // and after every other message: half a year, so they stay a treat
const JUST_BOUGHT = 20;     // how long something still counts as just bought

const SCENES = [
	{
		title: 'The Fields of Riverside',
		when: {arrive: 'Riverside'},
		art: 'riverside-WIP.svg',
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
		art: 'red-ridge-WIP.svg',
		now: true,
		firms: ['mine'],
		text: `
The road turns red long before you see the town. Men are climbing out of a hole in the hillside, blinking at the daylight. It's hot down there, one of them tells you, and cramped, and you never stop listening to the roof. Then he notices the wheat. (WIP)
`
	},
	{
		title: 'Not Much of a Forest',
		when: {arrive: 'Woodside'},
		art: 'woodside-WIP.svg',
		now: true,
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
The bar is small, and much heavier than it looks. You feel it in your back when you lift it, and the axle creaks when it goes in. A cart that takes two hundred sacks of wheat takes only half as many of these.

In the corner of the refinery is a heap of broken hinges and worn-out blades, waiting to be melted down and made into something again. Nobody here throws metal away. (WIP)
`
	},
	{
		title: 'The First Frost',
		when: {season: 'winter', before: 5, after: 45},
		text: `
There's ice along the edge of the river this morning. The millwheels will turn slowly now, and not much will grow before spring. Behind every door, somebody is counting sacks. (WIP)
`
	},
	{
		title: 'High Water',
		when: {season: 'spring', before: 20},
		text: `
The snow is melting, and the river is loud. Soon the millwheels will race. But the barns are nearly empty, and the new wheat is still only green. No one is hungrier than a village in spring. (WIP)
`
	},
	{
		title: 'Gold in the Fields',
		when: {season: 'summer', before: 20},
		text: `
The fields are turning gold. Soon everyone who can hold a sickle will be out there, and there will be more wheat than anyone knows what to do with. The river is getting low, though, and a millwheel needs water. (WIP)
`
	},
	{
		title: 'Full Barns',
		when: {season: 'fall', before: 20},
		text: `
The barns are full, and wheat is hardly worth the trouble of carrying it. Nobody seems worried about winter yet. Somebody probably should be. (WIP)
`
	}
];

// ---- how it works. No DOM in here; messages-ui.js shows them ----
function isDue(player, scene) {
	if(scene.when.season) {
		let gone = ticks % SEASON_LENGTH;
		return (getSeasonName(currentSeason % 4 + 1) == scene.when.season && SEASON_LENGTH - gone <= scene.when.before)
			|| (getSeasonName(currentSeason) == scene.when.season && gone < (scene.when.after || 0) );
	}
	if(scene.when.arrive)
		return player.village !== null && player.village.name == scene.when.arrive;
	return player.log.some(entry => entry.side == 'buy' && entry.good == scene.when.buy && ticks - entry.tick <= JUST_BOUGHT);
}

// nothing new for a while, so the player can trade in peace
function keepQuiet(player, length=QUIET_TICKS) {
	player.quietUntil = ticks + length;
}

// adds a scene that's happening now to the player's messages, if there's room for one. Each one only once
function noticeScenes(player) {
	let roomForOne = player.unread.length == 0 && ticks >= player.quietUntil;
	let scene = SCENES.find(scene => (scene.now || roomForOne) && !player.scenesSeen.includes(scene) && isDue(player, scene) );
	if(!scene) return;
	player.scenesSeen.push(scene);
	player.unread.push(scene);
	keepQuiet(player);
}

// the longer texts to read on with
function descriptionsOf(scene) {
	return (scene.goods || []).map(good => GOOD_DESCRIPTIONS[good]).concat( (scene.firms || []).map(type => FIRM_DESCRIPTIONS[type]) ).filter(Boolean); // not every good or trade has one yet
}
