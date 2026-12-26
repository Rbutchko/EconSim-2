// Counting in twelves (the author, 2026-12-26): the game's numbers as the player reads and types them, with the author's own digits
// for ten and eleven (drawn in tools/twelves-font.py). A dozen is 10, and a gross, a dozen dozens, is 100. A switch with the
// testing buttons turns it on and off, so the same page can be compared both ways.
//
// The simulation, and all the code that writes the page, keep counting in tens. While this is on, it watches the page, and every
// number written anywhere on it is turned into twelves before it's seen. So new pages need nothing special. Three things follow:
// - The coins and percentages count in twelves too: "100 copper to a silver" is a gross of them, and 100% is still all of it.
// - Numbers in the story files are the author's words, and stay as they're written (asWritten marks them as they're read).
// - A box to type a number in is typed in twelves. For the code that reads or fills it, it's in tens as always.

let twelves = false;
const TEN = '\u218A', ELEVEN = '\u218B'; // Unicode has places for a ten and an eleven. The font puts the author's digits there
const WRITTEN = '\u200C'; // in front of a number in the story: a character that can't be seen and changes nothing

// ---- numbers ----
// a number as it's written in tens, '1,234.5', in twelves. As many places after the point, and commas if it had them
function toTwelves(text) {
	let places = (text.split('.')[1] || '').length, parts = 12 ** places, count = Math.round(Number(text.replace(/,/g, '') ) * parts);
	let digits = (number)=> number.toString(12).replace(/a/g, TEN).replace(/b/g, ELEVEN), whole = digits(Math.floor(count / parts) );
	if(text.includes(',') ) whole = whole.replace(/\B(?=(.{3})+$)/g, ',');
	return whole + (places ? '.' + digits(count % parts).padStart(places, '0') : '');
}
// and back, as a number: NaN if it isn't one
function fromTwelves(text) {
	let digits = text.replace('.', ''), places = text.includes('.') ? text.length - 1 - text.indexOf('.') : 0;
	return new RegExp('^[0-9' + TEN + ELEVEN + ']+$').test(digits) ? parseInt(digits.replace(/\u218A/g, 'a').replace(/\u218B/g, 'b'), 12) / 12 ** places : NaN;
}
// how a number in twelves is said: ten, eleven, a dozen, a dozen and one, two dozen, a gross, a great gross (a dozen gross)
const COUNT_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
function sayTwelves(shown) {
	let [whole, places] = shown.replace(/,/g, '').split('.'), said = [], count = fromTwelves(whole || '0');
	for(let [worth, name] of [[1728, 'great gross'], [144, 'gross'], [12, 'dozen']]) {
		let many = Math.floor(count / worth);
		if(many) said.push( (many == 1 ? 'a' : sayTwelves(toTwelves(String(many) ) ) ) + ' ' + name);
		count %= worth;
	}
	if(count || !said.length) said.push(COUNT_WORDS[count]);
	return said.join(', ').replace(/, ([^,]*)$/, ' and $1') + (places ? ' point ' + [...places].map(digit => COUNT_WORDS[fromTwelves(digit)]).join(' ') : '');
}

const NUMBERS = /\d+(?:,\d{3})*(?:\.\d+)?%?/g;
// a text with its numbers in twelves, each put through make: (what's shown, how it's said) -> text or HTML. The rest goes through keep
function numbersIn(text, make=shown => shown, keep=rest => rest) {
	let out = '', last = 0;
	for(let found of text.matchAll(NUMBERS) ) {
		let [number] = found, at = found.index, share = number.endsWith('%');
		if(at > 0 && /[A-Za-z\u200C]/.test(text[at - 1]) ) continue; // the author's words, or part of a name
		if(share) number = (parseFloat(number.replace(/,/g, '') ) * 1.44).toFixed( (number.split('.')[1] || '%').length - 1); // of a gross, not of a hundred
		let shown = toTwelves(number), sign = share ? '%' : '';
		if(shown + sign == found[0]) continue;
		out += keep(text.slice(last, at) ) + make(shown + sign, sayTwelves(shown) + (share ? ' in a gross' : '') );
		last = at + found[0].length;
	}
	return out + keep(text.slice(last) );
}
// the story as it's read from its files, with every number in it marked, so it stays as the author wrote it. Not in headings, which are names
const asWritten = (source)=> source.replace(/^(?!#).*\d.*$/gm, line => line.replace(/\d+/g, WRITTEN + '$&') );

// ---- the page ----
const escapeHTML = (text)=> text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const drawnDigits = (shown)=> shown.replace(/[\u218A\u218B]/g, '<twelve-digit>$&</twelve-digit>');
const spoken = (shown, said)=> '<twelve-number role="img" aria-label="' + said + '">' + drawnDigits(shown) + '</twelve-number>';

// A piece of text. Its numbers get elements of their own, so screen readers say them in words. They're kept together in one element, as a
// piece of text is one thing in a row of things, and loose numbers wouldn't be. A drawing, like the price chart, can't hold those: only its text changes
function turnText(node) {
	let parent = node.parentNode;
	if(!parent || !/\d/.test(node.data) || !(parent instanceof SVGElement) && parent.closest('twelve-text, script, style, select, #twelve-keys, #twelve-tip') ) return;
	if(parent instanceof SVGElement) {
		if(node.twelves == node.data) return;
		let text = numbersIn(node.data);
		if(text == node.data) return;
		Object.assign(node, {tens: node.data, twelves: text});
		node.data = text;
		parent.style.fontFamily = '"EconSim Twelves", ' + (parent.getAttribute('font-family') || 'inherit').replace('inherit', getComputedStyle(parent).fontFamily);
		return;
	}
	let html = numbersIn(node.data, spoken, escapeHTML);
	if(html == escapeHTML(node.data) ) return;
	let element = document.createElement('twelve-text');
	element.innerHTML = html;
	element.tens = node.data;
	parent.replaceChild(element, node);
}
// what's said or shown of an element without being on the page: a label for screen readers in words, a tooltip in digits (see showTip)
const LABELS = ['title', 'aria-label'];
function turnLabel(element, name) {
	let text = element.getAttribute(name), key = name + ' in twelves', was = element[key];
	if(!text || !/\d/.test(text) || (was && was.twelves == text) || element.closest('twelve-text') ) return;
	let turned = name == 'title' ? numbersIn(text) : numbersIn(text, (shown, said)=> said);
	if(turned == text) return;
	element[key] = {tens: text, twelves: turned};
	element.setAttribute(name, turned);
}
function turnAll(root) {
	if(root.nodeType == Node.TEXT_NODE) return turnText(root);
	if(root.nodeType != Node.ELEMENT_NODE) return;
	let texts = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	while(walk.nextNode() ) texts.push(walk.currentNode);
	texts.forEach(turnText);
	for(let name of LABELS)
		for(let element of [root, ...root.querySelectorAll('[' + name + ']')]) turnLabel(element, name);
}
// and all of it back in tens
function turnBack() {
	for(let element of document.querySelectorAll('twelve-text') ) element.parentNode.replaceChild(document.createTextNode(element.tens), element);
	for(let drawn of document.querySelectorAll('svg text') )
		for(let node of drawn.childNodes) if(node.twelves && node.twelves == node.data) node.data = node.tens;
	for(let name of LABELS)
		for(let element of document.querySelectorAll('[' + name + ']') ) {
			let was = element[name + ' in twelves'];
			if(was && was.twelves == element.getAttribute(name) ) element.setAttribute(name, was.tens);
			delete element[name + ' in twelves'];
		}
}

// Whatever the game writes on the page is turned right after, before the browser shows it
let watcher;
function watchPage() {
	watcher = watcher || new MutationObserver(changes => {
		for(let change of changes) {
			if(change.type == 'childList') change.addedNodes.forEach(node => { if(node.isConnected) turnAll(node); });
			else if(change.type == 'attributes') turnLabel(change.target, change.attributeName);
			else turnText(change.target);
		}
		watcher.takeRecords(); // its own changes
	});
	watcher.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: LABELS});
}

// ---- the switch ----
function setupTwelves() {
	$('<button id="twelves-btn" class="btn btn-sm btn-outline-dark">').click( ()=> setTwelves(!twelves) ).insertAfter('#unlock-firms').before(' ');
	drawTwelvesButton();
	testMoneyWords = $('#test-money').html();
	document.addEventListener('pointerover', showTip);
	document.addEventListener('input', tidyTyped, true); // before the game reads it
	$('#trade-table').on('focusin', '.order-input', showKeys).on('focusout', '.order-input', hideKeys);
}
let testMoneyWords; // on its button, in tens
const drawTwelvesButton = ()=> $('#twelves-btn').html('For testing: count in ' + (twelves ? 'tens again' : 'twelves') );
// a number that means a round amount in tens, like a silver's 100 copper: the same digits, read in twelves. Or back
const reread = (worth, back=false)=> back ? Number(worth.toString(12) ) : parseInt(String(worth), 12);

function setTwelves(on) {
	if(on == twelves) return;
	twelves = on;
	if(!on) {
		watcher.disconnect();
		hideTip();
		hideKeys();
		turnBack();
	}
	for(let kind of COIN_KINDS) kind[1] = reread(kind[1], !on);
	$('.money-moves').each( (i, moves)=> PUT_AMOUNTS.forEach( (amount, j)=> { // round sums on these buttons, either way
		if(on) amount = reread(amount * COPPER_IN) / COPPER_IN;
		$(moves).find('button').eq(j).data('amount', amount).html(coins(amount) );
	}) );
	$('#test-money').html(on ? 'For testing: ' + coins(10000, 2) : testMoneyWords); // the same money, which isn't round then
	$('#trade-toasts').empty(); // a sum in them was counted out in the other coins
	document.querySelectorAll('.order-input').forEach(on ? typeInTwelves : typeInTens);
	drawTwelvesButton();
	if(on) {
		watchPage();
		turnAll(document.body);
		watcher.takeRecords();
	}
	drawAll();
}

// ---- typing a number ----
// The boxes in Advanced Orders. A phone's number keys have 0 to 9 only, so while a box is being typed in, there are keys for ten and eleven
// under it, and what's typed so far in words, so nobody has to wonder whether 10 is ten or a dozen. On a keyboard, T and E are those digits
const boxValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
const typed = (box)=> boxValue.get.call(box);
// the coin a price box counts in: the one that's worth one of the simulation's money, or else copper
const priceCoin = ()=> COIN_KINDS.find( ([kind, worth])=> worth == reread(COPPER_IN) ) || COIN_KINDS[COIN_KINDS.length - 1];
const boxUnit = (box)=> box.matches('.price') && priceCoin()[1] > 1 ? priceCoin()[1] / COPPER_IN : 1;

// The box shows twelves, while its value, to all the other code, is the same number in tens
function typeInTwelves(box) {
	let value = box.value;
	Object.assign(box, {type: 'text', inputMode: 'decimal', autocomplete: 'off'});
	box.style.fontFamily = '"EconSim Twelves", ' + getComputedStyle(box).fontFamily;
	Object.defineProperty(box, 'value', {
		configurable: true,
		get() {
			let number = fromTwelves(typed(box) );
			return isNaN(number) ? '' : String(number * boxUnit(box) );
		},
		set(tens) {
			let number = parseFloat(tens);
			boxValue.set.call(box, isNaN(number) ? '' : toTwelves(String(round(number / boxUnit(box), 2) ) ) );
		}
	});
	box.value = value;
}
function typeInTens(box) {
	let value = box.value;
	delete box.value;
	box.style.fontFamily = '';
	box.type = 'number';
	box.value = value == '' ? '' : round(Number(value), 2);
}

const asDigits = (text)=> text.replace(/t/gi, TEN).replace(/e/gi, ELEVEN).replace(',', '.').replace(/[^\d.\u218A\u218B]/g, '');
function tidyTyped(evt) {
	let box = evt.target;
	if(!twelves || !box.matches('.order-input') ) return;
	let caret = asDigits(typed(box).slice(0, box.selectionStart) ).length;
	if(asDigits(typed(box) ) != typed(box) ) {
		boxValue.set.call(box, asDigits(typed(box) ) );
		box.setSelectionRange(caret, caret);
	}
	sayTyped(box);
}
function sayTyped(box) {
	$('#twelve-words').text(isNaN(fromTwelves(typed(box) ) ) ? '10 is a dozen' : sayTwelves(typed(box) ) + (box.matches('.price') ? ' ' + priceCoin()[0] : '') );
}
function showKeys(evt) {
	hideKeys();
	if(!twelves) return;
	let box = evt.target, at = $(box).offset(), key = (digit, name)=> '<button type="button" tabindex="-1" data-digit="' + digit + '">' + drawnDigits(digit) + '<small>' + name + '</small></button>';
	let keys = $('<div id="twelve-keys">').html(key(TEN, 'ten') + key(ELEVEN, 'eleven') + '<span id="twelve-words" aria-live="polite"></span>').appendTo('body');
	keys.on('pointerdown mousedown', (evt)=> evt.preventDefault() ); // the box keeps the cursor, and a phone its keys
	keys.on('click', 'button', (evt)=> {
		box.setRangeText($(evt.currentTarget).data('digit'), box.selectionStart, box.selectionEnd, 'end');
		box.dispatchEvent(new Event('input', {bubbles: true}) );
	});
	sayTyped(box);
	keys.css({top: at.top + $(box).outerHeight() + 4, left: Math.max(4, Math.min(at.left, scrollX + document.documentElement.clientWidth - 296) )});
}
const hideKeys = ()=> $('#twelve-keys').remove();

// ---- tooltips ----
// The browser draws its own, with no font of ours. So with a mouse on something whose tooltip has a ten or an eleven in it, ours shows instead
let tipOf = null; // {element, title}
function showTip(evt) {
	let element = twelves && evt.pointerType == 'mouse' && evt.target.closest && evt.target.closest('[title], [data-tip]');
	if(tipOf && element == tipOf.element) return;
	hideTip();
	if(!element || !/[\u218A\u218B]/.test(element.title) ) return;
	tipOf = {element, title: element.title};
	element.dataset.tip = '';
	element.removeAttribute('title');
	let tip = $('<div id="twelve-tip">').html(drawnDigits(escapeHTML(tipOf.title) ) ).appendTo('body');
	tip.css({left: Math.min(evt.clientX, innerWidth - tip.outerWidth() - 4), top: evt.clientY + 24 + tip.outerHeight() > innerHeight ? evt.clientY - tip.outerHeight() - 8 : evt.clientY + 20});
}
function hideTip() {
	if(!tipOf) return;
	if(!tipOf.element.hasAttribute('title') ) tipOf.element.title = tipOf.title; // unless it has a new one by now
	delete tipOf.element.dataset.tip;
	$('#twelve-tip').remove();
	tipOf = null;
}
