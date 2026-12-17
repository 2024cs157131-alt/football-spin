const { chromium } = require("playwright");
const buildInit = require("./chrome.js");
const fontCss = require("./fonts.js")();
const { formats } = require("./formats.js");
const timeline = require("./timeline.js");
const GAME = "file:///home/claude/football-spin/public/index.html";

/* Opens the real game with promo chrome injected and returns helpers. */
async function open(browser, fmt, opts = {}) {
  const cfg = formats[fmt];
  const page = await browser.newPage(Object.assign({
    viewport: { width: cfg.css[0], height: cfg.css[1] },
    deviceScaleFactor: opts.dsf || 2,
  }, opts.ctx || {}));
  const errs = [];
  page.on("pageerror", e => errs.push(e.message));
  await page.addInitScript(buildInit(cfg, fontCss));
  await page.goto(GAME);
  await page.waitForTimeout(1000);
  // frame the cabinet only once everything (fonts, bet grid) has rendered
  const box = await page.evaluate(() => window.promo.fit());
  if (opts.verbose) console.log(fmt, "fit:", JSON.stringify(box));
  const call = (fn, arg) => page.evaluate(
    ([f, a]) => window.promo[f](a), [fn, arg]);
  const P = {
    cap: h => call("cap", h), amt: h => call("amt", h), cta: () => call("cta"),
    chip: v => call("chip", v), bet: k => call("bet", k), spin: () => call("spin"),
    label: () => call("label"),
    boards: () => page.evaluate(() => window.promo.boards()),
    fit: () => page.evaluate(() => window.promo.fit()),
  };
  return { page, P, cfg, errs };
}

/* Runs the take in real time, calling back at each requested offset. */
async function run(page, P, marks, onMark) {
  const steps = timeline(P);
  const t0 = Date.now();
  const wait = async ms => {
    const d = ms - (Date.now() - t0);
    if (d > 0) await page.waitForTimeout(d);
  };
  const events = steps.filter(s => s[1]).map(s => ({ at: s[0], fn: s[1] }))
    .concat((marks || []).map(m => ({ at: m, mark: m })))
    .sort((a, b) => a.at - b.at);
  for (const e of events) {
    await wait(e.at);
    if (e.fn) await e.fn();
    if (e.mark !== undefined && onMark) await onMark(e.mark);
  }
  await wait(steps[steps.length - 1][0]);
  return Date.now() - t0;
}

module.exports = { open, run, formats, GAME };
