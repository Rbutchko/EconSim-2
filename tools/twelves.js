#!/usr/bin/env node
// Does the game count right in twelves (js/twelves.js)? Checks how numbers are turned, said and read back, and that every number in
// the story files stays as it's written:
//
//   npm run twelves
//
// The page itself (the font, the switch, typing) needs a browser. Exits 1 if anything is off.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const context = {console, HTMLInputElement: function() {}};
Object.defineProperty(context.HTMLInputElement.prototype, 'value', {value: ''});
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'twelves.js'), 'utf8') + '\nthis.result = {toTwelves, fromTwelves, sayTwelves, numbersIn, asWritten, reread, asDigits};', context, {filename: 'twelves.js'});
const {toTwelves, fromTwelves, sayTwelves, numbersIn, asWritten, reread, asDigits} = context.result;

let wrong = 0;
const same = (what, got, want)=> { if(got !== want) { wrong++; console.log(what + ': ' + got + ', and it should be ' + want); } };
const letters = (text)=> text.replace(/\u218A/g, 'T').replace(/\u218B/g, 'E'); // easier to read here

for(const [tens, want] of [['9', '9'], ['10', 'T'], ['11', 'E'], ['12', '10'], ['23', '1E'], ['130', 'TT'], ['143', 'EE'], ['144', '100'], ['200', '148'],
	['1,728', '1,000'], ['1,000', '6E4'], ['0.5', '0.6'], ['2.25', '2.30'], ['0.99', '0.EE'], ['11.99', 'E.EE'], ['11.9', 'E.E']])
	same(tens, letters(toTwelves(tens) ), want);
for(let number = 0; number < 30000; number++) same(number + ' and back', fromTwelves(toTwelves(String(number) ) ), number);
same('nothing typed', String(fromTwelves('') ), 'NaN');
same('two points typed', String(fromTwelves('1.2.3') ), 'NaN');
same('typed t and e', letters(asDigits('1t,ex') ), '1T.E');

for(const [tens, want] of [['0', 'zero'], ['11', 'eleven'], ['12', 'a dozen'], ['13', 'a dozen and one'], ['34', 'two dozen and ten'], ['144', 'a gross'], ['145', 'a gross and one'],
	['200', 'a gross, four dozen and eight'], ['1728', 'a great gross'], ['20736', 'a dozen great gross'], ['12.5', 'a dozen point six'] ])
	same(tens + ' said', sayTwelves(toTwelves(tens) ), want);

for(const [text, want] of [['Sold 200 ore for 1s 20c', 'Sold 148 ore for 1s 18c'], ['up 50% in a year, 100% of it', 'up 60% in a year, 100% of it'], ['Bob99 has 12.', 'Bob99 has 10.'], ['12,500 and 3, 45', '7,298 and 3, 39'], ['Year 2', 'Year 2'] ])
	same(text, letters(numbersIn(text) ), want);
same('a silver', reread(100), 144);
same('a silver again', reread(144, true), 100);

const numbers = [];
for(const file of fs.readdirSync(path.join(ROOT, 'story') ).filter(file => file.endsWith('.txt') ) ) {
	const source = fs.readFileSync(path.join(ROOT, 'story', file), 'utf8'), marked = asWritten(source);
	same(file + ' without its marks', marked.replace(/\u200C/g, ''), source);
	marked.split('\n').forEach( (line, i)=> {
		if(line.startsWith('#') ) return;
		same(file + ', line ' + (i + 1), numbersIn(line), line);
		if(/\d/.test(line) && !/^\s*\[.*\]\s*$/.test(line) ) numbers.push(file + ', line ' + (i + 1) + ': ' + (line.match(/(?:\S+ ){0,3}\S*\d+\S*(?: \S+){0,3}/g) || [line]).join(' ... ').replace(/\u200C/g, '') );
	});
}
console.log('Numbers in the story, which stay in tens:\n  ' + numbers.join('\n  ') );
console.log(wrong ? wrong + ' wrong' : 'Counting in twelves works.');
process.exit(wrong ? 1 : 0);
