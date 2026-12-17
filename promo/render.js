/* Renders one placement.
 *
 * Frames come from the DevTools screencast, which hands over each frame the
 * browser actually paints. Driving a virtual clock and asking for a fresh
 * screenshot every 33ms was deterministic but cost over a second per frame -
 * forty minutes of rendering for forty seconds of video. The screencast runs
 * at real speed, and because every frame carries a timestamp the variable
 * arrival rate is resolved by giving ffmpeg an explicit duration per frame
 * rather than pretending they were evenly spaced.
 */
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const buildInit = require("./chrome.js");
const fontCss = require("./fonts.js")();
const { formats } = require("./formats.js");
const timeline = require("./timeline.js");

const GAME = "file:///home/claude/football-spin/public/index.html";
const FPS = 30;

const sh = (cmd, args) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"] });
  let err = ""; p.stderr.on("data", d => { err += d; if (err.length > 6000) err = err.slice(-3000); });
  p.on("close", c => c === 0 ? res() : rej(new Error(cmd + " exited " + c + "\n" + err)));
});

async function render(fmt) {
  const cfg = { ...formats[fmt] };
  /* the short cut opens on the win, so the winning spin has to come first */
  if (process.env.CUT === "short")
    cfg.spins = cfg.spins.filter(s => s.key === "lion").concat(cfg.spins);
  const [W, H] = cfg.out;
  const out = `safari-spin-${fmt}${process.env.CUT === "short" ? "-short" : ""}.mp4`;
  const tmp = out.replace(/\.mp4$/, ".part.mp4");
  const dir = `frames-${fmt}${process.env.CUT || ""}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir);

  const browser = await chromium.launch({ args: ["--disable-frame-rate-limit"] });
  const ctx = await browser.newContext({
    viewport: { width: cfg.css[0], height: cfg.css[1] },
    deviceScaleFactor: 2,
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(buildInit(cfg, fontCss));
  await page.goto(GAME);
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.promo.fit());

  const call = (fn, arg) => page.evaluate(([f, a]) => window.promo[f](a), [fn, arg]);
  const P = {
    cap: h => call("cap", h), amt: h => call("amt", h), cta: () => call("cta"),
    chip: v => call("chip", v), bet: k => call("bet", k), spin: () => call("spin"),
  };

  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async ev => {
    frames.push({ t: ev.metadata.timestamp, data: ev.data });
    try { await cdp.send("Page.screencastFrameAck", { sessionId: ev.sessionId }); } catch (e) {}
  });
  await cdp.send("Page.startScreencast",
    { format: "jpeg", quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 });

  const steps = timeline(P);
  const t0 = Date.now();
  for (const [at, fn] of steps) {
    const d = at - (Date.now() - t0);
    if (d > 0) await page.waitForTimeout(d);
    if (fn) await fn();
  }
  await cdp.send("Page.stopScreencast");
  await page.waitForTimeout(150);
  await browser.close();

  if (!frames.length) throw new Error("no frames captured");

  /* Each frame is held until the next one arrives, so a dropped frame shows as
     a slightly longer hold rather than a jump. */
  const base = frames[0].t;
  const list = [];
  for (let i = 0; i < frames.length; i++) {
    const name = path.join(dir, `f${String(i).padStart(5, "0")}.jpg`);
    fs.writeFileSync(name, Buffer.from(frames[i].data, "base64"));
    const next = i + 1 < frames.length ? frames[i + 1].t : frames[i].t + 1 / FPS;
    list.push(`file '${path.basename(name)}'\nduration ${(next - frames[i].t).toFixed(5)}`);
  }
  list.push(`file '${path.basename(path.join(dir, `f${String(frames.length - 1).padStart(5, "0")}.jpg`))}'`);
  fs.writeFileSync(path.join(dir, "list.txt"), list.join("\n") + "\n");

  await sh("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"),
    "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000", "-shortest",
    "-vf", `scale=${W}:${H}:flags=lanczos,fps=${FPS},format=yuv420p`,
    "-c:v", "libx264", "-crf", "19", "-preset", "medium",
    "-profile:v", "high", "-level", "4.0", "-g", String(FPS * 2),
    "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", tmp]);

  fs.renameSync(tmp, out);
  fs.rmSync(dir, { recursive: true, force: true });
  const secs = (frames[frames.length - 1].t - base);
  return { out, frames: frames.length, secs, errs };
}

(async () => {
  for (const fmt of (process.argv[2] ? [process.argv[2]] : Object.keys(formats))) {
    const t0 = Date.now();
    const r = await render(fmt);
    const kb = Math.round(fs.statSync(r.out).size / 1024);
    console.log(`${r.out}  ${r.frames} frames  ${r.secs.toFixed(1)}s  ${kb}KB  ` +
      `rendered in ${Math.round((Date.now()-t0)/1000)}s` +
      (r.errs.length ? `  PAGE ERRORS: ${r.errs.join(" | ")}` : ""));
  }
})();
