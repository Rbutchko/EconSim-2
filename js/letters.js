// The story: letters the player writes home. Each one goes out with some money for the family, tells a piece of the story,
// and opens up more of the game.
// To change the story, edit the text between the backticks (`). An empty line starts a new paragraph.
// {name} becomes the player's name.
// To add a letter, copy a whole { ... }, block below the last one. They go out in order.
//
// price: the coins sent home with it
// atStart: the letter the game opens with. The player signs it, and it goes out right away
// keep: the coins the player must still have left to trade with, so that sending a letter can't ruin them
//
// opens: what the player can do after sending it. Leave out a line that doesn't change anything.
//   villages, goods, tabs: lists of names, like ['Woodside', 'Red Ridge'], or EVERYTHING
//   inWords: how the game tells the player about it
// quests: what else the player has to do first, like [{visit: 'Red Ridge'}]. The kinds there are, are in QUESTS below
// hint: advice shown while the player saves up for the letter. Leave it out for none

const EVERYTHING = 'everything';

// what the player has before the first letter
const STORY_START = {
	money: 350,
	villages: ['Riverside'],
	goods: ['wheat'],
	tabs: ['market', 'letters']
};

const LETTERS = [
	{
		title: 'On Merchants',
		atStart: true,
		price: 50,
		keep: 0,
		opens: {
			inWords: 'You have a cart, and a contact in the wheat trade. Buy when it\'s cheap, and sell when it\'s dear.'
		},
		text: `
Merchants have often been looked down on by their communities. Honorable work was making things, or harvesting them from the ground. Not working at all was something the nobility was entitled to, since they owned the land and the fruits it produced. Merchants walked an uneasy, untrustworthy third path. They didn't make anything themselves, so it seemed they contributed nothing, and yet they accumulated money, which had a power of its own.

Many cultures thought this a distasteful and wasteful way to live. In old Japan, merchants were ranked below farmers and craftsmen. In Sparta, citizens were forbidden to trade at all, and it is said that they used heavy iron rods for money, to discourage such an "easy" and "disgraceful" life.

In truth, buying and selling took a great deal of skill. A merchant had to judge the value of goods, negotiate with buyers and sellers, switch between currencies, work out loans and profits, and travel long distances across dangerous lands and seas. It was hard to see at the time, but this work also did a great deal of good. Food and tools that were plentiful in one place could reach the places that needed them.

In time, through sea travel and the stock exchange, this looked-down-upon class would search out new and better ways of doing things, and completely break the old order, which was apparently right to fear them.

Our world is, in large part, the result of their efforts.
`
	},
	{
		title: 'Dear Mom and Dad',
		price: 100,
		keep: 250,
		hint: 'Winter is coming, and farms grow less wheat in winter. What do you think that will do to the price?',
		opens: {
			villages: ['Woodside', 'Red Ridge'],
			tabs: ['compare', 'trading'],
			inWords: 'The roads to Woodside and Red Ridge are open to you. Wheat may be dearer there, or cheaper.'
		},
		text: `
Dear Mom and Dad,

I have managed to settle in here in Riverside. As I was told, it is a bustling little town with an extremely opulent noble house, and I am happy for them. As promised, my contact in the wheat trade from back home set me up just fine. I hope I can eventually prove myself enough that he will introduce me to some more people in different industries here.

You both would really like it here. Prosperous farmland makes sure everyone has more or less enough to eat. The same might not be true of the other villages in this little valley, and I wonder if I can do something about it. Everyone has been nice here since I arrived, but maybe it's time to get back on the road.

I hope you got to read the last letter, and appreciated the money. I hope this amount will help even more.

Love,

{name}
`
	},
	{
		title: 'Blue Skies and Green Grass',
		price: 300,
		keep: 500,
		quests: [{visit: 'Red Ridge'}],
		hint: 'Farms do poorly around Red Ridge. What would people there pay for wheat?',
		opens: {
			goods: ['flour', 'bread'],
			inWords: 'The miller and the baker will do business with you: you can now trade flour and bread. They are made from wheat, so what happens to them when wheat gets dearer?'
		},
		text: `
Dear Mom and Dad,

Life as a wheat merchant isn't bad, you know? I had the chance to see the rest of the valley a little: very blue skies, and green grass everywhere. Not as green as Riverside, where the little canals they ingeniously built allow some impressive farming (all that belongs to the local nobles), but plenty green. Red Ridge is a little more dusty, and plenty of people work in the mines there.

It seems like there's a lot of opportunity in the food trade. Already the farmer I got to meet in Riverside, Jones is the name, heard about where I was coming from and introduced me to a local baker and miller. I don't quite like the miller, but it seems like it'll open up new opportunities for business. I really think the wheat trade might be ideal.

I wonder how you feel about me going on like this, talking about these little intricacies of business life. Hopefully I will be reporting much more exciting and grand news soon.

Love,

{name}
`
	}
];

// ---- how it works. No DOM in here; letters-ui.js shows the letters ----
// kind -> how to say it, and whether the player has done it
const QUESTS = {
	visit: {
		inWords: (village)=> 'Visit ' + village,
		isDone: (player, village)=> player.visited.has(village)
	}
};

// a letter's quests: [{text, done}]
function questsOf(player, letter) {
	let quests = [];
	for(let quest of letter.quests || []) {
		for(let kind in quest)
			quests.push({text: QUESTS[kind].inWords(quest[kind]), done: QUESTS[kind].isDone(player, quest[kind])});
	}
	return quests;
}

// Without this a player can do everything from the start, like the test players in Node
function beginStory(player) {
	player.inventory.money = STORY_START.money;
	player.lettersRead = 0;
	player.open = {villages: STORY_START.villages, goods: STORY_START.goods, tabs: STORY_START.tabs};
}

// kind is 'villages', 'goods' or 'tabs'
function isOpen(player, kind, name) {
	return !player.open || player.open[kind] == EVERYTHING || player.open[kind].includes(name);
}

// the next one to send, or undefined
const nextLetter = (player)=> player.open ? LETTERS[player.lettersRead] : undefined;
const moneyNeeded = (letter)=> letter.price + letter.keep;

const canSend = (player, letter)=> player.inventory.money >= moneyNeeded(letter) && questsOf(player, letter).every(quest => quest.done);

function sendLetter(player) {
	let letter = nextLetter(player);
	if(!letter || !canSend(player, letter) ) return null;
	player.inventory.money -= letter.price;
	player.lettersRead++;
	for(let kind of ['villages', 'goods', 'tabs']) {
		let opens = letter.opens[kind];
		if(opens == EVERYTHING || player.open[kind] == EVERYTHING)
			player.open[kind] = EVERYTHING;
		else if(opens)
			player.open[kind] = player.open[kind].concat(opens);
	}
	return letter;
}
