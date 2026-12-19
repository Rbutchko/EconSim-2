// What the player can read about each good, and about the people who make it. They're read under the scenes in scenes.js,
// and on a visit they're what the person tells when the player asks about it (the goods and firms in people.js).
// To change one, edit the text between the backticks (`). An empty line starts a new paragraph.
// To add one, copy a block and change its name. It only shows up once a scene uses it.
//
// still to write, goods: meat, tools, wool, skins, leather, clothes, shoes, arrows, armor, books
// and firms: forester, refinery, smith, ranch, hunter, tailor, tanner, cobbler, fletcher, armorer, bookmaker, mint

const GOOD_DESCRIPTIONS = {
	bread: `
One person can't make bread alone. Farmers tend the wheat and cut it, millers and whole communities thresh and grind it, and then bakers add water and yeast and heat, and make it come together. Freshly baked bread is a delicacy, and was something premodern people both needed and loved. It was the thing more essential than anything else- something everybody, rich or poor, had in common and held in prestige. A simple meal, but wholesome, hearty, healthy, and social. Eating this together has always united people in the global west.
`,
	metal: `
In medieval buildings and furniture, there are almost no nails. In fact, the world famous ancient Japanese Temples are built by wedging carefully cut pieces of timber together. The reason is simple- metal has to be recycled from used up old products, fished out of swamps one ingot at a time, or melted (usually called ‘refined’) from the ore taken from a cramped and hot mine. Metal is a precious resource, only used when its strength and versatility is absolutely required.
`,
	wheat: `
The domestication of cereal crops (really grasses) like wheat, perhaps to create alcoholic drinks, is sometimes thought to have jump-started human civilization. After thousands of years of selective breeding, wheat was the cheapest source of nutrition, and rents from cereal production would fund the nobility and build (temples and) cathedrals. For a population that grows like the one in MOTS, the supply of wheat is what controls the size of nations.
`,
	flour: `
In order to digest wheat, a person has to remove the seeds from the rest of the plant or ‘chaff’ in a process called threshing. In essence, an entire community would spend a great deal of time hitting the wheat and then blowing the chaff using the wind or a fan off of the seeds. After that, the shells have to be removed from the kernels to expose the ‘fruit’ inside. Sorting the wheat from the chaff has to be done when the harvest is done, so different communities would make festivals of it, turning difficult and repetitive work into an opportunity for friendship and storytelling.
`,
	lumber: `
In the ancient world the wilderness and forest were associated with primeval chaos, gods, spirits, and magic. By the middle ages in Europe truly wild places became rare- woods were resources like others, managed for specific animal hunting, or carefully cut to produce rods that could be used for fences. Only the most remote woods kept their mystique and danger. MOTS takes place in a drier climate, so here forests are really a collection of individual trees, mostly used for tools and fire- mud bricks being the most common medium for building.
`,
	ore: `
Most metals that exist naturally in and near the Earth’s surface come mixed with the rock around them. Some kinds of rocks, due to the factors that formed them countless years ago, sometimes deep within the molten earth, often occur with valuable resources. A skilled prospector finds a location with this kind of promising rock, or someone happens upon some metal or ore, and they set up a mine to take this raw material, currently but temporarily useless, out of the Earth.
`
};

// more to ask about on a visit, that isn't a good or a trade: a saying's topics in people.js. The button says "Ask about coins"
const TOPIC_DESCRIPTIONS = {
	coins: `
(For the author to write: Jones, or the player's own thoughts, on the history of coins and the odd ways they have worked. Some ideas: paying in grain or cattle before coins; clipped and shaved coins, and why coins got milled edges; the lord who calls in the coins and pays them out again lighter; money that was worth what the metal in it was, and money that isn't; tally sticks. (WIP))
`
};

// how a trade is named on a visit's button, "Ask about farming". A trade not here is asked about by its own name
const ASK_ABOUT = {farm: 'farming', mill: 'milling', baker: 'baking', mine: 'mining', smith: 'smithing', armorer: 'armor making'};

const FIRM_DESCRIPTIONS = {
	baker: `
Bakers have a kind of magic all their own, changing ground flour and fuel into delicious life giving bread, albeit with the help of yeast microbes used in brewing beer. Bread was considered so important that a 13th century English law even regulated its price, weight, and quality- the first food regulation in Britain. If you have never baked bread yourself, it's a great hobby and freshly baked bread tastes amazing.
`,
	farm: `
For most of human history, the vast majority of people lived on a farm where the entire family worked just to feed themselves, and all the rest of society existed on whatever extra the farmer could produce. But farm work is exhausting and complex, limited by the amount of arable land, difficult to defend, and vulnerable to the weather. To this day farmers are regarded as self reliant and resilient people.
`,
	mill: `
A mill uses water, wind, animal, or even human power to turn a heavy stone wheel called a grindstone over another stone. Threshed wheat is put in between the two, and the hard outer layer of the wheat seed is removed, and flour is made. Typically, local lords owned mills and charged a tax on people using them. The alternative, which lords sometimes prohibited, was using a small home grindstone and milling your wheat yourself- this tedious work, done typically by women, lives on in the expression ‘the daily grind.’
`,
	mine: `
Mines are scary places today, much more so in the pre-modern world. Collapse, injury, fire, and poisonous gasses have all challenged the men who braved death to get the raw materials that allowed humans to leave the stone age. Some iron ores can be found in bogs (commonly called bog iron) and others can be found on the surface, but the best way to get the treasures that keep civilization going has been to follow veins of rock mixed with metal down into the hot and oppressive crust of the Earth.
`
};
