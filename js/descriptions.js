// What the player can read about each good, and about the people who make it. They're read under the scenes in scenes.js,
// and on a visit they're what the person tells when the player asks about it (the goods and firms in people.js).
// The words are in story/descriptions.txt ('# good bread', '# trade baker', '# topic coins'), and the game puts them in here as it starts.
// A new one only shows up once a scene or a person uses it.

const GOOD_DESCRIPTIONS = {};

// more to ask about on a visit, that isn't a good or a trade: a saying's topics in people.js. The button says "Ask about coins"
const TOPIC_DESCRIPTIONS = {};

// how a trade is named on a visit's button, "Ask about farming". A trade not here is asked about by its own name
const ASK_ABOUT = {farm: 'farming', mill: 'milling', baker: 'baking', mine: 'mining', smith: 'smithing', armorer: 'armor making'};

const FIRM_DESCRIPTIONS = {};
