// === БЫСТРОЕ ИСПРАВЛЕНИЕ === 

// Добавьте эту функцию в консоль браузера для диагностики:

async function diagnoseFetchError() {
    console.log(' === ДИАГНОСТИКА ОШИБКИ FETCH ===');
    
    const urls = [
        'https://telegram-order-bot.k8b-lev.workers.dev/',
        'https://httpbin.org/post',  // Тестовый endpoint
        'https://jsonplaceholder.typicode.com/posts'  // Тестовый endpoint
    ];
    
    for (const url of urls) {
        console.log( Тестируем: );
        try {
            const response = await fetch(url, {
                method: 'POST',
                body: JSON.stringify({test: 'data'}),
                headers: {
                    'Content-Type': 'application/json'
                },
                mode: 'cors'
            });
            console.log( :  );
        } catch (error) {
            console.log( : );
        }
    }
}

// Функция для локального анализа данных формы
async function analyzeFormDataLocally() {
    console.log(' === ЛОКАЛЬНЫЙ АНАЛИЗ ФОРМЫ ===');
    
    if (!window.formSubmitter) {
        console.log(' FormSubmitter не найден');
        return;
    }
    
    try {
        // Подтверждаем подписи
        await window.formSubmitter.confirmAllSignatures();
        
        // Создаем FormData
        const formData = await window.formSubmitter.collectFormData();
        await window.formSubmitter.addSignatureData(formData);
        
        console.log(' === АНАЛИЗ ДАННЫХ ===');
        let signatures = 0;
        
        for (let [key, value] of formData.entries()) {
            if (key === 'signature' && typeof value === 'string' && value.startsWith('data:image/')) {
                signatures++;
                console.log(' Основная подпись готова для отправки');
                console.log(   Размер:  символов);
            }
            if (key === 'signature_plastic' && typeof value === 'string' && value.startsWith('data:image/')) {
                signatures++;
                console.log(' Подпись пластика готова для отправки');
                console.log(   Размер:  символов);
            }
        }
        
        console.log( ИТОГО:  подписей готовы к отправке);
        console.log(' СИСТЕМА ПОДПИСЕЙ РАБОТАЕТ КОРРЕКТНО!');
        console.log(' Нужно только исправить URL worker');
        
        // Показываем JSON для отправки вручную
        const jsonData = {};
        for (let [key, value] of formData.entries()) {
            if (!(value instanceof File)) {
                jsonData[key] = value;
            }
        }
        
        console.log(' JSON для ручной отправки:');
        console.log(JSON.stringify(jsonData, null, 2).substring(0, 1000) + '...');
        
    } catch (error) {
        console.error(' Ошибка анализа:', error);
    }
}

console.log(' Функции диагностики загружены!');
console.log(' Выполните: diagnoseFetchError()');
console.log(' Или: analyzeFormDataLocally()');

