// NPC 头部渲染回归测试：字符串 id（npc-* / pet-*）曾导致 Math.sin(NaN) 使头部被跳过。
// 直接读取渲染器里每个角色精灵的 canvas，检测头部区域是否存在肤色 / 头发像素。
// 用法：先 npm install puppeteer-core --no-save（仅测试用），再 node scripts/test-npc-head.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(ROOT, 'package.json'));
let puppeteer;
try { puppeteer = require('puppeteer-core'); }
catch { console.error('需要 puppeteer-core：npm install puppeteer-core --no-save'); process.exit(2); }

// 找一个可用的 Chrome / Edge
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((p) => { try { return fs.existsSync(p); } catch { return false; } });
if (!executablePath) { console.error('找不到 Chrome / Edge，请设置 CHROME_PATH'); process.exit(2); }

const PORT = Number(process.env.TEST_PORT || 39981);
const HOST = '127.0.0.1';
const URL = `http://${HOST}:${PORT}/`;
const server = spawn(process.execPath, [path.join(ROOT, 'server/index.js')], {
  cwd: ROOT,
  env: { ...process.env, RAINY_NO_PERSIST: '1', PORT: String(PORT), HOST },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stderr.on('data', () => {});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  PASS', name, extra); }
  else { fail++; console.log('  FAIL', name, extra); }
};

try {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${URL}healthz`)).ok) break; } catch {}
    await sleep(100);
  }
  const browser = await puppeteer.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-gpu', '--mute-audio'],
    headless: true,
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(700);
  await page.evaluate(() => { const i = document.querySelector('#nameInput'); if (i) i.value = '头部测试'; });
  const btn = await page.$('#btnEnter'); if (btn) await btn.click();
  await sleep(1800);

  console.log('\n=== NPC 头部渲染 ===');
  // 头部逻辑画布中心 (60, ~78.5)，物理像素 (120, ~157)，半径约 10*2=20。取 (96..152, 132..184) 区域。
  const heads = await page.evaluate(() => {
    const r = window.__RAINY__.renderer;
    const out = [];
    for (const [id, obj] of r.players) {
      const sid = String(id);
      if (!sid.startsWith('npc-')) continue;
      const canvas = obj.tex && obj.tex.image;
      if (!canvas) continue;
      const g = canvas.getContext('2d');
      const d = g.getImageData(96, 132, 56, 52).data;
      let skin = 0, darkHair = 0, any = 0;
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i], G = d[i + 1], B = d[i + 2], A = d[i + 3];
        if (A < 40) continue;
        any++;
        // 肤色 #f2c8a3 (242,200,163) 与 #e7b48d 附近
        if (R > 190 && G > 140 && G < 220 && B > 100 && B < 200 && R > G && G > B) skin++;
        if (R < 90 && G < 80 && B < 100) darkHair++;
      }
      out.push({ id: sid, skin, darkHair, any });
    }
    return out;
  });
  console.log('  samples:', JSON.stringify(heads));
  ok('渲染出 6 个 NPC 精灵', heads.length === 6);
  ok('每个 NPC 头部都有肤色像素', heads.length > 0 && heads.every((h) => h.skin > 30),
    heads.map((h) => `${h.id}:${h.skin}`).join(' '));
  ok('每个 NPC 头部都有深色头发像素', heads.length > 0 && heads.every((h) => h.darkHair > 20),
    heads.map((h) => `${h.id}:${h.darkHair}`).join(' '));
  ok('浏览器无报错', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();
} catch (e) {
  fail++;
  console.log('  EXCEPTION', e && e.stack ? e.stack : e);
} finally {
  server.kill('SIGTERM');
}
console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
process.exit(fail ? 1 : 0);
