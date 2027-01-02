// SGI_46
// SGI_177

// .png unless an extension is given. Upper or lower case matters on GitHub Pages
const icons = {
	'money' : 'SGI_59',
	'bread' : 'bread-brioche.png', // cut from Edouard Manet's The Brioche (1870), brightened. The Met, public domain: metmuseum.org/art/collection/search/436946
	'ore'   : 'SGI_65',
	'lumber': 'SGI_122',
	'metal' : 'SGI_84',
	'wheat' : 'SGI_62',
	'flour' : 'SGI_158',
	'tools' : 'SGI_24',
	'labor' : 'SGI_126',
	'wool'  : 'SGI_06.PNG',
	'clothes': 'SGI_33',
	'skins' : 'SGI_92',
	'leather': 'SGI_32',
	'shoes' : 'SGI_161',
	'meat'  : 'SGI_166.PNG',
	'ale'   : 'SGI_104', // a barrel. the mug is the inn's
	'arrows': 'SGI_14',
	'armor' : 'SGI_12',
	'books' : 'SGI_22',
	'coal'  : 'coal.png', // SGI_168's rocks made black
	'steel' : 'SGI_16.PNG', // steel tools: an axe

	'mine'	  : 'SGI_89',
	'smith'	  : 'SGI_70',
	'forester': 'SGI_110',
	'farm'	  : 'SGI_159.PNG',
	'mill'	  : 'SGI_49',
	'baker'	  : 'SGI_75',
	'refinery': 'SGI_121',
	'mint'	  : 'SGI_144',
	'ranch'	  : 'SGI_67',
	'tailor'  : 'SGI_40.PNG',
	'tanner'  : 'SGI_34.PNG',
	'cobbler' : 'SGI_71',
	'hunter'  : 'SGI_09.PNG',
	'fletcher': 'SGI_10',
	'brewer'  : 'SGI_72',
	'armorer' : 'SGI_174',
	'bookmaker': 'SGI_91',
	'collier' : 'SGI_175', // the fire they burn wood in
	'coalmine': 'SGI_90',
	'steelsmith': 'SGI_120.PNG',
	'noble'   : 'SGI_35',
	'rider'	  : 'rider-WIP.svg', // a noble on the map, on horseback. Drawn with code by Claude (2027-01-01), until the author picks one
	'bandit'  : 'bandit-WIP.svg', // and the same for bandits
	'fight'	  : 'fight-WIP.svg',  // over two parties who fight
	'hall'	  : 'SGI_137', // the merchant hall's scales
	'soldier' : 'SGI_63.PNG',
	'pop'	  : 'SGI_157',
	'inn'	  : 'SGI_131', // the inn in Crestwood
	'bank'	  : 'SGI_29', // the bank in Riverside: a chest
	'camp'	  : 'camp-green.png', // the hideout on the map: SGI_133 with the sand around the tent made green
	'raven'	  : 'raven.png', // the merchant hall's emblem once the ravens have flown (hall.js). The author's raven with a coin, with wood brown in place of the white, to fit the painted icons (the author, 2026-12-23)

	// special things on the Character tab (THINGS in hall.js)
	'spectacles': 'spectacles.png', // made for the game by Claude (2026-12-23), a 3D drawing made with code: no one else's picture is in it. For now, until the author picks one
	'letter'  : 'SGI_117.PNG',

	'winter':'SGI_170',
	'spring':'SGI_64',
	'summer':'SGI_134',
	'fall':'SGI_51'
};

const iconPath = (name) => 'img/icons/' + icons[name] + (icons[name].includes('.') ? '' : '.png');

const getSprite =(name, size='sm') => '<img class="icon-' + size + '" src="' + iconPath(name) + '">';