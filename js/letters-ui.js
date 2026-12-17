// The page's side of the letters: sending the next one, what to do next, and hiding what isn't open yet. messages-ui.js shows their text.

let listHTML = '';   // the list of letters on the page now, so it's only redrawn when something changed

const UNSIGNED = 'Your merchant (WIP)'; // for a player who gives no name

const describeQuests = (quests)=> quests.map(quest =>
	'<div class="' + (quest.done ? 'text-success' : '') + '"><i class="far ' + (quest.done ? 'fa-check-square' : 'fa-square') + '"></i> ' + quest.text + '</div>').join('');

function setupLetters() {
	$('#send-letter').click( ()=> {
		sendLetter(player);
		drawAll();
	});
	$('#letter-list').on('click', '.read-again', (evt)=> openMessage(LETTERS[$(evt.target).data('letter')]) );
	if(nextLetter(player) && nextLetter(player).atStart)
		openMessage(nextLetter(player) );
}

// the bottom of a letter: what to do next and what it opened. Nothing for a scene (null). Returns whether it still has to be signed
function describeLetterEnd(letter) {
	let quests = letter ? describeQuests(questsOf(player, LETTERS.indexOf(letter) ) ) : '';
	$('#letter-next').toggle(quests != '' || !!(letter && letter.hint) );
	$('#letter-next-quests').html(quests);
	$('#letter-next-hint').html(letter && letter.hint || '');
	$('#letter-opens').html(letter ? letter.opens.inWords : '').toggle(!!letter);
	let signing = !!letter && letter == nextLetter(player); // only the first letter is read before it's sent
	$('#letter-sign').toggle(signing);
	return signing;
}

// closing the first letter signs and sends it
function signFirstLetter() {
	let letter = nextLetter(player);
	if(!letter || !letter.atStart) return;
	player.name = $('#player-name').val().trim();
	sendLetter(player);
}

function drawLetters() {
	$('.nav-tabs .nav-link').each( (i, tab)=> {
		let name = $(tab).attr('aria-controls');
		if(player.newTabs && $(tab).hasClass('active') )
			player.newTabs = player.newTabs.filter(other => other != name);
		$(tab).parent().toggle(isOpen(player, 'tabs', name) );
		$(tab).toggleClass('new-tab', !!player.newTabs && player.newTabs.includes(name) );
	});
	$('#letter-offer, #story-letters').toggle(!!player.open); // hidden without the story
	if(!player.open) return;

	let letter = nextLetter(player), last = player.lettersSent.length - 1;
	let quests = questsOf(player, last);
	$('#letter-quests').html(describeQuests(quests) );
	$('#letter-hint').html(last >= 0 && LETTERS[last].hint || '');
	$('#letter-money').toggle(!!letter);
	$('#send-letter').toggle(!!letter);
	if(letter) {
		let money = player.inventory.money, needed = moneyNeeded(letter);
		$('#letter-offer-title').html('Your next letter home: ' + letter.title);
		$('#letter-progress').css('width', Math.min(100, money / needed * 100) + '%');
		$('#letter-price').html(money >= needed ? 'You have enough money to send it.'
			: Math.floor(money) + ' of ' + needed + ' coins: ' + letter.price + ' to send home, and ' + letter.keep + ' to keep trading with.');
		$('#send-letter').html('Send with ' + letter.price + ' coins').prop('disabled', !canSend(player, letter) );
	}
	else // the story has no more letters yet
		$('#letter-offer-title').html(quests.every(quest => quest.done) ? 'You\'ve done all there is to do for now. The story will go on. (WIP)' : 'From your last letter');

	let tmpHTML = LETTERS.slice(0, player.lettersSent.length).map( (sent, i)=>
		'<div class="mb-3"><button class="btn btn-sm btn-dark read-again mr-2" data-letter="' + i + '">Read</button> <b>' + sent.title + '</b>' +
		'<div class="small mt-1">' + describeQuests(questsOf(player, i) ) + '</div></div>').reverse().join('');
	if(tmpHTML == listHTML) return;
	listHTML = tmpHTML;
	$('#letter-list').html(tmpHTML);
}
