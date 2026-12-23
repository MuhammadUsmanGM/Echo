const statusText = document.getElementById('status-content');
const statusLabel = document.getElementById('status-label');
const echoContainer = document.querySelector('.echo-container');
const api = window.electronAPI;
const orb = document.querySelector('.oracle-wrapper');
const orbVisual = createOrb(document.getElementById('voice-orb'), orb);
const conversation = document.querySelector('.conversation');
const form = document.getElementById('prompt-form');
const promptInput = document.getElementById('prompt');
const sendButton = document.getElementById('send');
const output = document.getElementById('output');
const openComposer = document.getElementById('open-composer');
const collapseComposer = document.getElementById('collapse-composer');
let busy = false;
let composerOpen = false;
let recording;
let utterance;
let orbPointer;
let ignorePointerClick = false;
let canPositionOrb = false;

api?.getConfig().then((config) => {
    canPositionOrb = config.canPositionOrb === true;
    echoContainer.classList.toggle('can-drag-orb', canPositionOrb);
});

function setComposerOpen(open) {
    if (open !== composerOpen) {
        composerOpen = open;
        echoContainer.classList.toggle('composer-open', open);
        void api?.setComposerOpen(open);
    }
    if (open) promptInput.focus();
    else orb.focus();
}

openComposer.addEventListener('click', () => setComposerOpen(true));
collapseComposer.addEventListener('click', () => setComposerOpen(false));
api?.onOpenComposer(() => setComposerOpen(true));
document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setComposerOpen(true);
    } else if (event.key === 'Escape' && composerOpen) {
        event.preventDefault();
        setComposerOpen(false);
    }
});

function setStatus(label, message = '') {
    const states = {
        'Starting mic…': 'working',
        'Thinking…': 'working',
        'Transcribing…': 'working',
        Listening: 'listening',
        Speaking: 'speaking',
        Error: 'error',
        'Voice error': 'error'
    };
    const state = states[label] || 'ready';
    echoContainer.dataset.status = state;
    statusLabel.textContent = state === 'ready' ? '' : label;
    statusText.textContent = message;
    statusText.hidden = !message;
    orb.title = state === 'error' ? message || 'Open the message box for details.' : '';
}

function setBusy(value) {
    busy = value;
    sendButton.disabled = busy || Boolean(recording);
    orb.setAttribute('aria-disabled', String(busy));
}

async function processInput(text, speak = false) {
    if (!text.trim() || busy || recording) return;
    stopSpeaking();
    setBusy(true);
    conversation.hidden = false;
    echoContainer.classList.add('has-response');
    output.textContent = '';
    setStatus('Thinking…');

    try {
        if (!api) throw new Error('Open Echo from the desktop app to send a message.');
        const result = await api.processInput(text);
        output.textContent = result.text ?? 'Echo returned an empty response.';
        setStatus(result.success ? 'Ready' : 'Error');
        if (speak && result.success && result.text) speakResponse(result.text);
    } catch (error) {
        setStatus('Error');
        output.textContent = error.message;
    } finally {
        setBusy(false);
    }
}

if (api) {
    api.onStreamText((chunk) => {
        if (!busy) return;
        output.textContent += chunk;
        output.scrollTop = output.scrollHeight;
    });
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = promptInput.value.trim();
    if (!text || busy || recording) return;
    promptInput.value = '';
    void processInput(text);
});

function stopSpeaking() {
    if (!utterance) return;
    utterance = null;
    window.speechSynthesis.cancel();
    if (echoContainer.dataset.status === 'speaking') setStatus('Ready');
}

function speakResponse(text) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const speech = new SpeechSynthesisUtterance(text);
    utterance = speech;
    speech.onstart = () => {
        if (utterance === speech) setStatus('Speaking');
    };
    const finish = () => {
        if (utterance !== speech) return;
        utterance = null;
        setStatus('Ready');
    };
    speech.onend = finish;
    speech.onerror = finish;
    window.speechSynthesis.speak(speech);
}

function finishRecording() {
    if (!recording) return;
    clearTimeout(recording.timeout);
    cancelAnimationFrame(recording.frame);
    recording.stream?.getTracks().forEach((track) => track.stop());
    if (recording.context) void recording.context.close();
    recording = null;
    orbVisual.setLevel(0);
    orb.setAttribute('aria-label', 'Start voice input');
    setBusy(busy);
}

function startBrowserRecognition() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) throw new Error('Browser speech recognition is unavailable. Choose a Whisper engine in echo-ai config.');
    const recognition = new Recognition();
    recording.stop = () => recognition.stop();
    recognition.lang = navigator.language || 'en-US';
    recognition.onsoundstart = () => orbVisual.setLevel(0.07);
    recognition.onsoundend = () => orbVisual.setLevel(0);
    recognition.onresult = (event) => {
        if (recording?.recognition !== recognition) return;
        const text = event.results[0][0].transcript.trim();
        finishRecording();
        void processInput(text, true);
    };
    recognition.onerror = (event) => {
        if (recording?.recognition !== recognition) return;
        finishRecording();
        setStatus('Voice error', `Speech recognition failed (${event.error}). You can type a message or try Whisper.`);
    };
    recognition.onend = () => {
        if (!recording || recording.recognition !== recognition) return;
        finishRecording();
        setStatus('Ready', 'No speech was captured.');
    };
    recording.recognition = recognition;
    recording.timeout = setTimeout(() => recognition.stop(), 30000);
    recognition.start();
}

async function encodeWav(chunks, mimeType) {
    const bytes = await new Blob(chunks, { type: mimeType }).arrayBuffer();
    const decoder = new AudioContext();
    let decoded;
    try {
        decoded = await decoder.decodeAudioData(bytes);
    } finally {
        await decoder.close();
    }
    const sampleRate = 16000;
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * sampleRate), sampleRate);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);
    const wav = new ArrayBuffer(44 + samples.length * 2);
    const header = new DataView(wav);
    header.setUint32(0, 0x52494646); // RIFF
    header.setUint32(4, wav.byteLength - 8, true);
    header.setUint32(8, 0x57415645); // WAVE
    header.setUint32(12, 0x666d7420); // fmt
    header.setUint32(16, 16, true);
    header.setUint16(20, 1, true);
    header.setUint16(22, 1, true);
    header.setUint32(24, sampleRate, true);
    header.setUint32(28, sampleRate * 2, true);
    header.setUint16(32, 2, true);
    header.setUint16(34, 16, true);
    header.setUint32(36, 0x64617461); // data
    header.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, index) => {
        header.setInt16(44 + index * 2, Math.max(-1, Math.min(1, sample)) * 32767, true);
    });
    return wav;
}

async function startWhisperRecording() {
    const session = recording;
    session.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(session.stream);
    const chunks = [];
    recorder.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
        if (recording !== session) return;
        finishRecording();
        setStatus('Voice error', 'The microphone recording failed.');
    };
    recorder.onstop = async () => {
        if (recording !== session) return;
        finishRecording();
        if (!chunks.length) {
            setStatus('Ready', 'No audio was captured.');
            return;
        }

        setBusy(true);
        setStatus('Transcribing…');
        try {
            const result = await api.transcribeAudio(await encodeWav(chunks, recorder.mimeType));
            if (!result.success) throw new Error(result.error);
            setBusy(false);
            if (result.text?.trim()) {
                await processInput(result.text, true);
            } else {
                setStatus('Ready', 'No speech was detected.');
            }
        } catch (error) {
            setStatus('Voice error', error.message);
        } finally {
            setBusy(false);
        }
    };

    session.context = new AudioContext();
    const analyser = session.context.createAnalyser();
    session.context.createMediaStreamSource(session.stream).connect(analyser);
    const levels = new Uint8Array(analyser.fftSize);
    let lastSpeech;
    session.stop = () => {
        if (recorder.state === 'recording') recorder.stop();
    };

    function measureAudio(now) {
        if (recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(levels);
        const level = Math.sqrt(levels.reduce((sum, value) => sum + ((value - 128) / 128) ** 2, 0) / levels.length);
        orbVisual.setLevel(level);
        if (level > 0.025) lastSpeech = now;
        if (lastSpeech && now - lastSpeech > 1500) {
            session.stop();
        } else {
            session.frame = requestAnimationFrame(measureAudio);
        }
    }

    recorder.start();
    session.frame = requestAnimationFrame(measureAudio);
    session.timeout = setTimeout(session.stop, 30000);
}

async function toggleVoice() {
    if (busy) return;
    if (recording) {
        recording.stop?.();
        return;
    }
    stopSpeaking();
    recording = {};
    setBusy(false);
    setStatus('Starting mic…');
    try {
        if (!api) throw new Error('Open the Echo desktop app to use voice input.');
        const { provider } = await api.getVoiceConfig();
        if (provider === 'browser') startBrowserRecognition();
        else await startWhisperRecording();
        orb.setAttribute('aria-label', 'Stop voice input');
        setStatus('Listening');
    } catch (error) {
        finishRecording();
        setStatus('Voice error', error.message);
    }
}

orb.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    ignorePointerClick = false;
    if (!canPositionOrb || composerOpen) return;
    orbPointer = { id: event.pointerId, x: event.screenX, y: event.screenY, dragging: false };
    orb.setPointerCapture(event.pointerId);
});

orb.addEventListener('pointermove', (event) => {
    if (orbPointer?.id !== event.pointerId) return;
    const dx = event.screenX - orbPointer.x;
    const dy = event.screenY - orbPointer.y;
    if (!orbPointer.dragging) {
        if (Math.hypot(dx, dy) < 5) return;
        orbPointer.dragging = true;
        ignorePointerClick = true;
        orb.classList.add('dragging');
        api.beginOrbDrag();
    }
    api.moveOrbDrag(dx, dy);
});

function endOrbDrag(event) {
    if (orbPointer?.id !== event.pointerId) return;
    if (orbPointer.dragging) {
        orb.classList.remove('dragging');
        api.endOrbDrag();
    }
    orbPointer = undefined;
}

orb.addEventListener('pointerup', endOrbDrag);
orb.addEventListener('pointercancel', endOrbDrag);
orb.addEventListener('lostpointercapture', endOrbDrag);

orb.addEventListener('click', (event) => {
    if (ignorePointerClick && event.detail > 0) return;
    void toggleVoice();
});
