# desktop-ai-assistant (formerly Echo)

A desktop AI assistant with voice input. Echo runs as an Electron app, lets you switch between model providers, and can open apps, search the web, manage files, and run shell commands when you ask it to.

2,159 npm downloads (as of 19 Dec 2026).

[![npm version](https://img.shields.io/npm/v/echo-ai-agent.svg?style=flat-square)](https://www.npmjs.com/package/echo-ai-agent)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](https://opensource.org/licenses/MIT)
[![Node Version](https://img.shields.io/node/v/echo-ai-agent.svg?style=flat-square)](https://nodejs.org)

## Features

- **Voice input and output:** Browser speech recognition, Whisper in the cloud, or Whisper running locally. Silence detection stops recording when you finish speaking.
- **Choice of model:** Google Gemini, OpenAI, Anthropic Claude, or DeepSeek, switchable in settings.
- **Local memory:** Conversation history is stored locally and can be cleared with `echo memory`.
- **System actions:** Open apps, search the web, manage files, and run shell commands through function calling.
- **Reminders and plugins:** Scheduled reminders from the CLI, plus a plugin command to manage or generate extra capabilities.
- **Optional start on boot:** Off by default, toggle with `echo startup`.
- **Global hotkey:** `Ctrl + Shift + E` brings the window up.

## Installation

```bash
npm install -g echo-ai-agent
```

From source:

```bash
git clone https://github.com/MuhammadUsmanGM/desktop-ai-assistant.git
cd desktop-ai-assistant
npm install
```

## Usage

First-time setup:

```bash
echo setup
```

The wizard asks for your model provider and API key, voice engine, name, and whether Echo should start on boot.

Launch:

```bash
echo start
```

Local documentation:

```bash
echo docs
```

## Voice engines

| Engine | Where it runs | Cost | Requirement |
|--------|---------------|------|-------------|
| Browser API | Browser | Free | None |
| Whisper Cloud | Cloud | Paid | OpenAI API key |
| Whisper Local | Your machine | Free | One-time binary setup |

## Commands

| Command | Action |
|---------|--------|
| `echo start` | Launch the Echo interface |
| `echo setup` | Interactive setup wizard |
| `echo config` | Main hub for themes, voice, and system settings |
| `echo docs` | Open the local documentation |
| `echo update` | Update Echo to the latest version |
| `echo update --check` | Check for updates without installing |
| `echo reminders` | Manage scheduled tasks and reminders |
| `echo reminders --list` | List all scheduled tasks |
| `echo reminders --add "message" --time "at 3pm"` | Quick add a reminder |
| `echo startup` | Quick toggle for Enable/Disable boot launch |
| `echo memory` | Manage or clear your local conversational history |
| `echo plugins` | Manage, enable, or generate new AI capabilities |

## Project structure

```text
Echo/
├── cli.js          # CLI entry point
├── main/           # Electron main process and preload
├── services/       # Voice (Whisper), model providers, system actions
├── utils/          # Shared helpers
├── echo-docs/      # Documentation site
└── ui/             # Interface (HTML, CSS, renderer)
```

## Contributing

Fork the repo, create a branch, commit your change, and open a pull request.

## License

MIT. See `LICENSE`.

Built by [Muhammad Usman](https://github.com/MuhammadUsmanGM). Bug reports and feature requests: [GitHub issues](https://github.com/MuhammadUsmanGM/Echo/issues).
