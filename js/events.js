const SEASON_LENGTH = 75; // ticks. Under two round trips between Riverside and Red Rock
const YEAR_LENGTH = SEASON_LENGTH*4;
const MAX_SHORT_EVENT_LENGTH = 600; //evntually will be more complicated than this, different lengths in different places

const WINTER = 1;
const SPRING = 2;
const SUMMER= 3;
const FALL = 4;

let currentSeason = WINTER;

// the year a tick falls in, counting from 1
const yearOf = (tick)=> Math.floor(tick / YEAR_LENGTH) + 1;

//increments currentSeason variable
function changeSeason() {
	currentSeason++;
	if(currentSeason > 4) {
		currentSeason = 1;
	}
}

function getSeasonName(seasonNum) {
	return ['winter','spring','summer','fall'][seasonNum-1];
}

// inventory numbers are multiplied against the produced good
// Mills turn by the river: it freezes in winter, runs high in spring and low in summer. Dough rises slowly in the cold,
// and forges are hard to bear in the heat. Keep these mild: much stronger ones starve a quarter of the people
const SEASONS = {
	[WINTER]: {
	   'money' : 1.1,
		'bread' : 0.9,
		'ore'   : 1.1,
		'lumber': .9,
		'metal' : 1.2,
		'wheat' : .5,
		'flour' : 0.8,
		'tools' : 1,
		'labor' : 1,
		'wool'  : .9,
		'clothes': 1,
		'skins' : 1,
		'leather': 1,
		'shoes' : 1,
		'meat'  : 1.1,
		'arrows': 1,
		'armor' : 1,
		'books' : 1
	},
	[SPRING]: {
		'money' : 1,
		'bread' : 1,
		'ore'   : 1,
		'lumber': 1.2,
		'metal' : 1,
		'wheat' : 1,
		'flour' : 1.3,
		'tools' : 1,
		'labor' : 1,
		'wool'  : 1.3,
		'clothes': 1,
		'skins' : 0.9,
		'leather': 1,
		'shoes' : 1,
		'meat'  : .9,
		'arrows': 1,
		'armor' : 1,
		'books' : 1
	},
	[SUMMER]: {
		'money' : .9,
		'bread' : 1.1,
		'ore'   : .8,
		'lumber': 1.1,
		'metal' : 0.8,
		'wheat' : 2,
		'flour' : 0.7,
		'tools' : 0.9,
		'labor' : 1,
		'wool'  : 1,
		'clothes': 1,
		'skins' : 0.9,
		'leather': 1,
		'shoes' : 1,
		'meat'  : .9,
		'arrows': 1,
		'armor' : 1,
		'books' : 1
	},
	[FALL]: {
		'money' : 1,
		'bread' : 1,
		'ore'   : 1.1,
		'lumber': 1,
		'metal' : 1.1,
		'wheat' : 1,
		'flour' : 1.1,
		'tools' : 1.1,
		'labor' : 1,
		'wool'  : .9,
		'clothes': 1,
		'skins' : 1.2,
		'leather': 1,
		'shoes' : 1,
		'meat'  : 1.1,
		'arrows': 1,
		'armor' : 1,
		'books' : 1
	}
};

// How strong the seasons are: 1 is the table above, 0.5 is half as far from each good's average over the year, so about as much is made
// in a year either way. With gentler seasons, prices differ less through the year and more steadily between the villages, so carrying goods
// pays better next to waiting (the author's idea, 2026-12-24)
const SEASON_STRENGTH = 0.75;
for(let good in SEASONS[WINTER]) {
	let all = [WINTER, SPRING, SUMMER, FALL].map(season => SEASONS[season]), usual = all.reduce( (sum, season)=> sum + season[good], 0) / all.length;
	for(let season of all) season[good] = usual + (season[good] - usual) * SEASON_STRENGTH;
}

// frequency is odds event occurs relative to other events
const YEAR_EVENTS = {
	'rename this 1': {
		'frequency': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	},
	'rename this 2': {
		'frequency': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	},
	'rename this 3': {
		'frequency': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	}
};

// length is durration of event, percentage of max short event length
const SHORT_EVENTS = {
	'rename this 1': {
		'frequency': 0,
		'length': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	},
	'rename this 2': {
		'frequency': 0,
		'length': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	},
	'rename this 3': {
		'frequency': 0,
		'length': 0,

		'money' : 0,
		'bread' : 0,
		'ore'   : 0,
		'lumber': 0,
		'metal' : 0,
		'wheat' : 0,
		'flour' : 0,
		'tools' : 0
	}
};
