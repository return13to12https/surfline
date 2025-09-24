// Отправка заявки 
$(function () {

	$(document).on('submit', '#message_form', async function (e) {

        e.preventDefault();
        e.stopPropagation();

		$('.loader-default').addClass('is-active');

		var formData = new FormData();

		var lis = document.querySelectorAll('.license_data');
		[].forEach.call(lis, (li, pos) => {
			var inps = li.getElementsByTagName('input');
			var hasCheckboxes = false;
			[].forEach.call(inps, inp => {
				if (inp.type == 'file') return;
				if (inp.type != 'checkbox') {
					var name = inp.name.replace(/\d+$/, '') + '[' + pos + ']';
					//console.log(name, inp.value);
					formData.append(name, inp.value.trim());
				}
				else {
					if ($(inp).parent().find('label').cssAfter('color') != 'rgb(255, 255, 255)') return;
					var value = inp.id.split('_')[1].toUpperCase();
					var name = 'checkboxes[' + pos + '][]';
					//console.log(name, value);
					formData.append(name, value);
				}
			});
		});

		var inps = document.querySelectorAll('div.mbr-section.mbr-section-nopadding input');
		[].forEach.call(inps, inp => {
			var name = 'del_' + inp.name.replace(/\d+$/, '');
			//console.log(name, inp.value);
			formData.append(name, inp.value);
		});
		formData.append('del_region', jQuery('select[name=forigen_delivery] option:selected').get(0).innerText);

		switch($('input[name="delivery"]:checked').val()) {
			case 'russian_post':
				formData.append('del_type', 'Почта России');
				break;
			case 'ems':
				formData.append('del_type', 'EMS');
				break;
			case 'dhl':
				formData.append('del_type', 'DHL');
				break;
		}
		formData.append('del_comment', $('textarea[name=text').val());
		formData.append('del_price', $('.delivery_price').text().trim() * 1);

		formData.append('count', $('.license_count').text().trim() * 1);
		formData.append('price', $('.license_price').text().trim() * 1);
		formData.append('total_price', $('.total_price').text().trim() * 1);

		for (let i = 0; i < formFiles.length; i++) {
			var file = formFiles[i];
			var content = await fetch(file.result).then(r => r.blob());
			formData.append('file[' + i + ']', content, file.name);
        }

		/*for(var pair of formData.entries()) {
			// Debug info
		}*/

		$.ajax({
			url: 'handler/',
			type: 'POST',
			contentType: false,
			processData: false,
			data: formData,
			success: function (msg) {
				if (msg == 'ok') {
					window.location.href = 'finish.php';
					return;
				}
				alert('Ошибка #1! Сообщение не отправлено');
			},
			error: function(msg) {
				alert('Ошибка #2! Сообщение не отправлено');
			}
		});
		return false;
	});
});

// Обработчик событий
addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});


