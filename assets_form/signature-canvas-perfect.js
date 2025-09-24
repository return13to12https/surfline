/**
 * Улучшенная система подписей с Perfect-Freehand
 * Совместима с существующей системой отправки форм
 */

class PerfectSignatureCanvas {
    constructor(canvas, options = {}) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.isDrawing = false;
        this.currentPoints = [];
        this.allStrokes = [];
        this.currentColor = '#000000'; // Черный цвет по умолчанию
        
        // Настройки Perfect-Freehand по умолчанию (как в тестовом файле)
        this.options = {
            size: 12,
            thinning: 0.6,
            smoothing: 0.5,
            streamline: 0.5,
            taperStart: 0.5,
            taperEnd: 0.5,
            ...options
        };
        
        this.setupCanvas();
        this.bindEvents();
    }
    
    setupCanvas() {
        // Устанавливаем высокое разрешение для четкости
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.canvas.style.width = rect.width + 'px';
        this.canvas.style.height = rect.height + 'px';
        
        this.scale = dpr;
        this.ctx.scale(dpr, dpr);
        
        // Настройки контекста
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.fillStyle = '#000000';
        
        this.clear();
    }
    
    bindEvents() {
        // Проверяем поддержку pointer events
        if (window.PointerEvent) {
            this.canvas.addEventListener('pointerdown', this.startDrawing.bind(this));
            this.canvas.addEventListener('pointermove', this.draw.bind(this));
            this.canvas.addEventListener('pointerup', this.stopDrawing.bind(this));
            this.canvas.addEventListener('pointercancel', this.stopDrawing.bind(this));
        } else {
            // Fallback для старых браузеров
            this.canvas.addEventListener('mousedown', this.startDrawing.bind(this));
            this.canvas.addEventListener('mousemove', this.draw.bind(this));
            this.canvas.addEventListener('mouseup', this.stopDrawing.bind(this));
            this.canvas.addEventListener('mouseleave', this.stopDrawing.bind(this));
        }
        
        // Предотвращаем контекстное меню
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    getCoordinates(event) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
            pressure: event.pressure || 0.5
        };
    }
    
    startDrawing(event) {
        this.isDrawing = true;
        const coords = this.getCoordinates(event);
        
        // Новый штрих
        this.currentPoints = [{
            x: coords.x,
            y: coords.y,
            pressure: coords.pressure
        }];
    }
    
    draw(event) {
        if (!this.isDrawing) return;
        
        const coords = this.getCoordinates(event);
        
        // Добавляем точку
        this.currentPoints.push({
            x: coords.x,
            y: coords.y,
            pressure: coords.pressure
        });
        
        // Рендерим текущий штрих
        this.renderCurrentStroke();
    }
    
    stopDrawing(event) {
        if (!this.isDrawing) return;
        
        this.isDrawing = false;
        
        const pointsCount = this.currentPoints.length;
        
        if (pointsCount > 0) {
            // Добавляем штрих к коллекции ПЕРЕД очисткой с сохранением цвета
            this.allStrokes.push({
                points: [...this.currentPoints],
                color: this.currentColor
            });
            
            // Финальная отрисовка
            this.renderCurrentStroke();
        }
        
        // Очищаем только после сохранения
        this.currentPoints = [];
    }
    
    renderCurrentStroke() {
        if (this.currentPoints.length < 1) return;
        
        // Генерируем кривую через Perfect-Freehand
        const stroke = window.getStroke(this.currentPoints, this.options);
        
        // Очищаем канвас и перерисовываем ВСЁ
        this.ctx.save();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width / this.scale, this.canvas.height / this.scale);
        this.ctx.restore();
        this.ctx.fillStyle = '#000000';
        
        // Рисуем все сохраненные штрихи
        this.renderAllStrokes();
        
        // Рисуем текущий штрих
        if (stroke.length > 0) {
            this.drawStroke(stroke);
        }
    }
    
    drawStroke(stroke) {
        if (stroke.length < 1) return;
        
        const path = new Path2D();
        
        if (stroke.length === 1) {
            // Для одной точки рисуем круг
            path.arc(stroke[0][0], stroke[0][1], 2, 0, Math.PI * 2);
        } else {
            // Строим путь из точек stroke
            path.moveTo(stroke[0][0], stroke[0][1]);
            for (let i = 1; i < stroke.length; i++) {
                path.lineTo(stroke[i][0], stroke[i][1]);
            }
            path.closePath();
        }
        
        // Используем текущий цвет или черный по умолчанию
        this.ctx.fillStyle = this.currentColor || '#000000';
        this.ctx.fill(path);
    }
    
    renderAllStrokes() {
        // Отрисовываем все сохраненные штрихи
        this.allStrokes.forEach(strokeData => {
            if (strokeData.points && strokeData.points.length < 1) return;
            
            // Временно сохраняем текущий цвет
            const originalColor = this.currentColor;
            
            // Устанавливаем цвет штриха
            this.currentColor = strokeData.color || '#000000';
            
            const stroke = window.getStroke(strokeData.points, this.options);
            this.drawStroke(stroke);
            
            // Восстанавливаем оригинальный цвет
            this.currentColor = originalColor;
        });
    }
    
    clear() {
        this.ctx.save();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width / this.scale, this.canvas.height / this.scale);
        this.ctx.restore();
        
        // Восстанавливаем текущий цвет
        this.ctx.fillStyle = this.currentColor;
        this.ctx.strokeStyle = this.currentColor;
        
        this.allStrokes = [];
        // НЕ очищаем currentPoints здесь
    }
    
    clearAll() {
        this.clear();
        this.currentPoints = [];
    }
    
    isEmpty() {
        return this.allStrokes.length === 0;
    }
    
    getDataURL(format = 'image/png', quality = 1.0) {
        return this.canvas.toDataURL(format, quality);
    }
    
    // Метод для совместимости с существующей системой
    getBlob(callback, mimeType = 'image/png', quality = 0.8) {
        // Используем качество 0.8 для уменьшения размера файла
        this.canvas.toBlob(callback, mimeType, quality);
    }
    
    // Метод getFile для совместимости с form-submit-hybrid.js
    async getFile(filename = 'signature.png') {
        return new Promise((resolve) => {
            this.getBlob((blob) => {
                const file = new File([blob], filename, { type: 'image/png' });
                console.log(`📁 Создан файл подписи: ${filename} (${(blob.size / 1024).toFixed(1)} КБ)`);
                
                // Предупреждение о больших файлах
                if (blob.size > 100 * 1024) { // больше 100 КБ
                    console.warn(`⚠️ Большой файл подписи: ${(blob.size / 1024).toFixed(1)} КБ`);
                }
                
                resolve(file);
            });
        });
    }
    
    // Обновление настроек Perfect-Freehand
    updateOptions(newOptions) {
        this.options = { ...this.options, ...newOptions };
        
        // Перерисовываем с новыми настройками
        this.ctx.save();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, this.canvas.width / this.scale, this.canvas.height / this.scale);
        this.ctx.restore();
        this.ctx.fillStyle = '#000000';
        
        this.renderAllStrokes();
        
        if (this.currentPoints.length > 0) {
            const stroke = window.getStroke(this.currentPoints, this.options);
            if (stroke.length > 0) {
                this.drawStroke(stroke);
            }
        }
    }
}

// Совместимость с существующей системой SignatureCanvas
class SignatureCanvas extends PerfectSignatureCanvas {
    constructor(canvas, options = {}) {
        super(canvas, options);
    }
    
    // Методы для обратной совместимости
    save() {
        return this.getDataURL();
    }
    
    toDataURL() {
        return this.getDataURL();
    }
}

// Менеджер подписей для совместимости с существующей системой
class PerfectSignatureManager {
    constructor() {
        this.signatures = new Map();
        this.signatureFiles = new Map();
        this.init();
    }
    
    init() {
        // Ищем все канвасы подписей
        const signatureCanvases = document.querySelectorAll('[data-signature-canvas]');
        
        signatureCanvases.forEach(canvas => {
            const type = canvas.getAttribute('data-signature-type') || 'default';
            
            // Создаем экземпляр PerfectSignatureCanvas
            const signature = new PerfectSignatureCanvas(canvas);
            this.signatures.set(type, signature);
            
            // Привязываем кнопки
            this.bindButtons(type, signature);
            
            console.log(`✅ Perfect-Freehand подпись "${type}" инициализирована`);
        });
    }
    
    bindButtons(type, signature) {
        // Кнопка очистки с рандомизацией настроек
        const clearBtn = document.querySelector(`[data-signature-clear="${type}"]`);
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                signature.clearAll();
                this.removeSignaturePreview(type);
                this.randomizePenSettings(signature);
            });
        }
        
        // Кнопка подтверждения
        const confirmBtn = document.querySelector(`[data-signature-confirm="${type}"]`);
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                this.saveSignature(type);
            });
        }
    }
    
    randomizePenSettings(signature) {
        // Реалистичные стили реальных инструментов письма с темными цветами
        const penStyles = [
            {
                name: "Шариковая ручка",
                emoji: "🖊️",
                description: "Постоянная толщина, минимальная вариация",
                colors: ["#1a2332", "#253244", "#2c3e50", "#1b263b", "#212f3d"], // Темно-синие оттенки
                settings: {
                    size: this.randomBetween(2.5, 4.0),      // Тонкая постоянная линия
                    thinning: this.randomBetween(0.05, 0.15), // Почти нет утончения
                    smoothing: this.randomBetween(0.3, 0.5),  // Улучшенное сглаживание
                    streamline: this.randomBetween(0.2, 0.4), // Умеренная инерция
                    taperStart: this.randomBetween(0.0, 0.1), // Почти нет заострения
                    taperEnd: this.randomBetween(0.0, 0.1)
                }
            },
            {
                name: "Перьевая ручка",
                emoji: "🖋️",
                description: "Классическая каллиграфия с заострениями",
                colors: ["#0d1b2a", "#1b263b", "#2c3e50", "#34495e", "#2d3436"], // Глубокий чернильный
                settings: {
                    size: this.randomBetween(4.0, 8.0),       // Средняя толщина
                    thinning: this.randomBetween(0.6, 0.85),  // Сильное утончение по скорости
                    smoothing: this.randomBetween(0.4, 0.6),  // Умеренное сглаживание
                    streamline: this.randomBetween(0.3, 0.5), // Плавность письма
                    taperStart: this.randomBetween(0.4, 0.7), // Заострение начала
                    taperEnd: this.randomBetween(0.4, 0.7)    // Заострение конца
                }
            },
            {
                name: "Простой карандаш",
                emoji: "✏️",
                description: "Легкая вариация толщины, мягкость",
                colors: ["#2d3436", "#636e72", "#4a4a4a", "#555555", "#484848"], // Темно-серые графитовые
                settings: {
                    size: this.randomBetween(3.0, 6.0),       // Средне-тонкая линия
                    thinning: this.randomBetween(0.2, 0.4),   // Легкое утончение
                    smoothing: this.randomBetween(0.5, 0.7),  // Хорошее сглаживание
                    streamline: this.randomBetween(0.4, 0.6), // Плавное ведение
                    taperStart: this.randomBetween(0.1, 0.3), // Легкое заострение
                    taperEnd: this.randomBetween(0.1, 0.3)
                }
            },
            {
                name: "Мягкий карандаш 2B",
                emoji: "✏️",
                description: "Более толстая линия, мягкость грифеля",
                colors: ["#2d3436", "#363636", "#3a3a3a", "#404040", "#333333"], // Темно-серый мягкий
                settings: {
                    size: this.randomBetween(5.0, 9.0),       // Толще обычного карандаша
                    thinning: this.randomBetween(0.3, 0.5),   // Умеренное утончение
                    smoothing: this.randomBetween(0.6, 0.8),  // Сильное сглаживание
                    streamline: this.randomBetween(0.5, 0.7), // Плавность мягкого грифеля
                    taperStart: this.randomBetween(0.0, 0.2), // Минимальное заострение
                    taperEnd: this.randomBetween(0.0, 0.2)
                }
            },
            {
                name: "Линер/Рапидограф",
                emoji: "🖊️",
                description: "Техническое черчение, идеально ровная линия",
                colors: ["#000000", "#0d0d0d", "#1a1a1a", "#080808", "#111111"], // Технический черный
                settings: {
                    size: this.randomBetween(2.0, 3.5),       // Очень тонкая точная линия
                    thinning: this.randomBetween(0.0, 0.05),  // Практически нет утончения
                    smoothing: this.randomBetween(0.3, 0.45), // Улучшенное сглаживание
                    streamline: this.randomBetween(0.1, 0.3), // Четкость техлинии
                    taperStart: this.randomBetween(0.0, 0.05), // Нет заострения
                    taperEnd: this.randomBetween(0.0, 0.05)
                }
            },
            {
                name: "Маркер-кисть",
                emoji: "🖌️",
                description: "Художественная кисть, сильная вариация",
                colors: ["#4a148c", "#6a1b9a", "#7b1fa2", "#512da8", "#5e35b1"], // Темно-фиолетовые
                settings: {
                    size: this.randomBetween(6.0, 12.0),      // Широкая линия
                    thinning: this.randomBetween(0.4, 0.7),   // Заметное утончение
                    smoothing: this.randomBetween(0.6, 0.8),  // Плавность кисти
                    streamline: this.randomBetween(0.5, 0.7), // Художественная плавность
                    taperStart: this.randomBetween(0.2, 0.5), // Умеренное заострение
                    taperEnd: this.randomBetween(0.2, 0.5)
                }
            },
            {
                name: "Гелевая ручка",
                emoji: "🖊️",
                description: "Насыщенная темная линия, легкая вариация",
                colors: ["#1a237e", "#283593", "#303f9f", "#3949ab", "#3f51b5"], // Темно-синие насыщенные
                settings: {
                    size: this.randomBetween(3.0, 5.0),       // Средняя толщина
                    thinning: this.randomBetween(0.1, 0.3),   // Легкое утончение
                    smoothing: this.randomBetween(0.4, 0.6),  // Улучшенное сглаживание
                    streamline: this.randomBetween(0.3, 0.5), // Плавность геля
                    taperStart: this.randomBetween(0.1, 0.25), // Небольшое заострение
                    taperEnd: this.randomBetween(0.1, 0.25)
                }
            },
            {
                name: "Фломастер",
                emoji: "🖍️",
                description: "Мягкий наконечник, умеренная вариация",
                colors: ["#263238", "#37474f", "#455a64", "#546e7a", "#607d8b"], // Темно-серо-синие
                settings: {
                    size: this.randomBetween(4.0, 7.0),       // Средне-толстая линия
                    thinning: this.randomBetween(0.2, 0.4),   // Умеренное утончение
                    smoothing: this.randomBetween(0.4, 0.6),  // Хорошее сглаживание
                    streamline: this.randomBetween(0.4, 0.6), // Плавность фломастера
                    taperStart: this.randomBetween(0.15, 0.35), // Легкое заострение
                    taperEnd: this.randomBetween(0.15, 0.35)
                }
            }
        ];
        
        // Выбираем случайный реалистичный инструмент
        const randomStyle = penStyles[Math.floor(Math.random() * penStyles.length)];
        
        // Выбираем случайный цвет из палитры инструмента
        const randomColor = randomStyle.colors[Math.floor(Math.random() * randomStyle.colors.length)];
        
        // Применяем настройки
        signature.updateOptions(randomStyle.settings);
        
        // Применяем цвет к канвасу
        signature.currentColor = randomColor;
        signature.ctx.fillStyle = randomColor;
        signature.ctx.strokeStyle = randomColor;
        
        // Сохраняем информацию о стиле для отображения
        signature.currentPenStyle = randomStyle;
        
        console.log(`🎲 ${randomStyle.emoji} ${randomStyle.name}:`, 
                   randomStyle.description, `Цвет: ${randomColor}`, randomStyle.settings);
    }
    
    randomBetween(min, max) {
        return Math.random() * (max - min) + min;
    }
    

    
    saveSignature(type) {
        const signature = this.signatures.get(type);
        if (!signature || signature.isEmpty()) {
            return; // Пустая подпись, не сохраняем
        }
        
        // Создаем файл из подписи
        signature.getBlob((blob) => {
            const file = new File([blob], `signature-${type}.png`, { type: 'image/png' });
            this.signatureFiles.set(type, file);
            
            // Обновляем скрытые поля формы для совместимости
            const dataURL = signature.getDataURL();
            this.updateFormFields(type, dataURL);
            
            // Показываем визуальное подтверждение
            this.showSignaturePreview(type, dataURL);
            
            console.log(`✅ Подпись "${type}" сохранена как файл ${file.name}`);
        });
    }
    
    updateFormFields(type, dataURL) {
        // Обновляем скрытые поля для отправки формы
        const signatureField = document.getElementById(`signature-${type}-data`);
        if (signatureField) {
            signatureField.value = dataURL;
        }
        
        const typeField = document.getElementById(`signature-${type}-type`);
        if (typeField) {
            typeField.value = 'drawn';
        }
    }
    
        showSignaturePreview(type, dataURL) {
        // Находим canvas для данного типа подписи
        const canvas = document.querySelector(`canvas[data-signature-type="${type}"]`);
        if (!canvas) return;
        
        // Добавляем зеленую рамку к canvas
        canvas.style.border = '3px solid #28a745';
        canvas.style.borderRadius = '8px';
        canvas.style.boxShadow = '0 0 10px rgba(40, 167, 69, 0.3)';
        
        console.log(`✅ Подпись "${type}" сохранена и отмечена зеленой рамкой`);
    }
     
     removeSignaturePreview(type) {
         // Находим canvas для данного типа подписи
         const canvas = document.querySelector(`canvas[data-signature-type="${type}"]`);
         if (!canvas) return;
         
         // Убираем зеленую рамку, возвращаем обычную
         canvas.style.border = '2px solid #ddd';
         canvas.style.borderRadius = '5px';
         canvas.style.boxShadow = 'none';
         
         console.log(`🗑️ Зеленая рамка убрана с подписи "${type}"`);
     }

    
    getSignature(type) {
        return this.signatures.get(type);
    }
    
    getSignatureFile(type) {
        return this.signatureFiles.get(type);
    }
    
    // Метод для принудительной реинициализации
    reinitialize() {
        console.log('🔄 Реинициализация системы подписей...');
        this.signatures.clear();
        this.signatureFiles.clear();
        this.init();
        console.log('✅ Реинициализация завершена. Найдено подписей:', this.signatures.size);
        
        // Дополнительная диагностика для пластика
        if (this.signatures.has('plastic')) {
            console.log('✅ Подпись пластика успешно инициализирована');
        } else {
            console.log('⚠️ Подпись пластика НЕ найдена. Проверяем наличие canvas...');
            const canvas = document.querySelector('canvas[data-signature-type="plastic"]');
            if (canvas) {
                console.log('🎯 Canvas для пластика найден:', canvas.id);
            } else {
                console.log('❌ Canvas для пластика НЕ найден в DOM');
            }
        }
    }
    
    // Получение подписи для конкретного типа (для form-submit-hybrid.js)
    getPlasticSignature() {
        return this.getSignatureFile('plastic');
    }
    
    // Проверка существования подписи (для совместимости)
    hasSignature(type) {
        return this.signatures.has(type);
    }
    
    // Очистка конкретной подписи (для совместимости)
    clearSignature(type) {
        const signature = this.signatures.get(type);
        if (signature) {
            signature.clearAll();
            this.removeSignaturePreview(type);
            console.log(`🗑️ Подпись "${type}" очищена`);
        }
    }
    
    // Подтверждение подписи (для form-submit-hybrid.js)
    async confirmSignature(type) {
        return this.saveSignature(type);
    }
    
    // Получение всех файлов подписей (для form-submit-hybrid.js)
    getAllSignatureFiles() {
        const files = [];
        for (const [type, file] of this.signatureFiles) {
            files.push({ type, file });
        }
        return files;
    }
}

// Глобальная доступность для существующей системы
window.SignatureCanvas = SignatureCanvas;
window.PerfectSignatureCanvas = PerfectSignatureCanvas;
window.PerfectSignatureManager = PerfectSignatureManager;

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    // Заменяем старый менеджер на Perfect-Freehand версию
    window.signatureManager = new PerfectSignatureManager();
    console.log('✨ Perfect-Freehand система подписей готова к работе');
}); 