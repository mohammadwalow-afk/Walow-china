// ============ المتغيرات العامة ============
let videoPlayer = document.getElementById('videoPlayer');
let subtitleCanvas = document.getElementById('subtitleCanvas');
let isProcessing = false;
let isPaused = false;
let recognition = null;
let currentSegmentIndex = 0;

// ============ التهيئة ============
window.addEventListener('load', async () => {
    logActivity('🚀 جاري تهيئة النظام...', 'info');
    
    // تهيئة معالج الصوت
    await audioProcessor.init();
    
    // تهيئة معالج الفيديو
    videoProcessor.init(videoPlayer, subtitleCanvas);
    
    // تحميل الأصوات المتاحة
    loadVoices();
    
    // عرض الذاكرة
    await memory.loadStats();
    
    logActivity('✅ النظام جاهز!', 'success');
});

// تحميل الأصوات المتاحة
function loadVoices() {
    const voices = speechSynthesis.getVoices();
    const arabicVoices = voices.filter(v => v.lang.startsWith('ar'));
    
    const maleSelect = document.getElementById('maleVoice');
    const femaleSelect = document.getElementById('femaleVoice');
    const childSelect = document.getElementById('childVoice');
    
    arabicVoices.forEach((voice, index) => {
        const option = new Option(voice.name, index);
        maleSelect.add(option.cloneNode(true));
        femaleSelect.add(option.cloneNode(true));
        childSelect.add(option.cloneNode(true));
    });
}

// ============ تبديل تبويبات الإدخال ============
function switchInputTab(tab) {
    document.querySelectorAll('.input-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.input-content').forEach(content => content.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(tab + 'Input').classList.add('active');
}

// ============ تحميل الفيديو ============
function loadFromUrl() {
    const url = document.getElementById('videoUrl').value.trim();
    if (!url) {
        alert('⚠️ الرجاء إدخال رابط الفيديو');
        return;
    }

    videoPlayer.src = url;
    videoPlayer.load();
    logActivity('📥 تم تحميل الفيديو من الرابط', 'success');
}

document.getElementById('videoFile').addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        videoPlayer.src = URL.createObjectURL(file);
        videoPlayer.load();
        logActivity(`📁 تم رفع: ${file.name}`, 'success');
    }
});

// ============ الكاميرا ============
async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: true, 
            audio: true 
        });
        videoPlayer.srcObject = stream;
        logActivity('📷 تم تشغيل الكاميرا', 'success');
    } catch (error) {
        logActivity('❌ خطأ في تشغيل الكاميرا', 'error');
    }
}

function stopCamera() {
    if (videoPlayer.srcObject) {
        videoPlayer.srcObject.getTracks().forEach(track => track.stop());
        videoPlayer.srcObject = null;
        logActivity('⏹️ تم إيقاف الكاميرا', 'info');
    }
}

// ============ المعالجة الرئيسية ============
async function startProcessing() {
    if (!videoPlayer.src && !videoPlayer.srcObject) {
        alert('⚠️ الرجاء تحميل فيديو أولاً');
        return;
    }

    isProcessing = true;
    isPaused = false;
    currentSegmentIndex = 0;
    
    updateButtonStates();
    logActivity('🚀 بدء المعالجة الذكية...', 'success');

    // بدء التسجيل إذا كان الوضع batch
    const mode = document.getElementById('dubbingMode').value;
    if (mode === 'batch') {
        await videoProcessor.startRecording();
    }

    // بدء التعرف على الكلام
    startSpeechRecognition();
    
    // تشغيل الفيديو
    videoPlayer.play();
}

function startSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        logActivity('❌ المتصفح لا يدعم التعرف على الكلام', 'error');
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    
    const lang = document.getElementById('sourceLang').value;
    recognition.lang = lang === 'auto' ? 'en-US' : lang;

    recognition.onresult = async (event) => {
        if (isPaused) return;

        const result = event.results[event.results.length - 1];
        const transcript = result[0].transcript;
        const currentTime = videoPlayer.currentTime;

        if (result.isFinal) {
            await processSegment(transcript, currentTime);
        }
    };

    recognition.onerror = (event) => {
        logActivity(`❌ خطأ في التعرف: ${event.error}`, 'error');
    };

    recognition.start();
    logActivity('🎤 بدء التعرف على الكلام...', 'info');
}

async function processSegment(text, time) {
    const lang = document.getElementById('sourceLang').value === 'auto' ? 'en' : document.getElementById('sourceLang').value;
    
    // التحقق من الذاكرة أولاً
    let translation = await memory.get(text, lang);
    
    if (translation) {
        logActivity(`⚡ استرجاع فوري: "${text.substring(0, 30)}..."`, 'info');
    } else {
        // ترجمة جديدة
        translation = await translateText(text, lang);
        await memory.add(text, translation, lang, 'detected');
    }

    // إضافة الترجمة
    subtitleRenderer.addSubtitle(
        time - 2,
        time + 3,
        text,
        translation,
        'speaker'
    );

    // عرض الترجمة على الفيديو
    videoProcessor.drawSubtitle(translation);
    
    // دبلجة صوتية إذا كان الوضع realtime
    const mode = document.getElementById('dubbingMode').value;
    if (mode === 'realtime') {
        await audioProcessor.speak(translation, 'male_adult'); // يمكن تحسينه
    }

    // مسح الترجمة بعد 3 ثواني
    setTimeout(() => {
        videoProcessor.clearSubtitle();
    }, 3000);
}

async function translateText(text, lang) {
    // محاكاة الترجمة - في الإنتاج استخدم API حقيقي
    await sleep(200);
    
    // قاموس بسيط للترجمة
    const translations = {
        'hello': 'مرحبا',
        'world': 'العالم',
        'how are you': 'كيف حالك',
        'good morning': 'صباح الخير',
        'thank you': 'شكراً لك'
    };
    
    const lowerText = text.toLowerCase();
    return translations[lowerText] || `[ترجمة] ${text}`;
}

// ============ أزرار التحكم ============
function pauseProcessing() {
    isPaused = true;
    videoPlayer.pause();
    if (recognition) recognition.stop();
    updateButtonStates();
    logActivity('⏸️ تم إيقاف المعالجة مؤقتاً', 'warning');
}

function resumeProcessing() {
    isPaused = false;
    videoPlayer.play();
    startSpeechRecognition();
    updateButtonStates();
    logActivity('▶️ متابعة المعالجة', 'success');
}

function stopProcessing() {
    isProcessing = false;
    isPaused = false;
    videoPlayer.pause();
    if (recognition) recognition.stop();
    videoProcessor.clearSubtitle();
    updateButtonStates();
    logActivity('⏹️ تم إيقاف المعالجة', 'error');
}

async function exportVideo() {
    const format = document.getElementById('exportFormat').value;
    const quality = document.getElementById('exportQuality').value;
    
    await videoProcessor.exportVideo(format, quality);
    
    // تصدير SRT إذا لزم الأمر
    const subtitleMode = document.getElementById('subtitleMode').value;
    if (subtitleMode === 'sidecar' || subtitleMode === 'both') {
        subtitleRenderer.exportSRT();
    }
}

function updateButtonStates() {
    document.getElementById('startBtn').disabled = isProcessing;
    document.getElementById('pauseBtn').disabled = !isProcessing || isPaused;
    document.getElementById('resumeBtn').disabled = !isProcessing || !isPaused;
    document.getElementById('stopBtn').disabled = !isProcessing;
    document.getElementById('exportBtn').disabled = isProcessing;
}

// ============ دوال مساعدة ============
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function logActivity(message, type = 'info') {
    const log = document.getElementById('activityLog');
    const time = new Date().toLocaleTimeString('ar-EG');
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerHTML = `<span class="timestamp">[${time}]</span><span>${message}</span>`;
    log.insertBefore(entry, log.firstChild);
    
    while (log.children.length > 100) {
        log.removeChild(log.lastChild);
    }
}

// ============ الذاكرة ============
async function clearMemory() {
    if (confirm('هل أنت متأكد من مسح كل الذاكرة؟')) {
        await memory.clear();
    }
}

async function exportMemory() {
    await memory.export();
}

async function importMemory() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = async (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = async (event) => {
            await memory.import(event.target.result);
        };
        reader.readAsText(file);
    };
    
    input.click();
}

// ============ الترجمة ============
function importSRT() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.srt,.vtt';
    
    input.onchange = (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (event) => {
            subtitleRenderer.importSRT(event.target.result);
        };
        reader.readAsText(file);
    };
    
    input.click();
}

function exportSRT() {
    subtitleRenderer.exportSRT();
}

function clearSubtitles() {
    if (confirm('هل أنت متأكد من مسح كل الترجمة؟')) {
        subtitleRenderer.clear();
    }
}

// ============ النوافذ المنبثقة ============
function showModal(content) {
    document.getElementById('modalBody').innerHTML = content;
    document.getElementById('modal').classList.add('active');
}

function closeModal() {
    document.getElementById('modal').classList.remove('active');
}

// ============ أحداث الفيديو ============
videoPlayer.addEventListener('timeupdate', () => {
    const currentTime = videoPlayer.currentTime;
    const subtitle = subtitleRenderer.getCurrentSubtitle(currentTime);
    
    if (subtitle) {
        videoProcessor.drawSubtitle(subtitle.translatedText);
        
        // تحديث معلومات المتحدث
        const speakerEl = document.getElementById('currentSpeaker');
        if (speakerEl) {
            speakerEl.querySelector('.speaker-info').textContent = 
                `المتحدث: ${subtitle.speaker}`;
        }
    } else {
        videoProcessor.clearSubtitle();
    }
});

videoPlayer.addEventListener('loadedmetadata', () => {
    videoProcessor.resizeCanvas();
    logActivity('📊 تم تحميل بيانات الفيديو', 'info');
});

// ============ التهيئة النهائية ============
logActivity('🎬 متصفح الفيديو الذكي جاهز!', 'success');
