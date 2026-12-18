class AudioProcessor {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.mediaStream = null;
    }

    async init() {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 2048;
    }

    async analyzeVoice(audioBuffer) {
        const channelData = audioBuffer.getChannelData(0);
        const sampleRate = audioBuffer.sampleRate;
        
        // تحليل التردد الأساسي (F0) لتحديد الجنس والعمر
        const f0 = this.detectPitch(channelData, sampleRate);
        const energy = this.calculateEnergy(channelData);
        
        return this.classifySpeaker(f0, energy);
    }

    detectPitch(buffer, sampleRate) {
        // خوارزمية بسيطة للكشف عن التردد الأساسي
        const SIZE = buffer.length;
        const MAX_SAMPLES = Math.floor(SIZE / 2);
        let bestOffset = -1;
        let bestCorrelation = 0;
        let foundGoodCorrelation = false;

        const correlations = new Array(MAX_SAMPLES);
        
        for (let offset = 50; offset < MAX_SAMPLES; offset++) {
            let correlation = 0;
            for (let i = 0; i < MAX_SAMPLES; i++) {
                correlation += Math.abs((buffer[i]) - (buffer[i + offset]));
            }
            correlation = 1 - (correlation / MAX_SAMPLES);
            correlations[offset] = correlation;
            
            if (correlation > 0.9 && correlation > bestCorrelation) {
                bestCorrelation = correlation;
                bestOffset = offset;
                foundGoodCorrelation = true;
            }
        }

        if (foundGoodCorrelation) {
            return sampleRate / bestOffset;
        }
        return 0;
    }

    calculateEnergy(buffer) {
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
            sum += buffer[i] * buffer[i];
        }
        return Math.sqrt(sum / buffer.length);
    }

    classifySpeaker(f0, energy) {
        // تصنيف المتحدث بناءً على التردد الأساسي
        if (f0 === 0) return { type: 'unknown', confidence: 0 };
        
        if (f0 > 300) {
            return { type: 'female_child', confidence: 0.85, icon: '👧' };
        } else if (f0 > 220) {
            return { type: 'female_adult', confidence: 0.9, icon: '👩' };
        } else if (f0 > 180) {
            return { type: 'male_child', confidence: 0.8, icon: '👦' };
        } else {
            return { type: 'male_adult', confidence: 0.9, icon: '👨' };
        }
    }

    async extractAudioFromVideo(videoElement) {
        const stream = videoElement.captureStream();
        const audioTracks = stream.getAudioTracks();
        
        if (audioTracks.length === 0) {
            throw new Error('لا يوجد صوت في الفيديو');
        }

        const audioContext = new AudioContext();
        const source = audioContext.createMediaStreamSource(stream);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);

        return destination.stream;
    }

    getSpeakerVoice(speakerType) {
        const voices = speechSynthesis.getVoices();
        const arabicVoices = voices.filter(v => v.lang.startsWith('ar'));
        
        switch (speakerType) {
            case 'male_adult':
                return arabicVoices.find(v => v.name.toLowerCase().includes('male')) || arabicVoices[0];
            case 'female_adult':
                return arabicVoices.find(v => v.name.toLowerCase().includes('female')) || arabicVoices[1] || arabicVoices[0];
            case 'male_child':
            case 'female_child':
                return arabicVoices.find(v => v.pitch > 1) || arabicVoices[0];
            default:
                return arabicVoices[0];
        }
    }

    async speak(text, speakerType) {
        return new Promise((resolve) => {
            const utterance = new SpeechSynthesisUtterance(text);
            const voice = this.getSpeakerVoice(speakerType);
            
            if (voice) {
                utterance.voice = voice;
            }

            // ضبط النغمة والسرعة حسب نوع المتحدث
            switch (speakerType) {
                case 'male_adult':
                    utterance.pitch = 0.9;
                    utterance.rate = 1.0;
                    break;
                case 'female_adult':
                    utterance.pitch = 1.2;
                    utterance.rate = 1.0;
                    break;
                case 'male_child':
                case 'female_child':
                    utterance.pitch = 1.5;
                    utterance.rate = 1.1;
                    break;
            }

            utterance.onend = resolve;
            speechSynthesis.speak(utterance);
        });
    }
}

const audioProcessor = new AudioProcessor();
