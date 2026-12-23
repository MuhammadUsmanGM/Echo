# Echo

**A desktop assistant you can speak or type to.**

Ask a question, open an app, search the web, or set a reminder from a floating orb. Echo uses an API key from Google Gemini, OpenAI, Anthropic Claude, or DeepSeek.

## Get started

Use Node.js 22.13 or later in the Node 22 line, or Node.js 24 or later.

```bash
npm install -g echo-ai-agent
echo-ai start
```

On first launch, Echo asks you to choose a provider, enter your API key, and pick a voice engine.

To run from source:

```bash
git clone https://github.com/MuhammadUsmanGM/desktop-ai-assistant.git
cd desktop-ai-assistant
npm ci
node cli.js start
```

## Use Echo

- **Speak.** Click the orb to start or stop listening.
- **Type.** Hover over the orb and choose the keyboard icon, or press Ctrl+K (Cmd+K on macOS) while Echo is focused. Press Esc to return to the orb.
- **Move it.** Drag the orb. Echo remembers its position when the desktop supports window positioning.
- **Show or hide it.** Press Ctrl+Shift+E (Cmd+Shift+E on macOS).

Echo can open apps, search the web, work with files, and run terminal commands. Model-requested terminal commands ask for confirmation before they run.

## Voice input

| Engine | Requirements |
| --- | --- |
| Browser speech recognition | Available on supported Electron builds and platforms |
| Whisper Cloud | OpenAI API key and an internet connection |
| Whisper Local | Install whisper.cpp with `whisper-cli` on PATH, then select Whisper Local during setup or in settings |

Whisper Local transcribes audio on your machine. Echo sends the resulting text to your selected AI provider to answer the request.

## Commands

| Command | What it does |
| --- | --- |
| `echo-ai setup` | Choose a provider and configure Echo |
| `echo-ai config` | Open settings |
| `echo-ai memory` | Manage local conversation history |
| `echo-ai reminders` | Manage reminders and scheduled tasks |
| `echo-ai workflows` | Create shortcuts for a sequence of actions |
| `echo-ai plugins` | Manage plugins |
| `echo-ai startup` | Manage launch at login |
| `echo-ai update --check` | Check for updates |
| `echo-ai docs` | Open the local docs |
| `echo-ai --help` | List commands and options |

## Project files

- [Desktop window and Electron integration](main/)
- [Orb and message interface](ui/)
- [Model, voice, and desktop services](services/)
- [Documentation site](echo-docs/)

Built by [Muhammad Usman](https://github.com/MuhammadUsmanGM). [Report an issue](https://github.com/MuhammadUsmanGM/desktop-ai-assistant/issues) or see the [MIT license](LICENSE).
