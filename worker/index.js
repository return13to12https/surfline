// Минимальный Worker для обработки форм и Telegram бота

// Получаем переменные окружения из Cloudflare Workers
const BOT_TOKEN = typeof BOT_TOKEN_ENV !== 'undefined' ? BOT_TOKEN_ENV : process.env?.BOT_TOKEN_ENV;
if (!BOT_TOKEN) {
  throw new Error('BOT_TOKEN_ENV environment variable is required.');
}

const CHAT_ID = typeof CHAT_ID_ENV !== 'undefined' ? CHAT_ID_ENV : process.env?.CHAT_ID_ENV;
if (!CHAT_ID) {
  throw new Error('CHAT_ID_ENV environment variable is required.');
}

// Дополнительная валидация переменных
if (typeof BOT_TOKEN !== 'string' || BOT_TOKEN.length < 10) {
  throw new Error('BOT_TOKEN_ENV must be a valid Telegram bot token');
}

if (typeof CHAT_ID !== 'string' || (!CHAT_ID.startsWith('-') && !CHAT_ID.match(/^\d+$/))) {
  throw new Error('CHAT_ID_ENV must be a valid Telegram chat ID');
}

console.log('✅ Environment variables validated:', {
  botTokenLength: BOT_TOKEN.length,
  chatIdFormat: CHAT_ID.substring(0, 3) + '...'
});

const WEBAPP_URL = 'https://ephemeral-ganache-db979c.netlify.app/order.html';

// Отслеживание пользователей с заявками
let usersWithApplications = new Set();

// Защита от дублирования запросов
let recentSubmissions = new Map();

// === KV ФУНКЦИИ ===

function isKVAvailable() {
  return typeof KV !== 'undefined';
}

// Сохранение заявки в KV
async function saveOrderToKV(orderId, orderData) {
  if (!isKVAvailable()) return;
  
  try {
    const orderInfo = {
      id: orderId,
      user_id: orderData.user_id,
      username: orderData.username,
      client_name: orderData.client_name,
      status: 'На проверке',
      created_at: new Date().toISOString(),
      data: orderData
    };
    
    await KV.put(`order_${orderId}`, JSON.stringify(orderInfo));
    
    // Обновляем список заявок
    const ordersListData = await KV.get('orders_list') || '[]';
    const ordersList = JSON.parse(ordersListData);
    ordersList.push({
      id: orderId,
      user_id: orderData.user_id,
      created_at: orderInfo.created_at,
      status: 'На проверке'
    });
    await KV.put('orders_list', JSON.stringify(ordersList));
    
  } catch (error) {
    console.error('Ошибка сохранения заявки в KV:', error);
  }
}

// === ОСНОВНЫЕ ФУНКЦИИ ===

async function handleRequest(request) {
  const url = new URL(request.url);
  
  // CORS
  const allowedOrigins = [
    'https://ida-form.netlify.app',
    'https://ephemeral-ganache-db979c.netlify.app',
    'https://t.me'
  ];
  
  const origin = request.headers.get('Origin');
  const corsOrigin = allowedOrigins.includes(origin) ? origin : 'https://ida-form.netlify.app';
  
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }
    });
  }

  // API для сохранения данных пользователя
  if (url.pathname === '/api/save-user' && request.method === 'POST') {
    try {
      const userData = await request.json();
      
      if (!userData.request_id || !userData.user_id) {
        return new Response(JSON.stringify({ 
          ok: false, 
          error: 'Отсутствуют обязательные поля' 
        }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      }
      
      const userInfo = {
        user_id: userData.user_id,
        username: userData.username || '',
        first_name: userData.first_name || '',
        last_name: userData.last_name || '',
        photo_url: userData.photo_url || '',
        request_id: userData.request_id,
        created_at: new Date().toISOString()
      };
      
      if (isKVAvailable()) {
        await KV.put(`temp_user_${userData.request_id}`, JSON.stringify(userInfo), {
          expirationTtl: 3600 // 1 час
        });
      }
      
      return new Response(JSON.stringify({ ok: true }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': corsOrigin
        }
      });
      
    } catch (error) {
      console.error('Ошибка API save-user:', error);
      return new Response(JSON.stringify({ 
        ok: false, 
        error: 'Ошибка сервера' 
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': corsOrigin
        }
      });
    }
  }

  // API для получения данных пользователя
  if (url.pathname === '/api/get-user' && request.method === 'GET') {
    try {
      const requestId = url.searchParams.get('id');
      
      if (!requestId) {
        return new Response(JSON.stringify({ 
          ok: false, 
          error: 'Отсутствует request_id' 
        }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      }
      
      let userData = null;
      
      if (isKVAvailable()) {
        const storedData = await KV.get(`temp_user_${requestId}`);
        if (storedData) {
          userData = JSON.parse(storedData);
        }
      }
      
      if (userData) {
        return new Response(JSON.stringify(userData), {
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      } else {
        return new Response(JSON.stringify({ 
          ok: false, 
          error: 'Данные пользователя не найдены' 
        }), {
          status: 404,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      }
      
    } catch (error) {
      console.error('Ошибка API get-user:', error);
      return new Response(JSON.stringify({ 
        ok: false, 
        error: 'Ошибка сервера' 
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': corsOrigin
        }
      });
    }
  }

  // Webhook от Telegram
  if (url.pathname === '/webhook' && request.method === 'POST') {
    try {
      const update = await request.json();
      
      // Обработка команды /start
      if (update.message && update.message.text === '/start') {
        await handleStartCommand(update.message);
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }

      // Обработка кнопки "Статус заявки"
      if (update.message && update.message.text === 'Статус заявки') {
        await handleStatusButton(update.message);
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
      
    } catch (error) {
      console.error('Webhook error:', error);
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  // Обработка формы
  if (request.method === 'POST' && url.pathname === '/') {
    try {
      console.log('Form submission received at:', new Date().toISOString());
      
      // Проверяем наличие переменных окружения
      if (!BOT_TOKEN || !CHAT_ID) {
        console.error('❌ Missing environment variables:', { hasBotToken: !!BOT_TOKEN, hasChatId: !!CHAT_ID });
        return new Response(JSON.stringify({
          error: 'Сервер не настроен правильно. Обратитесь к администратору.',
          details: 'Missing environment variables'
        }), {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      }
      
      let formData;
      try {
        formData = await request.formData();
        console.log('✅ FormData parsed successfully');
      } catch (formError) {
        console.error('❌ Error parsing FormData:', formError);
        return new Response(JSON.stringify({
          error: 'Ошибка обработки данных формы',
          details: formError.message
        }), {
          status: 400,
          headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin
          }
        });
      }
      
      const get = k => sanitizeInput(formData.get(k) || '');
      
      // Получаем данные пользователя
      const userIdFromForm = get('telegram_user_id') || get('telegram_id');
      const currentTime = Date.now();
      
      console.log('📋 Processing form for user:', userIdFromForm || 'anonymous');
      
      // Защита от дублирования (10 секунд)
      if (userIdFromForm && recentSubmissions.has(userIdFromForm)) {
        const lastSubmission = recentSubmissions.get(userIdFromForm);
        if (currentTime - lastSubmission < 10000) {
          console.log('⚠️ Duplicate submission blocked for user:', userIdFromForm);
          return new Response(JSON.stringify({
            ok: true, 
            message: 'Заказ уже был отправлен недавно'
          }), {
            headers: {
              'Content-Type': 'application/json',
              'Access-Control-Allow-Origin': corsOrigin
            }
          });
        }
      }
      
      // Регистрируем время отправки
      if (userIdFromForm) {
        recentSubmissions.set(userIdFromForm, currentTime);
        // Очищаем старые записи
        for (const [userId, timestamp] of recentSubmissions.entries()) {
          if (currentTime - timestamp > 60000) {
            recentSubmissions.delete(userId);
          }
        }
      }
      
      // Создаем ID заказа
      const now = new Date();
      const day = String(now.getDate()).padStart(2, '0');
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const year = String(now.getFullYear()).slice(-2);
      const hour = String(now.getHours()).padStart(2, '0');
      const minute = String(now.getMinutes()).padStart(2, '0');
      const second = String(now.getSeconds()).padStart(2, '0');
      
      const userId = userIdFromForm || 'unknown';
      const orderId = `${day}${month}${year}${hour}${minute}${second}_${userId}`;

      // Получаем данные пользователя
      let telegramData = {
        user_id: 'не указан',
        username: 'не указан',
        first_name: '',
        last_name: ''
      };

      const telegramUserData = {
        user_id: get('telegram_user_id') || get('telegram_id'),
        username: get('telegram_username'),
        first_name: get('telegram_first_name'),
        last_name: get('telegram_last_name')
      };
      
      if (telegramUserData.user_id) {
        telegramData = {
          user_id: telegramUserData.user_id,
          username: telegramUserData.username || 'не указан',
          first_name: telegramUserData.first_name || '',
          last_name: telegramUserData.last_name || ''
        };
      }

      // Основные поля формы
      const fields = {
        first_name: get('first_name'),
        family_name: get('family_name'),
        middle_name: get('middle_name'),
        first_name_cyrillic: get('first_name_cyrillic'),
        family_name_cyrillic: get('family_name_cyrillic'),
        middle_name_cyrillic: get('middle_name_cyrillic'),
        birthdate: get('birthdate'),
        place_born: get('place_born'),
        license_number: get('license_number'),
        license_data: get('license_data'),
        citizenship: get('citizenship')
      };

      // Поля доставки
      const delivery = {
        mail: get('mail'),
        first_name: get('first_name1'),
        family_name: get('family_name1'),
        middle_name: get('middle_name1'),
        index: get('index'),
        phone: get('phone'),
        address: get('address'),
        text: get('text'),
        delivery: get('delivery'),
        forigen_delivery: get('forigen_delivery'),
        delivery_price: get('delivery_price'),
        total_price: get('total_price'),
        license_count: get('license_count'),
        payLater: get('payLater'),
        payNow: get('payNow'),
        signature: get('signature'),
        signature_type: get('signature_type'),
        signature_plastic: formData.get('signature_plastic'),
        signature_type_plastic: get('signature_type_plastic')
      };

      // Категории
      const categories = [];
      const selectedCategories = formData.getAll('categories[]');
      selectedCategories.forEach(value => {
        const match = value.match(/categories_([a-z0-9]+)/i);
        if (match) {
          categories.push(match[1].toUpperCase());
        }
      });

      // Фотографии
      const photos = formData.getAll('myfile[]').filter(file => file && file.size > 0);

      // Транслитерация
      function latinToCyrillic(text) {
        if (!text) return '';
        return text.toUpperCase()
          .replace(/YU/g, 'Ю').replace(/YA/g, 'Я').replace(/ZH/g, 'Ж')
          .replace(/CH/g, 'Ч').replace(/SH/g, 'Ш').replace(/SCH/g, 'Щ')
          .replace(/KH/g, 'Х').replace(/TS/g, 'Ц')
          .replace(/A/g, 'А').replace(/B/g, 'Б').replace(/V/g, 'В')
          .replace(/G/g, 'Г').replace(/D/g, 'Д').replace(/E/g, 'Е')
          .replace(/Z/g, 'З').replace(/I/g, 'И').replace(/Y/g, 'Ы')
          .replace(/K/g, 'К').replace(/L/g, 'Л').replace(/M/g, 'М')
          .replace(/N/g, 'Н').replace(/O/g, 'О').replace(/P/g, 'П')
          .replace(/R/g, 'Р').replace(/S/g, 'С').replace(/T/g, 'Т')
          .replace(/U/g, 'У').replace(/F/g, 'Ф');
      }

      function cyrillicToLatin(text) {
        if (!text) return '';
        return text.replace(/[А-ЯЁ]/g, match => {
          const map = {'А':'A','Б':'B','В':'V','Г':'G','Д':'D','Е':'E','Ё':'E','Ж':'ZH','З':'Z','И':'I','Й':'Y','К':'K','Л':'L','М':'M','Н':'N','О':'O','П':'P','Р':'R','С':'S','Т':'T','У':'U','Ф':'F','Х':'KH','Ц':'TS','Ч':'CH','Ш':'SH','Щ':'SCH','Ъ':'','Ы':'Y','Ь':'','Э':'E','Ю':'YU','Я':'YA'};
          return map[match] || match;
        });
      }

      // Обработка места рождения
      const placeBornInput = fields.place_born || '';
      const isCyrillicPlaceBorn = /[А-ЯЁ]/.test(placeBornInput);
      const placeborn_ru = isCyrillicPlaceBorn ? placeBornInput : latinToCyrillic(placeBornInput);
      const placeborn_en = isCyrillicPlaceBorn ? cyrillicToLatin(placeBornInput) : placeBornInput;
      
      // Обработка гражданства
      const citizenshipInput = fields.citizenship || '';
      const isCyrillicCitizenship = /[А-ЯЁ]/.test(citizenshipInput);
      const citizenship_ru = isCyrillicCitizenship ? citizenshipInput : latinToCyrillic(citizenshipInput);
      const citizenship_en = isCyrillicCitizenship ? cyrillicToLatin(citizenshipInput) : citizenshipInput;

      // Вычисляем срок действия
      let expiryDate = '';
      if (fields.license_data) {
        try {
          const parts = fields.license_data.split('.');
          if (parts.length === 3) {
            const year = parseInt(parts[2]);
            let fullYear;
            if (year < 100) {
              fullYear = year <= 30 ? 2000 + year : 1900 + year;
            } else {
              fullYear = year;
            }
            const expiryYear = fullYear + 10;
            expiryDate = `${parts[0]}.${parts[1]}.${expiryYear}`;
          }
        } catch (e) {
          expiryDate = 'не определен';
        }
      }

      // Форматируем категории с датами
      let categoriesText = '';
      if (categories.length > 0) {
        categories.forEach(cat => {
          const dateIssued = fields.license_data || 'не указана';
          categoriesText += `${cat}   ${dateIssued}   ${expiryDate}\n`;
        });
      } else {
        categoriesText = 'не указаны\n';
      }

      // Сообщение для админ-группы
      const adminCaption = `Заказ #${orderId}\n\n` +
                          `👤 ДАННЫЕ TELEGRAM:\n` +
                          `ID: ${telegramData.user_id}\n` +
                          `Username: @${telegramData.username}\n` +
                          `Имя: ${telegramData.first_name} ${telegramData.last_name}\n\n` +
                          `ФИО:\n\n` +
                          `${fields.family_name_cyrillic || ''} ${fields.family_name || ''}\n` +
                          `${fields.first_name_cyrillic || ''} ${fields.middle_name_cyrillic || ''} ${fields.first_name || ''} ${fields.middle_name || ''}\n\n` +
                          `Дата рождения:\n` +
                          `${fields.birthdate || 'не указана'}\n\n` +
                          `Место рождения (НА ДВУХ ЯЗЫКАХ):\n\n` +
                          `${placeborn_ru} / ${placeborn_en}\n\n` +
                          `Дата выдачи прав:\n` +
                          `${fields.license_data || 'не указана'}\n\n` +
                          `Срок действия (10 лет):\n` +
                          `${expiryDate}\n\n` +
                          `Номер подразделения (если есть):\n` +
                          `ГИБДД ${formData.get('division_code') || 'не указан'}\n` +
                          `GIBDD ${formData.get('division_code') || 'не указан'}\n\n` +
                          `Номер ВУ (если есть):\n` +
                          `${fields.license_number || 'не указан'}\n\n` +
                          `Место выдачи:\n` +
                          `${citizenship_ru} / ${citizenship_en}\n\n` +
                          `Категории:\n` +
                          `${categoriesText}\n` +
                          `Остальная информация\n\n` +
                          `Доставка:\n` +
                          `${delivery.family_name || ''} ${delivery.first_name || ''} ${delivery.middle_name || ''}\n` +
                          `${delivery.address || ''}, ${delivery.index || ''}\n` +
                          `${delivery.phone || ''}, ${delivery.mail || ''}\n` +
                          `Способ: ${delivery.delivery || 'не указан'}\n` +
                          `Стоимость: ${delivery.delivery_price || '0'} ₽\n\n` +
                          `Итого: ${delivery.total_price || '0'} ₽\n` +
                          `Оплата: ${delivery.payLater || delivery.payNow || 'не указана'}\n` +
                          `Подпись пластика: ${delivery.signature_plastic ? 'Прикреплена (' + (delivery.signature_type_plastic || 'drawn') + ')' : 'Не прикреплена'}\n\n` +
                          `${new Date().toLocaleString('ru-RU')}`;

      // Отправляем в группу
      let photoCounter = 0;
      
      try {
        if (photos && photos.length > 0) {
          console.log(`📷 Attempting to send ${photos.length} photos`);
          await sendPhoto(photos[0], adminCaption);
          photoCounter = 1;
          for (let i = 1; i < photos.length; i++) {
            photoCounter++;
            await sendPhoto(photos[i], `📷 Фото №${photoCounter} к заказу #${orderId}`);
          }
          console.log(`✅ All ${photos.length} photos sent successfully`);
        } else {
          console.log('⚠️ No photos attached, sending text message');
          await sendMessage(CHAT_ID, adminCaption + '\n❌ Фотографии не приложены');
        }
      } catch (telegramError) {
        console.error('❌ Error sending photos to Telegram:', telegramError);
        // Пробуем отправить хотя бы текстовое сообщение
        try {
          await sendMessage(CHAT_ID, adminCaption + `\n❌ Ошибка отправки фотографий: ${telegramError.message}`);
        } catch (fallbackError) {
          console.error('❌ Failed to send fallback message:', fallbackError);
          // Это критическая ошибка, но не останавливаем весь процесс
        }
      }

      // Отправляем подпись пластика если есть
      if (delivery.signature_plastic) {
        try {
          let signaturePlasticBlob;
          
          if (delivery.signature_plastic instanceof File) {
            signaturePlasticBlob = delivery.signature_plastic;
          } else if (typeof delivery.signature_plastic === 'string' && delivery.signature_plastic.startsWith('data:image/')) {
            const base64Match = delivery.signature_plastic.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
            if (base64Match) {
              const base64Data = base64Match[1];
              const binaryData = atob(base64Data);
              const bytes = new Uint8Array(binaryData.length);
              for (let i = 0; i < binaryData.length; i++) {
                bytes[i] = binaryData.charCodeAt(i);
              }
              signaturePlasticBlob = new Blob([bytes], { type: 'image/jpeg' });
            }
          }
          
          if (signaturePlasticBlob) {
            photoCounter++;
            await sendPhoto(signaturePlasticBlob, `📷 Фото №${photoCounter} к заказу #${orderId} - ✍️ Подпись (пластик) (${delivery.signature_type_plastic || 'drawn'})`);
          }
        } catch (error) {
          console.error('Ошибка отправки подписи пластика:', error);
          await sendMessage(CHAT_ID, `❌ Ошибка отправки подписи пластика для заказа #${orderId}: ${error.message}`);
        }
      }

      // Регистрируем пользователя
      if (telegramData.user_id && telegramData.user_id !== 'не указан') {
        usersWithApplications.add(telegramData.user_id);
        
        // Сохраняем заявку в KV
        const orderData = {
          user_id: telegramData.user_id,
          username: telegramData.username,
          client_name: `${fields.family_name_cyrillic || fields.family_name || ''} ${fields.first_name_cyrillic || fields.first_name || ''} ${fields.middle_name_cyrillic || fields.middle_name || ''}`.trim(),
          fields: fields,
          delivery: delivery,
          categories: categories,
          photos_count: photos ? photos.length : 0
        };
        
        await saveOrderToKV(orderId, orderData);
        
        // Сообщение пользователю
        const userCaption = `Подтверждение заказа\n\n` +
                           `Номер заказа: ${orderId}\n` +
                           `Статус: Принят в обработку\n\n` +
                           `Детали заказа\n\n` +
                           `ФИО:\n` +
                           `${(fields.family_name_cyrillic || '').toUpperCase()} ${(fields.family_name || '').toUpperCase()}\n` +
                           `${(fields.first_name_cyrillic || '').toUpperCase()} ${(fields.middle_name_cyrillic || '').toUpperCase()} ${(fields.first_name || '').toUpperCase()} ${(fields.middle_name || '').toUpperCase()}\n` +
                           `${fields.birthdate || 'не указана'}\n\n` +
                           `Место выдачи:\n` +
                           `${(placeborn_ru || citizenship_ru || 'не указано').toUpperCase()} / ${(placeborn_en || citizenship_en || 'NOT SPECIFIED').toUpperCase()}\n\n` +
                           `Дата выдачи и срок действия:\n` +
                           `${fields.license_data || 'не указана'} — ${expiryDate}\n\n` +
                           `Орган выдачи:\n` +
                           `ГИБДД ${formData.get('division_code') || 'не указан'} / GIBDD ${formData.get('division_code') || 'не указан'}\n\n` +
                           `Номер ВУ:\n` +
                           `${fields.license_number || 'не указан'}\n\n` +
                           `Адрес регистрации:\n` +
                           `${(placeborn_ru || citizenship_ru || 'не указан').toUpperCase()} / ${(placeborn_en || citizenship_en || 'NOT SPECIFIED').toUpperCase()}\n\n` +
                           `Категории:\n` +
                           `${categories.join(', ') || 'не указаны'}\n\n` +
                           `Документ:\n` +
                           `Международное водительское удостоверение\n\n` +
                           `Условия исполнения\n\n` +
                           `Срок изготовления:\n` +
                           `5 рабочих дней\n\n` +
                           `Доставка:\n` +
                           `${delivery.delivery || 'не указана'}\n\n` +
                           `Стоимость услуг:\n` +
                           `${delivery.total_price || '0'} руб.\n\n` +
                           `Способ оплаты:\n` +
                           `${delivery.payLater || delivery.payNow || 'не указан'}\n\n` +
                           `Уведомления о статусе заказа будут направляться через этого бота.`;
        
        try {
          await sendMessage(telegramData.user_id, userCaption);
        } catch (error) {
          console.error('Ошибка отправки сообщения пользователю:', error);
          await sendMessage(CHAT_ID, `❌ Ошибка отправки подтверждения пользователю ${telegramData.user_id}: ${error.message}`);
        }
      }

      return new Response(JSON.stringify({
        ok: true, 
        message: 'Заказ успешно отправлен!',
        orderId: orderId
      }), {
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': corsOrigin
        }
      });

    } catch (error) {
      console.error('❌ Ошибка обработки формы:', error);
      return new Response(JSON.stringify({
        error: 'Произошла ошибка при обработке запроса. Пожалуйста, попробуйте позже.',
        details: error.message
      }), {
        status: 400,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': corsOrigin
        }
      });
    }
  }

  // Тестовый эндпоинт для проверки конфигурации
  if (url.pathname === '/test' && request.method === 'GET') {
    const testInfo = {
      status: '🚀 Worker работает!',
      timestamp: new Date().toISOString(),
      config: {
        hasBotToken: !!BOT_TOKEN,
        botTokenLength: BOT_TOKEN?.length || 0,
        hasChatId: !!CHAT_ID,
        chatIdFormat: CHAT_ID ? CHAT_ID.substring(0, 3) + '...' : 'not set',
        kvAvailable: isKVAvailable()
      },
      endpoints: [
        'POST / - form submission',
        'POST /api/save-user - save user data',
        'GET /api/get-user?id=... - get user data',
        'POST /webhook - telegram webhook',
        'GET /test - this test endpoint'
      ]
    };
    
    return new Response(JSON.stringify(testInfo, null, 2), {
      headers: { 
        'Content-Type': 'application/json; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
      }
    });
  }

  return new Response('🚀 Worker работает! Время: ' + new Date().toISOString(), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' }
  });
}

// === TELEGRAM ФУНКЦИИ ===

// Обработка команды /start
async function handleStartCommand(message) {
  const user = message.from;
  const chatId = message.chat.id;
  
  // URL с данными пользователя
  const params = new URLSearchParams({
    user_id: user.id,
    username: user.username || '',
    first_name: user.first_name || '',
    last_name: user.last_name || ''
  });
  
  const webappUrl = `${WEBAPP_URL}?${params.toString()}`;
  
  const welcomeText = `› Внимательно заполните заявку
Личные данные и фото — это займёт пару минут. Корректировки возможны только на этом этапе.

› Проверьте
Фото готового документа до оплаты.

› Оплатите
Банковский перевод или USDT

› Получите
Доставка курьером, в отделение, транспортную компанию или почтовый ящик с трек‑номером.

› Общение
Все уведомления приходят в боте.
После оплаты открывается доступ к оператору.`;

  const keyboard = {
    keyboard: [
      [
        { text: "Статус заявки" }
      ]
    ],
    resize_keyboard: true,
    one_time_keyboard: false
  };

  await sendMessage(chatId, welcomeText, keyboard);
}

// Обработка кнопки "Статус заявки"
async function handleStatusButton(message) {
  const chatId = message.chat.id;
  const userId = message.from.id.toString();

  if (!isKVAvailable()) {
    await sendMessage(chatId, "❌ Сервис временно недоступен. Попробуйте позже.");
    return;
  }

  try {
    const ordersListData = await KV.get('orders_list') || '[]';
    const ordersList = JSON.parse(ordersListData);
    const userOrders = ordersList.filter(order => order.user_id === userId);
    
    if (userOrders.length === 0) {
      const noApplicationsText = `📋 У вас пока нет заявок.

Чтобы проверить статус заявки, сначала нужно её подать.`;

      await sendMessage(chatId, noApplicationsText);
      return;
    }

    let statusText = `📋 Ваши заявки (${userOrders.length}):\n\n`;
    
    const recentOrders = userOrders.slice(-5).reverse();
    
    for (const order of recentOrders) {
      const date = new Date(order.created_at).toLocaleDateString('ru-RU');
      statusText += `🔹 #${order.id}\n`;
      statusText += `   Статус: ${order.status}\n`;
      statusText += `   Дата: ${date}\n\n`;
    }
    
    if (userOrders.length > 5) {
      statusText += `... и еще ${userOrders.length - 5} заявок\n\n`;
    }
    
    statusText += `ℹ️ Для получения подробной информации обратитесь к оператору.`;

    await sendMessage(chatId, statusText);
    
  } catch (error) {
    console.error('Ошибка получения статуса заявок:', error);
    await sendMessage(chatId, "❌ Произошла ошибка при получении статуса заявок.");
  }
}

// Отправка фото
async function sendPhoto(file, caption) {
  try {
    console.log('📸 Sending photo to Telegram...', { 
      fileType: file?.constructor?.name, 
      fileSize: file?.size,
      captionLength: caption?.length 
    });
    
    if (!file) {
      throw new Error('No file provided for photo upload');
    }
    
    const body = new FormData();
    body.append('chat_id', CHAT_ID);
    body.append('photo', file, 'photo.jpg');
    body.append('caption', caption);
    
    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body
    });
    
    console.log('📸 Telegram photo response status:', response.status);
    
    const result = await response.json();
    if (!result.ok) {
      console.error('❌ SendPhoto error:', result);
      throw new Error(`Telegram API error: ${result.description || 'Unknown error'} (${result.error_code || 'no code'})`);
    }
    
    console.log('✅ Photo sent successfully');
    return result;
  } catch (error) {
    console.error('❌ SendPhoto exception:', error);
    throw error;
  }
}

// Отправка сообщения
async function sendMessage(chatId, text, replyMarkup = null) {
  try {
    console.log('💬 Sending message to Telegram...', { 
      chatId, 
      textLength: text?.length,
      hasMarkup: !!replyMarkup 
    });
    
    const body = {
      chat_id: chatId,
      text: text,
      parse_mode: 'HTML'
    };
    
    if (replyMarkup) {
      body.reply_markup = replyMarkup;
    }

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    console.log('💬 Telegram message response status:', response.status);
    
    const result = await response.json();
    if (!result.ok) {
      console.error('❌ SendMessage error:', result);
      throw new Error(`Telegram API error: ${result.description || 'Unknown error'} (${result.error_code || 'no code'})`);
    }
    
    console.log('✅ Message sent successfully');
    return result;
  } catch (error) {
    console.error('❌ SendMessage exception:', error);
    throw error;
  }
}

// Функция санитизации
function sanitizeInput(input) {
  if (typeof input !== 'string') return '';
  return input
    .trim()
    .replace(/[<>\"'&]/g, '')
    .substring(0, 500);
}

// Обработчик запросов
addEventListener('fetch', event => {
  event.respondWith(handleRequest(event.request));
});