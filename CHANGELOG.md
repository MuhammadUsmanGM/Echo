# Changelog

All notable changes to Echo are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.2.0] - 2026-12-23

### Added

- A compact, transparent voice orb with liquid animation that reacts to microphone input. Click to start or stop listening, or drag the orb to save its desktop position.
- A message box that opens on demand. Use the keyboard button or Ctrl+K (Cmd+K on macOS) to type, and press Esc to return to the orb.

### Changed

- Simplified the app, CLI, and documentation copy around the Echo name. The docs now open directly to the setup and usage guides.
- Updated the default models for Gemini, OpenAI, Anthropic, and DeepSeek. Cloud transcription now uses OpenAI’s file transcription model.
- Updated the supported Node.js versions to Node 22.13 or later in the Node 22 line, or Node 24 or later.

### Fixed

- First-time setup now saves settings and launches a single app instance through `echo-ai start`.
- Fixed recording and WAV conversion for cloud and local transcription, and improved handling of streamed provider responses.
- Desktop actions now show their results or errors. Echo asks for confirmation before running a terminal command requested by the model.
- Fixed bundled plugin registration and reminder loading so the running app picks up reminders added from the CLI.

## [1.1.0] - 2026-02-09

### 💎 The Emerald Update
- **Branding**: Complete overhaul to the "Emerald Green" premium identity.
- **Voice Intelligence**: Integrated **Whisper Cloud** and **Whisper Local** (Private STT) with automated setup.
- **UI Architecture**: Enhanced Holographic HUD with neural connection animations and frequency-band audio visualization.
- **Documentation**: Launched the React-based **Documentation Hub** (`echo docs`) with advanced system guides.
- **Intelligence**: Added multi-model support for **OpenAI**, **Anthropic**, and **DeepSeek**.
- **Onboarding**: Re-engineered the `echo setup` wizard with automated application launch and startup management.
- **System**: Implemented dynamic port management for the local documentation server.

## [1.0.5] - 2026-02-07

### 🛡️ Security & Reliability Updates
- **Security**: Replaced `eval()` in plugins with safer `Function` constructor validation.
- **Security**: Added input sanitization for system commands to prevent injection attacks.
- **Architecture**: Implemented `electron-log` for robust error logging.
- **DX**: Added ESLint, Prettier, and Jest configuration for better development practices.
- **CI/CD**: Added GitHub Actions workflow for automated testing and linting.
- **UX**: Improved accessibility (ARIA labels) and added specific help instructions to the AI.

## [1.0.0] - 2026-02-07

### 🎉 Initial Release

#### Added
- ✨ Beautiful holographic UI with animated blobs and rings
- 🧠 Google Gemini 2.0 Flash Lite integration for AI-powered commands
- 🎤 Voice control using Web Speech API
- 🔊 Text-to-speech responses
- 🎨 6 stunning themes (Cyan, Purple, Green, Gold, Red, Blue)
- 💻 Cross-platform support (Windows, macOS, Linux)
- ⚙️ Interactive setup wizard
- 🔧 Configuration management system
- ⌨️ Global hotkey support (Ctrl+Shift+E)
- 📦 npm package with CLI interface
- 🌐 Web search functionality
- 📁 File and folder management
- 📸 Screenshot capability
- 🖥️ System information queries
- ⏰ Time and date commands
- 📂 Directory listing
- 🔗 URL opening in default browser

#### Features
- Transparent, always-on-top window
- Customizable window position (5 presets)
- Customizable window size (3 sizes)
- Real-time audio visualization
- Persistent configuration storage
- Post-install welcome message
- Comprehensive CLI commands

#### Documentation
- Professional README with badges
- MIT License
- Setup guide
- Command examples
- Configuration documentation

---

## [Unreleased]

### Planned Features
- [ ] Plugin system for custom commands
- [ ] Cloud sync for settings
- [ ] Multi-language support
- [ ] Custom wake word detection
- [ ] Advanced automation workflows
- [ ] Mobile companion app
- [ ] Integration with smart home devices
- [ ] Voice training for better recognition

---

## Version History

### Version 1.0.0 - Initial Release
The first public release of Echo AI Agent, featuring a complete JARVIS-inspired desktop assistant with voice control, AI intelligence, and beautiful UI.

---

[1.0.0]: https://github.com/MuhammadUsmanGM/Echo-Neural-Interface/releases/tag/v1.0.0
