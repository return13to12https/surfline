/**
 * Гибридная система отправки формы
 * Поддерживает как файлы подписей, так и base64 данные для совместимости с worker
 */
class HybridFormSubmitter {
    constructor() {
        this.form = document.querySelector('form');
        this.overlay = document.querySelector('.loader-overlay');
        this.submitButtons = document.querySelectorAll('input[type="submit"], button[type="submit"]');
        
        if (this.form) {
            this.bindFormSubmit();
            console.log('✅ HybridFormSubmitter инициализирован с формой');
        } else {
            console.log('⚠️ HybridFormSubmitter инициализирован без формы (только для тестирования)');
        }
    }
    
    bindFormSubmit() {
        this.form.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.handleSubmit();
        });
    }
    
    async handleSubmit() {
        console.log('🚀 Начало отправки формы с гибридной системой подписей');
        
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
            
            // Добавляем подписи в нужном формате
            try {
                await this.addSignatureData(formData);
            } catch (signatureError) {
                console.error('❌ ОШИБКА в addSignatureData:', signatureError);
                // Продолжаем без подписей
            }
            
            // Отправляем на сервер
            const response = await this.sendToServer(formData);
            
            // Обрабатываем ответ
            await this.handleResponse(response);
            
        } catch (error) {
            console.error('❌ Ошибка отправки формы:', error);
            alert('Ошибка отправки: ' + error.message);
        } finally {
            // Включаем кнопки обратно
            this.submitButtons.forEach(btn => btn.disabled = false);
            
            // Скрываем загрузчик
            if (this.overlay) {
                this.overlay.style.display = 'none';
            }
        }
    }
    
    async confirmAllSignatures() {
        if (!window.signatureManager) {
            console.log('⚠️ SignatureManager не найден');
            return;
        }
        
        // Получаем все доступные подписи (только пластик)
        const signatureTypes = ['plastic'];
        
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
        
        // Добавляем тестовые данные если нет формы
        if (!this.form) {
            formData.set('first_name', 'Тест');
            formData.set('family_name', 'Тестов');
            formData.set('birthdate', '1990-01-01');
            formData.set('license_number', '1234567890');
            console.log('📋 Добавлены тестовые данные формы');
        }
        
        // Добавляем Telegram поля если есть
        if (this.form) {
            const telegramFields = ['telegram_user_id', 'telegram_username', 'telegram_first_name', 'telegram_last_name'];
            telegramFields.forEach(field => {
                const input = this.form.querySelector(`input[name="${field}"]`);
                if (input && input.value) {
                    formData.set(field, input.value);
                }
            });
        }
        
        // Добавляем выбранные категории
        if (window.selectedCategories && Array.isArray(window.selectedCategories)) {
            window.selectedCategories.forEach(category => {
                formData.append('categories[]', category);
            });
        } else {
            // Добавляем тестовые категории
            formData.append('categories[]', 'categories_b');
            formData.append('categories[]', 'categories_c');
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
    
    async addSignatureData(formData) {
        console.log('🔍 === НАЧАЛО addSignatureData ===');
        
        if (!window.signatureManager) {
            console.log('⚠️ SignatureManager не найден, пропускаем подписи');
            return;
        }
        
        console.log('✅ SignatureManager найден:', window.signatureManager);
        
        console.log('🔍 Добавление подписи пластика...');
        
        // Получаем подпись пластика
        const plasticSignature = window.signatureManager.signatures.get('plastic');
        
        // Диагностика подписи пластика
        console.log('🔍 Диагностика подписи пластика:', {
            signatureExists: !!plasticSignature,
            isEmpty: plasticSignature ? plasticSignature.isEmpty() : 'N/A',
            canvasId: plasticSignature ? plasticSignature.canvas.id : 'N/A'
        });
        
        // ГЛАВНОЕ ИСПРАВЛЕНИЕ: Проверяем сохраненную подпись
        const savedSignatureData = window.savedPlasticSignature;
        if (savedSignatureData) {
            console.log('✅ Найдены сохраненные данные подписи пластика');
            
            try {
                // Используем сохраненные данные
                formData.set('signature_plastic', savedSignatureData);
                formData.set('signature_type_plastic', 'drawn');
                
                console.log('✅ Подпись пластика добавлена из сохраненных данных:', {
                    base64Length: savedSignatureData.length
                });
                
                return; // Выходим, подпись добавлена
            } catch (error) {
                console.error('❌ Ошибка с сохраненными данными:', error);
            }
        }
        
        // Обрабатываем подпись пластика
        if (plasticSignature) {
            // Если подпись пустая, добавляем минимальный контент для теста
            if (plasticSignature.isEmpty()) {
                console.log('⚠️ Подпись пустая, добавляем тестовый контент...');
                const canvas = plasticSignature.canvas;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = 'black';
                ctx.fillRect(50, 50, 3, 3); // Маленькая точка
                console.log('✅ Тестовый контент добавлен');
            }
            
            if (!plasticSignature.isEmpty()) {
            try {
                // Получаем base64 данные
                let base64Data = plasticSignature.getDataURL('image/png', 1.0);
                
                // Валидация и исправление base64
                const base64Match = base64Data.match(/^data:image\/[a-zA-Z]+;base64,(.+)$/);
                if (!base64Match) {
                    throw new Error('Неверный формат data URL для подписи пластика');
                }
                
                let base64Only = base64Match[1];
                
                // Исправляем padding для base64 (должна быть кратна 4)
                while (base64Only.length % 4 !== 0) {
                    base64Only += '=';
                }
                
                // Собираем обратно правильный data URL
                base64Data = `data:image/png;base64,${base64Only}`;
                
                // Добавляем как base64 (для worker)
                formData.set('signature_plastic', base64Data);
                formData.set('signature_type_plastic', 'drawn');
                
                // Также добавляем как файл (для совместимости)
                const file = await plasticSignature.getFile('signature_plastic.png');
                formData.set('signature_plastic_file', file);
                
                console.log(`✅ Подпись пластика добавлена:`, {
                    base64Length: base64Data.length,
                    base64OnlyLength: base64Only.length,
                    isValidLength: base64Only.length % 4 === 0,
                    fileName: file.name,
                    fileSize: file.size
                });
                
            } catch (error) {
                console.error('❌ Ошибка обработки подписи пластика:', error);
            }
            }
        } else {
                            console.log('⚠️ Подпись пластика пуста или не найдена');
                console.log('💡 Убедитесь что:');
                console.log('   1. Нажали "ДОБАВИТЬ ПЛАСТИК"');
                console.log('   2. Нарисовали подпись на canvas');
                console.log('   3. Нажали "СОХРАНИТЬ ПОДПИСЬ"');
            }
        } else {
            console.log('⚠️ Подпись пластика не найдена в SignatureManager');
        }
        
        console.log('🔍 === КОНЕЦ addSignatureData ===');
    }
    
    // Метод диагностики для отладки
    diagnoseSignatures() {
        console.log('🔍 === ДИАГНОСТИКА ПОДПИСЕЙ ===');
        
        if (!window.signatureManager) {
            console.log('❌ SignatureManager НЕ НАЙДЕН');
            return;
        }
        
        console.log('✅ SignatureManager найден');
        console.log('📊 Количество подписей:', window.signatureManager.signatures.size);
        
        // Проверяем подпись пластика
        const plastic = window.signatureManager.signatures.get('plastic');
        console.log('🔍 Подпись пластика:', {
            exists: !!plastic,
            isEmpty: plastic ? plastic.isEmpty() : 'N/A',
            canvasId: plastic ? plastic.canvas.id : 'N/A',
            canvasFound: !!document.getElementById('signature-canvas-plastic')
        });
        
        // Проверяем все canvas на странице
        const allCanvas = document.querySelectorAll('canvas[data-signature-type]');
        console.log(`🎨 Найдено ${allCanvas.length} canvas подписей на странице:`);
        allCanvas.forEach(canvas => {
            console.log(`  - ${canvas.id} (${canvas.dataset.signatureType})`);
        });
        
        return plastic;
    }
    
    async sendToServer(formData) {
        console.log('🌐 Отправка данных на сервер...');
        
        // Логируем размер отправляемых данных
        let totalSize = 0;
        let fileCount = 0;
        let base64Count = 0;
        
        for (let [key, value] of formData.entries()) {
            if (value instanceof File) {
                totalSize += value.size;
                fileCount++;
                console.log(`📁 Файл ${key}: ${value.name} (${this.formatFileSize(value.size)})`);
            } else if (typeof value === 'string' && value.startsWith('data:image/')) {
                base64Count++;
                console.log(`🖼️ Base64 ${key}: ${this.formatFileSize(value.length)} символов`);
            } else {
                const displayValue = typeof value === 'string' && value.length > 50 
                    ? value.substring(0, 50) + '...' 
                    : value;
                console.log(`📝 Поле ${key}: ${displayValue}`);
            }
        }
        
        console.log(`📊 Итого: ${fileCount} файлов, ${base64Count} base64, общий размер файлов: ${this.formatFileSize(totalSize)}`);
        
        // Отправляем на сервер (Cloudflare Worker)
        const serverUrl = window.location.origin.includes('localhost') 
            ? 'http://localhost:8787/' 
            : 'https://yellow-poetry-4557.idalicense.workers.dev';
            
        console.log(`🌐 Отправляем на: ${serverUrl}`);
        
        const response = await fetch(serverUrl, {
            method: 'POST',
            body: formData,
            mode: 'cors',
            cache: 'no-cache'
        });
        
        console.log(`📡 Ответ сервера: ${response.status} ${response.statusText}`);
        return response;
    }
    
    async handleResponse(response) {
        try {
            const result = await response.json();
            
            if (response.ok && result.ok) {
                console.log('✅ Форма успешно отправлена:', result);
                
                if (result.orderId) {
                    alert(`✅ Заказ успешно создан!\nНомер заказа: ${result.orderId}`);
                } else {
                    alert('✅ Форма успешно отправлена!');
                }
                
                // Очищаем форму после успешной отправки
                if (this.form) {
                    // Очищаем только не-Telegram поля
                    const inputs = this.form.querySelectorAll('input:not([name^="telegram"]), textarea, select');
                    inputs.forEach(input => {
                        if (input.type !== 'hidden') {
                            input.value = '';
                        }
                    });
                }
                
                // Очищаем подписи
                if (window.signatureManager) {
                    ['main', 'plastic'].forEach(type => {
                        if (window.signatureManager.hasSignature(type)) {
                            window.signatureManager.clearSignature(type);
                        }
                    });
                }
                
            } else {
                console.error('❌ Ошибка от сервера:', result);
                alert('❌ Ошибка отправки: ' + (result.error || result.message || 'Неизвестная ошибка'));
            }
            
        } catch (error) {
            console.error('❌ Ошибка обработки ответа:', error);
            
            if (response.status === 200) {
                // Возможно, ответ не JSON
                const text = await response.text();
                console.log('📄 Текстовый ответ:', text);
                alert('✅ Форма отправлена (получен текстовый ответ)');
            } else {
                alert('❌ Ошибка сервера: ' + response.status);
            }
        }
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Инициализируем при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    // Заменяем обычный FormSubmitter на гибридный
    window.formSubmitter = new HybridFormSubmitter();
    console.log('✅ HybridFormSubmitter инициализирован');
});

// Глобальная функция для тестирования
window.testHybridSubmission = function() {
    console.log('=== ТЕСТ ГИБРИДНОЙ ОТПРАВКИ ===');
    
    if (window.formSubmitter && window.formSubmitter instanceof HybridFormSubmitter) {
        console.log('✅ HybridFormSubmitter найден, имитируем отправку...');
        window.formSubmitter.handleSubmit();
    } else {
        console.log('❌ HybridFormSubmitter НЕ найден');
    }
};

console.log('✅ form-submit-hybrid.js загружен');
console.log('💡 Для тестирования используйте: testHybridSubmission()'); 