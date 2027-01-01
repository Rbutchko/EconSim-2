#!/usr/bin/env node
// Do the story files fit the game? Run this after changing story/*.txt or the story's code (letters.js, scenes.js, road.js,
// people.js, descriptions.js, disasters.js, events.js):
//
//   npm run story
//
// It reads the story files the way the game does (js/story.js), and lists every piece the game doesn't know yet (a letter
// or moment still being written, or a name that's spelled differently), and everything the game has that still has no words.
// The browser's console shows the first list too. Exits 1 if anything in the game has no words, or names clash.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['main', 'villages', 'ways', 'parties', 'needs', 'firms', 'nobles', 'masters', 'pricing', 'trade', 'buy', 'market', 'events', 'descriptions',
	'village-report', 'politics', 'happenings', 'scenes', 'later-years', 'trips', 'letters', 'road', 'people', 'disasters', 'hall', 'player', 'story'];
// every story file there is, by name: the game reads only those in STORY_FILES (js/story.js)
const storySources = {};
for(const file of fs.readdirSync(path.join(ROOT, 'story') ).filter(file => file.endsWith('.txt') ) )
	storySources[file.replace(/\.txt$/, '')] = fs.readFileSync(path.join(ROOT, 'story', file), 'utf8');
const context = {console, Math, storySources};
vm.createContext(context);
const code = FILES.map(file => fs.readFileSync(path.join(ROOT, 'js', file + '.js'), 'utf8') ).join('\n') + `
for(const file of STORY_FILES) applyStory(file, storySources[file]);
this.result = {warnings: storyWarnings, OPENING, LETTERS, SCENES, MOMENTS, PEOPLE, DISASTERS, YEAR_EVENTS, HALL, HALL_ASKS, hallParts, disputeSteps, HALL_LINES, HALL_LINE_KEYS, THINGS, THING_WORDS};`;
vm.runInContext(code, context, {filename: 'story'});
const {warnings, OPENING, LETTERS, SCENES, MOMENTS, PEOPLE, DISASTERS, YEAR_EVENTS, HALL, HALL_ASKS, hallParts, disputeSteps, HALL_LINES, HALL_LINE_KEYS, THINGS, THING_WORDS} = context.result;

// what the game has that has no words yet
const missing = [];
const need = (what, value)=> { if(typeof value != 'string' || value.trim() == '') missing.push(what); };
need('letters.txt: # opening', OPENING.text);
for(const letter of LETTERS) {
	need('letters.txt: # letter ' + letter.id + ', its title', letter.title);
	need('letters.txt: # letter ' + letter.id + ', its text', letter.text);
	for(const key in letter.inserts || {})
		for(const option of letter.inserts[key])
			need('letters.txt: # letter ' + letter.id + ', ## ' + key + (option.ifSeen ? ' ' + option.ifSeen : ''), option.text);
}
for(const scene of SCENES) need('scenes.txt: # ' + scene.id, scene.text);
for(const name in MOMENTS) {
	if(!MOMENTS[name].line) need('road.txt: # ' + name + ', its title', MOMENTS[name].title); // a line has none
	need('road.txt: # ' + name + ', its text', MOMENTS[name].text);
	(MOMENTS[name].choices || []).forEach( (choice, i)=> need('road.txt: # ' + name + ', choice ' + (i + 1), choice.say) );
}
for(const person of PEOPLE) {
	need('people.txt: # ' + person.name, person.text);
	for(const name in person.tells || {}) need('people.txt: # ' + person.name + ', ## tells ' + name, person.tells[name].text);
	if(person.lends) {
		for(const field of ['offer', 'take']) need('people.txt: # ' + person.name + ', ## lends, its ' + field + ': line', person.lends[field]);
		need('people.txt: # ' + person.name + ', ## leaving', person.leaving);
		need('people.txt: # ' + person.name + ', ## away', person.away && person.away.text);
	}
	if(person.bank)
		for(const field of ['offer', 'owing', 'full', 'empty', 'borrow', 'part', 'all']) need('people.txt: # ' + person.name + ', ## bank, its ' + field + ': line', person.bank[field]);
	for(const saying of (person.idle || {}).sayings || []) need('people.txt: # ' + person.name + ', ## saying ' + saying.id, saying.text);
	(person.choices || []).forEach( (choice, i)=> need('people.txt: # ' + person.name + ', choice ' + (i + 1), choice.say) );
	for(const name in person.scenes || {}) {
		need('people.txt: # ' + person.name + ', ## ' + name, person.scenes[name].text);
		if(person.scenes[name].stays) need('people.txt: # ' + person.name + ', ## ' + name + ' again', person.scenes[name].again);
		if(person.scenes[name].later && !person.scenes[name].story) need('people.txt: # ' + person.name + ', ## ' + name + ', its hear: line', person.scenes[name].hear);
		(person.scenes[name].choices || []).forEach( (choice, i)=> need('people.txt: # ' + person.name + ', ## ' + name + ', choice ' + (i + 1), choice.say) );
	}
}
for(const name in DISASTERS)
	if(DISASTERS[name].help) need('disasters.txt: # ' + name + ', ## help', DISASTERS[name].help);
for(const name in YEAR_EVENTS)
	for(const field of ['title', 'now'].concat(YEAR_EVENTS[name].signs ? ['expect', 'coming'] : [], YEAR_EVENTS[name].place && !(YEAR_EVENTS[name].villages || []).includes('Riverside') ? ['elsewhere'] : []) )
		need('events.txt: # ' + name + ', its ' + field + ': line', YEAR_EVENTS[name][field]);
const clashes = [];
const ASK_FIELDS = new Set(['id', 'name', 'trade', 'kind', 'random', 'needs', 'questions', 'steps', 'does', 'buttons', 'gift', 'handOver', 'letterName', 'offer', 'hear', 'countdown', 'later', 'letter', 'returns', 'terms', 'recalls', 'words']);
// what a person tells, says and shows is remembered under their name and its own (onVisit in happenings.js), so no two can be called the same
for(const person of PEOPLE) {
	const names = Object.keys(person.tells || {}).concat(Object.keys(person.scenes || {}), ( (person.idle || {}).sayings || []).map(({id})=> id), 'first visit', 'helped out');
	for(const name of new Set(names.filter( (name, i)=> names.indexOf(name) != i) ) ) clashes.push(person.name + ' has two things called "' + name + '": rename one in js/people.js and story/people.txt');
}
need('hall.txt: # hall', HALL.text);
for(const id in THINGS) need('hall.txt: # things, ' + THINGS[id].name.toLowerCase(), THING_WORDS[id]);
for(const key of HALL_LINE_KEYS) need('hall.txt: # lines, ' + key, HALL_LINES[key]);
for(const ask of HALL_ASKS) {
	need('hall.txt: # ' + ask.name + ', the offer', ask.offer);
	// a step's words are kept under its name, so it can't have the name of something else the ask has
	for(const step of ask.kind == 'dispute' ? disputeSteps(ask) : [])
		if(ASK_FIELDS.has(step) ) clashes.push(ask.name + ' has a step called "' + step + '", which would write over its ' + step + ': rename it in js/hall.js and story/hall.txt');
	for(const part of hallParts(ask).filter(part => !(ask.quiet || []).includes(part) ) ) need('hall.txt: # ' + ask.name + ', ## ' + part, ask[part]);
}

console.log(warnings.length ? 'Not in the game yet:\n  ' + warnings.join('\n  ') : 'Every piece in the story files is in the game.');
console.log(missing.length ? 'No words yet:\n  ' + missing.join('\n  ') : 'Everything in the game has its words.');
if(clashes.length) console.log('Names that clash:\n  ' + clashes.join('\n  ') );
process.exit(missing.length || clashes.length ? 1 : 0);
