const { v4: uuidv4 } = require('uuid');

// Используем переменные окружения Netlify
const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  throw new Error('BOT_TOKEN environment variable is required. Please set it in Netlify environment variables.');
}
const WEBAPP_URL = process.env.WEBAPP_URL || 'https://ephemeral-ganache-db979c.netlify.app/order.html';

// Временное хранилище (в продакшене используйте внешнюю БД или Redis)
// Для Netlify Functions используем глобальную переменную (ограниченное время жизни)
global.userRequests = global.userRequests || new Map();

// Функция отправки сообщения в Telegram
async function sendTelegramMessage(chatId, text, replyMarkup = null) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const body = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML'
  };
  
  if (replyMarkup) {
    body.reply_markup = replyMarkup;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return await response.json();
  } catch (error) {
    console.error('Ошибка отправки сообщения:', error);
    throw error;
  }
}

// Netlify Function handler
exports.handler = async (event, context) => {
  // Обработка CORS
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
      }
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  try {
    const update = JSON.parse(event.body);

    
    // Обработка команды /start
    if (update.message && update.message.text === '/start') {
      const user = update.message.from;
      const chatId = update.message.chat.id;
      
      // Генерируем уникальный request_id
      const requestId = uuidv4();
      
      // Сохраняем данные пользователя
      global.userRequests.set(requestId, {
        user_id: user.id,
        username: user.username || '',
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        chat_id: chatId,
        created_at: new Date().toISOString()
      });
      
      
      
      // Формируем URL для WebApp с request_id
      const webappUrl = `${WEBAPP_URL}?request_id=${requestId}`;
      
      // Отправляем сообщение с кнопкой WebApp
      await sendTelegramMessage(chatId, 
        'Нажмите кнопку ниже, чтобы заполнить заявку на международное водительское удостоверение:', 
        {
          inline_keyboard: [[{
            text: 'Заполнить заявку',
            web_app: { url: webappUrl }
          }]]
        }
      );
    }
    
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ok: true })
    };
    
  } catch (error) {
    console.error('Ошибка обработки webhook:', error);
    return {
      statusCode: 500,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ error: 'Internal server error' })
    };
  }
}; 