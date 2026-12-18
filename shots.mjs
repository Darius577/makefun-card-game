// Screenshot SEALFALL's four scenes (shots.json) at 1280x800 with
// headless Chrome over CDP. Each scene is a seeded ?shot= still; the
// page flags window.__shotReady when its first frame is drawn.
//   node shots.mjs
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const here = new URL('.', import.meta.url).pathname;
const gameDir = join(here, 'game');
const scenes = JSON.parse(await readFile(join(here, 'shots.json'), 'utf8'));
const CHROME = '/home/hatch/workspace/.tmp/chrome-test/chrome-linux64/chrome';
const PORT = 8901;
const DEBUG = 9226;
const MAX = 262144;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = join(gameDir, normalize(path));
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((done) => server.listen(PORT, '127.0.0.1', done));

const chrome = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${DEBUG}`, '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

async function debuggerUrl() {
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* chrome still starting */ }
    await sleep(200);
  }
  throw new Error('chrome debugger never came up');
}

const ws = new WebSocket(await debuggerUrl());
await new Promise((done) => ws.addEventListener('open', done, { once: true }));
let nextId = 0;
const pending = new Map();
const pageErrors = [];
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    pageErrors.push(JSON.stringify(msg.params).slice(0, 300));
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails).slice(0, 300));
  return result.result?.value;
};

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 800, deviceScaleFactor: 1, mobile: false,
  });
  for (const scene of scenes) {
    await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/${scene.query}` });
    let ready = false;
    for (let i = 0; i < 150 && !ready; i++) {
      await sleep(200);
      ready = await evaluate('window.__shotReady === true').catch(() => false);
    }
    if (!ready) throw new Error(`${scene.name}: page never flagged ready`);
    await sleep(350); // let a few frames paint
    const state = await evaluate(
      'JSON.stringify({screen: window.__sealfall.screen, counts: window.__sealfall.counts()})',
    );
    let quality = 88;
    for (;;) {
      const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality });
      const bytes = Buffer.from(shot.data, 'base64');
      if (bytes.length <= MAX || quality <= 45) {
        await writeFile(join(here, 'screenshots', scene.name), bytes);
        console.log(`${scene.name}: ${bytes.length} bytes q${quality} ${state}`);
        break;
      }
      quality -= 8;
    }
  }
  if (pageErrors.length) throw new Error(`page errors: ${pageErrors.join(' | ')}`);
} finally {
  ws.close();
  chrome.kill('SIGKILL');
  server.close();
}
