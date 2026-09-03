import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const root = path.dirname(fileURLToPath(import.meta.url));
const svgPath = path.join(root, "level_layout_draft.svg");
const outputDir = path.join(root, "level_images", "room_shells");

const rooms = [
  ["master-bedroom", 92, 72, 386, 474],
  ["elizabeths-bedroom", 182, 530, 296, 389],
  ["julias-bedroom", 182, 903, 296, 388],
  ["lucys-bedroom", 182, 1114, 296, 389],
  ["reading-music-room", 92, 1487, 301, 386],
  ["living-room", 377, 1487, 339, 386],
  ["dining-room", 706, 1487, 283, 386],
  ["kitchen", 973, 1487, 240, 386],
  ["boot-lobby", 1197, 1487, 336, 173],
  ["lobby-bathroom", 1197, 1644, 171, 229],
  ["utility-room", 1358, 1644, 175, 229],
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});

try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1950 },
    deviceScaleFactor: 2,
  });
  await page.goto(pathToFileURL(svgPath).href, { waitUntil: "load" });
  await page.evaluate(() => {
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = [
      ".movable-furniture { display: none !important; }",
      ".shell-omit { display: none !important; }",
      "#camera-reference-layer { display: none !important; }",
      "#legend { display: none !important; }",
    ].join("\n");
    document.documentElement.appendChild(style);
  });

  for (const [name, x, y, width, height] of rooms) {
    await page.screenshot({
      path: path.join(outputDir, `${name}.png`),
      clip: { x, y, width, height },
    });
  }
} finally {
  await browser.close();
}

console.log(`Rendered ${rooms.length} room shells to ${outputDir}`);
