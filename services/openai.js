const AI_MODELS = require('../scripts/ai-models');
const readEventStream = require('./event-stream');
const desktopTool = require('./tool-schema');
const https = require('https');
const MemoryManager = require("../scripts/memory-manager");
const ConfigManager = require("../scripts/config-manager");

class OpenAIBrain {
    constructor(apiKey, customTools = [], modelName = AI_MODELS.openai.defaultModel) {
        this.apiKey = apiKey;
        this.modelName = modelName;
        this.memory = new MemoryManager();
        this.config = new ConfigManager();
        
        // Base system tools
        this.baseTools = [{ type: 'function', function: desktopTool }];

        // Convert custom Echo tools to OpenAI format
        this.customTools = customTools.map(tool => ({
            type: "function",
            function: {
                name: tool.name,
                description: tool.description,
                parameters: tool.parameters
            }
        }));

        this.allTools = [...this.baseTools, ...this.customTools];
    }

    async processCommand(userInput, onProgress) {
        const memoryEnabled = this.config.get('memoryEnabled') !== false;
        let messages = [];

        // System Prompt
        const userName = this.config.get('userName') || 'Friend';
        const systemPrompt = `You are Echo, a desktop assistant. ` +
                             `The person you are assisting is named ${userName}. Use this name naturally in conversation. ` +
                             `You have control over the user's system and can perform various tasks like opening apps, managing files, and searching the web. ` +
                             `Use short, plain sentences that read well aloud.`;

        messages.push({ role: "system", content: systemPrompt });

        // Load History
        if (memoryEnabled) {
            const history = this.memory.getHistory(10); // limited context for faster response
            history.forEach(msg => {
                // Map Gemini format (parts[0].text) to OpenAI format
                const content = msg.parts && msg.parts[0] ? msg.parts[0].text : "";
                if (content) {
                    messages.push({
                        role: msg.role === 'model' ? 'assistant' : 'user',
                        content: content
                    });
                }
            });
        }

        // Add current user message
        messages.push({ role: "user", content: userInput });

        try {
            // Save user message to memory
            if (memoryEnabled) {
                this.memory.saveMessage('user', userInput);
            }

            const response = await this.callOpenAIStream(messages, this.allTools, onProgress);

            // Handle Tool Calls
            if (response.toolCall) {
                const functionName = response.toolCall.name;
                const args = response.toolCall.args;

                const isBaseTool = functionName === "execute_system_command";

                // Save rudimentary "thinking" response
                if (memoryEnabled && response.text) {
                    this.memory.saveMessage('model', response.text);
                }

                return {
                    type: isBaseTool ? 'action' : 'plugin_action',
                    command: isBaseTool ? args.command : functionName,
                    args: isBaseTool ? (args.args || []) : args,
                    text: response.text || "Working…"
                };
            }

            // Normal Text Response
            const responseText = response.text;

            if (memoryEnabled) {
                this.memory.saveMessage('model', responseText);
            }

            return {
                type: 'speech',
                text: responseText
            };

        } catch (error) {
            console.error('OpenAI request failed:', error.code || error.statusCode || error.name);
            return { type: 'error', text: 'OpenAI could not respond. Check your connection, API key and model.' };
        }
    }

    callOpenAIStream(messages, tools, onProgress) {
        return new Promise((resolve, reject) => {
            const data = JSON.stringify({
                model: this.modelName,
                messages: messages,
                tools: tools,
                tool_choice: "auto",
                parallel_tool_calls: false,
                ...(this.modelName === 'gpt-6-luna' ? { reasoning_effort: 'none' } : {}),
                stream: true
            });

            const options = {
                hostname: 'api.openai.com',
                path: '/v1/chat/completions',
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Length': Buffer.byteLength(data)
                }
            };

            let fullText = '';
            let toolCall = null;
            let currentToolCall = { name: '', args: '' };

            const req = https.request(options, (res) => {
                if (res.statusCode < 200 || res.statusCode >= 300) {
                    let errorBody = '';
                    res.on('data', chunk => errorBody += chunk);
                    res.on('end', () => {
                        reject(new Error(`OpenAI API Error: ${res.statusCode} ${errorBody}`));
                    });
                    return;
                }

                readEventStream(res, (parsed) => {
                    const delta = parsed.choices?.[0]?.delta;

                    if (!delta) return;

                    // Handle text content
                    if (delta.content) {
                        fullText += delta.content;
                        if (onProgress) {
                            onProgress(delta.content);
                        }
                    }

                    // Handle tool calls
                    if (delta.tool_calls?.length) {
                        const tc = delta.tool_calls[0];
                        if (tc.function?.name) {
                            currentToolCall.name = tc.function.name;
                        }
                        if (tc.function?.arguments) {
                            currentToolCall.args += tc.function.arguments;
                        }
                    }
                }, reject);

                res.on('end', () => {
                    // Parse tool call if present
                    if (currentToolCall.name) {
                        try {
                            toolCall = {
                                name: currentToolCall.name,
                                args: JSON.parse(currentToolCall.args)
                            };
                        } catch (e) {
                            console.error('Failed to parse tool call args:', e);
                        }
                    }

                    resolve({
                        text: fullText,
                        toolCall: toolCall
                    });
                });
            });

            req.on('error', reject);
            req.setTimeout(60000, () => req.destroy(new Error('The provider request timed out.')));
            req.write(data);
            req.end();
        });
    }
}

module.exports = OpenAIBrain;
