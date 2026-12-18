class AdvancedMemory {
    constructor() {
        this.dbName = 'SmartVideoMemory';
        this.dbVersion = 1;
        this.storeName = 'translations';
        this.db = null;
        this.stats = {
            totalPhrases: 0,
            cacheHits: 0,
            savedTime: 0
        };
        this.initDB();
    }

    async initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                this.loadStats();
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    const store = db.createObjectStore(this.storeName, { keyPath: 'key' });
                    store.createIndex('lang', 'lang', { unique: false });
                    store.createIndex('timestamp', 'timestamp', { unique: false });
                    store.createIndex('usageCount', 'usageCount', { unique: false });
                }
            };
        });
    }

    createKey(text, lang) {
        return `${lang}::${this.normalizeText(text)}`;
    }

    normalizeText(text) {
        return text.trim().toLowerCase().replace(/\s+/g, ' ');
    }

    async add(original, translated, lang, speaker = 'unknown') {
        const mode = document.getElementById('memoryMode')?.value || 'always';
        if (mode === 'never') return;

        const key = this.createKey(original, lang);
        const existing = await this.get(original, lang, false);
        
        if (mode === 'smart' && existing) return;

        const entry = {
            key,
            original,
            translated,
            lang,
            speaker,
            timestamp: Date.now(),
            usageCount: existing ? existing.usageCount + 1 : 1
        };

        const transaction = this.db.transaction([this.storeName], 'readwrite');
        const store = transaction.objectStore(this.storeName);
        await this.promisifyRequest(store.put(entry));

        this.stats.totalPhrases++;
        this.updateStats();
        logActivity(`💾 تم حفظ: "${original.substring(0, 40)}..."`, 'success');
    }

    async get(text, lang, updateUsage = true) {
        const key = this.createKey(text, lang);
        const transaction = this.db.transaction([this.storeName], 'readonly');
        const store = transaction.objectStore(this.storeName);
        const request = store.get(key);
        
        const result = await this.promisifyRequest(request);
        
        if (result && updateUsage) {
            result.usageCount++;
            result.lastUsed = Date.now();
            const updateTx = this.db.transaction([this.storeName], 'readwrite');
            const updateStore = updateTx.objectStore(this.storeName);
            await this.promisifyRequest(updateStore.put(result));
            
            this.stats.cacheHits++;
            this.stats.savedTime += 2; // محاكاة: كل استخدام يوفر 2 ثانية
            this.updateStats();
        }

        return result;
    }

    async getAll() {
        const transaction = this.db.transaction([this.storeName], 'readonly');
        const store = transaction.objectStore(this.storeName);
        const request = store.getAll();
        return await this.promisifyRequest(request);
    }

    async clear() {
        const transaction = this.db.transaction([this.storeName], 'readwrite');
        const store = transaction.objectStore(this.storeName);
        await this.promisifyRequest(store.clear());
        
        this.stats = { totalPhrases: 0, cacheHits: 0, savedTime: 0 };
        this.updateStats();
        logActivity('🗑️ تم مسح الذاكرة', 'warning');
    }

    async export() {
        const all = await this.getAll();
        const data = {
            version: '1.0',
            exportDate: new Date().toISOString(),
            stats: this.stats,
            translations: all
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `memory-export-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        
        logActivity('💾 تم تصدير الذاكرة', 'success');
    }

    async import(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            
            for (const entry of data.translations) {
                await this.promisifyRequest(store.put(entry));
            }

            this.stats = data.stats || this.stats;
            this.updateStats();
            logActivity(`📥 تم استيراد ${data.translations.length} جملة`, 'success');
        } catch (error) {
            logActivity('❌ خطأ في استيراد الذاكرة', 'error');
        }
    }

    async loadStats() {
        const all = await this.getAll();
        this.stats.totalPhrases = all.length;
        this.stats.cacheHits = all.reduce((sum, item) => sum + (item.usageCount - 1), 0);
        this.stats.savedTime = this.stats.cacheHits * 2;
        this.updateStats();
    }

    updateStats() {
        const totalEl = document.getElementById('totalPhrases');
        const hitsEl = document.getElementById('cacheHits');
        const savedEl = document.getElementById('savedTime');
        const countEl = document.getElementById('memoryCount');

        if (totalEl) totalEl.textContent = this.stats.totalPhrases;
        if (hitsEl) hitsEl.textContent = this.stats.cacheHits;
        if (savedEl) savedEl.textContent = this.stats.savedTime;
        if (countEl) countEl.textContent = this.stats.totalPhrases;
    }

    promisifyRequest(request) {
        return new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
}

const memory = new AdvancedMemory();
