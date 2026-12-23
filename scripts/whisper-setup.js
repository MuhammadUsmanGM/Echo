const fs = require('node:fs');
const fsp = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const chalk = require('chalk');
const ora = require('ora').default;
const ConfigManager = require('./config-manager');

const MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin';

function findWhisper(config) {
    const names = process.platform === 'win32'
        ? ['whisper-cli.exe', 'whisper.exe', 'main.exe']
        : ['whisper-cli', 'whisper'];
    const bundled = path.join(__dirname, '..', 'bin');
    const dirs = [bundled, ...(process.env.PATH || '').split(path.delimiter).filter(Boolean)];
    const candidates = [config.get('localWhisperPath'), ...dirs.flatMap((dir) =>
        names.map((name) => path.resolve(dir, name))
    )];
    return candidates.find((candidate) => {
        if (!candidate) return false;
        try {
            fs.accessSync(candidate, fs.constants.X_OK);
            return fs.statSync(candidate).isFile();
        } catch {
            return false;
        }
    });
}

async function setup() {
    const config = new ConfigManager();
    const binary = findWhisper(config);
    if (!binary) {
        throw new Error('Install whisper.cpp and put whisper-cli on PATH, or set localWhisperPath with echo-ai config --set.');
    }

    const modelDir = path.join(os.homedir(), '.echo-memory', 'models');
    const existingModel = config.get('localWhisperModel');
    const model = existingModel && fs.existsSync(existingModel) ? existingModel : path.join(modelDir, 'ggml-base.en.bin');
    if (!fs.existsSync(model)) {
        const spinner = ora('Downloading the Whisper base English model…').start();
        let tempDir;
        try {
            await fsp.mkdir(modelDir, { recursive: true });
            tempDir = await fsp.mkdtemp(path.join(modelDir, '.download-'));
            const download = path.join(tempDir, 'model.bin');
            const response = await fetch(MODEL_URL, { signal: AbortSignal.timeout(300000) });
            if (!response.ok) throw new Error(`Model download failed (HTTP ${response.status}).`);
            await pipeline(Readable.fromWeb(response.body), fs.createWriteStream(download));
            await fsp.rename(download, model);
            spinner.succeed('Whisper model downloaded.');
        } catch (error) {
            spinner.fail(error.message);
            throw error;
        } finally {
            if (tempDir) await fsp.rm(tempDir, { recursive: true, force: true });
        }
    }
    config.set('localWhisperPath', binary);
    config.set('localWhisperModel', model);
    config.set('voiceProvider', 'whisper-local');
    console.log(chalk.green('Local Whisper configured.'));
}

if (require.main === module) {
    setup().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { setup };
