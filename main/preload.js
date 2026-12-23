const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    beginOrbDrag: () => ipcRenderer.send('orb-drag', 'start'),
    moveOrbDrag: (dx, dy) => ipcRenderer.send('orb-drag', 'move', dx, dy),
    endOrbDrag: () => ipcRenderer.send('orb-drag', 'end'),
    setComposerOpen: (open) => ipcRenderer.invoke('set-composer-open', open),
    onOpenComposer: (callback) => ipcRenderer.on('open-composer', () => callback()),
    processInput: (text) => ipcRenderer.invoke('process-input', text),
    transcribeAudio: (audioBuffer) => ipcRenderer.invoke('transcribe-audio', audioBuffer),
    onStreamText: (callback) => ipcRenderer.on('stream-text', (event, text) => callback(text)),
    getConfig: () => ipcRenderer.invoke('get-config'),
    getVoiceConfig: () => ipcRenderer.invoke('get-voice-config'),
    onApplyTheme: (callback) => ipcRenderer.on('apply-theme', (event, theme) => callback(theme))
});

