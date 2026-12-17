$( ()=> {
	let tmpHTML = '';
	for(let resource of RESOURCE_TYPES) {
		tmpHTML +=
			'<div class="custom-control custom-checkbox custom-control-inline">'
		+		'<div class="custom-control custom-checkbox">'
		+			'<input type="checkbox" class="custom-control-input" id="'+resource+'-check"' + (['armor', 'books'].includes(resource) ? '' : ' checked') + '>' // so dear they flatten all the others
		+			'<label class="custom-control-label" for="'+resource+'-check">'+capitalize(resource)+'</label>'
		+		'</div>'
		+	'</div>';
	}
	$('#chart-checkbox-div').append(tmpHTML);
});