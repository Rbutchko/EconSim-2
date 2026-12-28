// Scenes: short vignettes of what the player sees, the first time they arrive somewhere (or, for Riverside, where they start, leave it). What used to come with the seasons and
// the first purchase of a good is something Jones says now, on a visit (sayings in people.js).
// Under each one the player can read on: those are the longer texts in descriptions.js.
// The words are in story/scenes.txt, under each scene's id: its title, text, and '## night' for what it says at night (nightText).
// Placeholders Claude wrote are marked (WIP) until the author has rewritten or approved them.
// To add one, copy a whole { ... }, block, give it a new id, and write it in story/scenes.txt.
//
// Reading should stay a reward, so scenes are spread out: only one waits at a time, and after each message it's quiet for a while.
// A scene that misses its moment isn't saved up. It comes the next time it fits. If several fit at once, the first one here wins.
//
// when: {arrive: 'Red Rock'}, {leave: 'Riverside'} (on the road from there), {buy: 'flour'} (just bought), {has: 'wheat'} (in the cart, or an order or a plan for it), or
//   {season: 'spring', before: 20}, from so many ticks before it begins. With after: 40, it still fits until so many ticks after
// now: true opens it right away, also when it should be quiet, because the player has to face it. Without it, it waits at the top of the page until they click it
// music: true starts the music (music.js) when it's first read, unless the player has turned the music off
// night: true makes it night, see "day and night" below. '## night' in story/scenes.txt: what it says instead if the player sees it at night
// important: true gives it the seal that letters have, for a big moment in the story
// art: a picture in img/places, or a place's own, from PLACES in villages.js. Placeholders have WIP in their name, and say so on
//   the page. To replace one, add the final picture without WIP in its name, and change the name (a place's own, in PLACES)
// goods, firms: the descriptions to read on with. Leave out what there isn't
// opens: what the player can do from now on, like a letter's (see letters.js), e.g. {people: ['The mine lodge']}. Say so in the text

const QUIET_AT_START = 15;  // ticks after the opening until the first scene can come
const QUIET_TICKS = 150;    // and after every other message: half a year, so they stay a treat
const JUST_BOUGHT = 20;     // how long something still counts as just bought

const SCENES = [
	{
		// the player starts in Riverside, so it's seen the first time they leave, looking back
		id: 'leaving Riverside',
		when: {leave: 'Riverside'},
		art: placeCalled('Riverside').art,
		now: true,
		music: true, // the music starts here, the first time (music.js)
		night: true, // and night falls, until the player sets out from where they spend it (Red Rock, usually)
	},
	{
		id: 'arrive Red Rock',
		when: {arrive: 'Red Rock'},
		art: placeCalled('Red Rock').art,
		now: true,
		firms: ['mine'],
		opens: {people: ['The mine lodge']},
	},
	{
		id: 'arrive Crestwood',
		when: {arrive: 'Crestwood'},
		art: placeCalled('Crestwood').art,
		now: true,
		goods: ['lumber'],
		opens: {people: ['The inn', 'Mysterious sheep', 'Mr. Sheep'], tabs: ['village']}, // the tab is open already: this puts a star on it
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
const byNight = (art, night)=> (night && (PLACES.concat(Object.values(LANDS) ).find(place => place.art == art) || {}).nightArt) || art; // from PLACES in villages.js, and LANDS in ways.js

// Was this scene or letter seen at night? A letter is written at night if it's sent then, and the one still to be sent is
// read in the night or day it is now. Then it says its nightText, under its nightTitle, where it has them ('## night' in the story files)
const atNight = (player, message)=> (player.nightScenes || []).includes(message) || (message == nextLetter(player) && !!player.night);
const titleOf = (player, message)=> (message.nightTitle && atNight(player, message) ? message.nightTitle : message.title);
const textOf = (player, message)=> (message.nightText && atNight(player, message) ? message.nightText : message.text);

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
	if(player.night) (player.nightScenes = player.nightScenes || []).push(scene); // its night picture and words, also when read again by day
	player.scenesSeen.push(scene);
	player.unread.push(scene);
	if(scene.opens) openUp(player, scene.opens);
	keepQuiet(player);
}

// the longer texts to read on with
function descriptionsOf(scene) {
	return (scene.goods || []).map(good => GOOD_DESCRIPTIONS[good]).concat( (scene.firms || []).map(type => FIRM_DESCRIPTIONS[type]) ).filter(Boolean); // not every good or trade has one yet
}
