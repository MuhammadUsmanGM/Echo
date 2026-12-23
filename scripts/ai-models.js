const AI_MODELS = {
    google: {
        name: 'Google Gemini',
        defaultModel: 'gemini-3.5-flash-lite',
        models: [
            { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
            { id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash' }
        ],
        legacy: ['gemini-2.5-flash-lite', 'gemini-2.0-flash-lite', 'gemini-1.5-flash', 'gemini-1.5-pro']
    },
    openai: {
        name: 'OpenAI',
        defaultModel: 'gpt-6-luna',
        models: [
            { id: 'gpt-6-luna', name: 'GPT-6 Luna' }
        ],
        legacy: ['gpt-4o-mini', 'gpt-4o', 'o1-mini']
    },
    anthropic: {
        name: 'Anthropic',
        defaultModel: 'claude-haiku-5-5',
        models: [
            { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
            { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' }
        ],
        legacy: ['claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest']
    },
    deepseek: {
        name: 'DeepSeek',
        defaultModel: 'deepseek-flash',
        models: [
            { id: 'deepseek-flash', name: 'DeepSeek Flash' },
            { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro' }
        ],
        legacy: ['deepseek-chat', 'deepseek-reasoner']
    }
};

module.exports = AI_MODELS;
