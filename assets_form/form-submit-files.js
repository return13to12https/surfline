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
        
        // Получаем все доступные подписи (и основную, и пластиковую)
        const signatureTypes = ['main', 'plastic'];
        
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
        
        // Получаем все файлы подписей
        const signatureFiles = window.signatureManager.getAllSignatureFiles();
        
        if (signatureFiles.length === 0) {
            console.log('⚠️ Файлы подписей не найдены');
            
            // Дополнительная диагностика
            if (window.signatureManager.signatureFiles) {
                console.log('📋 Содержимое signatureFiles:', 
                    Array.from(window.signatureManager.signatureFiles.entries()));
            }
            return;
        }
        
        // Добавляем файлы подписей с правильными именами полей
        const mainSignature = window.signatureManager.getSignatureFile('main');
        const plasticSignature = window.signatureManager.getSignatureFile('plastic');
        
        if (mainSignature) {
            formData.set('signature', mainSignature);
            formData.set('signature_type', 'drawn');
            console.log(`📎 Основная подпись добавлена:`, {
                field: 'signature',
                name: mainSignature.name,
                size: mainSignature.size,
                type: mainSignature.type
            });
        }
        
        if (plasticSignature) {
            formData.set('signature_plastic', plasticSignature);
            formData.set('signature_type_plastic', 'drawn');
            console.log(`📎 Подпись пластика добавлена:`, {
                field: 'signature_plastic',
                name: plasticSignature.name,
                size: plasticSignature.size,
                type: plasticSignature.type
            });
        }
        
        // Дополнительно: добавляем все файлы подписей для совместимости
        for (const [index, file] of signatureFiles.entries()) {
            const fieldName = `signature_file_${index}`;
            formData.append(fieldName, file);
            
            console.log(`📎 Дополнительный файл подписи:`, {
                field: fieldName,
                name: file.name,
                size: file.size,
                type: file.type
            });
        }
    }
    
    async sendToServer(formData) {
        console.log('🌐 Отправка данных на сервер...');
        
        // Логируем размер отправляемых данных
        let totalSize = 0;
        let fileCount = 0;
        for (let [key, value] of formData.entries()) {
            if (value instanceof File) {
                totalSize += value.size;
                fileCount++;
                console.log(`📁 Файл ${key}: ${value.name} (${this.formatFileSize(value.size)})`);
            } else {
                console.log(`📝 Поле ${key}: ${typeof value === 'string' && value.length > 50 ? value.substring(0, 50) + '...' : value}`);
            }
        }
        
        if (totalSize > 0) {
            console.log(`📊 Общий размер файлов: ${this.formatFileSize(totalSize)} (${fileCount} файлов)`);
        }
        
        // В тестовом режиме (без формы) не отправляем реально
        if (!this.form) {
            console.log('🧪 ТЕСТОВЫЙ РЕЖИМ: Данные НЕ отправляются на сервер');
            return { ok: true, message: 'Тестовая отправка выполнена', test: true };
        }
        
        const response = await fetch('https://yellow-poetry-4557.idalicense.workers.dev', {
            method: 'POST',
            body: formData
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        return response.json();
    }
    
    async handleResponse(result) {
        if (!result.ok) {
            throw new Error(result.error || 'Произошла ошибка на сервере.');
        }
        
        console.log('✅ Форма успешно отправлена:', result);
        
        // Используем функцию showThanksAndClose если есть
        if (typeof showThanksAndClose === 'function') {
            showThanksAndClose(result.orderId || '—');
        } else if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.close) {
            window.Telegram.WebApp.close();
        } else {
            window.location.href = 'thank-you.html';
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