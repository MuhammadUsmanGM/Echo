const inquirer = require('inquirer').default;
const chalk = require('chalk');
const ConfigManager = require('./config-manager');
const AI_MODELS = require('./ai-models');

async function run() {
  const config = new ConfigManager();
  console.log(chalk.bold('Echo setup'));
  console.log(chalk.gray('Use the arrow keys and Enter to select.\n'));

  const setupConfig = {
    provider: null,
    apiKey: null,
    model: null,
    userName: null,
    voiceProvider: null,
    whisperKey: null,
    startOnBoot: false,
    plugins: []
  };

  // ========== STEP 1: AI Provider Selection ==========
  console.log(chalk.cyan.bold('AI provider\n'));
  const { provider } = await inquirer.prompt([
    {
      type: 'list',
      name: 'provider',
      message: 'Choose a provider',
      choices: [
        {
          name: '🟢 Google Gemini  (Free tier, Fast, Multimodal)',
          value: 'google',
          short: 'Google Gemini'
        },
        {
          name: '🔵 OpenAI  (GPT-4o, Most Popular)',
          value: 'openai',
          short: 'OpenAI'
        },
        {
          name: '🟣 Anthropic  (Claude, Best for Reasoning)',
          value: 'anthropic',
          short: 'Anthropic'
        },
        {
          name: '🔷 DeepSeek  (Affordable & Powerful)',
          value: 'deepseek',
          short: 'DeepSeek'
        }
      ],
      pageSize: 4,
      loop: false
    }
  ]);
  setupConfig.provider = provider;

  // ========== STEP 2: API Key ==========
  console.log(chalk.cyan.bold('\nAPI key\n'));
  const providerName = AI_MODELS[provider].name;
  const apiKeyInstructions = AI_MODELS[provider].apiKeyUrl || `Get your API key from ${providerName}`;

  console.log(chalk.yellow(`  ℹ️  ${apiKeyInstructions}\n`));

  const { apiKey } = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: `Enter your ${providerName} API Key:`,
      validate: (input) => {
        if (!input.trim()) return 'API Key is required.';
        if (input.trim().length < 10) return 'API Key seems too short. Please check.';
        return true;
      }
    }
  ]);
  setupConfig.apiKey = apiKey;

  // ========== STEP 3: Model Selection ==========
  console.log(chalk.cyan.bold('\nModel\n'));
  const models = AI_MODELS[provider].models;
  const { model } = await inquirer.prompt([
    {
      type: 'list',
      name: 'model',
      message: `Select ${providerName} Model:`,
      choices: models.map(m => ({
        name: m.name + chalk.gray(` - ${m.description || 'Default model'}`),
        value: m.id,
        short: m.name
      })),
      default: AI_MODELS[provider].defaultModel,
      pageSize: Math.min(models.length, 8),
      loop: false
    }
  ]);
  setupConfig.model = model;

  // ========== STEP 4: Personalization ==========
  console.log(chalk.cyan.bold('\nYour name\n'));
  const { userName } = await inquirer.prompt([
    {
      type: 'input',
      name: 'userName',
      message: 'What should Echo call you?',
      default: config.get('userName') || 'Friend',
      validate: (input) => input.trim() ? true : 'Name cannot be empty.'
    }
  ]);
  setupConfig.userName = userName;

  // ========== STEP 5: Voice Engine ==========
  console.log(chalk.cyan.bold('\nVoice input\n'));
  const { voiceProvider } = await inquirer.prompt([
    {
      type: 'list',
      name: 'voiceProvider',
      message: 'Choose a voice engine',
      choices: [
        {
          name: 'Browser speech recognition',
          value: 'browser',
          short: 'Browser API'
        },
        {
          name: 'Whisper Cloud (OpenAI API key)',
          value: 'whisper',
          short: 'Whisper Cloud'
        },
        {
          name: 'Whisper Local (whisper.cpp)',
          value: 'whisper-local',
          short: 'Whisper Local'
        }
      ],
      default: config.get('voiceProvider') || 'browser',
      pageSize: 3,
      loop: false
    }
  ]);
  setupConfig.voiceProvider = voiceProvider;

  // Handle Whisper Cloud API Key if needed
  if (voiceProvider === 'whisper') {
    const existingKeys = config.get('apiKeys') || {};
    if (provider !== 'openai' && !existingKeys.openai && !process.env.OPENAI_API_KEY) {
      console.log(chalk.yellow('\n⚠️  Whisper Cloud requires an OpenAI API key.\n'));
      const { openaiKey } = await inquirer.prompt([
        {
          type: 'password',
          name: 'openaiKey',
          message: 'Enter your OpenAI API Key:',
          validate: (input) => {
            if (!input.trim()) return 'API Key is required.';
            if (input.trim().length < 10) return 'API Key seems too short.';
            return true;
          }
        }
      ]);
      setupConfig.whisperKey = openaiKey;
    }
  }

  // ========== STEP 6: Startup Preference ==========
  console.log(chalk.cyan.bold('\nLaunch at login\n'));
  const { startOnBoot } = await inquirer.prompt([
    {
      type: 'confirm',
      name: 'startOnBoot',
      message: 'Launch Echo automatically when you log in?',
      default: false
    }
  ]);
  setupConfig.startOnBoot = startOnBoot;

  // ========== STEP 7: Plugin Selection ==========
  console.log(chalk.cyan.bold('\nPlugins\n'));
  const PluginManager = require('./plugin-manager');
  const pm = new PluginManager();
  const allPlugins = pm.listPlugins();

  if (allPlugins.length > 0) {
    const { plugins } = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'plugins',
        message: 'Enable Plugins (Space to toggle, Enter to confirm):',
        choices: allPlugins.map(p => ({
          name: `${p.name} - ${p.description || 'Plugin'}`,
          value: p.name,
          checked: ['example-plugin', 'productivity-plugin', 'system-control-plugin', 'workflow-plugin'].includes(p.name)
        })),
        pageSize: Math.min(allPlugins.length, 8)
      }
    ]);
    setupConfig.plugins = plugins;
  }

  // ========== Save Configuration ==========
  const apiKeys = config.get('apiKeys') || {};
  apiKeys[setupConfig.provider] = setupConfig.apiKey;
  if (setupConfig.whisperKey) {
    apiKeys.openai = setupConfig.whisperKey;
  }

  config.set('apiKeys', apiKeys);
  config.set('aiProvider', setupConfig.provider);
  config.set('model', setupConfig.model);
  config.set('userName', setupConfig.userName);
  if (setupConfig.voiceProvider !== 'whisper-local') config.set('voiceProvider', setupConfig.voiceProvider);

  if (setupConfig.voiceProvider === 'whisper-local') {
    try {
      await require('./whisper-setup').setup();
    } catch (error) {
      console.error(chalk.yellow(error.message));
      setupConfig.voiceProvider = 'browser';
      config.set('voiceProvider', setupConfig.voiceProvider);
    }
  }
  config.set('startOnBoot', setupConfig.startOnBoot);
  config.set('plugins', setupConfig.plugins);
  config.set('configured', true);

  console.log(chalk.green('\nSetup complete.'));
  console.log(`Using ${providerName} with ${setupConfig.model}.`);
  console.log('Run echo-ai start to open Echo.');
}

module.exports = { run };
