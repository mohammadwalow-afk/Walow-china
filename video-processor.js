class VideoProcessor {
    constructor() {
        this.videoElement = null;
        this.canvas = null;
        this.ctx = null;
        this.mediaRecorder = null;
        this.recordedChunks = [];
    }

    init(videoElement, canvas) {
        this.videoElement = videoElement;
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.resizeCanvas();
    }

    resizeCanvas() {
        this.canvas.width = this.videoElement.videoWidth || 1280;
        this.canvas.height = this.videoElement.videoHeight || 720;
    }

    async extractFrames(callback, interval = 1000) {
        const duration = this.videoElement.duration;
        const frames = [];
        
        for (let time = 0; time < duration; time += interval / 1000) {
            this.videoElement.currentTime = time;
            await this.waitForUpdate();
            
            this.ctx.drawImage(this.videoElement, 0, 0, this.canvas.width, this.canvas.height);
            const frame = this.canvas.toDataURL('image/png');
            frames.push({ time, frame });
            
            if (callback) callback(time, duration);
        }
        
        return frames;
    }

    waitForUpdate() {
        return new Promise(resolve => {
            this.videoElement.onseeked = resolve;
        });
    }

    async startRecording() {
        this.recordedChunks = [];
        
        const stream = this.canvas.captureStream(30); // 30 FPS
        
        // إضافة الصوت من الفيديو
        if (this.videoElement.captureStream) {
            const videoStream = this.videoElement.captureStream();
            const audioTracks = videoStream.getAudioTracks();
            audioTracks.forEach(track => stream.addTrack(track));
        }

        const options = { mimeType: 'video/webm;codecs=vp9' };
        this.mediaRecorder = new MediaRecorder(stream, options);

        this.mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                this.recordedChunks.push(event.data);
            }
        };

        this.mediaRecorder.start(1000); // جمع البيانات كل ثانية
        logActivity('🎬 بدء تسجيل الفيديو', 'success');
    }

    stopRecording() {
        return new Promise((resolve) => {
            this.mediaRecorder.onstop = () => {
                const blob = new Blob(this.recordedChunks, { type: 'video/webm' });
                resolve(blob);
            };
            this.mediaRecorder.stop();
            logActivity('⏹️ تم إيقاف التسجيل', 'info');
        });
    }

    async exportVideo(format = 'webm', quality = 'high') {
        const blob = await this.stopRecording();
        
        const qualityMap = {
            high: 8000000,
            medium: 4000000,
            low: 2000000
        };

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `translated-video-${Date.now()}.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        
        logActivity('💾 تم تصدير الفيديو', 'success');
    }

    drawSubtitle(text, position = 'bottom') {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        const fontSize = Math.floor(this.canvas.width / 30);
        this.ctx.font = `bold ${fontSize}px Arial`;
        this.ctx.textAlign = 'center';
        this.ctx.direction = 'rtl';
        
        const metrics = this.ctx.measureText(text);
        const textWidth = metrics.width;
        const padding = 20;
        
        let x = this.canvas.width / 2;
        let y = position === 'bottom' ? this.canvas.height - 80 : 80;
        
        // خلفية شبه شفافة
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        this.ctx.fillRect(
            x - textWidth / 2 - padding,
            y - fontSize - padding / 2,
            textWidth + padding * 2,
            fontSize + padding
        );
        
        // النص
        this.ctx.fillStyle = '#00ff88';
        this.ctx.fillText(text, x, y);
    }

    clearSubtitle() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
}

const videoProcessor = new VideoProcessor();
