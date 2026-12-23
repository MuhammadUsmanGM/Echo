const { app, BrowserWindow, ipcMain, screen, globalShortcut, Menu, Tray, dialog } = require('electron');
const path = require('path');
const fs = require('node:fs');
const os = require('node:os');
const GeminiBrain = require('../services/gemini');
const WhisperService = require('../services/whisper');
const SystemActions = require('../services/system');
const ConfigManager = require('../scripts/config-manager');
const PluginManager = require('../scripts/plugin-manager');
const Scheduler = require('../scripts/scheduler');
const { getValidator } = require('../utils/input-validator');
const AI_MODELS = require('../scripts/ai-models');
require('dotenv').config({ quiet: true });

const waylandSession = process.platform === 'linux' && (
    process.env.XDG_SESSION_TYPE === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY)
);
const ozonePlatform = app.commandLine.getSwitchValue('ozone-platform');
const explicitOzonePlatform = process.argv.some((argument) => /^--ozone-platform(?:=|$)/.test(argument));
const needsXWayland = waylandSession && process.env.DISPLAY && ozonePlatform !== 'x11' && !explicitOzonePlatform;
const canPositionOrb = ozonePlatform !== 'wayland' && (!waylandSession || ozonePlatform === 'x11');

let mainWindow;
let tray;
let isQuitting = false;
let brain;
let whisper;
let scheduler;
let validator;
let config;
let pluginManager;
const orbSize = { width: 112, height: 112 };
let collapsedBounds;
let composerOrigin;
let lastComposerSize;
let orbDragOrigin;

async function initializeBrain() {
    const configuredProvider = config.get('aiProvider');
    const provider = Object.hasOwn(AI_MODELS, configuredProvider) ? configuredProvider : 'google';
    const keyName = provider === 'google' ? 'GOOGLE_AI_API_KEY' : `${provider.toUpperCase()}_API_KEY`;
    const apiKey = config.getApiKey(provider) || process.env[keyName];
    if (!apiKey) return;

    await pluginManager.loadPlugins();
    const pluginTools = pluginManager.getAvailableCommands().map(({ command, description }) => ({
        name: command,
        description,
        parameters: {
            type: 'object',
            properties: { args: { type: 'string', description: 'Arguments for the command' } }
        }
    }));

    const models = AI_MODELS[provider];
    const selectedModel = config.get('model');
    const isOtherProviderModel = Object.entries(AI_MODELS).some(([name, entry]) =>
        name !== provider && (entry.legacy.includes(selectedModel) || entry.models.some(({ id }) => id === selectedModel))
    );
    const model = selectedModel && !models.legacy.includes(selectedModel) && !isOtherProviderModel
        ? selectedModel : models.defaultModel;
    const Brain = {
        google: () => GeminiBrain,
        openai: () => require('../services/openai'),
        anthropic: () => require('../services/anthropic'),
        deepseek: () => require('../services/deepseek')
    }[provider]();
    brain = new Brain(apiKey, pluginTools, model);
}

function applyLoginSettings() {
    const enabled = config.get('startOnBoot') === true;
    if (process.platform === 'linux') {
        const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
        const directory = path.join(configHome, 'autostart');
        const file = path.join(directory, 'echo-ai-agent.desktop');
        if (!enabled) {
            fs.rmSync(file, { force: true });
            return;
        }

        const args = [app.getPath('exe')];
        if (!app.isPackaged) args.push(app.getAppPath());
        // Desktop entries process escapes before parsing quoted Exec arguments.
        const execLine = args.map((arg) => {
            const quoted = arg.replace(/[%]/g, '%%').replace(/[\\`"$]/g, '\\$&');
            return `"${quoted.replace(/\\/g, '\\\\')}"`;
        }).join(' ');
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(file, `[Desktop Entry]\nType=Application\nName=Echo\nExec=${execLine}\n`);
    } else if (process.platform === 'win32' || (process.platform === 'darwin' && app.isPackaged)) {
        const login = { openAtLogin: enabled };
        if (!app.isPackaged) login.args = [app.getAppPath()];
        app.setLoginItemSettings(login);
    }
}

function createWindow() {
    const { x, y, width, height } = screen.getPrimaryDisplay().workArea;

    // Get user preferences
    const position = config.getWindowPosition(
        config.get('position') || 'bottom-right',
        { width, height },
        orbSize
    );
    const alwaysOnTop = config.get('alwaysOnTop') !== false;
    const savedPosition = config.get('orbPosition');
    const validPosition = canPositionOrb && Number.isInteger(savedPosition?.x) && Number.isInteger(savedPosition?.y)
        && Math.abs(savedPosition.x) <= 1000000 && Math.abs(savedPosition.y) <= 1000000;
    const orbBounds = {
        ...orbSize,
        x: validPosition ? savedPosition.x : Math.round(x + position.x),
        y: validPosition ? savedPosition.y : Math.round(y + position.y)
    };

    mainWindow = new BrowserWindow({
        ...fitWindow(orbBounds, screen.getDisplayMatching(orbBounds)),
        frame: false,
        transparent: true,
        alwaysOnTop: alwaysOnTop,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
        skipTaskbar: false,
        resizable: true,
        hasShadow: false,
        minWidth: orbSize.width,
        minHeight: orbSize.height,
        maxWidth: 500,
        maxHeight: 650
    });

    orbDragOrigin = undefined;
    collapsedBounds = undefined;
    composerOrigin = undefined;
    mainWindow.loadFile(path.join(__dirname, '../ui/index.html'));

    const openComposer = () => {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.send('open-composer');
    };

    // Create Context Menu (Right-Click)
    const contextMenu = Menu.buildFromTemplate([
        { label: 'Echo', enabled: false },
        { label: 'Type a message', click: openComposer },
        { type: 'separator' },
        { 
            label: 'Hide (Ctrl+Shift+E)', 
            click: () => mainWindow.hide() 
        },
        { type: 'separator' },
        { 
            label: 'Quit Echo', 
            click: () => app.quit() 
        }
    ]);

    // Attach context menu to window
    mainWindow.webContents.on('context-menu', (e, params) => {
        contextMenu.popup({ window: mainWindow, x: params.x, y: params.y });
    });

    // Register global hotkey
    const hotkey = config.get('hotkey') || 'CommandOrControl+Shift+E';

    // Unregister previous hotkey if already registered
    if (globalShortcut.isRegistered(hotkey)) {
        globalShortcut.unregister(hotkey);
    }

    globalShortcut.register(hotkey, () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isVisible()) {
                mainWindow.hide();
            } else {
                mainWindow.show();
                mainWindow.focus();
            }
        }
    });

    // Create Tray Icon
    try {
        let trayIcon;
        const iconPath = path.join(__dirname, '../assets/icon.png');
        
        // Check if icon exists, otherwise use fallback
        const fs = require('fs');
        if (fs.existsSync(iconPath)) {
            trayIcon = iconPath;
        } else {
            // Use generating utility for fallback
            try {
                const { createTrayIcon } = require('../utils/tray-icon');
                trayIcon = createTrayIcon();
            } catch (err) {
                console.log('Fallback icon generation failed:', err);
            }
        }
        
        if (trayIcon) {
            tray = new Tray(trayIcon);
            
            const trayMenu = Menu.buildFromTemplate([
                { label: 'Echo', enabled: false },
                { label: 'Type a message', click: openComposer },
                { type: 'separator' },
                { 
                    label: 'Show Interface', 
                    click: () => {
                        mainWindow.show();
                        mainWindow.focus();
                    }
                },
                { 
                    label: 'Hide', 
                    click: () => mainWindow.hide() 
                },
                { type: 'separator' },
                { 
                    label: 'Quit Echo', 
                    click: () => {
                        isQuitting = true;
                        app.quit();
                    }
                }
            ]);
            
            tray.setToolTip('Echo');
            tray.setContextMenu(trayMenu);
            
            tray.on('click', () => {
                if (!mainWindow || mainWindow.isDestroyed()) return;
                if (mainWindow.isVisible()) {
                    mainWindow.hide();
                } else {
                    mainWindow.show();
                    mainWindow.focus();
                }
            });
        }
    } catch (e) {
        console.log('Tray icon could not be created:', e);
    }

    // Send theme configuration to renderer
    mainWindow.webContents.on('did-finish-load', () => {
        const theme = config.get('theme') || 'cyan';
        const themeColors = config.getThemeColors(theme);
        mainWindow.webContents.send('apply-theme', themeColors);
    });

    // Handle minimize/close to tray
    mainWindow.on('close', (event) => {
        if (!isQuitting && tray) {
            event.preventDefault();
            mainWindow.hide();
            return false;
        }
    });

    mainWindow.on('minimize', (event) => {
        if (tray) {
            event.preventDefault();
            mainWindow.hide();
        }
    });
}

function fitWindow(bounds, display) {
    const area = display.workArea;
    return {
        ...bounds,
        x: Math.round(Math.max(area.x, Math.min(bounds.x, area.x + area.width - bounds.width))),
        y: Math.round(Math.max(area.y, Math.min(bounds.y, area.y + area.height - bounds.height)))
    };
}

function finishOrbDrag() {
    if (!orbDragOrigin) return;
    orbDragOrigin = undefined;
    const bounds = mainWindow.getBounds();
    const position = fitWindow(bounds, screen.getDisplayMatching(bounds));
    if (position.x !== bounds.x || position.y !== bounds.y) {
        mainWindow.setPosition(position.x, position.y);
    }
    config.set('orbPosition', { x: position.x, y: position.y });
}

ipcMain.on('orb-drag', (event, action, dx, dy) => {
    if (!canPositionOrb || event.sender !== mainWindow?.webContents || collapsedBounds) return;
    if (action === 'start') {
        orbDragOrigin = mainWindow.getBounds();
    } else if (action === 'move' && orbDragOrigin && Number.isFinite(dx) && Number.isFinite(dy)
        && Math.abs(dx) <= 100000 && Math.abs(dy) <= 100000) {
        mainWindow.setPosition(Math.round(orbDragOrigin.x + dx), Math.round(orbDragOrigin.y + dy));
    } else if (action === 'end') {
        finishOrbDrag();
    }
});

ipcMain.handle('set-composer-open', (event, open) => {
    if (event.sender !== mainWindow?.webContents || typeof open !== 'boolean') return;
    if (open === Boolean(collapsedBounds)) return;

    finishOrbDrag();
    const current = mainWindow.getBounds();
    const display = screen.getDisplayMatching(current);
    if (open) {
        collapsedBounds = current;
        const size = lastComposerSize || config.getWindowSize(config.get('size'));
        const position = config.get('position') || 'bottom-right';
        const offsetX = position.includes('left') ? 0 : position === 'center' ? 0.5 : 1;
        const offsetY = position.includes('top') ? 0 : position === 'center' ? 0.5 : 1;
        composerOrigin = fitWindow({
            ...size,
            x: current.x - (size.width - current.width) * offsetX,
            y: current.y - (size.height - current.height) * offsetY
        }, display);
        mainWindow.setBounds(composerOrigin);
        mainWindow.setMinimumSize(250, 350);
    } else {
        lastComposerSize = { width: current.width, height: current.height };
        const restored = fitWindow({
            ...orbSize,
            x: collapsedBounds.x + current.x - composerOrigin.x,
            y: collapsedBounds.y + current.y - composerOrigin.y
        }, display);
        mainWindow.setMinimumSize(orbSize.width, orbSize.height);
        mainWindow.setBounds(restored);
        if (canPositionOrb && (restored.x !== collapsedBounds.x || restored.y !== collapsedBounds.y)) {
            config.set('orbPosition', { x: restored.x, y: restored.y });
        }
        collapsedBounds = undefined;
    }
});

// Global error handlers
process.on('uncaughtException', (error) => {
    console.error('Critical Error:', error);
    // Optionally show a dialog to the user
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const hasInstanceLock = app.requestSingleInstanceLock();
if (!hasInstanceLock) app.quit();

app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
    }
});

// Initialize system
app.whenReady().then(async () => {
    if (!hasInstanceLock) return;
    if (needsXWayland) {
        // Chromium chooses its display backend before the Electron main script runs.
        app.relaunch({ args: ['--ozone-platform=x11', ...process.argv.slice(1)] });
        app.quit();
        return;
    }
    config = new ConfigManager();
    pluginManager = new PluginManager();
    validator = getValidator();
    createWindow();
    try {
        applyLoginSettings();
    } catch (error) {
        console.warn('Could not apply login settings:', error.message);
    }
    try {
        await initializeBrain();
    } catch (error) {
        console.error('Could not initialize the model:', error.message);
    }

    // Initialize scheduler for background tasks
    try {
        scheduler = new Scheduler({ runInBackground: true });
        console.log('Scheduler initialized');
        
        // Notify user that Echo is running in background
        const NotificationManager = require('../scripts/notification-manager');
        const notifier = new NotificationManager();
        // Only notify on startup if configured (default true)
        if (config.get('startupNotification') !== false) {
             notifier.notifyStartup();
        }
    } catch (error) {
        console.error('Failed to initialize scheduler/notifications:', error);
    }
    
    // Auto-update check (runs once per day)
    try {
        const { checkForUpdatesOnStartup } = require('../scripts/auto-update');
        await checkForUpdatesOnStartup();
    } catch (error) {
        // Silently fail - don't interrupt user experience
        console.error('Auto-update check failed:', error);
    }
});

app.on('before-quit', () => { isQuitting = true; });

app.on('activate', () => {
    if (!config) return;
    if (!mainWindow || mainWindow.isDestroyed()) createWindow();
    else mainWindow.show();
});

app.on('will-quit', () => {
    // Unregister all shortcuts
    globalShortcut.unregisterAll();
    
    // Stop scheduler to prevent memory leaks
    if (scheduler && typeof scheduler.stop === 'function') {
        scheduler.stop();
    }
});

// Handle voice/text commands from the UI
ipcMain.handle('process-input', async (event, text) => {
    if (!brain) {
        return { success: false, text: 'No AI provider is ready. Run echo-ai setup, then restart Echo.' };
    }
    if (typeof text !== 'string' || !text.trim()) {
        return { success: false, text: 'Enter a message first.' };
    }

    try {
        const response = await brain.processCommand(validator.sanitizeInput(text), (chunk) => {
            if (!event.sender.isDestroyed()) event.sender.send('stream-text', chunk);
        });

        if (response.type === 'plugin_action') {
            const pluginResult = await pluginManager.executeCommand(response.command, response.args);
            if (!pluginResult.success || pluginResult.result?.success === false) {
                return {
                    success: false,
                    text: pluginResult.error || pluginResult.result?.error || pluginResult.result?.message || 'The plugin action failed.'
                };
            }
            const result = pluginResult.result;
            return {
                success: true,
                text: result?.message || (typeof result === 'string' ? result : 'Plugin action completed.'),
                action: response.command
            };
        }
        if (response.type !== 'action') {
            return { success: response.type !== 'error', text: response.text };
        }

        const command = response.command?.toLowerCase();
        if (!command) throw new Error('The model did not specify a desktop action.');
        const args = response.args ?? {};
        validator.validateSystemCommand(command, args);
        const values = Array.isArray(args) ? args : typeof args === 'string' ? [args] : [];
        const filePath = args.path ?? values[0];
        let result;

        switch (command) {
            case 'create_folder':
                validator.validateFilePath(filePath);
                result = await SystemActions.createFolder(filePath);
                break;
            case 'write_file': {
                validator.validateFilePath(filePath);
                const content = args.content ?? values[1];
                if (typeof content !== 'string') throw new Error('File content is required.');
                result = await SystemActions.writeFile(filePath, content);
                break;
            }
            case 'read_file':
                validator.validateFilePath(filePath);
                result = await SystemActions.readFile(filePath);
                break;
            case 'run_terminal_command': {
                const terminalCommand = args.command ?? values.join(' ');
                if (typeof terminalCommand !== 'string' || !terminalCommand.trim()) {
                    throw new Error('A terminal command is required.');
                }
                validator.validateSystemCommand(command, terminalCommand);
                const { response: choice } = await dialog.showMessageBox(mainWindow, {
                    type: 'question',
                    message: 'Run this terminal command?',
                    detail: terminalCommand,
                    buttons: ['Cancel', 'Run'],
                    defaultId: 0,
                    cancelId: 0
                });
                if (choice !== 1) return { success: false, text: 'Terminal command canceled.' };
                result = await SystemActions.executeCommand(terminalCommand);
                break;
            }
            case 'type_text':
                result = await require('../scripts/input-controller').type(args.text ?? values.join(' '));
                break;
            case 'press_key':
                result = await require('../scripts/input-controller').press(args.key ?? values[0]);
                break;
            case 'web_search': {
                const query = args.query ?? values.join(' ');
                if (typeof query !== 'string' || !query.trim()) throw new Error('A search query is required.');
                result = await SystemActions.searchWeb(query);
                break;
            }
            case 'screenshot':
                result = await SystemActions.takeScreenshot();
                break;
            case 'system_info':
                result = SystemActions.getSystemInfo();
                break;
            case 'date_time':
                result = SystemActions.getDateTime();
                break;
            case 'open_app': {
                const name = args.app ?? args.name ?? values.join(' ');
                if (typeof name !== 'string' || !name.trim()) throw new Error('An application name is required.');
                result = await SystemActions.openApp(name);
                break;
            }
            default:
                return { success: false, text: `Unsupported desktop action: ${command}.` };
        }

        if (!result.success) return { success: false, text: result.error || 'The desktop action failed.' };
        const { success, ...details } = result;
        return {
            success,
            action: command,
            text: details.content ?? (details.output?.trim() || undefined) ?? (
                Object.keys(details).length ? Object.entries(details).map(([key, value]) => `${key}: ${value}`).join('\n') : 'Action completed.'
            )
        };
    } catch (error) {
        return { success: false, text: error.message || 'Echo could not complete the request.' };
    }
});

// Get configuration
ipcMain.handle('get-config', async () => {
    return {
        canPositionOrb,
        theme: config.get('theme') || 'cyan',
        themeColors: config.getThemeColors(config.get('theme') || 'cyan')
    };
});

ipcMain.handle('get-voice-config', async () => {
    return {
        provider: config.get('voiceProvider') || 'browser'
    };
});

ipcMain.handle('transcribe-audio', async (event, audioBuffer) => {
    if (!(audioBuffer instanceof ArrayBuffer) || audioBuffer.byteLength < 44 || audioBuffer.byteLength > 2 * 1024 * 1024) {
        return { success: false, error: 'The microphone did not return a valid recording.' };
    }
    if (!whisper) {
        // Fallback to re-init if whisper was missing
        const apiKeys = config.get('apiKeys') || {};
        const voiceProvider = config.get('voiceProvider') || 'browser';
        const openAIKey = apiKeys.openai || process.env.OPENAI_API_KEY;
        if (voiceProvider === 'whisper' && openAIKey) {
            whisper = new WhisperService({ mode: 'cloud', apiKey: openAIKey });
        } else if (voiceProvider === 'whisper-local') {
            whisper = new WhisperService({
                mode: 'local',
                localPath: config.get('localWhisperPath'),
                modelPath: config.get('localWhisperModel')
            });
        } else {
            return { success: false, error: "Select a Whisper engine in echo-ai config and supply an OpenAI key for cloud transcription." };
        }
    }

    try {
        const text = await whisper.transcribe(Buffer.from(audioBuffer));
        return { success: true, text };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

