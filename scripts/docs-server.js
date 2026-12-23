const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const chalk = require('chalk');

const PREFERRED_PORTS = [1138, 1139, 1140, 1141];
const DOCS_DIR = path.join(__dirname, '..', 'echo-docs', 'dist');

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.woff': 'application/font-woff',
  '.ttf': 'application/font-ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.otf': 'application/font-otf',
  '.wasm': 'application/wasm'
};

function startServer(portIndex = 0) {
  if (portIndex >= PREFERRED_PORTS.length) {
    console.log(chalk.red('\nNo port is available for the local docs.'));
    console.log(chalk.gray('Checked ports: ' + PREFERRED_PORTS.join(', ')));
    return;
  }

  const PORT = PREFERRED_PORTS[portIndex];

  const index = path.join(DOCS_DIR, 'index.html');
  const hasSite = fs.existsSync(index);
  const readme = path.join(__dirname, '..', 'README.md');

  const server = http.createServer((req, res) => {
    let requestedPath;
    try {
      requestedPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end();
      return;
    }

    if (!hasSite) {
      fs.readFile(readme, (error, data) => {
        if (error) res.writeHead(404).end('Documentation is unavailable.');
        else res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end(data);
      });
      return;
    }

    let filePath = path.resolve(DOCS_DIR, '.' + requestedPath);
    if (filePath !== DOCS_DIR && !filePath.startsWith(DOCS_DIR + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    if (!fs.statSync(filePath, { throwIfNoEntry: false })?.isFile()) filePath = index;

    const extname = String(path.extname(filePath)).toLowerCase();
    const contentType = MIME_TYPES[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
      if (error) {
        res.writeHead(500);
        res.end(`Server Error: ${error.code}`);
      } else {
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(content, 'utf-8');
      }
    });
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(chalk.yellow(`⚠️  Port ${PORT} is in use, attempting next available port...`));
      startServer(portIndex + 1);
    } else {
      console.log(chalk.red(`\n❌ Server error: ${err.message}`));
    }
  });

  server.listen(PORT, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${PORT}`;
    console.log(chalk.cyan.bold('\nEcho docs'));
    console.log(chalk.white(`  Server running at: ${chalk.underline(url)}`));
    if (PORT !== PREFERRED_PORTS[0]) {
      console.log(chalk.yellow(`  (Port ${PREFERRED_PORTS[0]} was occupied)`));
    }
    console.log(chalk.gray('  Press Ctrl+C to stop the server.\n'));

    const launch = process.platform === 'win32'
      ? ['cmd.exe', ['/c', 'start', '', url]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]];
    execFile(...launch, (error) => {
      if (error) console.log(chalk.gray('Open the address above in your browser.'));
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
