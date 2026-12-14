// Renders HUD icons from the GLB models: npm run dev -- --port 5174, then node tools/render-icons.cjs.
// Writes assets/icons/<model>.png (square, transparent). Needs Playwright with Chromium.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '..', 'assets', 'icons');
const BUST = /^(aaren|ruehnar|undying_legionary|augmented_death_knight|clanspear|tribal_mender|rhodar_colossus)$/;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const names = fs.readdirSync(path.join(__dirname, '..', 'assets', 'models')).filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 256, height: 256 } });
  await p.goto('http://localhost:5174/tools/model-preview.html');
  await p.addStyleTag({ content: '#c{width:256px!important;height:256px!important}' });
  await p.evaluate(() => { const c = document.getElementById('c'); c.width = 256; c.height = 256; });
  await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
  await p.evaluate(() => window.icon('aaren', true)); // warm-up
  for (const n of names) {
    await p.evaluate(([n, bust]) => window.icon(n, bust), [n, BUST.test(n)]);
    await p.waitForTimeout(80);
    await p.locator('#c').screenshot({ path: path.join(out, n + '.png'), omitBackground: true });
  }
  await b.close();
  console.log(names.length, 'icons');
})();
