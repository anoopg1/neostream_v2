const { spawn } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DASHBOARD = path.join(ROOT, 'dashboard');
const IS_WINDOWS = process.platform === 'win32';

console.log('╔══════════════════════════════════╗');
console.log('║        NeoStream Starting        ║');
console.log('║  Bot  |  API  |  Dashboard       ║');
console.log('╚══════════════════════════════════╝');

function spawnProc(name, cmd, args, cwd) {
  const opts = IS_WINDOWS
    ? { shell: true, detached: false, stdio: 'inherit', cwd }
    : { shell: true, stdio: 'inherit', cwd };

  const child = spawn(cmd, args, opts);

  child.on('error', (err) => {
    console.error('[' + name + '] failed to start:', err.message);
  });

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error('[' + name + '] exited with code:', code);
    }
  });

  return child;
}

spawnProc('bot', 'node', ['bot/index.js'], ROOT);
spawnProc('api', 'node', ['api/index.js'], ROOT);
spawnProc('dashboard', 'npm', ['run', 'dev'], DASHBOARD);
