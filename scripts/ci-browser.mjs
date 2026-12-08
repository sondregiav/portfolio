import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium } from 'playwright';
import { BASE } from '../site-config.mjs';
import { routeMeta } from '../src/route-meta.js';

const dist = resolve('dist');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.json':'application/json','.webmanifest':'application/manifest+json'};
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (!pathname.startsWith(BASE)) { res.writeHead(404); res.end(); return; }
    let file = resolve(dist, pathname.slice(BASE.length) || 'index.html');
    if (file !== dist && !file.startsWith(dist + sep)) { res.writeHead(403); res.end(); return; }
    let status = 200;
    try { if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html'); await stat(file); }
    catch { file = resolve(dist, '404.html'); status = 404; }
    const body = await readFile(file);
    res.writeHead(status, {'Content-Type': types[extname(file)] || 'application/octet-stream'});
    res.end(body);
  } catch { res.writeHead(500); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const root = 'http://127.0.0.1:' + server.address().port + BASE;
let browser;
try {
  browser = await chromium.launch({headless:true});
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const route of Object.keys(routeMeta)) {
    await page.goto(root + '#/' + route);
    await page.locator('main h1').waitFor();
    await page.waitForFunction(t => document.title === t, routeMeta[route].title);
    await page.reload();
    await page.locator('main h1').waitFor();
    await page.waitForFunction(t => document.title === t, routeMeta[route].title);
  }
  await page.goto(root + '#/');
  await page.locator('main h1').waitFor();
  await page.evaluate(() => { window.__spaDocumentMarker = 17; });
  await page.locator('a[href="#/work/"]').first().click();
  await page.waitForFunction(t => document.title === t, routeMeta['work/'].title);
  assert.equal(await page.evaluate(() => window.__spaDocumentMarker),17);
  await page.goBack();
  await page.waitForFunction(t => document.title === t, routeMeta[''].title);
  await page.goForward();
  await page.waitForFunction(t => document.title === t, routeMeta['work/'].title);
  await page.goto(root + '#/contact/?service=Landing%20pages');
  await page.waitForFunction(() => document.querySelector('#service-select')?.value === 'Landing pages');
  await page.goto(root + 'services/landing-pages/');
  await page.waitForURL(root + '#/services/landing-pages/');
  await page.waitForFunction(t => document.title === t, routeMeta['services/landing-pages/'].title);
  await page.goto(root + '#/unknown/');
  await page.waitForFunction(t => document.title === t, routeMeta['404.html'].title);
  assert.deepEqual(errors,[]);
  console.log('All 14 routes and reloads, in-document navigation, history, service preselection, simulated GitHub Pages 404 redirect and unknown-route handling passed.');
} finally {
  await browser?.close();
  await new Promise(r => server.close(r));
}
