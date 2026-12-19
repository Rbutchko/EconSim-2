// Scenes: short vignettes of what the player sees, the first time they arrive somewhere. What used to come with the seasons and
// the first purchase of a good is something Jones says now, on a visit (sayings in people.js).
// Under each one the player can read on: those are the longer texts in descriptions.js.
// These are placeholders Claude wrote from the descriptions, marked (WIP) until the author has rewritten or approved them. To change one, edit the text between the backticks (`).
// To add one, copy a whole { ... }, block.
//
// Reading should stay a reward, so scenes are spread out: only one waits at a time, and after each message it's quiet for a while.
// A scene that misses its moment isn't saved up. It comes the next time it fits. If several fit at once, the first one here wins.
//
// when: {arrive: 'Red Ridge'}, {buy: 'flour'} (just bought), {has: 'wheat'} (in the cart, or an order or a plan for it), or
//   {season: 'spring', before: 20}, from so many ticks before it begins. With after: 40, it still fits until so many ticks after
// now: true opens it right away, also when it should be quiet, because the player has to face it. Without it, it waits at the top of the page until they click it
// important: true gives it the seal that letters have, for a big moment in the story
// art: a picture in img/places. Placeholders have WIP in their name, and say so on the page. To replace one, add the final
//   picture without WIP in its name, and change the name here
// goods, firms: the descriptions to read on with. Leave out what there isn't
// opens: what the player can do from now on, like a letter's (see letters.js), e.g. {people: ['The mine lodge']}. Say so in the text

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
		title: 'The Road Turns Red',
		when: {arrive: 'Red Ridge'},
		art: 'red-ridge-WIP.svg',
		now: true,
		firms: ['mine'],
		opens: {people: ['The mine lodge']},
		text: `
The road turns red long before you see the town. Men are climbing out of a hole in the hillside, blinking at the daylight. It's hot down there, one of them tells you, and cramped, and you never stop listening to the roof. Then he notices the wheat. (WIP)

The miners have a lodge, and you are welcome to visit it: it's at the top of the Village tab. (WIP)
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
	}
];

// ---- how it works. No DOM in here; messages-ui.js shows them ----
// does a when (see above) fit now? Also for Jones' sayings in people.js. No when always fits
function fitsNow(player, when) {
	if(!when) return true;
	if(when.season) {
		let gone = ticks % SEASON_LENGTH;
		return (getSeasonName(currentSeason % 4 + 1) == when.season && SEASON_LENGTH - gone <= when.before)
			|| (getSeasonName(currentSeason) == when.season && gone < (when.after || 0) );
	}
	if(when.arrive)
		return player.village !== null && player.village.name == when.arrive;
	if(when.has)
		return player.inventory[when.has] > 0 || !!player.orders[when.has] || !!player.plans[when.has];
	return player.log.some(entry => entry.side == 'buy' && entry.good == when.buy && ticks - entry.tick <= JUST_BOUGHT);
}
const isDue = (player, scene)=> fitsNow(player, scene.when);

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
	if(scene.opens) openUp(player, scene.opens);
	keepQuiet(player);
}

// the longer texts to read on with
function descriptionsOf(scene) {
	return (scene.goods || []).map(good => GOOD_DESCRIPTIONS[good]).concat( (scene.firms || []).map(type => FIRM_DESCRIPTIONS[type]) ).filter(Boolean); // not every good or trade has one yet
}
