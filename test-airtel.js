const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  let fails = 0;
  const check = (n, ok, d) => { if(!ok) fails++; console.log((ok?"  PASS  ":"  FAIL  ")+n+(ok?"":"  -> "+d)); };

  // an Airtel player: login number 0733..., no M-Pesa number nominated yet
  const p = await b.newPage({ viewport:{width:430,height:950}, deviceScaleFactor:2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    localStorage.setItem("fs_token","t"); localStorage.setItem("fs_sound","off");
    window.__saved = null;
    window.fetch = (u, o) => {
      const J = d => Promise.resolve({ok:true,status:200,json:()=>Promise.resolve(d)});
      const url = String(u);
      if (url.endsWith("/api/me")) return J({balance:0,winnings:0,live:true,
        phone:"254733445566", mpesa_phone: window.__saved, mpesa_locked:false,
        full_name:"Victor Langat", min_deposit:20, max_deposit:100000, pool:100000,
        bonus:10000, bonus_min:10000, bonus_given:false, bonus_wager_left:0});
      if (url.endsWith("/api/mpesa-number")) {
        window.__saved = "254725823064"; return J({ok:true});
      }
      if (url.endsWith("/api/jackpot")) return J({pool:100000});
      if (url.endsWith("/api/winners")) return J([]);
      return J({});
    };
  });
  await p.goto('file:///home/claude/football-spin/public/index.html');
  await p.waitForTimeout(900);
  await p.click('#depositBtn');
  await p.waitForTimeout(400);

  const before = await p.evaluate(() => ({
    val: document.getElementById('depPhone').value,
    ro: document.getElementById('depPhone').readOnly,
    saveShown: document.getElementById('depSaveRow').style.display !== 'none',
    note: document.getElementById('depPhoneNote').textContent,
    bonus: document.getElementById('bonusNote').textContent,
    bonusShown: document.getElementById('bonusNote').style.display !== 'none',
  }));
  await p.screenshot({ path:'/tmp/deposit-airtel.png' });

  check("the Airtel login number is NOT prefilled as the M-Pesa number", before.val === "", JSON.stringify(before.val));
  check("the field is editable", before.ro === false);
  check("a save button is offered", before.saveShown);
  check("it explains the number need not be the login number",
        /does not have to be your login number/.test(before.note), before.note);
  check("the welcome bonus is advertised", before.bonusShown && /KSh 100 free/.test(before.bonus), before.bonus);

  // nominate a Safaricom number
  await p.fill('#depPhone', '0725823064');
  await p.click('#depPhoneSave');
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => ({
    val: document.getElementById('depPhone').value,
    note: document.getElementById('depPhoneNote').textContent,
    err: document.getElementById('depErr').textContent,
  }));
  check("the nominated number sticks", after.val === "0725823064", after.val);
  check("no error shown", after.err === "", after.err);
  const pb = await p.evaluate(() => document.getElementById('paybillNote').textContent);
  check("no 'SPINundefined' paybill reference when the id is missing",
        !/undefined|null|NaN/.test(pb), JSON.stringify(pb));
  check("no page errors", errs.length === 0, errs.join(" | "));
  await p.close();
  console.log(fails ? "\n"+fails+" FAILED" : "\nall Airtel-path checks passed");
  await b.close();
  process.exit(fails?1:0);
})();
