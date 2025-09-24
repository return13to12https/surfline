if (typeof jQuery === 'undefined') {
  // jQuery не загружен
}

// Функция для проверки и загрузки Google Maps API
function loadGoogleMapsAPI() {
  // Устанавливаем API ключ
  window.GOOGLE_MAPS_API_KEY = 'AIzaSyBq_R5BOJemubNONtgo-p6yY2-kEEhE7vs';
  
  // Проверяем, есть ли уже загруженный API
  if (typeof google !== 'undefined' && google.maps) {
    return Promise.resolve();
  }
  
  // Проверяем, есть ли API ключ - ТРЕБУЕТСЯ НАСТРОЙКА
  const apiKey = window.GOOGLE_MAPS_API_KEY || null;
  if (!apiKey) {
    console.warn('⚠️ Google Maps API key not configured. Maps functionality disabled.');
    // Google Maps API ключ не настроен
    // Скрываем карты и показываем сообщение
    $('.map-picker-container').each(function() {
      $(this).html('<div style="padding: 20px; text-align: center; background: #f8f9fa; border: 1px solid #dee2e6; border-radius: 5px;"><i class="fa fa-map-marker" style="font-size: 24px; color: #6c757d; margin-bottom: 10px;"></i><br><strong>Google Maps не настроен</strong><br><small>Требуется настройка API ключа в переменных окружения</small></div>');
    });
    return Promise.reject('API ключ не настроен');
  }
  
  // Проверяем, не загружается ли уже скрипт
  if (document.querySelector('script[src*="maps.googleapis.com"]')) {
    // Ждем загрузки существующего скрипта
    return new Promise((resolve, reject) => {
      const checkLoaded = setInterval(() => {
        if (typeof google !== 'undefined' && google.maps) {
          clearInterval(checkLoaded);
          resolve();
        }
      }, 100);
      setTimeout(() => {
        clearInterval(checkLoaded);
        reject(new Error('Таймаут загрузки Google Maps API'));
      }, 10000);
    });
  }
  
  // Загружаем API
  return new Promise((resolve, reject) => {
    var script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places&callback=initGoogleMapsCallback`;
    script.async = true;
    script.defer = true;
    
    // Глобальный callback для подтверждения загрузки
    window.initGoogleMapsCallback = function() {
      delete window.initGoogleMapsCallback;
      resolve();
    };
    
    script.onerror = function(error) {
      delete window.initGoogleMapsCallback;
      reject(new Error('Не удалось загрузить Google Maps API. Возможные причины:\n- Неверный API ключ\n- Превышен лимит запросов\n- Нет подключения к интернету\n- API ключ не активирован для вашего домена'));
    };
    
    // Добавляем таймаут на случай зависания
    setTimeout(() => {
      if (typeof google === 'undefined' || !google.maps) {
        script.onerror(new Error('Таймаут загрузки Google Maps API'));
      }
    }, 15000);
    
    document.head.appendChild(script);
  });
}

$(function() {
  // Переменная для предотвращения повторных вызовов
  var setDeliveryPricesRunning = false;
  
  // Функция для расчёта стоимости доставки
  window.SetDeliveryPrices = function() {
    // Предотвращаем повторные вызовы
    if (setDeliveryPricesRunning) {
      console.log('SetDeliveryPrices already running, skipping...');
      return;
    }
    setDeliveryPricesRunning = true;
    
    // Проверяем, что DOM готов
    if (document.readyState !== 'complete' && document.readyState !== 'interactive') {
      console.log('DOM not ready, delaying SetDeliveryPrices...');
      setDeliveryPricesRunning = false;
      setTimeout(window.SetDeliveryPrices, 100);
      return;
    }
    
    var selectedDelivery = $('input[name="delivery"]:checked').val();
    var selectedRegion = $('select[name="forigen_delivery"] option:selected').text();
    var deliveryPrice = 0;
    var deliveryType = '';
    
    console.log('SetDeliveryPrices called. Selected delivery:', selectedDelivery, 'Selected region:', selectedRegion);
    
    // Если нет выбранной доставки, устанавливаем по умолчанию
    if (!selectedDelivery) {
      console.log('No delivery selected, setting default to regular_post');
      $('input[name="delivery"][value="regular_post"]').prop('checked', true);
      selectedDelivery = 'regular_post';
    }
    
    // Если нет выбранного региона, устанавливаем по умолчанию
    if (!selectedRegion || selectedRegion.trim() === '') {
      console.log('No region selected, setting default to Russia');
      selectedRegion = 'Россия';
      $('select[name="forigen_delivery"]').val('false');
    }
    
    // Определяем стоимость доставки
    switch(selectedDelivery) {
      case 'regular_post':
        deliveryType = 'Обычная почта';
        if (selectedRegion === 'Россия') {
          deliveryPrice = 300;
        } else {
          deliveryPrice = 600;
        }
        break;
      case 'ems':
        deliveryType = 'EMS';
        if (selectedRegion === 'Россия') {
          deliveryPrice = 1000;
        } else {
          deliveryPrice = 1000; // Минимальная цена для международной доставки
        }
        break;
      case 'courier':
        deliveryType = 'Курьерская служба';
        if (selectedRegion === 'Россия') {
          deliveryPrice = 300;
        } else {
          deliveryPrice = 500;
        }
        break;
      default:
        console.log('Unknown delivery type:', selectedDelivery);
        deliveryType = 'Не выбрана';
        deliveryPrice = 0;
    }
    
    console.log('Calculated delivery price:', deliveryPrice, 'Delivery type:', deliveryType);
    
    // Принудительная очистка старого значения
    $('.delivery_type').empty().text(deliveryType + ': ');
    $('.delivery_price').empty().text(deliveryPrice);
    
    // Всегда показываем цену доставки
    $('.ems_delivery').hide();
    $('.delivery_price, .rub').show();
    
    // Дополнительная проверка и исправление
    if ($('.delivery_type').text().includes('Не выбрана')) {
      $('.delivery_type').text(deliveryType + ': ');
    }
    
    console.log('Updated delivery display:', $('.delivery_type').text(), $('.delivery_price').text());
    
    // Пересчитываем общую сумму
    var licensePrice = parseInt($('.license_price').text()) || 0;
    var totalPrice = licensePrice + deliveryPrice;
    $('.total_price').text(totalPrice);
    
    console.log('Updated UI - Total price:', totalPrice);
    
    // Принудительное обновление через setTimeout
    setTimeout(function() {
      $('.delivery_type').text(deliveryType + ': ');
      $('.delivery_price').text(deliveryPrice);
      $('.total_price').text(totalPrice);
      console.log('Force updated - delivery_type:', $('.delivery_type').text(), 'delivery_price:', $('.delivery_price').text());
    }, 50);
    
    // Обновляем скрытые поля формы
    $('.delivery_price_form').val(deliveryPrice);
    $('.total_price_form').val(totalPrice);
    $('.license_count_form').val($('.license_count').text() || 1);
    
    // Сбрасываем флаг выполнения
    setDeliveryPricesRunning = false;
  }

  // Обработчики событий для пересчёта стоимости (ОТКЛЮЧЕНЫ - используется новая система)
  /*
  $(document).on('change', 'input[name="delivery"]', function() {
    if (typeof window.SetDeliveryPrices === 'function') {
      window.SetDeliveryPrices();
    }
  });
  
  $(document).on('change', 'select[name="forigen_delivery"]', function() {
    if (typeof window.SetDeliveryPrices === 'function') {
      window.SetDeliveryPrices();
    }
  });
  */

  // Инициализация калькулятора при загрузке страницы - будет вызвана в основном $(document).ready

  // === ВАЛИДАЦИЯ ДАТ ===
  function validateDate(input) {
    var value = $(input).val();
    if (value && value.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
      var parts = value.split('.');
      var day = parseInt(parts[0]);
      var month = parseInt(parts[1]);
      var year = parseInt(parts[2]);
      
      // Проверка корректности даты
      var date = new Date(year, month - 1, day);
      if (date.getDate() !== day || date.getMonth() !== month - 1 || date.getFullYear() !== year) {
        showError(input, 'Некорректная дата');
        return false;
      }
      
      // Проверка на будущую дату для даты рождения
      if ($(input).attr('name') === 'birthdate') {
        var today = new Date();
        if (date > today) {
          showError(input, 'Дата рождения не может быть в будущем');
          return false;
        }
        
        // Проверка на разумный возраст (от 16 до 100 лет)
        var age = today.getFullYear() - year;
        if (age < 16 || age > 100) {
          showWarning(input, 'Проверьте правильность даты рождения');
        }
      }
      
      clearError(input);
      return true;
    }
    return true;
  }

  // === СОХРАНЕНИЕ ЧЕРНОВИКА ===
  function saveDraft() {
    var formData = {};
    $('input, textarea, select').each(function() {
      var name = $(this).attr('name');
      if (name) {
        formData[name] = $(this).val();
      }
    });
    localStorage.setItem('licenseFormDraft', JSON.stringify(formData));
    showDraftSaved();
  }

  function loadDraft() {
    var draft = localStorage.getItem('licenseFormDraft');
    if (draft) {
      try {
        var formData = JSON.parse(draft);
        Object.keys(formData).forEach(function(name) {
          var $field = $('[name="' + name + '"]');
          if ($field.length && formData[name]) {
            $field.val(formData[name]);
          }
        });
        showDraftLoaded();
          } catch (e) {
      // Ошибка загрузки черновика
    }
    }
  }

  function clearDraft() {
    localStorage.removeItem('licenseFormDraft');
    showDraftCleared();
  }

  // === ПРОГРЕСС-БАР ===
  function updateProgress() {
    var requiredFields = $('input[required], textarea[required], select[required]');
    var filledFields = requiredFields.filter(function() {
      var $field = $(this);
      // Для чекбоксов проверяем, отмечены ли они
      if ($field.attr('type') === 'checkbox') {
        return $field.is(':checked');
      }
      // Для остальных полей проверяем, заполнены ли они
      return $field.val().trim() !== '';
    });
    var progress = requiredFields.length > 0 ? (filledFields.length / requiredFields.length) * 100 : 0;
    
    // Создаём прогресс-бар если его нет
    if ($('.form-progress').length === 0) {
      $('.final_price_block').before(`
        <section class="form-progress" style="background-color: #f8f9fa; padding: 20px 0;">
          <div class="container">
            <div class="row">
              <div class="col-md-8 col-md-offset-2">
                <div class="progress-info">
                  <span class="progress-text">Заполнение формы: <strong>${Math.round(progress)}%</strong></span>
                  <span class="progress-details">(${filledFields.length} из ${requiredFields.length} полей)</span>
                </div>
                <div class="progress" style="height: 8px; margin-top: 10px;">
                  <div class="progress-bar" role="progressbar" style="width: ${progress}%; background-color: #28a745;" 
                       aria-valuenow="${progress}" aria-valuemin="0" aria-valuemax="100"></div>
                </div>
              </div>
            </div>
          </div>
        </section>
      `);
    } else {
      $('.progress-bar').css('width', progress + '%').attr('aria-valuenow', progress);
      $('.progress-text strong').text(Math.round(progress) + '%');
      $('.progress-details').text(`(${filledFields.length} из ${requiredFields.length} полей)`);
    }
  }

  // === УМНЫЕ ПОДСКАЗКИ ===
  function initializeTooltips() {
    // Подсказки для полей
    var tooltips = {
      'first_name': 'Введите имя латинскими буквами (как в загранпаспорте)',
      'family_name': 'Введите фамилию латинскими буквами (как в загранпаспорте)',
      'birthdate': 'Введите дату в формате ДД.ММ.ГГГГ или ДДММГГ',
      'license_number': 'Введите 10 цифр номера водительского удостоверения',
      'license_data': 'Введите дату выдачи ВУ в формате ДД.ММ.ГГГГ или ДДММГГ',
      'place_born': 'Введите место рождения латинскими буквами',
      'citizenship': 'Введите место жительства латинскими буквами',
      'division_code': 'Введите код подразделения ГИБДД (необязательно)'
    };

    Object.keys(tooltips).forEach(function(fieldName) {
      var $field = $('input[name="' + fieldName + '"]');
      if ($field.length) {
        $field.attr('title', tooltips[fieldName]);
        $field.attr('data-toggle', 'tooltip');
        $field.attr('data-placement', 'auto');
        $field.attr('data-container', 'body');
      }
    });

    // Инициализируем Bootstrap tooltips с умным позиционированием
    $('[data-toggle="tooltip"]').tooltip({
      container: 'body',
      boundary: 'window',
      placement: function(tip, element) {
        var elementRect = element.getBoundingClientRect();
        var windowWidth = $(window).width();
        var windowHeight = $(window).height();
        
        // Если элемент находится в правой половине экрана, показываем слева
        if (elementRect.left > windowWidth / 2) {
          return 'left';
        } 
        // Если элемент находится в левой половине, показываем справа
        else if (elementRect.left < windowWidth / 2) {
          return 'right';
        }
        // По умолчанию сверху
        return 'top';
      }
    });
  }

  // === АВТОДОПОЛНЕНИЕ ГОРОДОВ РФ ===
  // === ОПТИМИЗИРОВАННОЕ АВТОДОПОЛНЕНИЕ ГОРОДОВ РФ ===
  // Переписанная версия без конфликтов с мобильной клавиатурой
  function initializeCityAutocomplete() {
  var citiesData = [
    // Крупнейшие города (миллионники)
    "MOSKVA, RUSSIA",
    "SANKT-PETERBURG, RUSSIA",
    "NOVOSIBIRSK, RUSSIA",
    "EKATERINBURG, RUSSIA",
    "KAZAN, RUSSIA",
    "NIZHNIY NOVGOROD, RUSSIA",
    "CHELYABINSK, RUSSIA",
    "SAMARA, RUSSIA",
    "OMSK, RUSSIA",
    "ROSTOV-NA-DONU, RUSSIA",
    "UFA, RUSSIA",
    "KRASNOYARSK, RUSSIA",
    "PERM, RUSSIA",
    "VORONEZH, RUSSIA",
    "VOLGOGRAD, RUSSIA",
    "KRASNODAR, RUSSIA",
    "SARATOV, RUSSIA",
    "TYUMEN, RUSSIA",
    "TOGLIATTI, RUSSIA",
    "IZHEVSK, RUSSIA",
    "BARNAUL, RUSSIA",
    "ULYANOVSK, RUSSIA",
    "IRKUTSK, RUSSIA",
    "KHABAROVSK, RUSSIA",
    "YAROSLAVL, RUSSIA",
    "VLADIVOSTOK, RUSSIA",
    "MAKHACHKALA, RUSSIA",
    "TOMSK, RUSSIA",
    "ORENBURG, RUSSIA",
    "KEMEROVO, RUSSIA",
    "RYAZAN, RUSSIA",
    "ASTRAKHAN, RUSSIA",
    "NABEREZHNYE CHELNY, RUSSIA",
    "PENZA, RUSSIA",
    "LIPETSK, RUSSIA",
    "KIROV, RUSSIA",
    "CHEBOKSARY, RUSSIA",
    "TULA, RUSSIA",
    "KALININGRAD, RUSSIA",
    "BRYANSK, RUSSIA",
    "IVANOVO, RUSSIA",
    "MAGNITOGORSK, RUSSIA",
    "KURSK, RUSSIA",
    "ARKHANGELSK, RUSSIA",
    "NIZHNIY TAGIL, RUSSIA",
    "STAVROPOL, RUSSIA",
    "BELGOROD, RUSSIA",
    "SOCHI, RUSSIA",
    "VLADIKAVKAZ, RUSSIA",
    "GROZNY, RUSSIA",
    "PETROZAVODSK, RUSSIA",
    "SYKTYVKAR, RUSSIA",
    "YOSHKAR-OLA, RUSSIA",
    "SARANSK, RUSSIA",
    "CHERKESSK, RUSSIA",
    "ELISTA, RUSSIA",
    "ABAKAN, RUSSIA",
    "GORNO-ALTAYSK, RUSSIA",
    "MAYKOP, RUSSIA",
    "CHITA, RUSSIA",
    "PETROPAVLOVSK-KAMCHATSKIY, RUSSIA",
    "YAKUTSK, RUSSIA",
    "MURMANSK, RUSSIA",
    "NORILSK, RUSSIA",
    "SEVASTOPOL, RUSSIA",
    "SIMFEROPOL, RUSSIA",
    "YALTA, RUSSIA",
    "FEODOSIYA, RUSSIA",
    "KERCH, RUSSIA",
    "EVPATORIYA, RUSSIA",
    "ALUSHTA, RUSSIA",
    "SUDAK, RUSSIA",
    
    // Города с населением 500k-1M
    "OREL, RUSSIA",
    "SMOLENSK, RUSSIA",
    "VLADIMIR, RUSSIA",
    "KOSTROMA, RUSSIA",
    "TVER, RUSSIA",
    "VELIKIY NOVGOROD, RUSSIA",
    "STARAYA RUSSA, RUSSIA",
    "BOROVICHI, RUSSIA",
    "VALDAY, RUSSIA",
    "TORZHOK, RUSSIA",
    "OSTASHKOV, RUSSIA",
    "KIRILLOV, RUSSIA",
    "BELOZERSK, RUSSIA",
    "TOTMA, RUSSIA",
    "USOLYE, RUSSIA",
    "VELIKIY USTYUG, RUSSIA",
    "SOLVYCHEGODSK, RUSSIA",
    "KARGOPOL, RUSSIA",
    "PUDOZH, RUSSIA",
    "MEDVEZHYEGORSK, RUSSIA",
    "KONDOPOGA, RUSSIA",
    "SEGEZHA, RUSSIA",
    "KEM, RUSSIA",
    "BELOMORSK, RUSSIA",
    "SORTAVALA, RUSSIA",
    "PITKYARANTA, RUSSIA",
    "OLONETS, RUSSIA",
    "LODEYNOYE POLE, RUSSIA",
    "PODPOROZHYE, RUSSIA",
    "SVIRSTROY, RUSSIA",
    "VOLKHOV, RUSSIA",
    "TIKHVIN, RUSSIA",
    "BOKSITOGORSK, RUSSIA",
    "KIRISHI, RUSSIA",
    "SOSNOVYY BOR, RUSSIA",
    "KINGISEPP, RUSSIA",
    "IVANGOROD, RUSSIA",
    "LUGA, RUSSIA",
    "GATCHINA, RUSSIA",
    "VYBORG, RUSSIA",
    "PRIOZERSK, RUSSIA",
    "SERTOLOVO, RUSSIA",
    "MURINO, RUSSIA",
    "VSEVOLOZHSK, RUSSIA",
    "TOKSOVO, RUSSIA",
    "SINYAVINO, RUSSIA",
    "KIRPICHNOYE, RUSSIA",
    "KOLPINO, RUSSIA",
    "PUSHKIN, RUSSIA",
    "PAVLOVSK, RUSSIA",
    "PETRODVORETS, RUSSIA",
    "LOMONOSOV, RUSSIA",
    "KRONSTADT, RUSSIA",
    "SESTRORETSK, RUSSIA",
    "ZELENOGORSK, RUSSIA",
    "TERIOKI, RUSSIA",
    "KOMAROVO, RUSSIA",
    "REPINO, RUSSIA",
    "SOLNECHNOYE, RUSSIA",
    "MOLODEZHNOYE, RUSSIA",
    "SMOLYACHKOVO, RUSSIA",
    "PESOCHNYY, RUSSIA",
    "LEVASHOVO, RUSSIA",
    "VASKELOVO, RUSSIA",
    "KUZEMKINO, RUSSIA",
    "KAPORIYE, RUSSIA",
    "LEBYAZHYE, RUSSIA",
    "GOSTILITSY, RUSSIA",
    "ROSHCHINO, RUSSIA",
    "PERELESKI, RUSSIA",
    
    // Все области РФ
    "AMURSKAYA OBL.",
    "ARKHANGELSKAYA OBL.",
    "ASTRAKHANSKAYA OBL.",
    "BELGORODSKAYA OBL.",
    "BRYANSKAYA OBL.",
    "VLADIMIRSKAYA OBL.",
    "VOLGOGRADSKAYA OBL.",
    "VOLOGODSKAYA OBL.",
    "VORONEZHSKAYA OBL.",
    "IVANOVSKAYA OBL.",
    "IRKUTSKAYA OBL.",
    "KALININGRADSKAYA OBL.",
    "KALUZHSKAYA OBL.",
    "KEMEROVSKAYA OBL.",
    "KIROVSKAYA OBL.",
    "KOSTROMSKAYA OBL.",
    "KURGANSKAYA OBL.",
    "KURSKAYA OBL.",
    "LENINGRADSKAYA OBL.",
    "LIPETSKAYA OBL.",
    "MAGADANSKAYA OBL.",
    "MOSKOVSKAYA OBL.",
    "MURMANSKAYA OBL.",
    "NIZHEGORODSKAYA OBL.",
    "NOVGORODSKAYA OBL.",
    "NOVOSIBIRSKAYA OBL.",
    "OMSKAYA OBL.",
    "ORENBURGSKAYA OBL.",
    "ORLOVSKAYA OBL.",
    "PENZENSKAYA OBL.",
    "PSKOVSKAYA OBL.",
    "ROSTOVSKAYA OBL.",
    "RYAZANSKAYA OBL.",
    "SAMARSKAYA OBL.",
    "SARATOVSKAYA OBL.",
    "SAKHALINSKAYA OBL.",
    "SVERDLOVSKAYA OBL.",
    "SMOLENSKAYA OBL.",
    "TAMBOVSKAYA OBL.",
    "TVERSKAYA OBL.",
    "TOMSKAYA OBL.",
    "TULSKAYA OBL.",
    "TYUMENSKAYA OBL.",
    "ULYANOVSKAYA OBL.",
    "CHELYABINSKAYA OBL.",
    "YAROSLAVSKAYA OBL.",
    
    // Все республики
    "ADYGEYA REP.",
    "ALTAY REP.",
    "BASHKORTOSTAN REP.",
    "BURYATIYA REP.",
    "DAGESTAN REP.",
    "INGUSHETIYA REP.",
    "KABARDINO-BALKARSKAYA REP.",
    "KALMYKIYA REP.",
    "KARACHAYEVO-CHERKESSKAYA REP.",
    "KARELIYA REP.",
    "KOMI REP.",
    "MARIY EL REP.",
    "MORDOVIYA REP.",
    "SAKHA (YAKUTIYA) REP.",
    "SEVERNAYA OSETIYA-ALANIYA REP.",
    "TATARSTAN REP.",
    "TYVA REP.",
    "UDMURTSKAYA REP.",
    "KHAKASIYA REP.",
    "CHECHENSKAYA REP.",
    "CHUVASHSKAYA REP.",
    
    // Все края
    "ALTAYSKIY KRAY",
    "ZABAYKALSKIY KRAY",
    "KAMCHATSKIY KRAY",
    "KRASNODARSKIY KRAY",
    "KRASNOYARSKIY KRAY",
    "PERMSKIY KRAY",
    "PRIMORSKIY KRAY",
    "STAVROPOLSKIY KRAY",
    "KHABAROVSKIY KRAY",
    
      // Автономные округа
    "NENETSKIY A.O.",
    "KHANTY-MANSIYSKIY A.O.",
    "CHUKOTSKIY A.O.",
    "YAMALO-NENETSKIY A.O.",
    "EVREYSKAYA A.O.",
    
      // Автономная область
    "EVREYSKAYA A.O.",
    
      // Города федерального значения
    "MOSKVA",
    "SANKT-PETERBURG",
    "SEVASTOPOL",
    
    // Исторические названия
    "G. LENINGRAD",
    "G. MOSKVA",
    "G. KIEV",
    "G. MINSK",
    "G. TASHKENT",
    "G. BAKU",
    "G. TBILISI",
    "G. YEREVAN",
    "G. ASHKHABAD",
    "G. DUSHANBE",
    "G. FRUNZE",
    "G. ALMA-ATA",
    "G. TALLINN",
    "G. RIGA",
    "G. VILNIUS",
    "G. KISHINEV",
    "G. KISHINYOV",
    "LENINGRAD",
    "STALINGRAD",
    "GORKIY",
    "KALININ",
    "KUYBYSHEV",
    "MOLOTOV",
    "STALINO",
    "VOROSHILOVGRAD",
    "FRUNZE",
    "ALMA-ATA",
    "ASHKHABAD",
    "KISHINEV",
    "KISHINYOV"
  ];
    
    // Функция для быстрого поиска совпадений
    function findMatches(query, data, maxResults) {
      if (!query || query.length < 2) return [];
      
      var matches = [];
      var queryUpper = query.toUpperCase();
      
      for (var i = 0; i < data.length; i++) {
        var city = data[i];
        if (city.toUpperCase().indexOf(queryUpper) !== -1) {
          matches.push(city);
          if (matches.length >= maxResults) break;
        }
      }
      
      return matches;
    }
    
    // Функция создания простого dropdown
    function createSimpleDropdown(input) {
      var $input = $(input);
      var $container = $input.parent();
      
      // Удаляем существующий dropdown если есть
      $container.find('.city-dropdown').remove();
      
      var $dropdown = $('<div class="city-dropdown" style="position: absolute; background: white; border: 1px solid #ccc; border-radius: 4px; box-shadow: 0 2px 8px rgba(0,0,0,0.15); z-index: 1000; max-height: 200px; overflow-y: auto; display: none;"></div>');
      
      $container.css('position', 'relative').append($dropdown);
      return $dropdown;
    }
    
    // Функция позиционирования dropdown (упрощенная)
    function positionDropdown($dropdown, $input) {
      var inputRect = $input[0].getBoundingClientRect();
      var dropdownHeight = 200; // максимальная высота
      
      // Проверяем доступное пространство
      var spaceBelow = window.innerHeight - inputRect.bottom;
        var spaceAbove = inputRect.top;
        
      if (spaceBelow >= dropdownHeight || spaceBelow > spaceAbove) {
        // Показываем снизу
          $dropdown.css({
          'top': '100%',
          'bottom': 'auto',
            'left': '0',
            'right': '0',
          'max-height': Math.min(dropdownHeight, spaceBelow - 10) + 'px'
          });
        } else {
        // Показываем сверху
            $dropdown.css({
              'top': 'auto',
              'bottom': '100%',
              'left': '0',
              'right': '0',
          'max-height': Math.min(dropdownHeight, spaceAbove - 10) + 'px'
        });
      }
    }
    
    // Функция инициализации автодополнения для поля
    function initAutocomplete(input) {
      var $input = $(input);
      
      // Проверяем, не инициализировано ли уже
      if ($input.data('autocomplete-init')) return;
      $input.data('autocomplete-init', true);
      
      var $dropdown = createSimpleDropdown(input);
      var searchTimer;
      
      $input.on('input.autocomplete', function() {
        var $this = $(this);
        var query = $this.val().trim();
        
        // Очищаем предыдущий таймер
        clearTimeout(searchTimer);
        
        if (query.length < 2) {
          $dropdown.hide();
        return;
      }
      
        // Устанавливаем новый таймер для поиска
        searchTimer = setTimeout(function() {
          var matches = findMatches(query, citiesData, 8); // максимум 8 результатов
          
          if (matches.length > 0) {
          $dropdown.empty();
            
            matches.forEach(function(city) {
              var $option = $('<div class="city-option" style="padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #f0f0f0;">' + city + '</div>');
              $option.on('click', function() {
                $input.val(city);
                $dropdown.hide();
                $input.focus();
              });
            $dropdown.append($option);
          });
            
            positionDropdown($dropdown, $input);
          $dropdown.show();
        } else {
            $dropdown.hide();
          }
        }, 150); // задержка 150ms для производительности
      });
      
      // Скрываем dropdown при потере фокуса
      $input.on('blur.autocomplete', function() {
        setTimeout(function() {
          $dropdown.hide();
        }, 200);
      });
      
      // Обработка клавиш
      $input.on('keydown.autocomplete', function(e) {
        if (!$dropdown.is(':visible')) return;
        
        var $options = $dropdown.find('.city-option');
        var $selected = $options.filter('.selected');
        
        switch(e.keyCode) {
          case 40: // стрелка вниз
          e.preventDefault();
            $selected.removeClass('selected');
          if ($selected.length === 0) {
            $options.first().addClass('selected');
          } else {
              $selected.next().addClass('selected');
          }
            break;
            
          case 38: // стрелка вверх
          e.preventDefault();
            $selected.removeClass('selected');
          if ($selected.length === 0) {
            $options.last().addClass('selected');
          } else {
              $selected.prev().addClass('selected');
          }
            break;
            
          case 13: // Enter
          e.preventDefault();
          if ($selected.length > 0) {
              $input.val($selected.text());
              $dropdown.hide();
            }
            break;
            
          case 27: // Escape
            $dropdown.hide();
            break;
        }
      });
    }
    
    // Инициализируем автодополнение для всех полей
    $('input[name="place_born"], input[name="citizenship"]').each(function() {
      initAutocomplete(this);
    });
    
    // Делегирование для динамически созданных полей
    $(document).on('focus', 'input[name="place_born"], input[name="citizenship"]', function() {
      if (!$(this).data('autocomplete-init')) {
        initAutocomplete(this);
      }
    });
  }

  // === ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ===
  function showError(input, message) {
    var $field = $(input);
    $field.addClass('is-invalid');
    var $error = $field.siblings('.invalid-feedback');
    if ($error.length === 0) {
      $field.after('<div class="invalid-feedback">' + message + '</div>');
    } else {
      $error.text(message);
    }
  }

  function showWarning(input, message) {
    var $field = $(input);
    $field.addClass('is-warning');
    var $warning = $field.siblings('.warning-feedback');
    if ($warning.length === 0) {
      $field.after('<div class="warning-feedback" style="color: #ffc107; font-size: 12px; margin-top: 5px;">' + message + '</div>');
    } else {
      $warning.text(message);
    }
  }

  function clearError(input) {
    var $field = $(input);
    $field.removeClass('is-invalid is-warning');
    $field.siblings('.invalid-feedback, .warning-feedback').remove();
  }

  function showDraftSaved() {
    showNotification('Черновик сохранён', 'success');
  }

  function showDraftLoaded() {
    showNotification('Черновик загружен', 'info');
  }

  function showDraftCleared() {
    showNotification('Черновик удалён', 'warning');
  }

  function showNotification(message, type) {
    var alertClass = 'alert-' + type;
    var $notification = $('<div class="alert ' + alertClass + ' alert-dismissible fade show" style="position: fixed; top: 20px; right: 20px; z-index: 9999; min-width: 300px;">' +
      message +
      '<button type="button" class="close" data-dismiss="alert">&times;</button>' +
      '</div>');
    
    $('body').append($notification);
    setTimeout(function() {
      $notification.fadeOut(function() {
        $(this).remove();
      });
    }, 3000);
  }

  // === ИНИЦИАЛИЗАЦИЯ ===
  $(document).ready(function() {
    // Инициализируем калькулятор доставки
    if (typeof window.SetDeliveryPrices === 'function') {
      window.SetDeliveryPrices();
    }
    
    // Загружаем черновик при загрузке страницы
    loadDraft();
    
    // Инициализируем подсказки
    initializeTooltips();
    
    // Инициализируем автодополнение городов
    initializeCityAutocomplete();
    
    // Обновляем прогресс при загрузке
    updateProgress();
    
    // Автосохранение каждые 30 секунд
    setInterval(saveDraft, 30000);
    
    // Обновляем прогресс при изменении полей
    $(document).on('input change', 'input, textarea, select', function() {
      updateProgress();
    });
    
    // Валидация дат при потере фокуса
    $(document).on('blur', 'input[name="birthdate"], input[name="license_data"]', function() {
      validateDate(this);
    });
    

  });

  // Функция для преобразования в верхний регистр
  function convertToUpperCase(input) {
    var value = $(input).val();
    var fieldName = $(input).attr('name');
    var $input = $(input);
    var isMainBlock = $input.closest('.license_data').index() === 0;
    
    if (value) {
      // Для кириллических полей только верхний регистр
      if (fieldName === 'first_name_cyrillic' || fieldName === 'family_name_cyrillic' || fieldName === 'middle_name_cyrillic') {
        $(input).val(value.toUpperCase());
        return;
      }
      
      // Для латинских полей имени/фамилии/отчества в основном блоке - только латиница
      if (isMainBlock && (fieldName === 'first_name' || fieldName === 'family_name' || fieldName === 'middle_name')) {
        // Убираем кириллицу и приводим к верхнему регистру
        var latinOnly = value.replace(/[а-яёА-ЯЁ]/g, '').toUpperCase();
        $(input).val(latinOnly);
        return;
      }
      
      // Для латинских полей имени в блоке пластика - только верхний регистр (без транслитерации)
      if (!isMainBlock && (fieldName === 'first_name' || fieldName === 'family_name' || fieldName === 'middle_name')) {
        $(input).val(value.toUpperCase());
        return;
      }
      
      // Для остальных полей - преобразование кириллицы в латиницу + верхний регистр
      var converted = value.toUpperCase()
        .replace(/А/g, 'A').replace(/Б/g, 'B').replace(/В/g, 'V').replace(/Г/g, 'G')
        .replace(/Д/g, 'D').replace(/Е/g, 'E').replace(/Ё/g, 'E').replace(/Ж/g, 'ZH')
        .replace(/З/g, 'Z').replace(/И/g, 'I').replace(/Й/g, 'Y').replace(/К/g, 'K')
        .replace(/Л/g, 'L').replace(/М/g, 'M').replace(/Н/g, 'N').replace(/О/g, 'O')
        .replace(/П/g, 'P').replace(/Р/g, 'R').replace(/С/g, 'S').replace(/Т/g, 'T')
        .replace(/У/g, 'U').replace(/Ф/g, 'F').replace(/Х/g, 'KH').replace(/Ц/g, 'TS')
        .replace(/Ч/g, 'CH').replace(/Ш/g, 'SH').replace(/Щ/g, 'SCH').replace(/Ъ/g, '')
        .replace(/Ы/g, 'Y').replace(/Ь/g, '').replace(/Э/g, 'E').replace(/Ю/g, 'YU')
        .replace(/Я/g, 'YA');
      $(input).val(converted);
    }
  }

  // Обработчик для всех полей ввода, кроме адреса доставки
  $(document).on('input', 'input[type="text"], input[type="email"], textarea', function() {
    var fieldName = $(this).attr('name');
    // Исключаем поле адреса доставки
    if (fieldName !== 'address' && fieldName !== 'text') {
      convertToUpperCase(this);
    }
  });

  // Обработчик для полей при потере фокуса (на случай, если пользователь вставил текст)
  $(document).on('blur', 'input[type="text"], input[type="email"], textarea', function() {
    var fieldName = $(this).attr('name');
    // Исключаем поле адреса доставки
    if (fieldName !== 'address' && fieldName !== 'text') {
      convertToUpperCase(this);
    }
  });

  // Функция для форматирования даты рождения
  function formatBirthDate(input) {
    var value = $(input).val();
    if (value && value.length === 6 && /^\d{6}$/.test(value)) {
      // Формат 121212 -> 12.12.2012
      var day = value.substring(0, 2);
      var month = value.substring(2, 4);
      var year = value.substring(4, 6);
      
      // Добавляем 20 к году, если он меньше 50, иначе 19
      var fullYear = parseInt(year) < 50 ? '20' + year : '19' + year;
      
      var formattedDate = day + '.' + month + '.' + fullYear;
      $(input).val(formattedDate);
    }
  }

  // Функция для форматирования даты выдачи ВУ
  function formatLicenseDate(input) {
    var value = $(input).val();
    if (value && value.length === 6 && /^\d{6}$/.test(value)) {
      // Формат 121212 -> 12.12.2012
      var day = value.substring(0, 2);
      var month = value.substring(2, 4);
      var year = value.substring(4, 6);
      
      // Добавляем 20 к году, если он меньше 50, иначе 19
      var fullYear = parseInt(year) < 50 ? '20' + year : '19' + year;
      
      var formattedDate = day + '.' + month + '.' + fullYear;
      $(input).val(formattedDate);
    }
  }

  // Обработчик для поля даты рождения
  $(document).on('input', 'input[name="birthdate"]', function() {
    var value = $(this).val();
    // Если введено 6 цифр подряд, форматируем дату
    if (value && value.length === 6 && /^\d{6}$/.test(value)) {
      formatBirthDate(this);
    }
  });

  // Обработчик для поля даты рождения при потере фокуса
  $(document).on('blur', 'input[name="birthdate"]', function() {
    formatBirthDate(this);
  });

  // Обработчик для поля даты выдачи
  $(document).on('input', 'input[name="license_data"]', function() {
    var value = $(this).val();
    // Если введено 6 цифр подряд, форматируем дату
    if (value && value.length === 6 && /^\d{6}$/.test(value)) {
      formatLicenseDate(this);
    }
  });

  // Обработчик для поля даты выдачи при потере фокуса
  $(document).on('blur', 'input[name="license_data"]', function() {
    formatLicenseDate(this);
  });

  // Обработчики для полей дат категорий
  $(document).on('input', 'input[name*="category_"][name*="_date"]', function() {
    var value = $(this).val();
    // Если введено 6 цифр подряд, форматируем дату
    if (value && value.length === 6 && /^\d{6}$/.test(value)) {
      formatLicenseDate(this);
    }
  });

  // Обработчики для полей дат категорий при потере фокуса
  $(document).on('blur', 'input[name*="category_"][name*="_date"]', function() {
    formatLicenseDate(this);
  });

  // Функция для форматирования номера ВУ
  function formatLicenseNumber(input) {
    var value = $(input).val().replace(/\D/g, ''); // Убираем все нецифры
    if (value.length === 10) {
      // Формат: 7777123456 -> 77 77 123456
      var part1 = value.substring(0, 2);
      var part2 = value.substring(2, 4);
      var part3 = value.substring(4, 10);
      var formatted = part1 + ' ' + part2 + ' ' + part3;
      $(input).val(formatted);
    } else if (value.length > 10) {
      // Если больше 10 цифр, обрезаем до 10
      value = value.substring(0, 10);
      var part1 = value.substring(0, 2);
      var part2 = value.substring(2, 4);
      var part3 = value.substring(4, 10);
      var formatted = part1 + ' ' + part2 + ' ' + part3;
      $(input).val(formatted);
    }
  }

  // Функция для валидации номера ВУ
  function validateLicenseNumber(input) {
    var value = $(input).val().replace(/\D/g, '');
    if (value.length > 0 && value.length !== 10) {
      $(input).addClass('error');
      // Показываем сообщение об ошибке
      var errorMsg = $(input).siblings('.error-message');
      if (errorMsg.length === 0) {
        $(input).after('<div class="error-message" style="color: red; font-size: 12px; margin-top: 5px;">Номер ВУ должен содержать ровно 10 цифр</div>');
      }
    } else {
      $(input).removeClass('error');
      $(input).siblings('.error-message').remove();
    }
  }

  // Обработчик для поля номера ВУ
  $(document).on('input', 'input[name="license_number"]', function() {
    var value = $(this).val().replace(/\D/g, '');
    if (value.length <= 10) {
      formatLicenseNumber(this);
    }
    validateLicenseNumber(this);
  });

  // Обработчик для поля номера ВУ при потере фокуса
  $(document).on('blur', 'input[name="license_number"]', function() {
    formatLicenseNumber(this);
    validateLicenseNumber(this);
  });

  // === ФУНКЦИИ ТРАНСЛИТЕРАЦИИ ===
  
  // Транслитерация с латиницы на кириллицу
  function latinToCyrillic(text) {
    if (!text) return '';
    
    return text.toUpperCase()
      .replace(/YU/g, 'Ю').replace(/YA/g, 'Я').replace(/YE/g, 'Е').replace(/YO/g, 'Ё')
      .replace(/ZH/g, 'Ж').replace(/CH/g, 'Ч').replace(/SH/g, 'Ш').replace(/SCH/g, 'Щ')
      .replace(/KH/g, 'Х').replace(/TS/g, 'Ц')
      .replace(/A/g, 'А').replace(/B/g, 'Б').replace(/V/g, 'В').replace(/G/g, 'Г')
      .replace(/D/g, 'Д').replace(/E/g, 'Е').replace(/Z/g, 'З').replace(/I/g, 'И')
      .replace(/Y/g, 'Ы').replace(/K/g, 'К').replace(/L/g, 'Л').replace(/M/g, 'М')
      .replace(/N/g, 'Н').replace(/O/g, 'О').replace(/P/g, 'П').replace(/R/g, 'Р')
      .replace(/S/g, 'С').replace(/T/g, 'Т').replace(/U/g, 'У').replace(/F/g, 'Ф')
      .replace(/J/g, 'Й');
  }
  
  // Транслитерация с кириллицы на латиницу
  function cyrillicToLatin(text) {
    if (!text) return '';
    
    return text.toUpperCase()
      .replace(/Ё/g, 'YO').replace(/Ж/g, 'ZH').replace(/Ц/g, 'TS').replace(/Ч/g, 'CH')
      .replace(/Ш/g, 'SH').replace(/Щ/g, 'SCH').replace(/Ъ/g, '').replace(/Ы/g, 'Y')
      .replace(/Ь/g, '').replace(/Э/g, 'E').replace(/Ю/g, 'YU').replace(/Я/g, 'YA')
      .replace(/Х/g, 'KH').replace(/Й/g, 'Y')
      .replace(/А/g, 'A').replace(/Б/g, 'B').replace(/В/g, 'V').replace(/Г/g, 'G')
      .replace(/Д/g, 'D').replace(/Е/g, 'E').replace(/З/g, 'Z').replace(/И/g, 'I')
      .replace(/К/g, 'K').replace(/Л/g, 'L').replace(/М/g, 'M').replace(/Н/g, 'N')
      .replace(/О/g, 'O').replace(/П/g, 'P').replace(/Р/g, 'R').replace(/С/g, 'S')
      .replace(/Т/g, 'T').replace(/У/g, 'U').replace(/Ф/g, 'F');
  }
  
  // Определение, содержит ли текст кириллицу
  function hasCyrillic(text) {
    return /[а-яё]/i.test(text);
  }
  
  // Определение, содержит ли текст латиницу
  function hasLatin(text) {
    return /[a-z]/i.test(text);
  }
  
  // Функция автоматической транслитерации для полей имени/фамилии/отчества
  function autoTransliterate(sourceField, targetField) {
    var $source = $(sourceField);
    var $target = $(targetField);
    var sourceValue = $source.val().trim();
    
    if (!sourceValue || $target.val().trim()) {
      // Не транслитерируем если источник пустой или цель уже заполнена
      return;
    }
    
    var transliterated = '';
    
    if (hasCyrillic(sourceValue)) {
      // Если источник на кириллице, транслитерируем в латиницу
      transliterated = cyrillicToLatin(sourceValue);
    } else if (hasLatin(sourceValue)) {
      // Если источник на латинице, транслитерируем в кириллицу
      transliterated = latinToCyrillic(sourceValue);
    }
    
    if (transliterated) {
      $target.val(transliterated);
    }
  }
  
  // === ОБРАБОТЧИКИ АВТОТРАНСЛИТЕРАЦИИ ===
  
  // Универсальная функция для поиска соответствующего поля в том же блоке
  function findTargetField(sourceField, targetFieldName) {
    var $source = $(sourceField);
    var $container = $source.closest('.license_data, form');
    var $target = $container.find('input[name="' + targetFieldName + '"]');
    return $target.length ? $target : null;
  }
  
  // Автотранслитерация только в блоке пластика (не в основном блоке)
  
  // Имя: латиница ↔ кириллица
  $(document).on('input blur', 'input[name="first_name"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'first_name_cyrillic');
        if ($target) {
          autoTransliterate(this, $target);
          // Визуальная индикация
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });
  
  $(document).on('input blur', 'input[name="first_name_cyrillic"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'first_name');
        if ($target) {
          autoTransliterate(this, $target);
          // Визуальная индикация
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });
  
  // Фамилия: латиница ↔ кириллица
  $(document).on('input blur', 'input[name="family_name"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'family_name_cyrillic');
        if ($target) {
          autoTransliterate(this, $target);
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });
  
  $(document).on('input blur', 'input[name="family_name_cyrillic"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'family_name');
        if ($target) {
          autoTransliterate(this, $target);
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });
  
  // Отчество: латиница ↔ кириллица
  $(document).on('input blur', 'input[name="middle_name"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'middle_name_cyrillic');
        if ($target) {
          autoTransliterate(this, $target);
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });
  
  $(document).on('input blur', 'input[name="middle_name_cyrillic"]', function() {
    var $self = $(this);
    var isMainBlock = $self.closest('.license_data').index() === 0;
    
    // Автотранслитерация только в блоке пластика
    if (!isMainBlock) {
      setTimeout(() => {
        var $target = findTargetField(this, 'middle_name');
        if ($target) {
          autoTransliterate(this, $target);
          if ($target.val()) {
            $target.addClass('auto-filled').delay(1000).queue(function() {
              $(this).removeClass('auto-filled').dequeue();
            });
          }
        }
      }, 100);
    }
  });

  function getPlasticBlockHtml() {
    // Получаем отмеченные категории из основного блока
    var checkedCategories = {};
    $('.license_data').first().find('input[type="checkbox"][data-name]').each(function() {
      if ($(this).is(':checked')) {
        checkedCategories[$(this).attr('data-name')] = true;
      }
    });

    // Список всех категорий
    var categories = [
      {code: 'A', name: 'category_a_date', data: 'categories_a'},
      {code: 'B', name: 'category_b_date', data: 'categories_b'},
      {code: 'C', name: 'category_c_date', data: 'categories_c'},
      {code: 'D', name: 'category_d_date', data: 'categories_d'},
      {code: 'BE', name: 'category_be_date', data: 'categories_be'},
      {code: 'CE', name: 'category_ce_date', data: 'categories_ce'},
      {code: 'DE', name: 'category_de_date', data: 'categories_de'},
      {code: 'A1', name: 'category_a1_date', data: 'categories_a1'},
      {code: 'B1', name: 'category_b1_date', data: 'categories_b1'},
      {code: 'C1', name: 'category_c1_date', data: 'categories_c1'},
      {code: 'D1', name: 'category_d1_date', data: 'categories_d1'},
      {code: 'C1E', name: 'category_c1e_date', data: 'categories_c1e'},
      {code: 'D1E', name: 'category_d1e_date', data: 'categories_d1e'}
    ];

    // Генерируем HTML для полей дат выбранных категорий
    var categoryDatesHtml = '';
    categories.forEach(function(cat) {
      if (checkedCategories[cat.data]) {
        categoryDatesHtml += `
          <div class="col-xs-12 ${cat.name}">
            <label>Дата выдачи категории ${cat.code}<sup>*</sup></label>
            <input type="text" class="form-control" name="${cat.name}" required placeholder="дд.мм.гг">
          </div>
        `;
      }
    });

    return `
<li class="license_data">
  <section class="categories-title-section" style="background-color: rgb(239,239,239); padding: 20px 0 0 0;">
    <div class="container">
      <div class="row">
        <div class="col-xs-12 lead">
          <p class="message-title"><strong>Добавить пластик</strong></p>
        </div>
      </div>
    </div>
  </section>
  <section class="mbr-section extForm1 first_section" style="background-color: rgb(239,239,239); padding-top: 0;">
    <div class="mbr-table mbr-table-full">
      <div class="mbr-table-cell">
         <div class="container">
            <div class="row">
               <div class="mbr-table-md-up">
                  <div class="mbr-table mbr-valign-top col-md-5">
                    <div class="card cart-block box__input droppable" ondragenter="event.stopPropagation(); event.preventDefault();"
                         ondragover="event.stopPropagation(); event.preventDefault();"
                         ondrop="event.stopPropagation(); event.preventDefault(); dodrop(event, this);">
                      <div class="card-img">
                        <span class="blue mbri-upload mbr-iconfont mbr-iconfont-features3 "></span>
                      </div>
                      <div class="card-block">
                        <h4 class="card-title">Перетащите фотографию<br>для загрузки</h4>
                        <div class="card-btn">
                          <div class="fileinput fileinput-new" data-provides="fileinput">
                            <input type="file" name="myfile[]" data-name="myfile[]" id="file_1" required="" class="inputfile" />
                            <label for="file_1"><span class="fa fa-folder-open-o mbr-iconfont mbr-iconfont-btn" style="font-size: 19px;"></span>ОБЗОР...</label>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div class="mbr-table-cell col-md-7 text-md-left">
                    <div class="row" data-form-type="formoid">
                      <div data-form-alert="true" class="col-xs-12">
                        <div hidden data-form-alert-success="true" class="alert alert-form alert-success text-xs-center"></div>
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Фамилия кириллицей<sup>*</sup></label>
                        <input type="text" class="form-control" name="family_name_cyrillic" required data-name="family_name_cyrillic" data-form-field="FamilyNameCyrillic" placeholder="ТОЛСТОЙ">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Фамилия<sup>*</sup></label>
                        <input type="text" class="form-control" name="family_name" required data-name="family_name" data-form-field="FamilyName" placeholder="TOLSTOY">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Имя кириллицей<sup>*</sup></label>
                        <input type="text" class="form-control" name="first_name_cyrillic" required data-name="first_name_cyrillic" data-form-field="FirstNameCyrillic" placeholder="ЛЕВ">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Имя<sup>*</sup></label>
                        <input type="text" class="form-control" name="first_name" required data-name="first_name" data-form-field="FirstName" placeholder="LEV">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Отчество кириллицей<sup>*</sup></label>
                        <input type="text" class="form-control" name="middle_name_cyrillic" required data-name="middle_name_cyrillic" data-form-field="MiddleNameCyrillic" placeholder="НИКОЛАЕВИЧ">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Отчество<sup>*</sup></label>
                        <input type="text" class="form-control" name="middle_name" required data-name="middle_name" data-form-field="MiddleName" placeholder="NIKOLAEVICH">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Дата рождения<sup>*</sup></label>
                        <input type="text" class="form-control" name="birthdate" required data-name="birthdate" data-form-field="Birthdate" placeholder="09.09.1828">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Место рождения<sup>*</sup></label>
                        <input type="text" class="form-control" name="place_born" required data-name="place_born" data-form-field="PlaceBorn" placeholder="YASNAYA POLYANA, TULA OBL., RUSSIA">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Номер ВУ (если есть)</label>
                        <input type="text" class="form-control" name="license_number" data-name="license_number" data-form-field="Name" placeholder="18 28 091090">
                      </div>
                      <div class="col-xs-12 col-md-6">
                        <label>Дата выдачи<sup>*</sup></label>
                        <input type="text" class="form-control" name="license_data" required data-name="license_data" data-form-field="LicenseDate" placeholder="15.08.1850">
                      </div>
                      <div class="col-xs-12">
                        <label>Место выдачи<sup>*</sup></label>
                        <input type="text" class="form-control" name="citizenship" required data-name="citizenship" data-form-field="Citizenship" placeholder="TULA, RUSSIA">
                      </div>
                      <div class="col-xs-12">
                        <label>Код подразделения (если есть)</label>
                        <input type="text" class="form-control" name="division_code" data-name="division_code" placeholder="710-001" />
                      </div>

                      ${categoryDatesHtml}
                    </div>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
  </section>
  
  <!-- Блок добавления подписи для пластика -->
  <section class="mbr-section" id="signature-section-plastic" style="background-color: rgb(239,239,239); padding-top: 20px; padding-bottom: 20px;">
    <div class="container">
      <div class="row">
        <div class="col-xs-12 text-xs-center">
          <h3 class="mbr-section-title display-2" style="font-size: 1.5rem; margin-bottom: 10px;">Добавить подпись для пластика</h3>
          <p class="lead" style="font-size: 14px; margin-bottom: 15px; color: #666;">Нарисуйте подпись для пластикового удостоверения. Файл PNG будет приложен к заказу</p>
        </div>
      </div>
      <div class="row" style="margin-top: 15px;">
        <div class="col-md-8 col-md-offset-2">
          <div class="signature-container" style="text-align: center;">
            <canvas id="signature-canvas-plastic" 
                    data-signature-canvas
                    data-signature-type="plastic"
                    width="800" height="400" 
                    style="width: 400px; height: 200px; border: 2px solid #ddd; border-radius: 5px; background: white; max-width: 100%; touch-action: none; cursor: crosshair;"></canvas>
            
            <!-- Кнопки управления подписью -->
            <div class="signature-buttons" style="margin-top: 15px;">
              <button type="button" 
                      data-signature-clear="plastic"
                      class="btn btn-white">
                <i class="fa fa-eraser"></i> ОЧИСТИТЬ
              </button>
              
              <button type="button" 
                      data-signature-confirm="plastic"
                      class="btn btn-success">
                <i class="fa fa-check"></i> СОХРАНИТЬ ПОДПИСЬ
              </button>
              
              <button type="button" 
                      data-signature-upload="plastic"
                      class="btn btn-white">
                <i class="fa fa-folder-open-o"></i> ОБЗОР...
              </button>
              
              <!-- Скрытый input для загрузки файлов -->
              <input type="file" 
                     data-signature-file="plastic"
                     accept="image/*" 
                     style="position: absolute; left: -9999px; opacity: 0;">
            </div>
            

          </div>
        </div>
      </div>
    </div>
  </section>

</li>
  `;
  }

  // --- Калькулятор цен ---
  function updateCalculator(plasticAdded) {
    // Сохраняем текущие значения доставки перед обновлением
    var currentDeliveryType = $('.delivery_type').text();
    var currentDeliveryPrice = $('.delivery_price').text();
    
    console.log('updateCalculator called, saving delivery values:', currentDeliveryType, currentDeliveryPrice);
    
    if (plasticAdded) {
      // С пластиком: 6000₽ (-25%)
      $('.license_price').text('6000');
      $('.final_price_main').html('1. Бланк МВУ + пластик <span class="license_price">6000</span> ₽ <span style="color:#4caf50;font-weight:bold;">-25%</span><br>2. Пластиковая обложка (Подарок): 0 ₽<br><span class="delivery_costs_text">Стоимость доставки: </span><span class="delivery_type"></span><span class="delivery_price"></span><span class="rub"> ₽</span><span class="ems_delivery">будет начислена после расчета.</span><br><strong>Сумма к оплате: <span class="total_price">6000</span> ₽</strong><input class="delivery_price_form" type="hidden" name="delivery_price" ><input class="total_price_form" type="hidden" name="total_price" ><input class="license_count_form" type="hidden" name="license_count" >');
    } else {
      // Без пластика: 4000₽
      $('.license_price').text('4000');
      $('.final_price_main').html('1. Бланк МВУ <span class="license_count">1</span> x <span class="license_price">4000</span> ₽<br>2. Пластиковая обложка (Подарок): 0 ₽<br><span class="delivery_costs_text">Стоимость доставки: </span><span class="delivery_type"></span><span class="delivery_price"></span><span class="rub"> ₽</span><span class="ems_delivery">будет начислена после расчета.</span><br><strong>Сумма к оплате: <span class="total_price">4000</span> ₽</strong><input class="delivery_price_form" type="hidden" name="delivery_price" ><input class="total_price_form" type="hidden" name="total_price" ><input class="license_count_form" type="hidden" name="license_count" >');
    }
    
    // Восстанавливаем значения доставки если они были
    if (currentDeliveryType && currentDeliveryType.trim() !== '' && !currentDeliveryType.includes('Не выбрана')) {
      $('.delivery_type').text(currentDeliveryType);
      $('.delivery_price').text(currentDeliveryPrice);
      console.log('Restored delivery values:', currentDeliveryType, currentDeliveryPrice);
    }
    
    // Пересчитываем стоимость доставки и общую сумму
    setTimeout(function() {
      if (typeof window.SetDeliveryPrices === 'function') {
        window.SetDeliveryPrices();
      }
    }, 50);
  }

  // Устанавливаем цену по умолчанию при загрузке
  updateCalculator(false);

  // === ФУНКЦИЯ СИНХРОНИЗАЦИИ ПОЛЕЙ ДАТ КАТЕГОРИЙ В БЛОКЕ ПЛАСТИКА ===
  // === ФУНКЦИЯ СИНХРОНИЗАЦИИ ВСЕХ ДАННЫХ В БЛОК ПЛАСТИКА ===
  function syncAllDataToPlasticBlock() {
    var $newBlock = $('.license_data').eq(1);
    if (!$newBlock.length) return;
    
    var $mainInputs = $('.license_data').first().find('input, select, textarea');
    
    $mainInputs.each(function() {
      var $source = $(this);
      var name = $source.attr('name');
      var value = $source.val();
      
      if (!name) return;
      
      // 1. Ищем точное совпадение имени в новом блоке
      var $target = $newBlock.find('[name="' + name + '"]');
      if ($target.length && $target.val() !== value) {
        $target.val(value);
        return;
      }
      
      // 2. Ищем поле с суффиксом "1" в новом блоке
      var $targetWithSuffix = $newBlock.find('[name="' + name + '1"]');
      if ($targetWithSuffix.length && $targetWithSuffix.val() !== value) {
        $targetWithSuffix.val(value);
        return;
      }
      
      // 3. Особые случаи копирования полей с разными именами
      var fieldMappings = {
        'first_name': 'first_name1',
        'family_name': 'family_name1', 
        'first_name_cyrillic': 'first_name_cyrillic1',
        'family_name_cyrillic': 'family_name_cyrillic1',
        'middle_name': 'middle_name1',
        'middle_name_cyrillic': 'middle_name_cyrillic1',
        'mail': 'mail1',
        'phone': 'phone1',
        'index': 'index1',
        'address': 'address1',
        'text': 'text1'
      };
      
      if (fieldMappings[name]) {
        var $mappedTarget = $newBlock.find('[name="' + fieldMappings[name] + '"]');
        if ($mappedTarget.length && $mappedTarget.val() !== value) {
          $mappedTarget.val(value);
        }
      }
    });
    
    // Синхронизация чекбоксов
    $('.license_data').first().find('input[type="checkbox"]').each(function() {
      var name = $(this).attr('name');
      var isChecked = $(this).is(':checked');
      var $targetCheckbox = $newBlock.find('input[type="checkbox"][name="' + name + '"]');
      if ($targetCheckbox.length && $targetCheckbox.is(':checked') !== isChecked) {
        $targetCheckbox.prop('checked', isChecked);
      }
    });
  }

  function syncCategoryDatesToPlasticBlock() {
    var $mainBlock = $('.license_data').first();
    var $plasticBlock = $('.license_data').eq(1);
    if ($plasticBlock.length === 0) return;

    // Удаляем старые поля дат
    $plasticBlock.find('[class*="category_"][class*="_date"]').remove();

    var categories = [
      {code: 'A', name: 'category_a_date', data: 'categories_a'},
      {code: 'B', name: 'category_b_date', data: 'categories_b'},
      {code: 'C', name: 'category_c_date', data: 'categories_c'},
      {code: 'D', name: 'category_d_date', data: 'categories_d'},
      {code: 'BE', name: 'category_be_date', data: 'categories_be'},
      {code: 'CE', name: 'category_ce_date', data: 'categories_ce'},
      {code: 'DE', name: 'category_de_date', data: 'categories_de'},
      {code: 'A1', name: 'category_a1_date', data: 'categories_a1'},
      {code: 'B1', name: 'category_b1_date', data: 'categories_b1'},
      {code: 'C1', name: 'category_c1_date', data: 'categories_c1'},
      {code: 'D1', name: 'category_d1_date', data: 'categories_d1'},
      {code: 'C1E', name: 'category_c1e_date', data: 'categories_c1e'},
      {code: 'D1E', name: 'category_d1e_date', data: 'categories_d1e'}
    ];

    var $container = $plasticBlock.find('.row[data-form-type="formoid"]');
    var $divCode = $container.find('input[name="division_code"]');
    var $insertAfter = $divCode.length ? $divCode.closest('.col-xs-12') : $container.children('.col-xs-12').last();

    categories.forEach(function(cat) {
      var checked = $mainBlock.find('input[type="checkbox"][data-name="' + cat.data + '"]').is(':checked');
      if (checked) {
        $insertAfter.after('<div class="col-xs-12 ' + cat.name + '"><label>Дата выдачи категории ' + cat.code + '<sup>*</sup></label><input type="text" class="form-control" name="' + cat.name + '" required placeholder="дд.мм.гг"></div>');
        $insertAfter = $insertAfter.next('.' + cat.name);
      }
    });
  }

  // === НОВАЯ СИСТЕМА ПОДПИСЕЙ ===
  // Подписи теперь обрабатываются через SignatureManager в signature-canvas.js

  // === ДОБАВЛЕНИЕ ПЛАСТИКА ===
  $('#add-plastic').on('click', function(e) {
    e.preventDefault();
    
    // Удаляем существующие блоки пластика
    $('.license_data').not(':first').remove();
    
    // Добавляем новый блок пластика
    $('.license_data').first().after(getPlasticBlockHtml());
    var $newBlock = $('.license_data').eq(1);
    
    // Удаляем секцию категорий из блока пластика
    $newBlock.find('section.extTable1.second_section').remove();
    $newBlock.find('input[type="checkbox"][name="categories[]"]').closest('tr').remove();
    
    // Инициализируем автодополнение и подсказки
    if (typeof initializeTooltips === 'function') initializeTooltips();
    if (typeof initializeCityAutocomplete === 'function') initializeCityAutocomplete();
    
    // Принудительно инициализируем автодополнение для всех полей в новом блоке
    $newBlock.find('input[name="place_born"], input[name="citizenship"], input[name="address"]').each(function() {
      if (typeof initializeFieldAutocomplete === 'function') {
        initializeFieldAutocomplete(this);
      }
    });
    
    // Реинициализируем систему подписей для новых элементов
    if (window.signatureManager) {
      setTimeout(() => {
        window.signatureManager.reinitialize();
        // Проверяем результат инициализации
        setTimeout(() => {
          if (window.signatureManager.signatures.has('plastic')) {
            console.log('✅ Подпись пластика успешно инициализирована после добавления блока');
          } else {
            console.log('⚠️ Подпись пластика НЕ инициализирована после добавления блока');
          }
        }, 100);
      }, 100);
    }
    
    // Синхронизируем данные Telegram + копируем из основного блока
    setTimeout(function() {
      // Сначала пытаемся получить данные из Telegram
      syncTelegramUserData().finally(function() {
        // Простая логика копирования данных
        copyDataToPlasticBlock($newBlock);
      });
    }, 50);
    
    // Переключаем кнопки
    $('#add-plastic').hide();
    $('#remove-plastic').addClass('show').show();
    
    // Обновляем калькулятор и цены
    updateCalculator(true);
    if (typeof window.SetDeliveryPrices === 'function') window.SetDeliveryPrices();
    
    // Инициализируем карту для блока пластика
    setTimeout(function() {
      if (typeof loadGoogleMapsAPI === 'function') {
        loadGoogleMapsAPI().then(function() {
          if (typeof initMapPickerPlastic === 'function') {
            initMapPickerPlastic();
          }
              }).catch(function(error) {
          // Google Maps не загружен
      });
      }
    }, 100);
  });
  
  // === ПРОСТАЯ ФУНКЦИЯ КОПИРОВАНИЯ ДАННЫХ В БЛОК ПЛАСТИКА ===
  function copyDataToPlasticBlock($newBlock) {
    var $mainBlock = $('.license_data').first();
    
    // Список полей для копирования с прямым соответствием
    var directFields = [
      'birthdate', 'place_born', 'license_number', 'license_data', 
      'citizenship', 'division_code'
    ];
    
    // Копируем поля с прямым соответствием
    directFields.forEach(function(fieldName) {
      var $source = $mainBlock.find('[name="' + fieldName + '"]');
      var $target = $newBlock.find('[name="' + fieldName + '"]');
      if ($source.length && $target.length && $source.val()) {
        $target.val($source.val());
      }
    });
    
    // Копируем и транслитерируем имена
    copyNameFields($mainBlock, $newBlock);
    
    // Копируем выбранные категории (даты)
    var categories = [
      'category_a_date', 'category_b_date', 'category_c_date', 'category_d_date',
      'category_be_date', 'category_ce_date', 'category_de_date',
      'category_a1_date', 'category_b1_date', 'category_c1_date', 'category_d1_date',
      'category_c1e_date', 'category_d1e_date'
    ];
    
    categories.forEach(function(catName) {
      var $source = $mainBlock.find('[name="' + catName + '"]');
      var $target = $newBlock.find('[name="' + catName + '"]');
      if ($source.length && $target.length && $source.val()) {
        $target.val($source.val());
      }
    });
  }
  
  // === КОПИРОВАНИЕ И ТРАНСЛИТЕРАЦИЯ ИМЁН ===
  function copyNameFields($mainBlock, $newBlock) {
    // Получаем латинские поля из основного блока
    var firstName = $mainBlock.find('[name="first_name"]').val() || '';
    var familyName = $mainBlock.find('[name="family_name"]').val() || '';
    var middleName = $mainBlock.find('[name="middle_name"]').val() || '';
    
    // 1. Копируем латинские поля в блок пластика
    if (firstName) $newBlock.find('[name="first_name"]').val(firstName);
    if (familyName) $newBlock.find('[name="family_name"]').val(familyName);
    if (middleName) $newBlock.find('[name="middle_name"]').val(middleName);
    
    // 2. Автотранслитерируем в кириллические поля
    if (firstName) {
      $newBlock.find('[name="first_name_cyrillic"]').val(latinToCyrillic(firstName));
    }
    
    if (familyName) {
      $newBlock.find('[name="family_name_cyrillic"]').val(latinToCyrillic(familyName));
    }
    
    if (middleName) {
      $newBlock.find('[name="middle_name_cyrillic"]').val(latinToCyrillic(middleName));
    }
  }

  $('#remove-plastic').on('click', function(e) {
    e.preventDefault();
    
    // Очищаем ссылку на SignaturePad пластика
    if (window.signaturePadPlastic) {
      window.signaturePadPlastic = null;
    }
    
    // КРИТИЧЕСКИ ВАЖНО: Очищаем все поля подписи при удалении пластика
    $('#signature-data').val('');
    $('#signature-type').val('drawn');
    $('#signature-data-plastic').val('');
    $('#signature-type-plastic').val('drawn');
    
    // Удаляем блок пластика
    $('.license_data').not(':first').remove();
    $('#remove-plastic').removeClass('show').hide();
    $('#add-plastic').show();
    updateCalculator(false);
    if (typeof window.SetDeliveryPrices === 'function') window.SetDeliveryPrices();
  });

  // === КАСТОМНАЯ ВАЛИДАЦИЯ ЧЕКБОКСОВ КАТЕГОРИЙ ===
  $(document).on('submit', 'form', function(e) {
    var $categories = $('input[name="categories[]"]');
    var $firstCheckbox = $categories.first();
    if ($categories.filter(':checked').length === 0) {
      e.preventDefault();
      // Показываем кастомную ошибку
      $firstCheckbox[0].setCustomValidity('Выберите хотя бы одну категорию');
      $firstCheckbox[0].reportValidity();
      $firstCheckbox.focus();
    } else {
      // Снимаем ошибку
      $firstCheckbox[0].setCustomValidity('');
    }
  });

  // === СИНХРОНИЗАЦИЯ ПРИ ИЗМЕНЕНИИ ЧЕКБОКСОВ В ОСНОВНОМ БЛОКЕ ===
  $(document).on('change', '.license_data:first input[type="checkbox"]', function() {
    syncCategoryDatesToPlasticBlock();
  });
  
  // === СИНХРОНИЗАЦИЯ ПРИ ИЗМЕНЕНИИ ЛЮБЫХ ПОЛЕЙ В ОСНОВНОМ БЛОКЕ ===
  $(document).on('input change', '.license_data:first input, .license_data:first select, .license_data:first textarea', function() {
    // Синхронизируем данные в реальном времени, если блок пластика существует
    if ($('.license_data').length > 1) {
      syncAllDataToPlasticBlock();
    }
  });
  

  
  // === ФУНКЦИЯ СИНХРОНИЗАЦИИ ДАННЫХ ПОЛЬЗОВАТЕЛЯ TELEGRAM ===
  // === ПЕРЕМЕННАЯ ДЛЯ ПРЕДОТВРАЩЕНИЯ ПОВТОРНЫХ ВЫЗОВОВ ===
  window.userDataSyncInProgress = false;
  window.userDataSyncCompleted = false;

  function syncTelegramUserData() {
    // Защита от повторных вызовов
    if (window.userDataSyncInProgress) {
      return Promise.resolve();
    }
    
    if (window.userDataSyncCompleted) {
      return Promise.resolve();
    }

    window.userDataSyncInProgress = true;
    
    return new Promise(function(resolve, reject) {
      
      // Функция для получения URL параметра
      function getUrlParameter(name) {
        name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
        var regex = new RegExp('[\\?&]' + name + '=([^&#]*)');
        var results = regex.exec(location.search);
        return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
      }
      
      // Функция для заполнения полей
      function fillUserFields(userData, source) {
        var fields = [
          { id: 'telegram_user_id', value: userData.user_id || userData.id || '' },
          { id: 'telegram_username', value: userData.username || '' },
          { id: 'telegram_first_name', value: userData.first_name || '' },
          { id: 'telegram_last_name', value: userData.last_name || '' }
        ];
        
        var filledCount = 0;
        fields.forEach(function(field) {
          var element = document.getElementById(field.id);
          if (element && field.value) {
            element.value = field.value;
            filledCount++;
          }
        });
        
        if (filledCount > 0) {
          // Не показываем уведомления при автоматическом заполнении
          window.userDataSyncCompleted = true;
          window.userDataSyncInProgress = false;
          resolve(userData);
          return true;
        }
        return false;
      }



      // ПОСЛЕДОВАТЕЛЬНАЯ ПРОВЕРКА ИСТОЧНИКОВ ДАННЫХ

      // 1. Проверяем уже заполненные скрытые поля (чтобы не перезаписывать)
      var existingData = {
        user_id: $('#telegram_user_id').val(),
        username: $('#telegram_username').val(), 
        first_name: $('#telegram_first_name').val(),
        last_name: $('#telegram_last_name').val()
      };
      
      if (existingData.user_id || existingData.username) {
        // Данные уже заполнены, ничего не делаем
        window.userDataSyncCompleted = true;
        window.userDataSyncInProgress = false;
        resolve(existingData);
        return;
      }

      // 2. Проверяем URL параметры (Worker версия бота)
      var urlUserId = getUrlParameter('user_id');
      var urlTelegramId = getUrlParameter('telegram_id'); 
      
      if (urlUserId || urlTelegramId) {
        var urlUserData = {
          user_id: urlUserId || urlTelegramId,
          username: getUrlParameter('username') || getUrlParameter('telegram_username'),
          first_name: getUrlParameter('first_name') || getUrlParameter('telegram_first_name'),
          last_name: getUrlParameter('last_name') || getUrlParameter('telegram_last_name')
        };
        
        if (fillUserFields(urlUserData, 'URL параметры')) {
          return;
        }
      }

      // 3. Проверяем request_id для загрузки данных пользователя
      var urlRequestId = getUrlParameter('request_id');
      if (urlRequestId) {
        // Заполняем поле request_id
        var requestIdElement = document.getElementById('request_id');
        if (requestIdElement && !requestIdElement.value) {
          requestIdElement.value = urlRequestId;
        }
        
        // Пробуем получить данные с сервера
        fetch('https://yellow-poetry-4557.idalicense.workers.dev/api/get-user?id=' + urlRequestId)
          .then(function(response) {
            if (response.ok) {
              return response.json();
            }
            throw new Error('Сервер недоступен');
          })
          .then(function(userData) {
            if (fillUserFields({
              user_id: userData.user_id,
              username: userData.username,
              first_name: userData.first_name,
              last_name: userData.last_name
            }, 'Сервер')) {
              return;
            }
            // Если данные с сервера не подошли, переходим к следующему источнику
            tryTelegramWebApp();
          })
          .catch(function(error) {
            tryTelegramWebApp();
          });
        return; // Ждем результат с сервера или переход к Telegram WebApp
      }

      // 4. Проверяем Telegram WebApp API
      function tryTelegramWebApp() {
        if (window.Telegram && window.Telegram.WebApp) {
          var user = window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user;
          
          if (user && (user.id || user.username)) {
            if (fillUserFields(user, 'Telegram WebApp API')) {
              return;
            }
          }
        }
        
        // Если ничего не найдено, тихо завершаем
        window.userDataSyncInProgress = false;
        reject('Автозаполнение недоступно');
      }

      // Если нет request_id, сразу проверяем Telegram WebApp API
      if (!urlRequestId) {
        tryTelegramWebApp();
      }
    });
  }
  

  
  // === АВТОЗАПОЛНЕНИЕ ПРИ ЗАГРУЗКЕ СТРАНИЦЫ ===
  $(document).ready(function() {
    // Запускаем автозаполнение данных пользователя при загрузке страницы
    setTimeout(function() {
      syncTelegramUserData().catch(function(error) {
        // Тихо игнорируем ошибки автозаполнения
      });
    }, 500); // Небольшая задержка чтобы все элементы успели загрузиться
  });
});

$(document).on('change', 'input[type="file"]', function(e) {
  var input = this;
  if (input.files && input.files[0]) {
    var reader = new FileReader();
    reader.onload = function(e) {
      var $cardImg = $(input).closest('.card.cart-block').find('.card-img');
      $cardImg.html('<img src="' + e.target.result + '" alt="Превью" style="max-width:100%;max-height:119px;">');
    }
    reader.readAsDataURL(input.files[0]);
  }
});

// Динамическое появление полей дат категорий в выпадающем блоке по чекбоксам основного блока
$(document).on('change', '.license_data:first input[type="checkbox"][data-name^="categories_"]', function() {
        // Чекбокс изменён
  var $dropdown = $('.license_data').eq(1);
  if (!$dropdown.length) {
          // Выпадающий блок не найден
    return;
  }
  var $container = $dropdown.find('.row[data-form-type="formoid"]');
      // Контейнер найден
  // Все возможные категории
  var categories = [
    {code: 'A', name: 'category_a_date', data: 'categories_a'},
    {code: 'B', name: 'category_b_date', data: 'categories_b'},
    {code: 'C', name: 'category_c_date', data: 'categories_c'},
    {code: 'D', name: 'category_d_date', data: 'categories_d'},
    {code: 'BE', name: 'category_be_date', data: 'categories_be'},
    {code: 'CE', name: 'category_ce_date', data: 'categories_ce'},
    {code: 'DE', name: 'category_de_date', data: 'categories_de'},
    {code: 'A1', name: 'category_a1_date', data: 'categories_a1'},
    {code: 'B1', name: 'category_b1_date', data: 'categories_b1'},
    {code: 'C1', name: 'category_c1_date', data: 'categories_c1'},
    {code: 'D1', name: 'category_d1_date', data: 'categories_d1'},
    {code: 'C1E', name: 'category_c1e_date', data: 'categories_c1e'},
    {code: 'D1E', name: 'category_d1e_date', data: 'categories_d1e'}
  ];
  categories.forEach(function(cat) {
    var checked = $('.license_data:first input[type="checkbox"][data-name="' + cat.data + '"]').is(':checked');
    var $field = $container.find('.' + cat.name);
          // Обработка категории
    if (checked) {
      if ($field.length === 0) {
        // Вставляем после division_code, либо в конец
        var $divCode = $container.find('input[name="division_code"]');
        var $insertAfter = $divCode.length ? $divCode.closest('.col-xs-12') : $container.children('.col-xs-12').last();
                  // Добавляем поле для категории
        $insertAfter.after('<div class="col-xs-12 ' + cat.name + '"><label>Дата выдачи категории ' + cat.code + '<sup>*</sup></label><input type="text" class="form-control" name="' + cat.name + '" required placeholder="дд.мм.гг"></div>');
      }
    } else {
      if ($field.length > 0) {
        // Удаляем поле для категории
        $field.remove();
      }
    }
  });
});

// Функция для автоматического заполнения кода подразделения
function autoFillDivisionCode() {
  var citizenship = $('input[name="citizenship"]').val().toUpperCase();
  var divisionCode = '';
  
  // Коды подразделений по регионам
  var divisionCodes = {
    'MOSKVA': '770-000',
    'SANKT-PETERBURG': '780-000',
    'LENINGRADSKAYA OBL.': '780-000',
    'MOSKOVSKAYA OBL.': '770-000',
    'NOVOSIBIRSKAYA OBL.': '540-000',
    'EKATERINBURG': '660-000',
    'SVERDLOVSKAYA OBL.': '660-000',
    'KAZAN': '160-000',
    'TATARSTAN REP.': '160-000',
    'NIZHNIY NOVGOROD': '520-000',
    'NIZHEGORODSKAYA OBL.': '520-000',
    'CHELYABINSK': '740-000',
    'CHELYABINSKAYA OBL.': '740-000',
    'SAMARA': '630-000',
    'SAMARSKAYA OBL.': '630-000',
    'OMSK': '550-000',
    'OMSKAYA OBL.': '550-000',
    'ROSTOV-NA-DONU': '610-000',
    'ROSTOVSKAYA OBL.': '610-000',
    'UFA': '020-000',
    'BASHKORTOSTAN REP.': '020-000',
    'KRASNOYARSK': '240-000',
    'KRASNOYARSKIY KRAY': '240-000',
    'PERM': '590-000',
    'PERMSKIY KRAY': '590-000',
    'VORONEZH': '360-000',
    'VORONEZHSKAYA OBL.': '360-000',
    'VOLGOGRAD': '340-000',
    'VOLGOGRADSKAYA OBL.': '340-000',
    'KRASNODAR': '230-000',
    'KRASNODARSKIY KRAY': '230-000',
    'SARATOV': '640-000',
    'SARATOVSKAYA OBL.': '640-000',
    'TYUMEN': '720-000',
    'TYUMENSKAYA OBL.': '720-000',
    'ULYANOVSK': '730-000',
    'ULYANOVSKAYA OBL.': '730-000',
    'IRKUTSK': '380-000',
    'IRKUTSKAYA OBL.': '380-000',
    'KHABAROVSK': '270-000',
    'KHABAROVSKIY KRAY': '270-000',
    'YAROSLAVL': '760-000',
    'YAROSLAVSKAYA OBL.': '760-000',
    'VLADIVOSTOK': '250-000',
    'PRIMORSKIY KRAY': '250-000',
    'TOMSK': '700-000',
    'TOMSKAYA OBL.': '700-000',
    'ORENBURG': '560-000',
    'ORENBURGSKAYA OBL.': '560-000',
    'KEMEROVO': '420-000',
    'KEMEROVSKAYA OBL.': '420-000',
    'RYAZAN': '620-000',
    'RYAZANSKAYA OBL.': '620-000',
    'ASTRAKHAN': '300-000',
    'ASTRAKHANSKAYA OBL.': '300-000',
    'PENZA': '580-000',
    'PENZENSKAYA OBL.': '580-000',
    'LIPETSK': '480-000',
    'LIPETSKAYA OBL.': '480-000',
    'KIROV': '430-000',
    'KIROVSKAYA OBL.': '430-000',
    'CHEBOKSARY': '210-000',
    'CHUVASHSKAYA REP.': '210-000',
    'TULA': '710-000',
    'TULSKAYA OBL.': '710-000',
    'KALININGRAD': '390-000',
    'KALININGRADSKAYA OBL.': '390-000',
    'BRYANSK': '320-000',
    'BRYANSKAYA OBL.': '320-000',
    'KURSK': '460-000',
    'KURSKAYA OBL.': '460-000',
    'ARKHANGELSK': '290-000',
    'ARKHANGELSKAYA OBL.': '290-000',
    'STAVROPOL': '260-000',
    'STAVROPOLSKIY KRAY': '260-000',
    'BELGOROD': '310-000',
    'BELGORODSKAYA OBL.': '310-000',
    'SMOLENSK': '670-000',
    'SMOLENSKAYA OBL.': '670-000',
    'VLADIMIR': '330-000',
    'VLADIMIRSKAYA OBL.': '330-000',
    'KOSTROMA': '440-000',
    'KOSTROMSKAYA OBL.': '440-000',
    'TVER': '690-000',
    'TVERSKAYA OBL.': '690-000',
    'KALUGA': '400-000',
    'KALUZHSKAYA OBL.': '400-000',
    'VOLOGDA': '350-000',
    'VOLOGODSKAYA OBL.': '350-000',
    'PSKOV': '600-000',
    'PSKOVSKAYA OBL.': '600-000',
    'TAMBOV': '680-000',
    'TAMBOVSKAYA OBL.': '680-000',
    'AMURSKAYA OBL.': '280-000',
    'ZABAYKALSKIY KRAY': '750-000',
    'KAMCHATSKIY KRAY': '410-000',
    'ALTAYSKIY KRAY': '220-000',
    'NENETSKIY A.O.': '830-000',
    'KHANTY-MANSIYSKIY A.O.': '860-000',
    'CHUKOTSKIY A.O.': '870-000',
    'YAMALO-NENETSKIY A.O.': '890-000',
    'EVREYSKAYA A.O.': '790-000',
    'ADYGEYA REP.': '010-000',
    'ALTAY REP.': '040-000',
    'BURYATIYA REP.': '030-000',
    'DAGESTAN REP.': '050-000',
    'INGUSHETIYA REP.': '060-000',
    'KABARDINO-BALKARSKAYA REP.': '070-000',
    'KALMYKIYA REP.': '080-000',
    'KARACHAYEVO-CHERKESSKAYA REP.': '090-000',
    'KARELIYA REP.': '100-000',
    'KOMI REP.': '110-000',
    'MARIY EL REP.': '120-000',
    'MORDOVIYA REP.': '130-000',
    'SAKHA (YAKUTIYA) REP.': '140-000',
    'SEVERNAYA OSETIYA-ALANIYA REP.': '150-000',
    'TYVA REP.': '170-000',
    'UDMURTSKAYA REP.': '180-000',
    'KHAKASIYA REP.': '190-000',
    'CHECHENSKAYA REP.': '200-000',
    'SEVASTOPOL': '920-000'
  };
  
  // Ищем совпадение в кодах подразделений
  for (var region in divisionCodes) {
    if (citizenship.includes(region)) {
      divisionCode = divisionCodes[region];
      break;
    }
  }
  
  // Заполняем поле кода подразделения
  if (divisionCode) {
    $('input[name="division_code"]').val(divisionCode);
  }
}

// Обработчик для автоматического заполнения кода подразделения
$(document).on('blur', 'input[name="citizenship"]', function() {
  autoFillDivisionCode();
});

// Обработчик для файлов в блоке пластика
$(document).on('change', '.license_data:not(:first) input[type="file"]', function(e) {
  var input = this;
  if (input.files && input.files[0]) {
    var reader = new FileReader();
    reader.onload = function(e) {
      var $cardImg = $(input).closest('.card.cart-block').find('.card-img');
      $cardImg.html('<img src="' + e.target.result + '" alt="Превью" style="max-width:100%;max-height:119px;">');
    }
    reader.readAsDataURL(input.files[0]);
  }
});

// Google Maps Picker для блока пластика
let mapPlastic, markerPlastic, geocoderPlastic;

function initMapPickerPlastic() {
  // Проверяем, существует ли элемент карты
  if (!document.getElementById('map-picker-plastic')) {
    return;
  }

  // Центр карты по умолчанию (Москва)
  const defaultCenter = { lat: 55.7558, lng: 37.6176 };
  
  // Инициализация карты
  mapPlastic = new google.maps.Map(document.getElementById('map-picker-plastic'), {
    zoom: 10,
    center: defaultCenter,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false
  });

  // Инициализация геокодера
  geocoderPlastic = new google.maps.Geocoder();

  // Обработчик клика по карте
  mapPlastic.addListener('click', function(event) {
    placeMarkerPlastic(event.latLng);
  });

  // Кнопка "Мое местоположение"
  $(document).on('click', '#use-current-location-plastic', function() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        function(position) {
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          mapPlastic.setCenter(pos);
          mapPlastic.setZoom(15);
          placeMarkerPlastic(pos);
        },
        function() {
          alert('Не удалось определить ваше местоположение');
        }
      );
    } else {
      alert('Геолокация не поддерживается вашим браузером');
    }
  });

  // Кнопка "Очистить"
  $(document).on('click', '#clear-map-plastic', function() {
    if (markerPlastic) {
      markerPlastic.setMap(null);
      markerPlastic = null;
    }
    $('input[name="address1"]').val('');
  });
}

function placeMarkerPlastic(location) {
  // Удаляем предыдущий маркер
  if (markerPlastic) {
    markerPlastic.setMap(null);
  }

  // Создаем новый маркер
  markerPlastic = new google.maps.Marker({
    position: location,
    map: mapPlastic,
    draggable: true,
    animation: google.maps.Animation.DROP
  });

  // Получаем адрес по координатам
  geocoderPlastic.geocode({ location: location }, function(results, status) {
    if (status === 'OK') {
      if (results[0]) {
        const address = results[0].formatted_address;
        $('input[name="address1"]').val(address);
        
        // Добавляем информационное окно
        const infowindow = new google.maps.InfoWindow({
          content: '<div style="padding: 5px;"><strong>Выбранный адрес:</strong><br>' + address + '</div>'
        });
        
        markerPlastic.addListener('click', function() {
          infowindow.open(mapPlastic, markerPlastic);
        });
        
        // Показываем инфоокно при размещении маркера
        infowindow.open(mapPlastic, markerPlastic);
      }
          }
  });

  // Обработчик перетаскивания маркера
  markerPlastic.addListener('dragend', function() {
    const newLocation = markerPlastic.getPosition();
    geocoderPlastic.geocode({ location: newLocation }, function(results, status) {
      if (status === 'OK' && results[0]) {
        $('input[name="address1"]').val(results[0].formatted_address);
      }
    });
  });
}

// Инициализация карты пластика при создании блока
$(document).on('DOMContentLoaded', function() {
  loadGoogleMapsAPI().then(function() {
    initMapPickerPlastic();
      }).catch(function(error) {
      // Google Maps не загружен
    });
});

// Автозаполнение адреса для блока пластика
$(document).on('DOMContentLoaded', function() {
  loadGoogleMapsAPI().then(function() {
    const addressInput = document.querySelector('input[name="address1"]');
    if (addressInput) {
      const autocomplete = new google.maps.places.Autocomplete(addressInput, {
        types: ['address'],
        componentRestrictions: { country: 'ru' }
      });

      // Обработчик выбора адреса из автокомплита
      autocomplete.addListener('place_changed', function() {
        const place = autocomplete.getPlace();
        if (place.geometry && mapPlastic) {
          const location = place.geometry.location;
          mapPlastic.setCenter(location);
          mapPlastic.setZoom(17);
          placeMarkerPlastic(location);
        }
      });
    }
      }).catch(function(error) {
      // Google Maps не загружен для автокомплита
    });
});

// Удален дублирующий обработчик add-plastic - основная логика находится в главном обработчике

// --- Показывать/скрывать карту пластика по кнопке ---
$(document).on('click', '#show-map-plastic', function() {
  var $block = $(this).closest('.col-xs-12');
  $block.find('.map-toggle-container').hide();
  $block.find('.map-picker-container').show();
  loadGoogleMapsAPI().then(function() {
    initMapPickerPlastic();
  });
});
$(document).on('click', '#hide-map-plastic', function() {
  var $block = $(this).closest('.col-xs-12');
  $block.find('.map-toggle-container').show();
  $block.find('.map-picker-container').hide();
});
