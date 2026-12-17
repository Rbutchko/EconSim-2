// The page's side of the letters: the one to send next, reading it, and hiding what isn't open yet.

let reading = false; // the game waits while a letter is open
let listHTML = '';   // the list of letters on the page now, so it's only redrawn when something changed

const UNSIGNED = 'Your merchant (WIP)'; // for a player who gives no name

const paragraphs = (text)=> text.trim().split(/\n\s*\n/).map(paragraph => '<p>' + paragraph + '</p>').join('');

const describeQuests = (quests)=> quests.map(quest =>
	'<div class="' + (quest.done ? 'text-success' : '') + '"><i class="far ' + (quest.done ? 'fa-check-square' : 'fa-square') + '"></i> ' + quest.text + '</div>').join('');

function setupLetters() {
	$('#send-letter').click( ()=> {
		let letter = sendLetter(player);
		if(letter) readLetter(LETTERS.indexOf(letter) );
		drawAll();
	});
	$('#letter-list').on('click', '.read-again', (evt)=> readLetter($(evt.target).data('letter') ) );
	$('#letter-reader').on('hidden.bs.modal', ()=> {
		reading = false;
		let letter = nextLetter(player);
		if(letter && letter.atStart) { // closing the first letter signs and sends it
			player.name = $('#player-name').val().trim();
			sendLetter(player);
			drawAll();
		}
	});
	if(nextLetter(player) && nextLetter(player).atStart)
		readLetter(0);
}

function readLetter(i) {
	let letter = LETTERS[i];
	reading = true;
	$('#letter-title').html(letter.title);
	$('#letter-text').html(paragraphs(letter.text) );
	$('#letter-text p').each( (i, paragraph)=> $(paragraph).text($(paragraph).text().replace('{name}', player.name || UNSIGNED) ) ); // as text, so a name can't be HTML
	$('#letter-opens').html(letter.opens.inWords);
	let quests = describeQuests(questsOf(player, i) );
	$('#letter-next').toggle(quests != '' || !!letter.hint);
	$('#letter-next-quests').html(quests);
	$('#letter-next-hint').html(letter.hint || '');
	let sending = letter == nextLetter(player); // only the first letter is read before it's sent
	$('#letter-sign').toggle(sending);
	$('#close-letter').html(sending ? 'Send it home with ' + letter.price + ' coins' : 'Continue');
	$('#letter-reader').modal('show');
}

function drawLetters() {
	$('.nav-tabs .nav-link').each( (i, tab)=> {
		$(tab).parent().toggle(isOpen(player, 'tabs', $(tab).attr('aria-controls') ) );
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
