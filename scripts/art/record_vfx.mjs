// Records a hero's VFX from the web build's gallery into an MP4 for the owner: every key played in turn at a chosen speed,
// The clip is cropped to the board around the two rows of cards (crop=800:450:240:120 of the 1280x720 page).
// captured with Chrome's screencast (raw CDP, no playwright package), then encoded by ffmpeg with a title card per key.
// Needs: the web build served on :7457 (cocos/build/web-desktop), CHROME_EXE (a Chromium), ffmpeg on PATH, python + Pillow.
// Usage: node scripts/art/record_vfx.mjs <hero> <variant|-> <outDir> [speed=0.6] [key:seconds | scenario:<name>:seconds ...]
//        [--crop=W:H:X:Y] [--name=<clip name>]
//   e.g. node scripts/art/record_vfx.mjs malus malus-v1 art/style-test/heroes/malus/vfx/clips 0.6
//   A `scenario:<name>:<seconds>` key plays a gallery scenario (window.__vfxScenario) on the match screen; every key is recorded
//   until the gallery is idle again (window.__vfxIdle), at most its seconds (scenarios: real seconds; keys: effect seconds at
//   speed 1). --crop is in the 1280x720 page (default 800:450:240:120, the two rows of cards); --name names the MP4.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const argv = process.argv.slice(2);
const flag = (n) => argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const [hero, variant, outArg, speedArg, ...keyArgs] = argv.filter((a) => !a.startsWith("--"));
const CROP = flag("crop") ?? "800:450:240:120";
if (!hero || !outArg) {
  console.error("usage: node scripts/art/record_vfx.mjs <hero> <variant|-> <outDir> [speed] [key:seconds ...]");
  process.exit(1);
}
const SPEED = Number(speedArg ?? 0.6);
const out = resolve(outArg);
const tag = flag("name") ?? (variant && variant !== "-" ? variant : hero);
const frames = join(out, `${tag}-frames`);
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const CHROME = process.env.CHROME_EXE ?? "C:/Users/Hi/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe";
const PORT = Number(process.env.CDP_PORT ?? 9338);
const proc = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`, "--window-size=1440,960", "--force-device-scale-factor=1",
  ...(argv.includes("--gpu") ? ["--use-angle=d3d11", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]),
  "--ignore-gpu-blocklist", "--headless=new", `--user-data-dir=${join(frames, ".chrome")}`, "about:blank",
], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(300);
  try {
    target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
  } catch {}
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const waiting = new Map();
let onFrame = null;
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.exceptionThrown") console.warn("Cocos error:", m.params.exceptionDetails.exception?.description?.slice(0,400));
  if (m.method === "Runtime.consoleAPICalled" && ["error","warning"].includes(m.params.type))
    console.warn("Cocos:", m.params.args.map(a=>a.value ?? a.description).join(" ").slice(0,260));
  if (m.id && waiting.has(m.id)) (waiting.get(m.id))(m), waiting.delete(m.id);
  if (m.method === "Page.screencastFrame") {
    send("Page.screencastFrameAck", { sessionId: m.params.sessionId });
    onFrame?.(m.params);
  }
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (expr) => (await send("Runtime.evaluate", { expression: expr, returnByValue: true })).result?.result?.value;
await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send("Page.enable");
await send("Runtime.enable");
const url = `http://127.0.0.1:${Number(process.env.VFX_PORT ?? 7457)}/index.html?vfx&hero=${hero}` + (variant && variant !== "-" ? `&variant=${variant}` : "");
const navigation = await send("Page.navigate", { url });
if (navigation.error || navigation.result?.errorText) {
  proc.kill();
  throw Error(navigation.result?.errorText ?? navigation.error.message);
}
for (let i = 0; i < 120; i++) {
  await sleep(500);
  if (await evalJs("typeof window.__vfxPlay === 'function'")) break;
}
if (!await evalJs("typeof window.__vfxPlay === 'function'")) {
  proc.kill();
  throw Error("Gallery did not start");
}
await sleep(3000);
const keys = keyArgs.length
  ? keyArgs.map((k) => {
      const parts = k.split(":");
      if (parts[0] === "scenario") return [`scenario:${parts.slice(1, -1).join(":")}`, Number(parts.at(-1) ?? 12)];
      return [parts[0], Number(parts[1] ?? 2)];
    })
  : (await evalJs("JSON.stringify(window.__vfxKeys ? window.__vfxKeys() : [])")) ? JSON.parse(await evalJs("JSON.stringify(window.__vfxKeys ? window.__vfxKeys() : [])")).map((k) => [k, 2.5]) : [];
if (!keys.length) { console.error("no keys: pass key:seconds arguments"); process.exit(1); }
const callOf = (k) => (k.startsWith("scenario:") ? `window.__vfxScenario(${JSON.stringify(k.slice(9))})` : `window.__vfxPlay(${JSON.stringify(k)}, 2)`);
const idle = async () => (await evalJs("window.__vfxIdle === true")) === true;
await evalJs(`window.__vfxSetSpeed && window.__vfxSetSpeed(1); 0`);
if (!argv.includes("--warm-first")) for (const [k] of keys) { await evalJs(`${callOf(k)}; 0`); await sleep(2500); } // warm textures
await evalJs(`window.__vfxSetSpeed && window.__vfxSetSpeed(${SPEED}); 0`);
const segments = [];
for (const [k, span] of keys) {
  const shots = [];
  onFrame = (p) => shots.push({ t: p.metadata.timestamp, data: p.data });
  // wait until the previous run is over, so no frame of it opens this segment
  for (let i = 0; i < 100 && !(await idle()); i++) await sleep(200);
  await evalJs(`window.__vfxScale = ${SPEED}; ${callOf(k)}; window.__vfxScale = ${SPEED}; 0`);
  await send("Page.startScreencast", { format: "jpeg", quality: 94, everyNthFrame: 1 });
  const cap = (k.startsWith("scenario:") ? span : span / SPEED) * 1000 + 600;
  const t0 = Date.now();
  await sleep(800);
  while (Date.now() - t0 < cap && !(await idle())) await sleep(200);
  await sleep(700);
  await send("Page.stopScreencast");
  onFrame = null;
  const dir = join(frames, `${segments.length}-${k.replace(/[^a-z0-9_-]+/gi, "_")}`);
  mkdirSync(dir, { recursive: true });
  // concat list with real durations, so the clip keeps the true timing whatever the capture rate was
  let list = "";
  shots.forEach((s, i) => {
    const f = join(dir, `${String(i).padStart(5, "0")}.jpg`);
    writeFileSync(f, Buffer.from(s.data, "base64"));
    const d = i + 1 < shots.length ? Math.max(0.01, shots[i + 1].t - s.t) : 0.1;
    list += `file '${f.replace(/\\/g, "/")}'\noption framerate 1000\nduration ${d.toFixed(3)}\n`;
  });
  writeFileSync(join(dir, "list.txt"), list);
  segments.push({ k, dir, n: shots.length });
  console.log(tag, k, shots.length, "frames");
  if (shots.length < 2 || !(await idle())) {
    ws.close();
    proc.kill();
    throw Error("Incomplete scene " + k);
  }
}
const errs = await evalJs("(window.__errs||[]).join('\\n')");
if (errs) console.log("page errors:", errs);
ws.close();
proc.kill();
// drop the throwaway Chrome profile (~90 MB per clip; filled D: on 2026-12-05). Retry while Chrome lets go of its files.
for (let i = 0; i < 10 && existsSync(join(frames, ".chrome")); i++) {
  try { rmSync(join(frames, ".chrome"), { recursive: true, force: true }); } catch { await new Promise((r) => setTimeout(r, 500)); }
}
// title cards (python + Pillow) and the final MP4
const parts = [];
for (const { k, dir } of segments) {
  const card = join(dir, "title.png");
  spawnSync("python", ["-c", `from PIL import Image, ImageDraw, ImageFont
im = Image.new("RGB", (1280, 720), (14, 20, 28)); d = ImageDraw.Draw(im)
try: f = ImageFont.truetype("arial.ttf", 54); g = ImageFont.truetype("arial.ttf", 30)
except OSError: f = g = ImageFont.load_default()
d.text((640, 330), ${JSON.stringify(k.replace(/^scenario:/, ""))}, fill=(240, 230, 200), font=f, anchor="mm")
d.text((640, 400), ${JSON.stringify(`${tag} · speed ${SPEED}`)}, fill=(150, 160, 170), font=g, anchor="mm")
im.save(${JSON.stringify(card.replace(/\\/g, "/"))})`]);
  const seg = join(dir, "seg.mp4");
  // encoded twice at most: on Windows an encode now and then leaves an empty file
  for (let attempt = 0; attempt < 2 && !(existsSync(seg) && statSync(seg).size > 0); attempt++) spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-t", "1.2", "-i", card, "-f", "concat", "-safe", "0", "-i", join(dir, "list.txt"),
    "-filter_complex", `[0:v]scale=1280:720,setsar=1,fps=30[a];[1:v]crop=${CROP},scale=1280:720,setsar=1,fps=30[b];[a][b]concat=n=2:v=1[v]`, "-map", "[v]",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", seg]);
  if (!existsSync(seg) || !statSync(seg).size) throw Error("Empty recording: " + seg);
  parts.push(seg);
}
const listAll = join(frames, "all.txt");
writeFileSync(listAll, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
const mp4 = join(out, `${tag}.mp4`);
spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", listAll, "-c", "copy", mp4], { stdio: "inherit" });
if (!existsSync(mp4) || !statSync(mp4).size) throw Error("No encoded clip: " + mp4);
console.log("clip:", mp4);
process.exit(0);
