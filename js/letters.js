// The story: letters the player writes home. Each one goes out with some money for the family, tells a piece of the story,
// and opens up more of the game.
// To change the story, edit the text between the backticks (`). An empty line starts a new paragraph.
// {name} becomes the player's name.
// (WIP) marks text Claude wrote, for the author to rewrite or approve. Search for it before releasing the game.
// To add a letter, copy a whole { ... }, block below the last one. They go out in order.
//
// price: the coins sent home with it
// sign: the player reads this one before it goes out, and signs it with their name
// keep: the coins the player must still have left to trade with, so that sending a letter can't ruin them
//
// opens: what the player can do after sending it. Leave out a line that doesn't change anything.
//   villages, goods, tabs: lists of names, like ['Woodside', 'Red Ridge'], or EVERYTHING
//   records: the villages whose trades the player may look into, on the Village tab, while they're there
//   people: names of who the player can visit, see people.js
//   inWords: how the game tells the player about it. '' for nothing
// onRoad: something happens on the next trip to a village, see road.js. {to: the village, after: ticks on the road, moment: its name,
//   arrival: what comes when they get there, the first one that fits}. Leave it out for nothing
//
// What to do next. It's shown at the bottom of the letter, and above the market until the next letter goes out:
// quests: what has to be done before the next letter can be sent. Leave it out for none. The kinds there are:
//   {visit: 'Red Ridge'}   done if they've ever been there
//   {travel: 'Red Ridge'}   they have to go there after this letter is sent
//   {sell: 100, good: 'ore', from: 'Red Ridge', to: 'Woodside'}   counted from when this letter is sent. from can be left out. Without to, anywhere but where it's from
//   {bring: 400, good: 'metal', to: 'Riverside'}   the same, but it may come from anywhere except the village itself
//   {talk: 'Jones', tells: 'strange'}   visit them, to hear what they have to tell (tells in people.js). It only shows up
//     once the player has seen one of the moments there in ifSeen, but the next letter waits for it all the same
// hint: some advice. Leave it out for none

const EVERYTHING = 'everything';

// what the player has before the first letter
const STORY_START = {
	money: 300,
	villages: ['Riverside'],
	goods: ['wheat'],
	tabs: ['market', 'letters'],
	records: [],
	people: []
};

// What the game opens with, before the player can do anything. Not a letter: nothing is sent or signed
const OPENING = {
	title: 'On Merchants (WIP)',
	hint: 'Winter is coming, and farms grow less wheat in winter. What do you think that will do to the price? (WIP)',
	inWords: 'You have a cart, and a contact in the wheat trade. Buy when it\'s cheap, and sell when it\'s dear. (WIP)',
	text: `
Merchants have often been looked down on by their communities. Honorable work was making things, or harvesting them from the ground. Not working at all was something the nobility was entitled to, since they owned the land and the fruits it produced. Merchants walked an uneasy, untrustworthy third path. They didn't make anything themselves, so it seemed they contributed nothing, and yet they accumulated money, which had a power of its own.

Many cultures thought this a distasteful and wasteful way to live. In old Japan, merchants were ranked below farmers and craftsmen. In Sparta, citizens were forbidden to trade at all, and it is said that they used heavy iron rods for money, to discourage such an "easy" and "disgraceful" life.

In truth, buying and selling took a great deal of skill. A merchant had to judge the value of goods, negotiate with buyers and sellers, switch between currencies, work out loans and profits, and travel long distances across dangerous lands and seas. It was hard to see at the time, but this work also did a great deal of good. Food and tools that were plentiful in one place could reach the places that needed them.

In time, through sea travel and the stock exchange, this looked-down-upon class would search out new and better ways of doing things, and completely break the old order, which was apparently right to fear them.

Our world is, in large part, the result of their efforts.
`
};

const LETTERS = [
	{
		title: 'Dear Mom and Dad',
		sign: true,
		price: 100,
		keep: 400,
		quests: [{visit: 'Red Ridge'}],
		hint: 'Farms do poorly around Red Ridge. What would people there pay for wheat? (WIP)',
		opens: {
			villages: ['Woodside', 'Red Ridge'],
			tabs: ['map'],
			inWords: 'The roads to Woodside and Red Ridge are open to you. There is a new tab, Map: click a village there to view it, and travel if you like. Wheat may be dearer there, or cheaper. (WIP)'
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
		title: 'Blue Skies and Green Grass (WIP)',
		price: 300,
		keep: 1900,
		quests: [{sell: 100, good: 'bread', to: 'Red Ridge'}],
		hint: 'Miners work up an appetite, and not much grows around Red Ridge. (WIP)',
		opens: {
			goods: ['flour', 'bread'],
			inWords: 'The miller and the baker will do business with you: you can now trade flour and bread. They are made from wheat, so what happens to them when wheat gets dearer? (WIP)'
		},
		text: `
Dear Mom and Dad,

Life as a wheat merchant isn't bad, you know? I had the chance to see the rest of the valley a little: very blue skies, and green grass everywhere. Not as green as Riverside, where the little canals they ingeniously built allow some impressive farming (all that belongs to the local nobles), but plenty green. Red Ridge is a little more dusty, and plenty of people work in the mines there.

It seems like there's a lot of opportunity in the food trade. Already the farmer I got to meet in Riverside, Jones is the name, heard about where I was coming from and introduced me to a local baker and miller. I don't quite like the miller, but it seems like it'll open up new opportunities for business. I really think the wheat trade might be ideal.

I wonder how you feel about me going on like this, talking about these little intricacies of business life. Hopefully I will be reporting much more exciting and grand news soon.

Love,

{name}
`
	},
	{
		title: 'A Different Breed (WIP)',
		price: 500,
		keep: 2500,
		quests: [{sell: 100, good: 'ore', from: 'Red Ridge'}],
		hint: 'Anywhere will do, as long as it leaves Red Ridge. The miners say Woodside usually pays the most for ore. (WIP)',
		opens: {
			goods: ['ore', 'metal', 'tools'],
			inWords: 'The foreman put in a good word for you: you can now trade ore, metal and tools. (WIP)'
		},
		text: `
Dear Mom and Dad,

These miners are a different breed. I think the foreman could tell I was intimidated when I went to speak with him. The man was practically a giant, and his hands seemed permanently stained with dust.

It seemed strange, then, that he was actually eager to talk to me, patting me on the shoulder and inviting me to meet the guys. They are an incredibly tough bunch, but friendly, and eager for news. They all asked me to stop by when I am in town.

They told me that anything I can do to get ore out of town would be helping them out. The big issue is that Red Ridge already produces plenty of ore, and they want it gone. They promised me a warm reception when I get back if I take a hundred ore off their hands.

I want to be popular here. I put aside some more money, and I hope it makes a difference too.

Love,

{name}
`
	},
	{
		title: 'Watching the Ants (WIP)',
		price: 800,
		keep: 3200,
		quests: [{bring: 200, good: 'metal', to: 'Riverside'}],
		hint: 'The steward didn\'t say when. Riverside has refineries of its own: see in his records how much metal they have left to sell, and bring yours when it\'s wanted. (WIP)',
		opens: {
			tabs: ['village'],
			records: ['Riverside'],
			inWords: 'The steward lets you look at his records: there is a new tab, Village, which works while you are in Riverside. It shows what each business makes, who needs it, and what is holding them up. If the bakers can\'t afford flour, what will happen to the price of bread? (WIP)'
		},
		text: `
Dear Mom and Dad,

I am sure you remember when I was a kid how I would go and stare at the ants when people were talking to me. I found it so fascinating to watch them, and see them carrying things to and fro, although I know it must have been annoying as well.

Well, it was good training for this. I managed to get an in with a steward for the noble family in Riverside - they are called the Howards - through Jones the farmer. He apparently, for rent and military purposes, keeps stock of all the businesses operating in town. It isn't that many, so it is simple enough to keep track of. I don't need to tell you how useful that might be - I can look beyond the prices to the underlying reasons the prices change. In any case, he said when I am in town I can examine his records - I just have to promise to bring some more metal into Riverside. I wonder why he wants it.

Love,

{name}
`
	},
	{
		title: 'Something in the Air (WIP)',
		price: 900,
		keep: 3300,
		quests: [{travel: 'Red Ridge'}, {talk: 'Jones', tells: 'strange'}],
		onRoad: {to: 'Red Ridge', after: 5, moment: 'wheel', arrival: [{to: 'afterStranger', ifSeen: 'stranger'}, {to: 'advice'}]},
		hint: 'Nobody in Riverside has heard from Red Ridge in a while. Don\'t go with an empty cart. (WIP)',
		opens: {
			inWords: ''
		},
		text: `
Dear Mom and Dad,

The steward has his metal. He counted every bar of it himself, thanked me very politely, and still didn't tell me what it's for.

Something is a little strange here lately. Carts from Red Ridge used to come in nearly every day, and now the road is quiet. Jones says one of the drivers came back last week on foot, and wouldn't say what had happened. When I asked around at the market, people suddenly had a lot to do.

It's probably nothing. But I keep thinking of the foreman and his men, and that nobody seems to know how they are. So I'm going to drive up there and see for myself.

Don't worry about me. I have a good cart, and it's a short road.

Love,

{name}
`
	}
];

// ---- how it works. No DOM in here; letters-ui.js shows the letters ----
// What a quest asks, and whether the player has done it: {text, done}. since: the tick the letter with the quest was sent
function checkQuest(player, quest, since) {
	if(quest.visit)
		return {text: 'Visit ' + quest.visit, done: player.visited.has(quest.visit)};
	if(quest.travel)
		return {text: 'Travel to ' + quest.travel, done: player.arrivals[quest.travel] > since};
	if(quest.talk) {
		let person = PEOPLE.find(person => person.name == quest.talk), tells = person.tells[quest.tells];
		return {text: 'Talk to ' + person.name + ' in ' + person.village + ' (WIP)', done: player.told.includes(quest.tells),
			hidden: !mayTell(player, tells)};
	}

	let amount = quest.bring || quest.sell;
	let sold = player.trades
		.filter(trade => trade.good == quest.good && (quest.to ? trade.village.name == quest.to : trade.village.name != quest.from) && trade.tick >= since
			&& (quest.bring ? trade.from != trade.village : !quest.from || trade.from.name == quest.from) )
		.reduce( (sum, trade)=> sum + trade.amount, 0);
	return {
		text: (quest.bring ? 'Bring ' + amount + ' ' + quest.good + ' from elsewhere and sell it in ' : quest.from ? 'Buy ' + quest.sell + ' ' + quest.good + ' in ' + quest.from + ' and sell it ' + (quest.to ? 'in ' : '') : 'Sell ' + quest.sell + ' ' + quest.good + ' in ') + (quest.to || 'in another village') +
			(sold > 0 && sold < amount ? ' (' + sold + ' so far)' : ''),
		done: sold >= amount
	};
}

// the quests at the bottom of the player's i-th letter. None for one that isn't sent yet
function questsOf(player, i) {
	if(!(i in player.lettersSent) ) return [];
	return (LETTERS[i].quests || []).map(quest => checkQuest(player, quest, player.lettersSent[i]) );
}

// Without this a player can do everything from the start, like the test players in Node
function beginStory(player) {
	player.inventory.money = STORY_START.money;
	player.begun = false;    // has the player read the opening?
	player.lettersSent = []; // the tick each letter went out
	player.scenesSeen = [];  // see scenes.js
	player.told = [];        // what people have told the player, see tells in people.js
	player.quietUntil = 0;   // no new scenes before this tick, see scenes.js
	player.newTabs = [];     // opened, but not looked at yet
	player.unread = [];      // letters and scenes the player hasn't opened yet, oldest first
	player.open = {villages: STORY_START.villages, goods: STORY_START.goods, tabs: STORY_START.tabs, records: STORY_START.records, people: STORY_START.people};
	for(let kind in player.supplies)
		player.supplies[kind] = 0;
}

// after the opening
function startTrading(player) {
	player.begun = true;
	keepQuiet(player, QUIET_AT_START);
}

// kind is 'villages', 'goods', 'tabs', 'records' or 'people'
function isOpen(player, kind, name) {
	return !player.open || player.open[kind] == EVERYTHING || player.open[kind].includes(name);
}

// the next one to send, or undefined
const nextLetter = (player)=> player.open ? LETTERS[player.lettersSent.length] : undefined;
const moneyNeeded = (letter)=> letter.price + letter.keep;

// the next letter waits for the quests of the last one
const canSend = (player, letter)=> player.inventory.money >= moneyNeeded(letter)
	&& questsOf(player, player.lettersSent.length-1).every(quest => quest.done);

function sendLetter(player) {
	let letter = nextLetter(player);
	if(!letter || !canSend(player, letter) ) return null;
	player.inventory.money -= letter.price;
	player.sentHome += letter.price;
	player.lettersSent.push(ticks);
	if(!letter.sign) // that one is read before it's sent
		player.unread.push(letter);
	keepQuiet(player);
	openUp(player, letter.opens);
	return letter;
}

// what a letter or a moment on the road opens
function openUp(player, opens) {
	for(let kind of ['villages', 'goods', 'tabs', 'records', 'people']) {
		if(opens[kind] == EVERYTHING || player.open[kind] == EVERYTHING)
			player.open[kind] = EVERYTHING;
		else if(opens[kind])
			player.open[kind] = player.open[kind].concat(opens[kind]);
		if(kind == 'tabs' && Array.isArray(opens[kind]) )
			player.newTabs = player.newTabs.concat(opens[kind]);
	}
}
