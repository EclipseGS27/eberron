// node tools/icons/render_portraits.cjs  (with `npm run dev` running) → assets/icons/portrait/<model>.png
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 300, height: 300 } });
  await p.goto('http://localhost:5173/tools/icons/portraits.html');
  await p.waitForFunction(() => window.ready, null, { timeout: 180000 });
  const all = await p.evaluate(() => window.renderAll());
  const dir = path.join(__dirname, '..', '..', 'assets', 'icons', 'portrait');
  fs.mkdirSync(dir, { recursive: true });
  for (const [k, v] of Object.entries(all)) fs.writeFileSync(path.join(dir, k + '.png'), Buffer.from(v.split(',')[1], 'base64'));
  console.log(Object.keys(all).length, 'portraits');
  await b.close();
})();
