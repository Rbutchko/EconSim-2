// The words of the story: letters, scenes, the road, people, descriptions, disasters and events. They live in the story folder, as
// plain text, so they can be written and changed without touching the code (story/README.md says how). The game reads them
// as it starts, and this puts each piece where the code above expects it: the letters into LETTERS, and so on.
// What a piece does (what it opens, what a choice needs) stays in the code, in the file named at the top of each story file.

const STORY_FILES = ['letters', 'scenes', 'road', 'people', 'descriptions', 'disasters', 'events', 'hall'];
let storyWarnings = []; // pieces the game doesn't know yet, and other things to look at: shown in the console

// ---- reading a story file ----
// A piece starts with '# name', a part of it with '## name'. Straight under a heading, short 'field: words' lines; then, after
// an empty line, the text itself. '> words' is a choice. A whole line in [square brackets] is a note, and the game skips it
function parseStory(source) {
	let pieces = [], piece = null, block = null;
	for(let line of source.replace(/\r/g, '').split('\n') ) {
		let heading = line.match(/^(#{1,2})\s+(.*?)\s*$/);
		if(heading) {
			block = {name: heading[2], lines: [], parts: []};
			if(heading[1] == '#' || !piece)
				pieces.push(piece = block);
			else
				piece.parts.push(block);
			continue;
		}
		if(/^\s*\[.*\]\s*$/.test(line) ) continue; // a note
		if(block) block.lines.push(line);
	}
	return pieces;
}

// a block's lines, split into its fields, choices and text. fieldNames: the fields it may have (lowercase, without spaces)
function readBlock(block, fieldNames=[]) {
	let fields = {}, choices = [], rest = [], fieldsOver = false, started = false;
	for(let line of block.lines) {
		if(line.trim() == '') { // the fields end at the first empty line under them
			if(started) fieldsOver = true;
		} else started = true;
		let field = !fieldsOver && line.match(/^\s*([A-Za-z][A-Za-z ]*?)\s*:\s+(.*?)\s*$/);
		if(field && fieldNames.includes(keyOf(field[1]) ) ) {
			fields[keyOf(field[1])] = {name: field[1].trim(), value: field[2]};
			continue;
		}
		if(line.trim() != '' && !/^\s*>/.test(line) ) fieldsOver = true;
		if(/^\s*>\s?/.test(line) )
			choices.push(line.replace(/^\s*>\s?/, '').trim() );
		else
			rest.push(line);
	}
	while(rest.length && rest[0].trim() == '') rest.shift(); // the empty lines around the text
	while(rest.length && rest[rest.length - 1].trim() == '') rest.pop();
	return {fields, choices, text: rest.join('\n')};
}
const keyOf = (name)=> name.toLowerCase().replace(/[\s_]/g, '');
const camel = (name)=> name.trim().toLowerCase().replace(/\s+(\w)/g, (all, letter)=> letter.toUpperCase() );
// text that's read as paragraphs, the way it was between backticks
const longText = (text)=> '\n' + text + '\n';
// a short line, like a hint: paragraphs in it become line breaks
const shortText = (text)=> text.split(/\n\s*\n/).map(part => part.replace(/\s*\n\s*/g, ' ').trim() ).join('<br><br>');

// ---- putting it in the game ----
function warnStory(file, text) {
	storyWarnings.push('story/' + file + '.txt: ' + text);
}
const findBy = (list, key, name)=> list.find(item => String(item[key]).toLowerCase() == name.toLowerCase() );
// the words after the first in a heading: '## tells strange' is 'strange'
const restOf = (name)=> name.split(/\s+/).slice(1).join(' ');
const firstOf = (name)=> name.split(/\s+/)[0].toLowerCase();

// what a piece opens is told in its opens: {inWords}
function setUnlocks(target, text) {
	if(target == OPENING) target.inWords = text;
	else (target.opens = target.opens || {}).inWords = text;
}

// fields on target: title, hint, ... An 'unlocks' line is what it opens, in words
function putFields(target, fields) {
	for(let key in fields) {
		if(key == 'unlocks') setUnlocks(target, fields[key].value);
		else target[key] = fields[key].value;
	}
}

// '## night': what a scene or letter says at night, under its own title if it has one. Left empty, the day's words go at night too
function putNight(target, part) {
	let night = readBlock(part, ['title']);
	if(night.fields.title) target.nightTitle = night.fields.title.value;
	if(night.text.trim() ) target.nightText = longText(night.text);
}

// the words on a visit's choices, in the same order as in js/people.js
function putChoices(name, scene, says) {
	let choices = scene.choices || [];
	says.forEach( (say, i)=> {
		if(choices[i]) choices[i].say = say;
		else warnStory('people', '"' + name + '" has a choice "' + say + '" that js/people.js doesn\'t have yet');
	});
}

// how each file's pieces find their place
const STORY_PLACES = {
	letters: (piece)=> {
		let target = keyOf(piece.name) == 'opening' ? OPENING : findBy(LETTERS, 'id', restOf(piece.name) || piece.name);
		if(!target) return 'there is no letter called "' + piece.name + '" in js/letters.js yet';
		let main = readBlock(piece, ['title', 'hint', 'carthint', 'unlocks']);
		putFields(target, main.fields);
		if(main.text) target.text = longText(main.text);
		for(let part of piece.parts) {
			let block = readBlock(part);
			if(firstOf(part.name) == 'unlocks') {
				setUnlocks(target, shortText(block.text) );
				continue;
			}
			if(firstOf(part.name) == 'night') { // what it says if it's written at night: its own title, if it has one, and text
				putNight(target, part);
				continue;
			}
			// an insert: '## road stranger' is what {road} says after the moment 'stranger', and '## road' what it says otherwise
			let options = (target.inserts || {})[firstOf(part.name)], seen = restOf(part.name);
			let option = options && options.find(option => seen ? String(option.ifSeen).toLowerCase() == seen.toLowerCase() : !option.ifSeen);
			if(!option) {
				warnStory('letters', '"' + piece.name + '" has a part "' + part.name + '" that the letter in js/letters.js doesn\'t have yet');
				continue;
			}
			option.text = shortText(block.text);
		}
	},
	scenes: (piece)=> {
		let target = findBy(SCENES, 'id', piece.name);
		if(!target) return 'there is no scene called "' + piece.name + '" in js/scenes.js yet';
		let main = readBlock(piece, ['title']);
		putFields(target, main.fields);
		if(main.text) target.text = longText(main.text);
		for(let part of piece.parts) {
			if(firstOf(part.name) != 'night') {
				warnStory('scenes', '"' + piece.name + '" has a part "' + part.name + '" that scenes don\'t have');
				continue;
			}
			putNight(target, part);
		}
	},
	road: (piece)=> {
		let target = MOMENTS[piece.name] || MOMENTS[Object.keys(MOMENTS).find(name => name.toLowerCase() == piece.name.toLowerCase() )];
		if(!target) return 'there is no moment called "' + piece.name + '" in js/road.js yet';
		let main = readBlock(piece, ['title', 'unlocks']);
		putFields(target, main.fields);
		if(main.text) target.text = longText(main.text);
		main.choices.forEach( (say, i)=> {
			if(target.choices && target.choices[i]) target.choices[i].say = say;
			else warnStory('road', '"' + piece.name + '" has a choice "' + say + '" that js/road.js doesn\'t have yet');
		});
		if( (target.choices || []).length > main.choices.length)
			warnStory('road', '"' + piece.name + '" has ' + target.choices.length + ' choices in js/road.js, but only ' + main.choices.length + ' here');
		for(let part of piece.parts) {
			if(firstOf(part.name) == 'unlocks') setUnlocks(target, shortText(readBlock(part).text) );
			else warnStory('road', '"' + piece.name + '" has a part "' + part.name + '" that moments don\'t have');
		}
	},
	people: (piece)=> {
		if(keyOf(piece.name) == 'tradegone') { // what news-tellers say when a trade has died out in a village
			TRADE_GONE = shortText(readBlock(piece).text);
			return;
		}
		let person = findBy(PEOPLE, 'name', piece.name);
		if(!person) return 'there is nobody called "' + piece.name + '" in js/people.js yet';
		let main = readBlock(piece, ['about', 'listen', 'leave']);
		putFields(person, main.fields);
		if(main.text) person.text = longText(main.text);
		if(person.choices) putChoices(piece.name, person, main.choices);
		else person.says = main.choices;
		for(let part of piece.parts) {
			let kind = firstOf(part.name), name = restOf(part.name);
			let again = part.name.replace(/\s+again$/i, ''), scenes = person.scenes || {};
			if(kind == 'story' && person.stories) { // a story to listen to: nothing more is needed in the code
				let block = readBlock(part, ['later', 'leave']);
				(person.scenes = scenes)[name] = {story: true, later: !!block.fields.later, text: longText(block.text)};
				if(block.fields.leave) scenes[name].leave = block.fields.leave.value; // its own words on the button to leave
			} else if(again != part.name && again in scenes) {
				scenes[again].again = longText(readBlock(part).text);
			} else if(part.name in scenes) {
				let block = readBlock(part, ['hear', 'leave', 'unlocks']);
				putFields(scenes[part.name], block.fields);
				scenes[part.name].text = longText(block.text);
				putChoices(piece.name + ', ' + part.name, scenes[part.name], block.choices);
			} else if(kind == 'answers') {
				person.answers = longText(readBlock(part).text);
			} else if(kind == 'feed' && person.sellsFeed) {
				person.feed = longText(readBlock(part).text);
			} else if(kind == 'tells') {
				let tells = person.tells && (person.tells[name] || person.tells[Object.keys(person.tells).find(key => key.toLowerCase() == name.toLowerCase() )]);
				if(!tells) {
					warnStory('people', piece.name + ' has "' + part.name + '", but nothing to tell by that name in js/people.js yet');
					continue;
				}
				let block = readBlock(part, ['intro', 'unlocks']);
				putFields(tells, block.fields);
				tells.text = longText(block.text);
			} else if(kind == 'first') { // '## first visit'
				person.firstVisit = longText(readBlock(part).text);
			} else if(kind == 'idle') {
				(person.idle = person.idle || {sayings: []}).opening = longText(readBlock(part).text);
			} else if(kind == 'saying') {
				let saying = person.idle && findBy(person.idle.sayings, 'id', name);
				if(!saying) {
					warnStory('people', piece.name + ' has "' + part.name + '", but no saying by that name in js/people.js yet');
					continue;
				}
				saying.text = longText(readBlock(part).text);
			} else if(kind == 'sold' && person.sellsCart) {
				let block = readBlock(part, ['about']);
				person.sold = longText(block.text);
				if(block.fields.about) person.soldAbout = block.fields.about.value;
			} else if(kind == 'lends' && person.lends) {
				putFields(person.lends, readBlock(part, ['offer', 'take']).fields);
			} else if(kind == 'bank' && person.bank) {
				putFields(person.bank, readBlock(part, ['offer', 'owing', 'full', 'empty', 'borrow', 'part', 'all']).fields);
			} else if(kind == 'leaving' && person.lends) {
				person.leaving = longText(readBlock(part).text);
			} else if(kind == 'away' && person.lends) {
				let block = readBlock(part, ['about']);
				person.away = {about: block.fields.about ? block.fields.about.value : person.about, text: longText(block.text)};
			} else if(kind == 'spots' && person.spots) {
				putFields(person.spots, readBlock(part, ['offer', 'take']).fields);
			} else if(kind == 'stock' || kind == 'season' || kind == 'ranches') {
				// any 'name: words' lines: the stock levels (plenty, enough, running low, almost none, completely out), the seasons, or how the ranches are doing
				let lines = {};
				for(let line of part.lines) {
					let field = line.match(/^\s*([A-Za-z][A-Za-z ]*?)\s*:\s+(.*?)\s*$/);
					if(field) lines[field[1].trim().toLowerCase()] = field[2];
				}
				person[kind] = lines;
			} else
				warnStory('people', piece.name + ' has a part "' + part.name + '" that people don\'t have');
		}
	},
	descriptions: (piece)=> {
		let kinds = {good: GOOD_DESCRIPTIONS, trade: FIRM_DESCRIPTIONS, topic: TOPIC_DESCRIPTIONS}, kind = kinds[firstOf(piece.name)];
		if(!kind) return '"' + piece.name + '" should start with good, trade or topic';
		kind[restOf(piece.name).toLowerCase()] = longText(readBlock(piece).text);
	},
	hall: (piece)=> {
		if(['buttons', 'lines', 'things'].includes(keyOf(piece.name) ) ) { // the words on the hall's buttons, its other short lines, and about special things
			let into = {buttons: HALL_BUTTONS, lines: HALL_LINES, things: THING_WORDS}[keyOf(piece.name)];
			for(let line of piece.lines) {
				let field = line.match(/^\s*([A-Za-z][A-Za-z ]*?)\s*:\s+(.*?)\s*$/);
				if(field) into[keyOf(field[1])] = field[2];
			}
			return;
		}
		let target = keyOf(piece.name) == 'hall' ? HALL : findBy(HALL_ASKS, 'name', piece.name);
		if(!target) return 'there is nobody called "' + piece.name + '" in HALL_ASKS in js/hall.js yet';
		// the words on a button, if not the usual: hear brings them in, the others answer them
		let main = readBlock(piece, ['hear', 'agreebutton', 'nonebutton', 'declinebutton', 'waitbutton', 'whybutton', 'pressbutton', 'letgobutton', 'reachbutton', 'downbutton', 'countdown']);
		for(let key in main.fields) target[key] = main.fields[key].value;
		if(main.text) target[target == HALL ? 'text' : 'offer'] = longText(main.text);
		const PARTS = target == HALL ? ['results'] : hallParts(target);
		for(let part of piece.parts) {
			let kind = keyOf(part.name); // '## let go' is letgo
			let block = readBlock(part, ['button', 'noore', 'notools', 'nomoney', 'noroom', 'nostock']); // a part can carry the words of the button that leads to it
			for(let key in block.fields) (target.buttons = target.buttons || {})[key == 'button' ? kind : key] = block.fields[key].value;
			if(PARTS.includes(kind) ) target[kind] = longText(block.text);
			else warnStory('hall', piece.name + ' has a part "' + part.name + '" that the hall doesn\'t have');
		}
	},
	events: (piece)=> {
		let event = YEAR_EVENTS[piece.name.toLowerCase()];
		if(!event) return 'there is no event called "' + piece.name + '" in js/events.js yet';
		putFields(event, readBlock(piece, ['title', 'now', 'expect', 'coming', 'elsewhere']).fields);
	},
	disasters: (piece)=> {
		let disaster = DISASTERS[piece.name.toLowerCase()];
		if(!disaster) return 'there is no disaster called "' + piece.name + '" in js/disasters.js yet';
		for(let part of piece.parts) {
			let kind = firstOf(part.name), name = restOf(part.name);
			let block = readBlock(part, ['coming', 'now', 'homecoming', 'homenow', 'hurry', 'none', 'sold', 'gave', 'offer', 'take']);
			if(kind == 'news' || kind == 'help')
				disaster[kind] = longText(block.text);
			else if(kind == 'thanks')
				(disaster.thanks = disaster.thanks || {})[name.toLowerCase()] = longText(block.text);
			else if(['rumor', 'sign', 'jones', 'asks'].includes(kind) ) {
				let into = disaster[kind] = disaster[kind] || {};
				for(let key in block.fields)
					into[camel(block.fields[key].name)] = block.fields[key].value;
			} else
				warnStory('disasters', piece.name + ' has a part "' + part.name + '" that disasters don\'t have');
		}
	}
};

// puts one story file's text into the game
function applyStory(file, source) {
	for(let piece of parseStory(source) ) {
		let problem = STORY_PLACES[file](piece);
		if(problem) warnStory(file, problem + ' (fine for a piece still being written)');
	}
}

// In the browser: reads every story file, then puts them in. A promise, so the game can wait for it
function loadStory() {
	return Promise.all(STORY_FILES.map(file => fetch('story/' + file + '.txt', {cache: 'no-cache'}).then(response => {
		if(!response.ok) throw new Error('story/' + file + '.txt: ' + response.status);
		return response.text();
	}) ) ).then(sources => {
		storyWarnings = [];
		STORY_FILES.forEach( (file, i)=> applyStory(file, sources[i]) );
		for(let warning of storyWarnings) console.warn(warning);
	});
}
