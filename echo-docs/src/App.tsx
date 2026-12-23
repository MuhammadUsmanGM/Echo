import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Github, Moon, Sun } from 'lucide-react';

const repository = 'https://github.com/MuhammadUsmanGM/desktop-ai-assistant';
const navigation = [
  ['welcome', 'Overview'],
  ['setup', 'Get started'],
  ['hud', 'Use Echo'],
  ['voice-guide', 'Voice input'],
  ['intelligence', 'AI providers'],
  ['memory', 'Conversation history'],
  ['workflows', 'Workflows and reminders'],
  ['plugins-deep', 'Plugins'],
  ['config-guide', 'Settings'],
  ['startup', 'Launch at login'],
  ['cli', 'Commands'],
];

const commands = [
  ['echo-ai start', 'Open Echo. Setup runs on first launch.'],
  ['echo-ai setup', 'Choose a provider and configure Echo.'],
  ['echo-ai config', 'Open settings.'],
  ['echo-ai reminders --list', 'List scheduled reminders and tasks.'],
  ['echo-ai memory --clear', 'Clear local conversation history.'],
  ['echo-ai update --check', 'Check for updates.'],
  ['echo-ai docs', 'Open the local documentation.'],
  ['echo-ai --help', 'List commands and options.'],
];

function Terminal({ children }: { children: string }) {
  return <div className="code-container"><pre>{children}</pre></div>;
}

function DocSection({ id, children, onVisible }: {
  id: string;
  children: ReactNode;
  onVisible: (id: string) => void;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) onVisible(id);
    }, { threshold: 0.35 });
    observer.observe(section);
    return () => observer.disconnect();
  }, [id, onVisible]);

  return <section id={id} ref={ref} className="section">{children}</section>;
}

function App() {
  const [theme, setTheme] = useState('dark');
  const [activeSection, setActiveSection] = useState('welcome');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div className="docs-layout">
      <aside className="sidebar">
        <div className="logo-container">
          <img src="/logo.webp" className="logo-img" alt="Echo" />
        </div>
        <nav aria-label="Documentation">
          {navigation.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={`nav-item ${activeSection === id ? 'active' : ''}`}>
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <button
        className="theme-toggle"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <main className="content-area">
        <DocSection id="welcome" onVisible={setActiveSection}>
          <h1 className="hero-title">Echo</h1>
          <p className="hero-subtitle">A desktop assistant you can speak or type to.</p>
          <p className="text-content">Ask a question, open an app, search the web, or set a reminder from a floating orb.</p>
          <a href="#setup" className="docs-cta">Get started</a>
        </DocSection>

        <DocSection id="setup" onVisible={setActiveSection}>
          <h2 className="section-title">Get started</h2>
          <p className="text-content">Use Node.js 22.13 or later in the Node 22 line, or Node.js 24 or later.</p>
          <Terminal>{'npm install -g echo-ai-agent\necho-ai start'}</Terminal>
          <p className="text-content">On first launch, choose a provider, enter its API key, and select a voice engine.</p>
        </DocSection>

        <DocSection id="hud" onVisible={setActiveSection}>
          <h2 className="section-title">Use Echo</h2>
          <dl className="grid">
            <div className="point-row"><dt className="point-key">Speak</dt><dd className="point-val">Click the orb to start or stop listening.</dd></div>
            <div className="point-row"><dt className="point-key">Type</dt><dd className="point-val">Hover over the orb and choose the keyboard icon, or press Ctrl+K (Cmd+K on macOS). Press Esc to return to the orb.</dd></div>
            <div className="point-row"><dt className="point-key">Move the orb</dt><dd className="point-val">Drag the orb. Echo restores its position on desktops that support window positioning.</dd></div>
            <div className="point-row"><dt className="point-key">Show or hide</dt><dd className="point-val">Press Ctrl+Shift+E (Cmd+Shift+E on macOS).</dd></div>
          </dl>
        </DocSection>

        <DocSection id="voice-guide" onVisible={setActiveSection}>
          <h2 className="section-title">Voice input</h2>
          <dl className="grid">
            <div className="point-row"><dt className="point-key">Browser speech recognition</dt><dd className="point-val">Availability depends on your Electron build and platform.</dd></div>
            <div className="point-row"><dt className="point-key">Whisper Cloud</dt><dd className="point-val">Requires an OpenAI API key and an internet connection.</dd></div>
            <div className="point-row"><dt className="point-key">Whisper Local</dt><dd className="point-val">Install whisper.cpp with <code>whisper-cli</code> on PATH. Audio is transcribed on your machine. The transcript goes to your selected AI provider when you send a request.</dd></div>
          </dl>
        </DocSection>

        <DocSection id="intelligence" onVisible={setActiveSection}>
          <h2 className="section-title">AI providers</h2>
          <p className="text-content">Choose Google Gemini, OpenAI, Anthropic Claude, or DeepSeek during setup. Each provider requires its own API key.</p>
          <p className="text-content">Use <code>echo-ai config</code> to change the active model, then reopen Echo.</p>
        </DocSection>

        <DocSection id="memory" onVisible={setActiveSection}>
          <h2 className="section-title">Conversation history</h2>
          <p className="text-content">Echo stores conversation history locally and can send recent messages to your selected model as context. Use <code>echo-ai memory</code> to view, disable, or clear history.</p>
        </DocSection>

        <DocSection id="workflows" onVisible={setActiveSection}>
          <h2 className="section-title">Workflows and reminders</h2>
          <p className="text-content">Use <code>echo-ai workflows</code> to save a sequence of actions such as opening an app and a website. The workflow plugin can run it by name.</p>
          <Terminal>{'echo-ai reminders --add "Call Sam" --time "tomorrow at 9am"'}</Terminal>
          <p className="text-content">Keep Echo running to receive reminders.</p>
        </DocSection>

        <DocSection id="plugins-deep" onVisible={setActiveSection}>
          <h2 className="section-title">Plugins</h2>
          <p className="text-content">Use <code>echo-ai plugins</code> to list, enable, or disable plugins. Run <code>echo-ai plugins --create</code> to create a starter file.</p>
        </DocSection>

        <DocSection id="config-guide" onVisible={setActiveSection}>
          <h2 className="section-title">Settings</h2>
          <p className="text-content">Run <code>echo-ai config</code> to manage voice, models, memory, plugins, updates, and notifications. Reopen Echo to apply settings to the running app.</p>
        </DocSection>

        <DocSection id="startup" onVisible={setActiveSection}>
          <h2 className="section-title">Launch at login</h2>
          <p className="text-content">Echo opens manually by default. Run <code>echo-ai startup --enable</code>, then launch Echo once to apply the setting on Linux or Windows. macOS requires a packaged app for login launch.</p>
        </DocSection>

        <DocSection id="cli" onVisible={setActiveSection}>
          <h2 className="section-title">Commands</h2>
          <dl className="grid">
            {commands.map(([command, description]) => (
              <div key={command} className="point-row">
                <dt className="point-key"><code>{command}</code></dt>
                <dd className="point-val">{description}</dd>
              </div>
            ))}
          </dl>
        </DocSection>

        <footer className="footer">
          <a href={repository} className="social-link"><Github size={18} aria-hidden="true" /> Source code</a>
          <span> · </span>
          <a href={`${repository}/issues`} className="social-link">Report an issue</a>
          <p className="footer-text">Built by Muhammad Usman.</p>
        </footer>
      </main>
    </div>
  );
}

export default App;
