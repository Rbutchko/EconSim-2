const EMPTY_INVENTORY = {
	'money' : 0,
	'bread' : 0,
	'ore'   : 0,
	'lumber': 0,
	'metal' : 0,
	'wheat' : 0,
	'flour' : 0,
	'tools' : 0,
	'labor' : 0,
	'wool'  : 0,
	'clothes': 0,
	'skins' : 0,
	'leather': 0,
	'shoes' : 0,
	'meat'  : 0,
	'arrows': 0,
	'armor' : 0
};

const FIRMS = 'mine smith forester farm mill baker refinery mint ranch tailor tanner cobbler hunter fletcher armorer'.split(' ');

let player;

function setupPlayer() {
	player = {};
	player.firms = [];
	player.firms[0] = new Smith(10);
	player.inventory = Object.assign({}, EMPTY_INVENTORY); // shallow clone

	// test that shallow clone works:
	player.inventory.money = 200;
	// console.log(EMPTY_INVENTORY.money, player.inventory.money);
}

function getCountOfPlayerFirms(firmType) {
	let count = 0;
	for(let playerFirm of player.firms) {
		if(playerFirm.type()==firmType) {
			count++;
		}
	}
	return count;
}