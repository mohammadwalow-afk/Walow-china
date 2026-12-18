class SubtitleRenderer {
    constructor() {
        this.subtitles = [];
        this.currentIndex = -1;
    }

    addSubtitle(startTime, endTime, originalText, translatedText, speaker) {
        this.subtitles.push({
            id: Date.now() + Math.random(),
            startTime,
            endTime,
            originalText,
            translatedText,
            speaker
        });
        
        this.subtitles.sort((a, b) => a.startTime - b.startTime);
        this.renderList();
    }

    updateSubtitle(id, translatedText) {
        const subtitle = this.subtitles.find(s => s.id === id);
        if (subtitle) {
            subtitle.translatedText = translatedText;
            this.renderList();
        }
    }

    removeSubtitle(id) {
        this.subtitles = this.subtitles.filter(s => s.id !== id);
        this.renderList();
    }

    clear() {
        this.subtitles = [];
        this.currentIndex = -1;
        this.renderList();
    }

    getCurrentSubtitle(currentTime) {
        return this.subtitles.find(s => 
            currentTime >= s.startTime && currentTime <= s.endTime
        );
    }

    renderList() {
        const list = document.getElementById('subtitleList');
        if (!list) return;

        if (this.subtitles.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:#888;">لا توجد ترجمة بعد</p>';
            return;
        }

        list.innerHTML = this.subtitles.map(sub => `
            <div class="subtitle-item" data-id="${sub.id}">
                <div class="time-range">
                    ⏱️ ${this.formatTime(sub.startTime)} → ${this.formatTime(sub.endTime)}
                </div>
                <div class="original-text">🗣️ ${sub.originalText}</div>
                <div class="translated-text">🎯 ${sub.translatedText}</div>
                <div class="speaker-info">👤 ${sub.speaker}</div>
                <textarea 
                    onchange="subtitleRenderer.updateSubtitle(${sub.id}, this.value)"
                    placeholder="عدّل الترجمة هنا..."
                >${sub.translatedText}</textarea>
                <button 
                    onclick="subtitleRenderer.removeSubtitle(${sub.id})" 
                    class="btn-small btn-danger"
                    style="margin-top: 8px;"
                >
                    🗑️ حذف
                </button>
            </div>
        `).join('');
    }

    formatTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
    }

    exportSRT() {
        const srt = this.subtitles.map((sub, index) => {
            return `${index + 1}
${this.formatTime(sub.startTime)} --> ${this.formatTime(sub.endTime)}
${sub.translatedText}
`;
        }).join('\n');

        const blob = new Blob([srt], { type: 'text/srt' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `subtitles-${Date.now()}.srt`;
        a.click();
        URL.revokeObjectURL(url);
        
        logActivity('💾 تم تصدير ملف SRT', 'success');
    }

    importSRT(content) {
        const blocks = content.trim().split(/\n\n+/);
        
        blocks.forEach(block => {
            const lines = block.split('\n');
            if (lines.length < 3) return;

            const timeMatch = lines[1].match(/(\d{2}:\d{2}:\d{2}[,\.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,\.]\d{3})/);
            if (!timeMatch) return;

            const startTime = this.parseSRTTime(timeMatch[1]);
            const endTime = this.parseSRTTime(timeMatch[2]);
            const text = lines.slice(2).join(' ');

            this.addSubtitle(startTime, endTime, text, text, 'imported');
        });

        logActivity(`📥 تم استيراد ${blocks.length} مقطع ترجمة`, 'success');
    }

    parseSRTTime(timeStr) {
        const parts = timeStr.replace(',', '.').split(':');
        return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
    }
}

const subtitleRenderer = new SubtitleRenderer();
