// 无头 Chrome 驱动，零依赖。一个 Chrome 进程，每个 page() 是一个独立标签页。
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
export async function launch() {
  if (!CHROME) throw new Error('没找到 Chrome，请用环境变量 CHROME 指定路径');
  const dir = mkdtempSync(path.join(tmpdir(), 'aem-')), p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  process.on('exit', () => p.kill('SIGKILL'));
  const url = await new Promise((ok, no) => { let b = ''; p.stderr.on('data', (d) => { b += d; const m = /ws:\/\/\S+/.exec(b); if (m) ok(m[0]); }); p.on('exit', () => no(new Error('Chrome 没起来'))); });
  const ws = new WebSocket(url); await new Promise((r) => (ws.onopen = r)); let id = 0; const wait = new Map(), on = new Map();
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else if (on.has(m.sessionId)) on.get(m.sessionId)(m); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const i = ++id; wait.set(i, [ok, no]); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  return {
    async page({ width = 1280, height = 800, dpr = 1, touch = false } = {}) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), S = (m, q) => send(m, q, sessionId), errors = [], requests = []; let loaded;
      on.set(sessionId, (m) => { const q = m.params; if (m.method === 'Runtime.exceptionThrown') errors.push(q.exceptionDetails.exception?.description || q.exceptionDetails.text); else if (m.method === 'Runtime.consoleAPICalled' && q.type === 'error') errors.push(q.args.map((a) => a.value ?? a.description).join(' ')); else if (m.method === 'Network.requestWillBeSent' && !/^(data|blob|file|about):/.test(q.request.url)) requests.push(q.request.url); else if (m.method === 'Page.loadEventFired' && loaded) loaded(); });
      await S('Runtime.enable'); await S('Page.enable'); await S('Network.enable'); await S('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: touch }); if (touch) await S('Emulation.setTouchEmulationEnabled', { enabled: true });
      const pg = { send: S, errors, requests, async goto(u) { const l = new Promise((r) => (loaded = r)); await S('Page.navigate', { url: u }); await l; }, async eval(js) { const r = await S('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; }, async shot(format = 'jpeg', quality = 88) { return Buffer.from((await S('Page.captureScreenshot', { format, quality: format === 'png' ? undefined : quality })).data, 'base64'); }, async mouse(type, x, y) { await S('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 }); }, async key(key, code) { await S('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key, windowsVirtualKeyCode: code }); await S('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: code }); }, async close() { await send('Target.closeTarget', { targetId }); } };
      return pg;
    },
    async close() { try { await send('Browser.close'); } catch { /* 已经关了 */ } await new Promise((r) => setTimeout(r, 150)); p.kill('SIGKILL'); rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); },
  };
}
