/* Look before rendering: the busiest moments, at full output size. */
const { chromium } = require("playwright");
const { open, run } = require("./drive.js");
const fmt = process.argv[2] || "9x16";
const MARKS = [2900, 6000, 10000, 20000, 30000, 37000, 42000];
(async () => {
  const b = await chromium.launch();
  const { page, P, errs } = await open(b, fmt, { verbose:true });
  let n = 0;
  await run(page, P, MARKS, async m => {
    await page.screenshot({ path: `shot-${fmt}-${String(++n).padStart(2,"0")}-${m}.jpg`,
                            type: "jpeg", quality: 92 });
  });
  console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors");
  await b.close();
})();
