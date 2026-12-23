const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app } = require('electron');
const { execFile } = require('child_process');

class WhisperService {
    constructor(config = {}) {
        this.apiKey = config.apiKey;
        this.apiUrl = 'https://api.openai.com/v1/audio/transcriptions';
        this.mode = config.mode || 'cloud'; // 'cloud' or 'local'
        this.localPath = config.localPath;
        this.modelPath = config.modelPath;
    }

    async transcribe(audioBuffer) {
        if (this.mode === 'local') {
            return this.transcribeLocal(audioBuffer);
        } else {
            return this.transcribeCloud(audioBuffer);
        }
    }

    async transcribeCloud(audioBuffer) {
        if (!this.apiKey) {
            throw new Error('OpenAI API Key is required for Whisper Cloud.');
        }

        const formData = new FormData();
        formData.append('file', new Blob([audioBuffer], { type: 'audio/wav' }), 'audio.wav');
        formData.append('model', 'gpt-transcribe');

        const response = await fetch(this.apiUrl, {
            method: 'POST',
            headers: { Authorization: `Bearer ${this.apiKey}` },
            body: formData,
            signal: AbortSignal.timeout(60000)
        });
        if (!response.ok) throw new Error(`Whisper Cloud returned HTTP ${response.status}. Check your OpenAI key and account.`);
        return (await response.json()).text;
    }

    async transcribeLocal(audioBuffer) {
        if (!this.localPath || !fs.existsSync(this.localPath)) {
            throw new Error('Local Whisper binary not found. Please run local setup.');
        }

        const tempDir = app.getPath('temp');
        const uniqueId = crypto.randomBytes(8).toString('hex');
        const inputPath = path.join(tempDir, `echo_in_${uniqueId}.wav`);

        if (!this.modelPath || !fs.existsSync(this.modelPath)) {
            throw new Error('Local Whisper model not found. Run local Whisper setup in echo-ai config.');
        }

        fs.writeFileSync(inputPath, audioBuffer);

        return new Promise((resolve, reject) => {
            const args = ['-m', this.modelPath, '-f', inputPath, '-nt'];
            execFile(this.localPath, args, { timeout: 120000 }, (error, stdout, stderr) => {
                // Clean up temp file after exec completes
                try { if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath); } catch (e) { /* ignore cleanup errors */ }

                if (error) {
                    return reject(new Error('Local Whisper error: ' + (stderr.trim() || error.message)));
                }
                // whisper.cpp output often contains timestamps like [00:00:00.000 -> 00:00:02.000]
                const cleanOutput = stdout.replace(/\[\d{2}:\d{2}:\d{2}\.\d{3}\s+->\s+\d{2}:\d{2}:\d{2}\.\d{3}\]\s+/g, '').trim();
                resolve(cleanOutput);
            });
        });
    }
}

module.exports = WhisperService;
