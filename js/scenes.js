// Scenes: short vignettes of what the player sees, the first time they arrive somewhere (or, for Riverside, where they start, leave it). What used to come with the seasons and
// the first purchase of a good is something Jones says now, on a visit (sayings in people.js).
// Under each one the player can read on: those are the longer texts in descriptions.js.
// These are placeholders Claude wrote from the descriptions, marked (WIP) until the author has rewritten or approved them. To change one, edit the text between the backticks (`).
// To add one, copy a whole { ... }, block.
//
// Reading should stay a reward, so scenes are spread out: only one waits at a time, and after each message it's quiet for a while.
// A scene that misses its moment isn't saved up. It comes the next time it fits. If several fit at once, the first one here wins.
//
// when: {arrive: 'Red Ridge'}, {leave: 'Riverside'} (on the road from there), {buy: 'flour'} (just bought), {has: 'wheat'} (in the cart, or an order or a plan for it), or
//   {season: 'spring', before: 20}, from so many ticks before it begins. With after: 40, it still fits until so many ticks after
// now: true opens it right away, also when it should be quiet, because the player has to face it. Without it, it waits at the top of the page until they click it
// music: true starts the music (music.js) when it's first read, unless the player has turned the music off
// night: true makes it night, see "day and night" below. nightText: what it says instead if the player sees it at night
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
		// the player starts in Riverside, so it's seen the first time they leave, looking back
		title: 'Leaving Riverside (WIP)',
		when: {leave: 'Riverside'},
		art: 'riverside-WIP.svg',
		now: true,
		music: true, // the music starts here, the first time (music.js)
		night: true, // and night falls, until the player sets out from where they spend it (Red Ridge, usually)
		text: `
As you look back on Riverside, a soft melody reaches you on the breeze from some tavern. It doesn't feel right to leave, but you're not sure you want to stay either.

The little canals and the river still glint in the fading light between the fields, still and quiet where whole families work boisterously by day: parents, grandparents, children, aunts, uncles, friends. The windmill still turns expectantly, as if ready to welcome everyone back again tomorrow when the world returns to life.

Ahead the road is calling you, behind you night is falling on the sleepy town, trees swaying in the breeze still visible far away now in the fading light. You can hear a faint sound of children playing and a family singing grace. You wonder if Riverside will ever feel like home.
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
It's dark by the time you reach Red Ridge, but you can feel the road turn to red dust under the wheels. Lanterns burn at the mouth of a hole in the hillside, and the last shift is climbing out of it by their light, coughing. It's hot down there, one of them tells you, and cramped, and you never stop listening to the roof. Then he holds up his lantern to your cart, and notices the wheat. (WIP)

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
`,
		nightText: `
You had expected a dark forest, with spirits in it. Instead the trees stand apart in the dry grass, each with its own pool of moonlight, and somebody here could tell you which branch will make a good axe handle. The houses are mud brick, with lamplight in their windows. Wood is for tools, and for the fire. (WIP)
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
	if(when.leave) // on the road, from there
		return player.village === null && !player.at && !!player.from && player.from.name == when.leave;
	if(when.has)
		return player.inventory[when.has] > 0 || !!player.orders[when.has] || !!player.plans[when.has];
	return player.log.some(entry => entry.side == 'buy' && entry.good == when.buy && ticks - entry.tick <= JUST_BOUGHT);
}
const isDue = (player, scene)=> fitsNow(player, scene.when);

// nothing new for a while, so the player can trade in peace
function keepQuiet(player, length=QUIET_TICKS) {
	player.quietUntil = ticks + length;
}

// ---- day and night ----
// Night is a moment in the story, not a time of day: ticks aren't hours. A scene with night: true makes it night (leaving
// Riverside the first time). It stays night at the next place the player arrives at, and turns to day when they set out from it
// again. While it's night, the pictures that have a night version show it (map-ui.js and messages-ui.js)
const NIGHT_ART = {'riverside-WIP.svg': 'riverside-night-WIP.svg', 'red-ridge-WIP.svg': 'red-ridge-night-WIP.svg', 'woodside-WIP.svg': 'woodside-night-WIP.svg'};
const byNight = (art, night)=> (night && NIGHT_ART[art]) || art;

function updateNight(player) {
	if(!player.night) return;
	if(player.village && !player.nightIn)
		player.nightIn = player.village.name; // where the night is spent
	else if(!player.village && player.nightIn && player.from && player.from.name == player.nightIn) { // setting out in the morning
		player.night = false;
		player.nightIn = null;
	}
}

// adds a scene that's happening now to the player's messages, if there's room for one. Each one only once
function noticeScenes(player) {
	updateNight(player);
	let roomForOne = player.unread.length == 0 && ticks >= player.quietUntil;
	let scene = SCENES.find(scene => (scene.now || roomForOne) && !player.scenesSeen.includes(scene) && isDue(player, scene) );
	if(!scene) return;
	if(scene.night) player.night = true;
	if(player.night) (player.nightScenes = player.nightScenes || []).push(scene); // its night picture, also when read again by day
	player.scenesSeen.push(scene);
	player.unread.push(scene);
	if(scene.opens) openUp(player, scene.opens);
	keepQuiet(player);
}

// the longer texts to read on with
function descriptionsOf(scene) {
	return (scene.goods || []).map(good => GOOD_DESCRIPTIONS[good]).concat( (scene.firms || []).map(type => FIRM_DESCRIPTIONS[type]) ).filter(Boolean); // not every good or trade has one yet
}
