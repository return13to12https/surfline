/**
 * Система сбора подписи через Canvas с отправкой файлов
 * Поддерживает мышь и тач-события
 */
class SignatureCanvas {
    constructor(canvasId, options = {}) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) {
            throw new Error(`Canvas с ID "${canvasId}" не найден`);
        }
        
        this.ctx = this.canvas.getContext('2d');
        this.isDrawing = false;
        this.lastX = 0;
        this.lastY = 0;
        this.lastTime = 0;
        
        // ПРОФЕССИОНАЛЬНАЯ КАЛЛИГРАФИЯ: Как в Adobe Illustrator
        this.options = {
            strokeStyle: '#000000',
            minWidth: 1.0,
            maxWidth: 8.0,
            lineCap: 'round',
            lineJoin: 'round',
            backgroundColor: '#ffffff',
            smoothing: true,
            // Настройки для профессиональной каллиграфии
            pressureSensitivity: 20.0,
            velocitySmoothing: 0.9,
            widthSmoothing: 0.8,
            minVelocity: 0.1,
            maxVelocity: 30.0,
            ...options
        };
        
        // Переменные для каллиграфического сглаживания
        this.points = [];
        this.smoothedPoints = [];
        this.lastVelocity = 0;
        this.lastWidth = (this.options.minWidth + this.options.maxWidth) / 2;
        this.velocityHistory = [];
        this.widthHistory = [];
        
        // Переменная для хранения оригинальной подписи
        this.originalImageData = null;
        
        this.setupCanvas();
        this.bindEvents();
        
        console.log(`✅ SignatureCanvas инициализирован для ${canvasId}`);
    }
    
    setupCanvas() {
        // ПРОФЕССИОНАЛЬНОЕ КАЧЕСТВО: Максимальное разрешение
        const rect = this.canvas.getBoundingClientRect();
        const scale = Math.max(window.devicePixelRatio * 2, 4); // Минимум 4x для профессионального качества
        
        // Сохраняем масштаб для корректного расчета координат
        this.canvasScale = scale;
        
        // Устанавливаем реальные размеры canvas
        this.canvas.width = rect.width * scale;
        this.canvas.height = rect.height * scale;
        
        // Масштабируем контекст
        this.ctx.scale(scale, scale);
        
        // НАСТРОЕНО: Высококачественные настройки для каллиграфического стиля
        this.ctx.strokeStyle = this.options.strokeStyle;
        this.ctx.fillStyle = this.options.strokeStyle;
        this.ctx.lineWidth = this.options.lineWidth;
        this.ctx.lineCap = this.options.lineCap;
        this.ctx.lineJoin = 'round';
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.globalCompositeOperation = 'source-over';
        
        // Дополнительные настройки для каллиграфического стиля
        this.ctx.shadowColor = 'transparent';
        this.ctx.shadowBlur = 0;
        
        // Добавляем белый фон для лучшего контраста
        this.ctx.save();
        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillRect(0, 0, rect.width, rect.height);
                 this.ctx.restore();
         this.ctx.globalCompositeOperation = 'source-over';
        
        // Включаем сглаживание
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        // Заливаем фон
        this.clear();
    }
    
    bindEvents() {
        // Мышь события
        this.canvas.addEventListener('mousedown', (e) => this.startDrawing(e));
        this.canvas.addEventListener('mousemove', (e) => this.draw(e));
        this.canvas.addEventListener('mouseup', () => this.stopDrawing());
        this.canvas.addEventListener('mouseout', () => this.stopDrawing());
        
        // Тач события
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.startDrawing(e.touches[0]);
        });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            this.draw(e.touches[0]);
        });
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            this.stopDrawing();
        });
        
        // Предотвращаем контекстное меню
        this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    
    getCoordinates(event) {
        const rect = this.canvas.getBoundingClientRect();
        
        // Простые координаты без сложного масштабирования
        // Контекст уже масштабирован в setupCanvas, поэтому используем визуальные координаты
        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
        };
    }
    
    startDrawing(event) {
        this.isDrawing = true;
        const coords = this.getCoordinates(event);
        this.lastX = coords.x;
        this.lastY = coords.y;
        
        // Сбрасываем все данные для нового каллиграфического штриха
        this.points = [];
        this.smoothedPoints = [];
        this.lastVelocity = 0;
        this.lastWidth = (this.options.minWidth + this.options.maxWidth) / 2;
        this.velocityHistory = [];
        this.widthHistory = [];
        
        // Добавляем первую точку
        this.points.push({
            x: coords.x,
            y: coords.y,
            time: Date.now()
        });
        
        // Рисуем профессиональную начальную точку
        this.ctx.save();
        this.ctx.fillStyle = this.options.strokeStyle;
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.beginPath();
        this.ctx.arc(coords.x, coords.y, (this.options.minWidth + this.options.maxWidth) / 4, 0, 2 * Math.PI);
        this.ctx.fill();
        this.ctx.restore();
    }
    
    draw(event) {
        if (!this.isDrawing) return;
        
        const coords = this.getCoordinates(event);
        const currentTime = Date.now();
        
        // Добавляем точку в буфер
        const point = {
            x: coords.x,
            y: coords.y,
            time: currentTime
        };
        
        this.points.push(point);
        
        // Ограничиваем буфер
        if (this.points.length > 10) {
            this.points.shift();
        }
        
        // Рисуем только если есть достаточно точек
        if (this.points.length >= 3) {
            this.drawProfessionalStroke();
        }
        
        this.lastX = coords.x;
        this.lastY = coords.y;
        this.lastTime = currentTime;
    }
    
    filterJitter(coords, time) {
        // Продвинутая фильтрация дрожания руки
        if (this.points.length === 0) {
            return { x: coords.x, y: coords.y, time: time };
        }
        
        const lastPoint = this.points[this.points.length - 1];
        const dampening = this.options.dampening;
        
        // Вычисляем расстояние для адаптивной фильтрации
        const distance = Math.sqrt(
            Math.pow(coords.x - lastPoint.x, 2) + 
            Math.pow(coords.y - lastPoint.y, 2)
        );
        
        // Адаптивное сглаживание: больше фильтрации для мелких движений
        const adaptiveDampening = distance < 3 ? dampening * 1.5 : dampening;
        
        // Применяем двойное экспоненциальное сглаживание
        const alpha = 1 - adaptiveDampening;
        const filteredX = lastPoint.x + (coords.x - lastPoint.x) * alpha;
        const filteredY = lastPoint.y + (coords.y - lastPoint.y) * alpha;
        
        // Дополнительное сглаживание для очень мелких движений
        if (distance < 1.5) {
            const microFilter = 0.3;
            return {
                x: lastPoint.x + (filteredX - lastPoint.x) * microFilter,
                y: lastPoint.y + (filteredY - lastPoint.y) * microFilter,
                time: time
            };
        }
        
        return {
            x: filteredX,
            y: filteredY,
            time: time
        };
    }
    
    drawSimpleStroke() {
        if (this.points.length < 2) return;
        
        const p1 = this.points[this.points.length - 2];
        const p2 = this.points[this.points.length - 1];
        
        // Используем среднюю толщину для начальных штрихов
        const baseWidth = (this.options.minWidth + this.options.maxWidth) / 2;
        
        this.ctx.save();
        this.ctx.lineWidth = baseWidth;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        this.ctx.beginPath();
        this.ctx.moveTo(p1.x, p1.y);
        this.ctx.lineTo(p2.x, p2.y);
        this.ctx.stroke();
        
        this.ctx.restore();
        
        // Инициализируем историю
        this.lastWidth = baseWidth;
        this.widthHistory.push(baseWidth);
    }
    
    drawCalligraphicStroke() {
        const points = this.points;
        const length = points.length;
        
        if (length < 4) return;
        
        // Берем последние четыре точки для кубической кривой Безье
        const p0 = points[length - 4];
        const p1 = points[length - 3];
        const p2 = points[length - 2];
        const p3 = points[length - 1];
        
        // Вычисляем скорость с усредненением для стабильности
        const velocity = this.calculateSmoothedVelocity([p1, p2, p3]);
        
        // Добавляем скорость в историю с весовыми коэффициентами
        this.velocityHistory.push(velocity);
        if (this.velocityHistory.length > 4) {
            this.velocityHistory.shift();
        }
        
        // Взвешенное усреднение скорости (больший вес последним значениям)
        let weightedSum = 0;
        let totalWeight = 0;
        for (let i = 0; i < this.velocityHistory.length; i++) {
            const weight = Math.pow(2, i); // Экспоненциальные веса
            weightedSum += this.velocityHistory[i] * weight;
            totalWeight += weight;
        }
        const avgVelocity = totalWeight > 0 ? weightedSum / totalWeight : 0;
        
        // Вычисляем толщину с каллиграфическими принципами
        const width = this.calculateCalligraphicWidth(avgVelocity);
        
        // Добавляем толщину в историю для сглаживания
        this.widthHistory.push(width);
        if (this.widthHistory.length > 3) {
            this.widthHistory.shift();
        }
        
        // Сглаживаем толщину
        const smoothedWidth = this.widthHistory.reduce((sum, w) => sum + w, 0) / this.widthHistory.length;
        
        // Рисуем кубическую кривую с переменной толщиной
        this.drawCubicBezierStroke(p0, p1, p2, p3, smoothedWidth);
        
        // Оптимизируем массив точек
        if (points.length > 6) {
            this.points = points.slice(-3);
        }
    }
    
    calculateSmoothedVelocity(points) {
        if (points.length < 2) return 0;
        
        let totalDistance = 0;
        let totalTime = 0;
        
        for (let i = 1; i < points.length; i++) {
            const p1 = points[i - 1];
            const p2 = points[i];
            
            const distance = Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
            const timeDelta = Math.max(p2.time - p1.time, 1);
            
            totalDistance += distance;
            totalTime += timeDelta;
        }
        
        return totalTime > 0 ? totalDistance / totalTime : 0;
    }
    
    // ПРОФЕССИОНАЛЬНЫЙ МЕТОД: Рисование как в графических редакторах
    drawProfessionalStroke() {
        const points = this.points;
        const len = points.length;
        
        if (len < 3) return;
        
        // Берем последние 3 точки для сглаживания
        const p0 = points[len - 3];
        const p1 = points[len - 2];
        const p2 = points[len - 1];
        
        // Вычисляем скорость
        const velocity = this.calculateVelocity(p0, p1, p2);
        
        // Вычисляем толщину с профессиональным сглаживанием
        const targetWidth = this.calculateProfessionalWidth(velocity);
        
        // Сглаживаем толщину
        if (this.lastWidth === undefined) {
            this.lastWidth = targetWidth;
        } else {
            const smoothing = this.options.widthSmoothing;
            this.lastWidth = this.lastWidth * (1 - smoothing) + targetWidth * smoothing;
        }
        
        // Рисуем профессиональную кривую Безье с анти-алиасингом
        this.drawSmoothCurve(p0, p1, p2, this.lastWidth);
    }
    
    calculateVelocity(p0, p1, p2) {
        const dx1 = p1.x - p0.x;
        const dy1 = p1.y - p0.y;
        const dt1 = p1.time - p0.time;
        
        const dx2 = p2.x - p1.x;
        const dy2 = p2.y - p1.y;
        const dt2 = p2.time - p1.time;
        
        const distance1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
        const distance2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
        
        const velocity1 = dt1 > 0 ? distance1 / dt1 : 0;
        const velocity2 = dt2 > 0 ? distance2 / dt2 : 0;
        
        // Сглаживаем скорость
        const smoothing = this.options.velocitySmoothing;
        return velocity1 * (1 - smoothing) + velocity2 * smoothing;
    }
    
    calculateProfessionalWidth(velocity) {
        const minWidth = this.options.minWidth;
        const maxWidth = this.options.maxWidth;
        const minVel = this.options.minVelocity;
        const maxVel = this.options.maxVelocity;
        
        // Нормализуем скорость
        const normalizedVel = Math.max(0, Math.min(1, (velocity - minVel) / (maxVel - minVel)));
        
        // Применяем нелинейную функцию для естественного перехода
        const factor = 1 - Math.pow(normalizedVel, 0.8);
        
        return minWidth + (maxWidth - minWidth) * factor;
    }
    
    // ПРОФЕССИОНАЛЬНЫЙ МЕТОД: Высококачественная кривая с переменной толщиной
    drawSmoothCurve(p0, p1, p2, width) {
        this.ctx.save();
        
        // Вычисляем контрольные точки для сглаженной кривой
        const cp1x = p0.x + (p1.x - p0.x) * 0.5;
        const cp1y = p0.y + (p1.y - p0.y) * 0.5;
        const cp2x = p1.x + (p2.x - p1.x) * 0.5;
        const cp2y = p1.y + (p2.y - p1.y) * 0.5;
        
        // Высококачественные настройки
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
        this.ctx.strokeStyle = this.options.strokeStyle;
        this.ctx.lineWidth = width;
        
        // Включаем максимальное сглаживание
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        // Рисуем плавную кривую Безье
        this.ctx.beginPath();
        this.ctx.moveTo(p0.x, p0.y);
        this.ctx.quadraticCurveTo(cp1x, cp1y, p1.x, p1.y);
        this.ctx.stroke();
        
        // Дополнительное сглаживание для очень толстых линий
        if (width > 4) {
            this.ctx.save();
            this.ctx.globalAlpha = 0.3;
            this.ctx.lineWidth = width * 0.8;
            this.ctx.beginPath();
            this.ctx.moveTo(p0.x, p0.y);
            this.ctx.quadraticCurveTo(cp1x, cp1y, p1.x, p1.y);
            this.ctx.stroke();
            this.ctx.restore();
        }
        
        this.ctx.restore();
    }
    
    // Вспомогательная функция для кубической кривой Безье
    cubicBezier(t, p0, p1, p2, p3) {
        const omt = 1 - t;
        return omt * omt * omt * p0 + 3 * omt * omt * t * p1 + 3 * omt * t * t * p2 + t * t * t * p3;
    }
    
    drawCubicBezierStroke(p0, p1, p2, p3, width) {
        // НОВЫЙ МЕТОД: Рисование пером с переменной толщиной
        
        const steps = 20; // Количество сегментов для плавности
        this.ctx.save();
        
        // Создаем путь из множества окружностей разного размера
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            
            // Вычисляем точку на кривой Безье
            const x = this.cubicBezier(t, p1.x, p1.x + (p2.x - p0.x) * 0.3, p2.x - (p3.x - p1.x) * 0.3, p2.x);
            const y = this.cubicBezier(t, p1.y, p1.y + (p2.y - p0.y) * 0.3, p2.y - (p3.y - p1.y) * 0.3, p2.y);
            
            // Вычисляем толщину для этой точки (интерполяция)
            const currentWidth = width * (0.8 + 0.4 * Math.sin(t * Math.PI)); // Вариация толщины
            
            // Рисуем круг в каждой точке
            this.ctx.beginPath();
            this.ctx.arc(x, y, currentWidth / 2, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        this.ctx.restore();
    }
    

    
    stopDrawing() {
        if (this.isDrawing) {
            this.isDrawing = false;
            
            // Завершаем каллиграфический штрих элегантной точкой
            if (this.points.length >= 1) {
                const lastPoint = this.points[this.points.length - 1];
                const finalWidth = this.widthHistory.length > 0 ? 
                    this.widthHistory[this.widthHistory.length - 1] : this.options.minWidth;
                
                // Рисуем финальную точку с градиентным эффектом
                this.ctx.save();
                this.ctx.fillStyle = this.options.strokeStyle;
                this.ctx.globalCompositeOperation = 'source-over';
                
                this.ctx.beginPath();
                this.ctx.arc(lastPoint.x, lastPoint.y, Math.max(finalWidth / 3, 0.5), 0, 2 * Math.PI);
                this.ctx.fill();
                
                this.ctx.restore();
            }
            
            // Очищаем все каллиграфические данные
            this.points = [];
            this.smoothedPoints = [];
            this.velocityHistory = [];
            this.widthHistory = [];
            this.lastVelocity = 0;
        }
    }
    
    clear() {
        // Очищаем canvas с высоким качеством
        this.ctx.save();
        this.ctx.fillStyle = this.options.backgroundColor;
        this.ctx.fillRect(0, 0, this.canvas.width / window.devicePixelRatio, this.canvas.height / window.devicePixelRatio);
        this.ctx.restore();
        
        // Восстанавливаем каллиграфические настройки
        this.ctx.strokeStyle = this.options.strokeStyle;
        this.ctx.fillStyle = this.options.strokeStyle;
        this.ctx.lineWidth = this.options.lineWidth;
        this.ctx.lineCap = this.options.lineCap;
        this.ctx.lineJoin = this.options.lineJoin;
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        // Сбрасываем все каллиграфические переменные
        this.points = [];
        this.smoothedPoints = [];
        this.velocityHistory = [];
        this.widthHistory = [];
        this.lastVelocity = 0;
        this.lastWidth = (this.options.minWidth + this.options.maxWidth) / 2;
        
        // Очищаем сохраненные данные превью
        this.originalImageData = null;
    }
    
    isEmpty() {
        // Создаем пустой canvas для сравнения
        const blankCanvas = document.createElement('canvas');
        blankCanvas.width = this.canvas.width;
        blankCanvas.height = this.canvas.height;
        const blankCtx = blankCanvas.getContext('2d');
        blankCtx.fillStyle = this.options.backgroundColor;
        blankCtx.fillRect(0, 0, blankCanvas.width, blankCanvas.height);
        
        return this.canvas.toDataURL() === blankCanvas.toDataURL();
    }
    
    async getBlob(format = 'image/png', quality = 1.0) {
        return new Promise((resolve) => {
            // УЛУЧШЕНО: Максимальное качество для PNG
            if (format === 'image/png') {
                this.canvas.toBlob(resolve, format, 1.0);
            } else {
                this.canvas.toBlob(resolve, format, quality);
            }
        });
    }
    
    async getFile(filename = 'signature.png', format = 'image/png', quality = 1.0) {
        // Если есть оригинальные данные, используем их
        if (this.originalImageData) {
            const blob = await this.getBlobFromImageData(this.originalImageData, format, quality);
            return new File([blob], filename, { type: format });
        }
        
        // Иначе используем текущее содержимое canvas
        const blob = await this.getBlob(format, quality);
        return new File([blob], filename, { type: format });
    }
    
    async getBlobFromImageData(imageData, format = 'image/png', quality = 1.0) {
        return new Promise((resolve) => {
            // Создаем временный canvas для конвертации ImageData в Blob
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = imageData.width;
            tempCanvas.height = imageData.height;
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.putImageData(imageData, 0, 0);
            
            tempCanvas.toBlob(resolve, format, quality);
        });
    }
    
    getDataURL(format = 'image/png', quality = 1.0) {
        return this.canvas.toDataURL(format, quality);
    }
    
    async loadFromFile(file) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type.startsWith('image/')) {
                reject(new Error('Файл должен быть изображением'));
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    try {
                        // Очищаем canvas
                        this.clear();
                        
                        // Вычисляем размеры для сохранения пропорций
                        const canvasWidth = this.canvas.width / window.devicePixelRatio;
                        const canvasHeight = this.canvas.height / window.devicePixelRatio;
                        
                        const scale = Math.min(canvasWidth / img.width, canvasHeight / img.height);
                        const newWidth = img.width * scale;
                        const newHeight = img.height * scale;
                        const x = (canvasWidth - newWidth) / 2;
                        const y = (canvasHeight - newHeight) / 2;
                        
                        // Рисуем изображение на canvas
                        this.ctx.drawImage(img, x, y, newWidth, newHeight);
                        
                        console.log(`📁 Файл "${file.name}" загружен в подпись`);
                        resolve();
                    } catch (error) {
                        reject(error);
                    }
                };
                img.onerror = () => reject(new Error('Ошибка загрузки изображения'));
                img.src = event.target.result;
            };
            reader.onerror = () => reject(new Error('Ошибка чтения файла'));
            reader.readAsDataURL(file);
        });
    }
}

/**
 * Менеджер подписей для формы
 */
class SignatureManager {
    constructor() {
        this.signatures = new Map();
        this.initializeSignatures();
    }
    
    initializeSignatures() {
        // Ищем все canvas для подписей
        const signatureCanvases = document.querySelectorAll('[data-signature-canvas]');
        
        console.log(`🔍 Найдено ${signatureCanvases.length} canvas для подписей`);
        
        signatureCanvases.forEach(canvas => {
            const id = canvas.id;
            const type = canvas.dataset.signatureType || 'main';
            
            // Пропускаем, если подпись уже инициализирована
            if (this.signatures.has(type)) {
                console.log(`⏭️ Подпись "${type}" уже инициализирована`);
                return;
            }
            
            try {
                const signature = new SignatureCanvas(id, {
                    strokeStyle: '#000000',
                    minWidth: 0.8,
                    maxWidth: 4.0,
                    lineWidth: 2,
                    lineCap: 'round',
                    lineJoin: 'round',
                    backgroundColor: '#ffffff',
                    smoothing: true,
                    velocityFilterWeight: 0.95,
                    smoothingFactor: 0.9,
                    pressureSensitivity: 1.8,
                    dampening: 0.25,
                    dramaticEffect: 2.2
                });
                
                this.signatures.set(type, signature);
                console.log(`✅ Подпись "${type}" инициализирована`);
                
                // Привязываем кнопки управления
                this.bindControlButtons(type, signature);
                
            } catch (error) {
                console.error(`❌ Ошибка инициализации подписи "${type}":`, error);
            }
        });
    }
    
    // Метод для реинициализации подписей (для динамически добавленного контента)
    reinitialize() {
        console.log('🔄 Реинициализация подписей...');
        this.initializeSignatures();
    }
    
    bindControlButtons(type, signature) {
        // Кнопка очистки
        const clearBtn = document.querySelector(`[data-signature-clear="${type}"]`);
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                signature.clear();
                this.clearSignature(type);
                console.log(`🗑️ Подпись "${type}" очищена`);
            });
        }
        
        // Кнопка подтверждения
        const confirmBtn = document.querySelector(`[data-signature-confirm="${type}"]`);
        if (confirmBtn) {
            confirmBtn.addEventListener('click', async () => {
                await this.confirmSignature(type);
            });
        }
        
        // Кнопка загрузки файла
        const uploadBtn = document.querySelector(`[data-signature-upload="${type}"]`);
        const fileInput = document.querySelector(`[data-signature-file="${type}"]`);
        
        if (uploadBtn && fileInput) {
            uploadBtn.addEventListener('click', () => {
                fileInput.click();
            });
            
            fileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    try {
                        await signature.loadFromFile(file);
                        
                        // Автоматически создаем файл подписи (превью покажет результат)
                        await this.confirmSignature(type);
                        
                    } catch (error) {
                        console.error(`❌ Ошибка загрузки файла:`, error);
                        this.showNotification('Ошибка загрузки файла: ' + error.message, 'error');
                    }
                    
                    // Очищаем input для возможности загрузки того же файла
                    fileInput.value = '';
                }
            });
        }
    }
    
    async confirmSignature(type) {
        const signature = this.signatures.get(type);
        if (!signature) {
            console.error(`❌ Подпись "${type}" не найдена`);
            return false;
        }
        
        if (signature.isEmpty()) {
            alert('Пожалуйста, поставьте подпись!');
            return false;
        }
        
        try {
            // Получаем файл подписи
            const file = await signature.getFile(`signature_${type}.png`);
            
            console.log(`✅ Подпись "${type}" готова:`, {
                name: file.name,
                size: file.size,
                type: file.type
            });
            
            // Сохраняем файл в менеджере
            this.setSignatureFile(type, file);
            
            // УБРАНО: Больше не сохраняем base64, работаем с файлами
            console.log('💾 Подпись пластика готова к отправке как файл');
            
            // Показываем превью (он сам содержит уведомление о сохранении)
            this.showSignaturePreview(type, signature);
            
            return true;
            
        } catch (error) {
            console.error(`❌ Ошибка создания файла подписи "${type}":`, error);
            this.showNotification('Ошибка создания подписи', 'error');
            return false;
        }
    }
    
    setSignatureFile(type, file) {
        // Сохраняем файл для отправки
        if (!this.signatureFiles) {
            this.signatureFiles = new Map();
        }
        this.signatureFiles.set(type, file);
    }
    
    getSignatureFile(type) {
        return this.signatureFiles ? this.signatureFiles.get(type) : null;
    }
    
    getAllSignatureFiles() {
        return this.signatureFiles ? Array.from(this.signatureFiles.values()) : [];
    }
    
    hasSignature(type) {
        const signature = this.signatures.get(type);
        return signature && !signature.isEmpty();
    }
    
    clearSignature(type) {
        const signature = this.signatures.get(type);
        if (signature) {
            // Очищаем оригинальные данные
            signature.originalImageData = null;
            
            // Очищаем canvas
            signature.clear();
            
            // Удаляем сохраненный файл
            if (this.signatureFiles) {
                this.signatureFiles.delete(type);
            }
            
            // Возвращаем обычную рамку canvas
            const canvas = signature.canvas;
            if (canvas) {
                canvas.style.border = '2px solid #ddd';
                canvas.style.boxShadow = 'none';
            }
        }
    }
    
    showSignaturePreview(type, signature) {
        // Меняем рамку canvas на зеленую
        const canvas = signature.canvas;
        if (canvas) {
            canvas.style.border = '3px solid #28a745';
            canvas.style.boxShadow = '0 0 15px rgba(40, 167, 69, 0.4)';
            canvas.style.borderRadius = '8px';
            canvas.style.transition = 'all 0.3s ease';
        }
        
        // Показываем превью прямо в canvas
        this.showPreviewInCanvas(signature);
        
        // Показываем уведомление рядом с canvas
        // УБРАНО: Всплывающие уведомления (достаточно зеленой рамки)
    }
    
    showPreviewInCanvas(signature) {
        const canvas = signature.canvas;
        const ctx = signature.ctx;
        
        // Сохраняем оригинальную подпись если еще не сохранена
        if (!signature.originalImageData) {
            signature.originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        }
        
        // Очищаем canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Заливаем полупрозрачный зеленый фон
        ctx.fillStyle = 'rgba(40, 167, 69, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Создаем изображение из оригинального содержимого
        const img = new Image();
        img.onload = () => {
            // Вычисляем размеры для центрированного превью (слегка уменьшенного)
            const scale = 0.8; // Уменьшаем на 20%
            const previewWidth = img.width * scale;
            const previewHeight = img.height * scale;
            const x = (canvas.width - previewWidth) / 2;
            const y = (canvas.height - previewHeight) / 2 + 15; // Сдвигаем вниз для текста
            
            // Добавляем тень для превью
            ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
            ctx.shadowBlur = 5;
            ctx.shadowOffsetX = 2;
            ctx.shadowOffsetY = 2;
            
            // Рисуем превью по центру
            ctx.drawImage(img, x, y, previewWidth, previewHeight);
            
            // Убираем тень для текста
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            
            // Добавляем текст "Сохранено" сверху
            ctx.fillStyle = '#28a745';
            ctx.font = 'bold 18px Arial, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('✅ Подпись сохранена!', canvas.width / 2, y - 25);
            
            // Добавляем дополнительный текст снизу
            ctx.fillStyle = '#6c757d';
            ctx.font = '12px Arial, sans-serif';
            ctx.fillText('Готово к отправке', canvas.width / 2, y + previewHeight + 20);
        };
        
        // Конвертируем оригинальные данные в DataURL для изображения
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.putImageData(signature.originalImageData, 0, 0);
        img.src = tempCanvas.toDataURL();
    }
    
    showSaveNotification(type, canvas) {
        // Создаем всплывающее уведомление
        const notification = document.createElement('div');
        notification.className = 'signature-save-notification';
        notification.innerHTML = `
            <div class="notification-content">
                <div class="notification-icon">✅</div>
                <div class="notification-text">
                    <strong>Подпись сохранена!</strong>
                    <small>Готова к отправке</small>
                </div>
            </div>
        `;
        
        // Стили для уведомления
        notification.style.cssText = `
            position: absolute;
            top: -50px;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #28a745, #20c997);
            color: white;
            padding: 12px 20px;
            border-radius: 10px;
            box-shadow: 0 4px 15px rgba(40, 167, 69, 0.3);
            z-index: 1000;
            animation: slideDown 0.3s ease, fadeOut 0.3s ease 2.7s;
            font-family: Arial, sans-serif;
            min-width: 200px;
            text-align: center;
        `;
        
        // Добавляем CSS анимации если их еще нет
        if (!document.getElementById('signature-notifications-styles')) {
            const style = document.createElement('style');
            style.id = 'signature-notifications-styles';
            style.textContent = `
                @keyframes slideDown {
                    from { top: -50px; opacity: 0; }
                    to { top: 10px; opacity: 1; }
                }
                @keyframes fadeOut {
                    from { opacity: 1; }
                    to { opacity: 0; }
                }
                .notification-content {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                }
                .notification-icon {
                    font-size: 20px;
                    flex-shrink: 0;
                }
                .notification-text {
                    text-align: left;
                }
                .notification-text strong {
                    display: block;
                    font-size: 14px;
                    margin-bottom: 2px;
                }
                .notification-text small {
                    display: block;
                    font-size: 11px;
                    opacity: 0.9;
                }
                .signature-file-info {
                    background: rgba(40, 167, 69, 0.1);
                    border: 1px solid rgba(40, 167, 69, 0.3);
                    border-radius: 6px;
                    padding: 8px 12px;
                    margin-top: 10px;
                    font-size: 12px;
                    color: #28a745;
                    font-family: monospace;
                }
            `;
            document.head.appendChild(style);
        }
        
        // Позиционируем относительно canvas
        const canvasRect = canvas.getBoundingClientRect();
        const container = canvas.parentElement;
        container.style.position = 'relative';
        
        container.appendChild(notification);
        
        // Удаляем уведомление через 3 секунды
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 3000);
    }
    
    showFileInfo(type, signature) {
        // Создаем или обновляем информацию о файле
        const canvas = signature.canvas;
        const container = canvas.parentElement;
        
        // Удаляем старую информацию если есть
        const oldInfo = container.querySelector('.signature-file-info');
        if (oldInfo) {
            oldInfo.remove();
        }
        
        // Создаем блок с информацией о файле
        signature.getFile(`signature_${type}.png`).then(file => {
            const fileInfo = document.createElement('div');
            fileInfo.className = 'signature-file-info';
            fileInfo.innerHTML = `
                <strong>📁 Файл подписи:</strong><br>
                Имя: ${file.name}<br>
                Размер: ${(file.size / 1024).toFixed(1)} КБ<br>
                Тип: ${file.type}<br>
                <small>✅ Готов к отправке на сервер</small>
            `;
            
            container.appendChild(fileInfo);
        }).catch(error => {
            console.error('Ошибка получения информации о файле:', error);
        });
    }
    
    showNotification(message, type = 'info') {
        // Простое уведомление (можно заменить на более красивое)
        const className = type === 'error' ? 'alert-danger' : 
                         type === 'success' ? 'alert-success' : 'alert-info';
        
        // Создаем временное уведомление
        const notification = document.createElement('div');
        notification.className = `alert ${className} signature-notification`;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            min-width: 300px;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        // Автоматически убираем через 3 секунды
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', () => {
    window.signatureManager = new SignatureManager();
    console.log('✅ SignatureManager инициализирован');
    
    // Дополнительная инициализация через 1 секунду для динамически добавляемых элементов
    setTimeout(() => {
        console.log('🔄 Повторная инициализация SignatureManager через 1 секунду');
        window.signatureManager.initializeSignatures();
    }, 1000);
});

// Стили для анимации уведомлений
if (!document.querySelector('#signature-notifications-styles')) {
    const style = document.createElement('style');
    style.id = 'signature-notifications-styles';
    style.textContent = `
        @keyframes slideIn {
            from { transform: translateX(100%); opacity: 0; }
            to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideOut {
            from { transform: translateX(0); opacity: 1; }
            to { transform: translateX(100%); opacity: 0; }
        }
        .signature-notification {
            border-radius: 4px;
            padding: 12px 16px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        canvas[data-signature-canvas] {
            background: #ffffff;
            border: 2px solid #ddd;
            border-radius: 5px;
            cursor: crosshair;
            touch-action: none;
            transition: border-color 0.3s ease;
        }
        canvas[data-signature-canvas]:hover {
            border-color: #007bff;
        }
        canvas[data-signature-canvas]:active {
            border-color: #0056b3;
        }
    `;
    document.head.appendChild(style);
}

// Глобальная функция для тестирования системы
window.testSignatureSystem = function() {
    console.log('=== ТЕСТ СИСТЕМЫ ПОДПИСЕЙ ===');
    
    // Проверяем SignatureManager
    if (window.signatureManager) {
        console.log('✅ SignatureManager найден');
        
        // Проверяем доступные подписи
        const signatures = window.signatureManager.signatures;
        console.log(`📝 Инициализировано подписей: ${signatures.size}`);
        
        signatures.forEach((signature, type) => {
            console.log(`  - ${type}: canvas #${signature.canvas.id}`);
        });
        
        // Проверяем кнопки
        ['main', 'plastic'].forEach(type => {
            const clearBtn = document.querySelector(`[data-signature-clear="${type}"]`);
            const confirmBtn = document.querySelector(`[data-signature-confirm="${type}"]`);
            const uploadBtn = document.querySelector(`[data-signature-upload="${type}"]`);
            const fileInput = document.querySelector(`[data-signature-file="${type}"]`);
            
            console.log(`🔘 Кнопки для "${type}":`, {
                clear: !!clearBtn,
                confirm: !!confirmBtn,
                upload: !!uploadBtn,
                fileInput: !!fileInput
            });
        });
        
    } else {
        console.log('❌ SignatureManager НЕ найден');
    }
    
    // Проверяем FormSubmitter
    if (window.formSubmitter) {
        console.log('✅ FormSubmitter найден');
    } else {
        console.log('❌ FormSubmitter НЕ найден');
    }
    
    console.log('=== КОНЕЦ ТЕСТА ===');
};

// Глобальная функция для тестирования отправки формы
window.testFormSubmission = function() {
    console.log('=== ТЕСТ ОТПРАВКИ ФОРМЫ ===');
    
    if (window.formSubmitter) {
        console.log('✅ FormSubmitter найден, имитируем отправку...');
        window.formSubmitter.handleSubmit();
    } else {
        console.log('❌ FormSubmitter НЕ найден');
    }
};

console.log('✅ signature-canvas.js загружен');
console.log('💡 Для тестирования используйте: testSignatureSystem() или testFormSubmission()'); 