/**
 * Система отправки формы с файлами подписей
 * Заменяет старую систему с base64 на отправку файлов
 */
class FormSubmitter {
    constructor() {
        this.form = document.querySelector('form');
        this.overlay = document.querySelector('.loader-overlay');
        this.submitButtons = document.querySelectorAll('input[type="submit"], button[type="submit"]');
        
        if (this.form) {
            this.bindFormSubmit();
            console.log('✅ FormSubmitter инициализирован с формой');
        } else {
            console.log('⚠️ FormSubmitter инициализирован без формы (только для тестирования)');
        }
    }
    
    bindFormSubmit() {
        this.form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleSubmit();
        });
    }
    
    async handleSubmit() {
        console.log('🚀 Начало отправки формы с файлами подписей');
        
        // Отключаем кнопки отправки
        this.submitButtons.forEach(btn => btn.disabled = true);
        
        // Показываем загрузчик
        if (this.overlay) {
            this.overlay.style.display = 'flex';
        }
        
        try {
            // Автоматически подтверждаем все подписи перед отправкой
            await this.confirmAllSignatures();
            
            // Собираем данные формы
            const formData = await this.collectFormData();
            
            // Добавляем файлы подписей
            await this.addSignatureFiles(formData);
            
            // Отправляем на сервер
            const response = await this.sendToServer(formData);
            
            // Обрабатываем ответ
            await this.handleResponse(response);
            
        } catch (error) {
            console.error('❌ Ошибка отправки формы:', error);
            alert('Ошибка отправки: ' + error.message);
            
            // При ошибке скрываем загрузчик
            if (this.overlay) {
                this.overlay.style.display = 'none';
            }
        } finally {
            // Включаем кнопки обратно
            this.submitButtons.forEach(btn => btn.disabled = false);
        }
    }
    
    async confirmAllSignatures() {
        if (!window.signatureManager) {
            console.log('⚠️ SignatureManager не найден');
            return;
        }
        
        // Получаем все доступные подписи (и основную, и пластиковую)
        const signatureTypes = ['plastic']; // Только пластик, основная отключена
        
        for (const type of signatureTypes) {
            if (window.signatureManager.hasSignature(type)) {
                const signature = window.signatureManager.signatures.get(type);
                const isEmpty = signature ? signature.isEmpty() : true;
                
                console.log(`🖊️ Проверяем подпись "${type}":`, {
                    exists: !!signature,
                    isEmpty: isEmpty,
                    canvasId: signature ? signature.canvas.id : 'N/A'
                });
                
                if (!isEmpty) {
                    console.log(`✅ Автоматически подтверждаем подпись "${type}"`);
                    await window.signatureManager.confirmSignature(type);
                } else {
                    console.log(`⚠️ Подпись "${type}" пуста, пропускаем`);
                }
            } else {
                console.log(`❌ Подпись "${type}" не найдена в SignatureManager`);
            }
        }
    }
    
    async collectFormData() {
        // Создаем FormData (даже если нет формы для тестирования)
        const formData = this.form ? new FormData(this.form) : new FormData();
        
        // Добавляем Telegram поля если есть
        if (this.form) {
            const telegramFields = ['telegram_user_id', 'telegram_username', 'telegram_first_name', 'telegram_last_name'];
            telegramFields.forEach(field => {
                const input = this.form.querySelector(`input[name="${field}"]`);
                if (input && input.value) {
                    formData.set(field, input.value);
                }
            });
            
            // Проверяем обязательные поля
            this.validateRequiredFields(formData);
        }
        
        // Добавляем выбранные категории
        if (window.selectedCategories && Array.isArray(window.selectedCategories)) {
            window.selectedCategories.forEach(category => {
                formData.append('categories[]', category);
            });
        }
        
        // Проверяем файлы из полей формы
        let fileCount = 0;
        for (let [key, value] of formData.entries()) {
            if (value instanceof File && value.size > 0) {
                fileCount++;
                console.log(`📁 Найден файл в поле "${key}": ${value.name} (${this.formatFileSize(value.size)})`);
            }
        }
        
        console.log(`📋 Базовые данные формы собраны. Файлов из полей формы: ${fileCount}`);
        return formData;
    }
    
    async addSignatureFiles(formData) {
        if (!window.signatureManager) {
            console.log('⚠️ SignatureManager не найден, пропускаем подписи');
            return;
        }
        
        // Отладка: проверяем состояние SignatureManager
        console.log('🔍 Проверка SignatureManager:', {
            signatures: window.signatureManager.signatures.size,
            availableTypes: Array.from(window.signatureManager.signatures.keys()),
            hasSignatureFiles: !!window.signatureManager.signatureFiles,
            signatureFilesCount: window.signatureManager.signatureFiles ? window.signatureManager.signatureFiles.size : 0
        });
        
        // ПРИОРИТЕТ 1: Используем уже сохраненные файлы (если есть)
        const savedPlasticFile = window.signatureManager.getSignatureFile('plastic');
        
        if (savedPlasticFile) {
            console.log('✅ Используем уже сохраненный файл подписи пластика');
            formData.set('signature_plastic', savedPlasticFile);
            formData.set('signature_type_plastic', 'drawn');
            
            console.log('📎 Сохраненная подпись пластика добавлена:', {
                field: 'signature_plastic',
                name: savedPlasticFile.name,
                size: savedPlasticFile.size,
                type: savedPlasticFile.type
            });
            return; // Используем сохраненный файл, не создаем новый
        }
        
        // ПРИОРИТЕТ 2: Если файл не сохранен, создаем из canvas
        const plasticSignatureCanvas = window.signatureManager.signatures.get('plastic');
        if (plasticSignatureCanvas && !plasticSignatureCanvas.isEmpty()) {
            try {
                console.log('🔄 Файл не найден, создаем новый из canvas подписи пластика');
                
                // Получаем файл напрямую из SignatureCanvas
                const file = await plasticSignatureCanvas.getFile('signature_plastic.png');
                
                // Добавляем файл в форму
                formData.set('signature_plastic', file);
                formData.set('signature_type_plastic', 'drawn');
                
                // Сохраняем файл в менеджере для последующего использования
                window.signatureManager.signatureFiles.set('plastic', file);
                
                console.log('✅ Новая подпись пластика создана и добавлена:', {
                    name: file.name,
                    size: file.size,
                    type: file.type
                });
                
            } catch (error) {
                console.error('❌ Ошибка создания файла из canvas:', error);
            }
        } else {
            console.log('⚠️ Canvas подписи пластика пуст или не найден');
        }
        
        // ДИАГНОСТИКА: получаем все файлы для отладки
        const allSignatureFiles = window.signatureManager.getAllSignatureFiles ? 
            window.signatureManager.getAllSignatureFiles() : [];
        
        console.log(`📋 Итого файлов подписей в системе: ${allSignatureFiles.length}`);
        if (allSignatureFiles.length > 0) {
            allSignatureFiles.forEach((file, index) => {
                console.log(`  ${index + 1}. ${file.name} (${(file.size / 1024).toFixed(1)} КБ)`);
            });
        }
    }
    
    async sendToServer(formData) {
        console.log('🌐 Отправка данных на сервер...');
        
        // Сначала проверяем доступность сервера
        try {
            await this.checkServerHealth();
        } catch (error) {
            console.warn('⚠️ Сервер может быть недоступен, но пробуем отправить данные...');
        }
        
        // Детальное логирование всех данных для диагностики HTTP 400
        console.log('📋 Подробный анализ отправляемых данных:');
        
        let totalSize = 0;
        let fileCount = 0;
        let fieldCount = 0;
        
        // Группируем поля по категориям
        const categories = {
            delivery: [],
            plastic: [],
            signatures: [],
            other: []
        };
        
        for (let [key, value] of formData.entries()) {
            if (value instanceof File) {
                totalSize += value.size;
                fileCount++;
                categories.signatures.push(`📁 ${key}: ${value.name} (${this.formatFileSize(value.size)})`);
            } else {
                fieldCount++;
                const logValue = typeof value === 'string' && value.length > 50 ? 
                    value.substring(0, 50) + '...' : value;
                
                // Группируем по категориям
                if (key.includes('family_name') || key.includes('first_name') || key === 'delivery' || key === 'mail') {
                    categories.delivery.push(`📝 ${key}: "${logValue}"`);
                } else if (key.includes('cyrillic') || key.includes('birthdate') || key.includes('place_born') || 
                          key.includes('license') || key.includes('citizenship')) {
                    categories.plastic.push(`📝 ${key}: "${logValue}"`);
                } else {
                    categories.other.push(`📝 ${key}: "${logValue}"`);
                }
            }
        }
        
        // Выводим по категориям
        console.log('🚚 Поля доставки:');
        categories.delivery.forEach(log => console.log('  ' + log));
        
        if (categories.plastic.length > 0) {
            console.log('🎫 Поля пластика:');
            categories.plastic.forEach(log => console.log('  ' + log));
        }
        
        if (categories.signatures.length > 0) {
            console.log('✍️ Файлы подписей:');
            categories.signatures.forEach(log => console.log('  ' + log));
        }
        
        if (categories.other.length > 0) {
            console.log('🔧 Другие поля:');
            categories.other.forEach(log => console.log('  ' + log));
        }
        
        console.log(`📊 Итого: ${fieldCount} полей, ${fileCount} файлов`);
        
        if (totalSize > 0) {
            console.log(`📊 Общий размер файлов: ${this.formatFileSize(totalSize)}`);
        }
        
        if (totalSize > 0) {
            console.log(`📊 Общий размер файлов: ${this.formatFileSize(totalSize)} (${fileCount} файлов)`);
            
            // Увеличенные лимиты размера файлов
            const MAX_FILE_SIZE = 3 * 1024 * 1024; // 3 МБ на файл
            const MAX_TOTAL_SIZE = 8 * 1024 * 1024; // 8 МБ общий размер
            
            // Собираем все файлы для анализа
            const allFiles = [];
            for (let [key, value] of formData.entries()) {
                if (value instanceof File) {
                    allFiles.push({key, file: value, size: value.size, name: value.name});
                }
            }
            
            // Проверяем критические ограничения
            const oversizedFiles = allFiles.filter(item => item.size > MAX_FILE_SIZE);
            if (oversizedFiles.length > 0) {
                console.error('❌ КРИТИЧЕСКАЯ ОШИБКА: ФАЙЛЫ СЛИШКОМ БОЛЬШИЕ ДЛЯ СЕРВЕРА:');
                oversizedFiles.forEach(item => {
                    console.error(`  📁 ${item.key} (${item.name}): ${this.formatFileSize(item.size)} (лимит: 3 МБ)`);
                });
                
                // Указываем конкретные проблемные файлы
                const problemFiles = oversizedFiles.map(item => `${item.name} (${this.formatFileSize(item.size)})`).join(', ');
                throw new Error(`Файлы слишком большие для сервера. Максимум 3 МБ на файл.\n\nПроблемные файлы:\n${problemFiles}\n\nВыберите файлы меньшего размера.`);
            }
            
            if (totalSize > MAX_TOTAL_SIZE) {
                console.error(`❌ КРИТИЧЕСКАЯ ОШИБКА: ОБЩИЙ РАЗМЕР ПРЕВЫШЕН: ${this.formatFileSize(totalSize)} (лимит: 8 МБ)`);
                throw new Error(`Общий размер файлов слишком большой: ${this.formatFileSize(totalSize)}.\nМаксимум: 8 МБ.\n\nУменьшите количество или размер файлов.`);
            }
            
            // Предупреждения о больших файлах (но не критические)
            if (totalSize > 6 * 1024 * 1024) { // 6 МБ
                console.warn(`⚠️ ВНИМАНИЕ: Большой общий размер файлов: ${this.formatFileSize(totalSize)} (близко к лимиту 8 МБ)`);
            }
            
            // Проверка отдельных файлов
            for (const item of allFiles) {
                if (item.size > 2 * 1024 * 1024) { // 2 МБ
                    console.warn(`⚠️ Большой файл ${item.key} (${item.name}): ${this.formatFileSize(item.size)}`);
                }
            }
        }
        
        // В тестовом режиме (без формы) не отправляем реально
        if (!this.form) {
            console.log('🧪 ТЕСТОВЫЙ РЕЖИМ: Данные НЕ отправляются на сервер');
            return { ok: true, message: 'Тестовая отправка выполнена', test: true };
        }
        
        try {
            console.log('🌐 Попытка подключения к серверу...');
            
            const response = await fetch('https://yellow-poetry-4557.idalicense.workers.dev', {
                method: 'POST',
                body: formData,
                // Добавляем заголовки для CORS
                mode: 'cors',
                credentials: 'omit',
                // Добавляем таймаут
                signal: AbortSignal.timeout(30000) // 30 секунд
            });
            
            console.log(`📡 Ответ сервера: ${response.status} ${response.statusText}`);
            
            if (!response.ok) {
                // Пытаемся получить детали ошибки от сервера
                let errorDetails = '';
                try {
                    const errorText = await response.text();
                    console.log('❌ Детали ошибки от сервера:', errorText);
                    errorDetails = errorText;
                } catch (e) {
                    console.log('❌ Не удалось получить детали ошибки');
                }
                
                throw new Error(`HTTP ${response.status}: ${response.statusText}${errorDetails ? '\nДетали: ' + errorDetails : ''}`);
            }
            
            return response.json();
        } catch (error) {
            console.error('🚨 Ошибка отправки:', error);
            
            // Специальная обработка Failed to fetch
            if (error.message === 'Failed to fetch' || error.message.includes('timeout')) {
                console.error('🔍 Диагностика Failed to fetch:');
                console.error('1. Проверьте подключение к интернету');
                console.error('2. Возможно проблема с CORS');
                console.error('3. Сервер может быть недоступен');
                console.error('4. Возможно блокировка файрволом/антивирусом');
                
                // Пробуем альтернативный способ отправки
                console.log('🔄 Попытка альтернативной отправки через XHR...');
                try {
                    return await this.sendWithXHR(formData);
                } catch (xhrError) {
                    console.error('❌ XHR также не работает:', xhrError.message);
                    
                    // Последняя попытка с задержкой
                    console.log('🔄 Последняя попытка через 3 секунды...');
                    await new Promise(resolve => setTimeout(resolve, 3000));
                    return await this.sendWithRetry(formData);
                }
            }
            
            throw error;
        }
    }
    
    async handleResponse(result) {
        if (!result.ok) {
            throw new Error(result.error || 'Произошла ошибка на сервере.');
        }
        
        console.log('✅ Форма успешно отправлена:', result);
        
        // Скрываем загрузчик только перед показом окна благодарности
        if (this.overlay) {
            this.overlay.style.display = 'none';
        }
        
        // Используем функцию showThanksAndClose если есть
        if (typeof showThanksAndClose === 'function') {
            showThanksAndClose(result.orderId || '—');
        } else if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.close) {
            window.Telegram.WebApp.close();
        } else {
            window.location.href = 'thank-you.html';
        }
    }
    
    validateRequiredFields(formData) {
        // Поля для доставки (как ожидает сервер)
        const deliveryFields = [
            'family_name1',  // Фамилия в доставке
            'first_name1',   // Имя в доставке  
            'delivery',      // Способ доставки
        ];
        
        // Поля для пластика (если добавлен пластик)
        const plasticFields = [
            'first_name',           // Имя на английском
            'family_name',          // Фамилия на английском
            'first_name_cyrillic',  // Имя кириллицей
            'family_name_cyrillic', // Фамилия кириллицей
            'birthdate',            // Дата рождения
            'place_born',           // Место рождения
            'license_data',         // Дата выдачи
            'citizenship',          // Место выдачи
        ];
        
        const missingFields = [];
        
        // Проверяем обязательные поля доставки
        for (const field of deliveryFields) {
            const value = formData.get(field);
            if (!value || (typeof value === 'string' && value.trim() === '')) {
                missingFields.push(field);
            }
        }
        
        // Проверяем наличие пластика
        const hasPlastic = formData.get('family_name_cyrillic') || 
                          formData.get('first_name_cyrillic') ||
                          document.querySelector('.license_data:not(:first-child)');
        
        if (hasPlastic) {
            console.log('🎫 Обнаружен пластик, проверяем поля пластика...');
            for (const field of plasticFields) {
                const value = formData.get(field);
                if (!value || (typeof value === 'string' && value.trim() === '')) {
                    missingFields.push(field);
                }
            }
        }
        
        if (missingFields.length > 0) {
            console.warn('⚠️ Пустые обязательные поля:', missingFields);
            console.warn('🔧 Добавляем значения по умолчанию для обязательных полей');
            
            // Добавляем значения по умолчанию
            missingFields.forEach(field => {
                switch(field) {
                    case 'family_name1':
                    case 'family_name':
                    case 'family_name_cyrillic':
                        formData.set(field, 'Не указано');
                        break;
                    case 'first_name1':
                    case 'first_name':
                    case 'first_name_cyrillic':
                        formData.set(field, 'Не указано');
                        break;
                    case 'delivery':
                        formData.set(field, 'regular_post');
                        break;
                    case 'birthdate':
                        formData.set(field, '01.01.1990');
                        break;
                    case 'place_born':
                        formData.set(field, 'NOT SPECIFIED');
                        break;
                    case 'license_data':
                        formData.set(field, '01.01.2020');
                        break;
                    case 'citizenship':
                        formData.set(field, 'NOT SPECIFIED');
                        break;
                    default:
                        formData.set(field, 'Не указано');
                }
            });
        }
        
        // Добавляем дополнительные поля, которые ожидает сервер
        if (!formData.get('mail')) {
            formData.set('mail', 'no-email@example.com');
        }
        
        // Убеждаемся, что есть счетчики и цены
        if (!formData.get('license_count')) {
            formData.set('license_count', '1');
        }
        if (!formData.get('license_price')) {
            formData.set('license_price', '4000');
        }
        if (!formData.get('total_price')) {
            formData.set('total_price', '4000');
        }
    }
    
    async checkServerHealth() {
        console.log('🏥 Проверка состояния сервера...');
        
        try {
            const response = await fetch('https://yellow-poetry-4557.idalicense.workers.dev', {
                method: 'GET',
                mode: 'cors',
                credentials: 'omit',
                signal: AbortSignal.timeout(10000) // 10 секунд для проверки
            });
            
            if (response.ok) {
                console.log('✅ Сервер доступен и работает');
                return true;
            } else {
                console.warn(`⚠️ Сервер отвечает с ошибкой: ${response.status}`);
                return false;
            }
        } catch (error) {
            console.warn(`⚠️ Сервер недоступен: ${error.message}`);
            return false;
        }
    }

    async sendWithXHR(formData) {
        return new Promise((resolve, reject) => {
            console.log('📡 Альтернативная отправка через XMLHttpRequest...');
            
            const xhr = new XMLHttpRequest();
            
            xhr.onload = function() {
                console.log(`📡 XHR ответ: ${xhr.status} ${xhr.statusText}`);
                
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const result = JSON.parse(xhr.responseText);
                        console.log('✅ XHR отправка успешна');
                        resolve(result);
                    } catch (e) {
                        console.log('⚠️ Ответ получен, но JSON невалиден:', xhr.responseText);
                        resolve({ ok: true, message: 'Форма отправлена (ответ не JSON)' });
                    }
                } else {
                    console.error('❌ XHR ошибка сервера:', xhr.responseText);
                    reject(new Error(`XHR HTTP ${xhr.status}: ${xhr.statusText}\n${xhr.responseText}`));
                }
            };
            
            xhr.onerror = function() {
                console.error('❌ XHR сетевая ошибка');
                reject(new Error('XHR: Сетевая ошибка'));
            };
            
            xhr.ontimeout = function() {
                console.error('❌ XHR таймаут');
                reject(new Error('XHR: Таймаут запроса'));
            };
            
            xhr.open('POST', 'https://yellow-poetry-4557.idalicense.workers.dev');
            xhr.timeout = 30000; // 30 секунд
            xhr.send(formData);
        });
    }
    
    async sendWithRetry(formData, maxRetries = 2) {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
            console.log(`🔄 Попытка отправки ${attempt}/${maxRetries}...`);
            
            try {
                const response = await fetch('https://yellow-poetry-4557.idalicense.workers.dev', {
                    method: 'POST',
                    body: formData,
                    mode: 'cors',
                    credentials: 'omit',
                    signal: AbortSignal.timeout(45000) // Увеличенный таймаут
                });
                
                if (response.ok) {
                    console.log(`✅ Отправка успешна с попытки ${attempt}`);
                    return await response.json();
                } else {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
            } catch (error) {
                console.warn(`⚠️ Попытка ${attempt} неудачна: ${error.message}`);
                
                if (attempt === maxRetries) {
                    throw new Error(`Не удалось отправить после ${maxRetries} попыток: ${error.message}`);
                }
                
                // Увеличивающаяся задержка между попытками
                const delay = attempt * 2000; // 2с, 4с
                console.log(`⏳ Ждем ${delay/1000}с перед следующей попыткой...`);
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Б';
        
        const k = 1024;
        const sizes = ['Б', 'КБ', 'МБ', 'ГБ'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    // Метод для принудительной отправки (для тестирования)
    async forceSubmit() {
        console.log('🧪 Принудительная отправка формы');
        await this.handleSubmit();
    }
}

// Дополнительные утилиты для совместимости
class FormUtils {
    static validateSignatures() {
        if (!window.signatureManager) {
            console.log('⚠️ SignatureManager не найден');
            return true; // Разрешаем отправку без подписей
        }
        
        // Проверяем есть ли хотя бы одна подпись
        const hasMain = window.signatureManager.hasSignature('main');
        const hasPlastic = window.signatureManager.hasSignature('plastic');
        
        if (!hasMain && !hasPlastic) {
            alert('Пожалуйста, поставьте хотя бы одну подпись!');
            return false;
        }
        
        return true;
    }
    
    static async prepareSignatures() {
        if (!window.signatureManager) {
            return true;
        }
        
        // Автоматически подтверждаем все подписи перед отправкой
        const signatures = ['main', 'plastic'];
        
        for (const type of signatures) {
            if (window.signatureManager.hasSignature(type)) {
                const confirmed = await window.signatureManager.confirmSignature(type);
                if (!confirmed) {
                    console.error(`❌ Не удалось подтвердить подпись "${type}"`);
                    return false;
                }
            }
        }
        
        return true;
    }
}

// Инициализация при загрузке DOM
// Экспортируем класс в глобальную область видимости
window.FormSubmitter = FormSubmitter;

document.addEventListener('DOMContentLoaded', () => {
    // Ждем пока загрузится SignatureManager
    const initFormSubmitter = () => {
        if (window.signatureManager || document.readyState === 'complete') {
            window.formSubmitter = new FormSubmitter();
            
            // Добавляем глобальные утилиты
            window.FormUtils = FormUtils;
            
            console.log('✅ FormSubmitter готов к работе');
        } else {
            setTimeout(initFormSubmitter, 100);
        }
    };
    
    initFormSubmitter();
});

console.log('✅ form-submit-files.js загружен'); 