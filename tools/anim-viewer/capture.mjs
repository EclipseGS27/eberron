import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
const dir = "../../assets/previews/anim";
await mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: {
      width: process.env.SMOKE ? 1080 : 475,
      height: process.env.SMOKE ? 720 : 268,
    },
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err);
    console.error(err.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  await page.goto("http://localhost:5173/");
  await page.waitForFunction(() => window.lab, null, { timeout: 20000 });
  for (const a of await page.evaluate(() => Object.keys(lab.assets))) {
    if (process.env.SMOKE) continue;
    const png = await page.evaluate(async (a) => {
      const { show, select, assets, canvas, seek } = lab;
      await show(a);
      const clips = Object.entries(assets[a].clips);
      const sheet = document.createElement("canvas");
      sheet.width = 1100;
      sheet.height = clips.length * 158;
      const g = sheet.getContext("2d");
      g.fillStyle = "#121d28";
      g.fillRect(0, 0, sheet.width, sheet.height);
      for (const [i, [name, c]] of clips.entries()) {
        select(name, false);
        const y = i * 158;
        g.font = "bold 15px monospace";
        g.fillStyle = "#f6bd76";
        g.fillText(name, 10, y + 70);
        g.font = "12px monospace";
        g.fillStyle = "#9aafc1";
        g.fillText(a, 10, y + 92);
        const frames = [0, 0.2, 0.4, 0.6, 0.8, 1].map((x) =>
          Math.round(x * c.frames),
        );
        for (const [k, v] of Object.entries(c.events || {})) {
          const f = v.frame ?? v;
          if (f > 0 && f < c.frames)
            frames[Math.max(1, Math.min(4, Math.round((f / c.frames) * 5)))] =
              f;
        }
        for (const [j, f] of frames.entries()) {
          seek(f);
          g.drawImage(canvas, 181 + j * 153, y, 150, 150);
          g.fillText("f" + f, 185 + j * 153, y + 145);
        }
      }
      return sheet.toDataURL().split(",")[1];
    }, a);
    await writeFile(dir + "/" + a + ".png", Buffer.from(png, "base64"));
    console.log(a);
  }
  await page.evaluate(async () => {
    await document.getElementById("sync").onclick();
    lab.draw(0.05);
    await document.getElementById("walk").onclick();
    lab.draw(0.05);
    await lab.crowd();
    lab.draw(0.03);
    lab.draw(0.03);
  });
  if (process.env.SMOKE) await page.screenshot({ path: "/tmp/smoke.png" });
  console.log("Crowd rendered");
  if (errors.length) throw Error(errors.length + " errors");
} finally {
  await browser.close();
}
