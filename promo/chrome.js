/* Promo chrome + scripted account, injected into the REAL Safari Spin page, so
   everything on screen is the actual product rather than a mock-up. The parent
   script owns the timeline, which keeps captions and gameplay in step. */
module.exports = function buildInit(cfg, fontCss) {
  return `(() => {
  const C = ${JSON.stringify(cfg)};
  localStorage.setItem("fs_token","promo");
  localStorage.setItem("fs_sound","off");

  let balance = C.startBalance, winnings = 0, step = 0;
  window.fetch = (u, o) => {
    const url = String(u), J = d => Promise.resolve({ok:true,status:200,
      text:()=>Promise.resolve(JSON.stringify(d)), json:()=>Promise.resolve(d)});
    if (url.endsWith("/api/me")) return J({balance, winnings, live:true,
      id:1042, phone:"254725823064", mpesa_phone:"254725823064", mpesa_locked:true,
      full_name:"Promo", min_deposit:20, max_deposit:100000, pool:C.pool,
      bonus:0, bonus_min:0, bonus_given:true, bonus_wager_left:0, wht:0});
    if (url.endsWith("/api/jackpot")) return J({pool:C.pool});
    if (url.endsWith("/api/winners")) return J([]);
    if (url.endsWith("/api/spin")) {
      const s = C.spins[Math.min(step, C.spins.length-1)]; step++;
      let stake = 0;
      try { const b = JSON.parse(o.body).bets || {};
            stake = Object.values(b).reduce((a,x)=>a+Number(x),0); } catch(e){}
      balance -= stake;
      winnings += Number(s.payout||0) +
        (s.extras||[]).reduce((a,x)=>a+Number(x.payout||0),0);
      return J(Object.assign({tax:0,jackpot:0,respin:null,extras:null},
        s, {balance, winnings, pool:C.pool, live:true}));
    }
    return J({});
  };

  const CSS = ${JSON.stringify(fontCss)} + \`
    html,body{background:#090405 !important;overflow:hidden !important;margin:0}
    /* the action bar is fixed to the viewport in the live app; inside the promo
       stage that would float over the captions, so it flows with the cabinet */
    .bar{position:static !important;transform:none !important;
         max-width:none !important;width:auto !important;margin-top:6px}
    #promoStage{position:fixed;inset:0;display:grid;grid-template-rows:1fr auto;
      background:radial-gradient(135% 85% at 50% 0%,#580c10 0%,#280608 58%,#090405 100%);
      overflow:hidden}
    #promoGame{position:relative;overflow:hidden}
    #app{max-width:none !important;width:\${C.appW}px !important;min-height:0 !important;
      padding-bottom:8px !important;position:absolute !important;left:50%;top:0;
      transform:translateX(-50%);transform-origin:top center;
      border-radius:0 !important;box-shadow:none !important}
    #promoBottom{position:relative;z-index:4;display:grid;align-content:end;
      justify-items:center;gap:\${C.gap}px;padding:\${C.botPad};text-align:center}
    #promoBottom::before{content:"";position:absolute;left:0;right:0;bottom:0;
      height:calc(100% + 26px);pointer-events:none;
      background:linear-gradient(to top,#140406 62%,rgba(20,4,6,.92) 86%,rgba(20,4,6,0))}
    #promoBottom > *{position:relative}
    #promoAmt{font-family:'Russo One';color:#7bffa8;font-size:\${C.amtSize}px;line-height:1;
      text-shadow:0 0 26px rgba(58,192,122,.6),0 3px 14px rgba(0,0,0,.8);
      opacity:0;transform:scale(.8);
      transition:opacity .18s,transform .3s cubic-bezier(.2,1.6,.4,1)}
    #promoAmt.on{opacity:1;transform:none}
    #promoCap{font-family:'Russo One';color:#fff;font-size:\${C.capSize}px;line-height:1.16;
      text-shadow:0 3px 16px rgba(0,0,0,.85);max-width:90%;
      opacity:0;transform:translateY(9px);transition:opacity .22s,transform .22s}
    #promoCap.on{opacity:1;transform:none}
    #promoCap b{color:#ffd54a}
    #promoLegal{font-family:Barlow,system-ui,sans-serif;font-weight:600;
      font-size:\${C.legalSize}px;color:rgba(255,255,255,.62);
      letter-spacing:.3px;line-height:1.35;max-width:94%}
    #promoCta{position:absolute;inset:0;z-index:6;display:none;place-content:center;
      justify-items:center;gap:\${C.gap}px;text-align:center;padding:7%;
      background:radial-gradient(125% 85% at 50% 42%,#6d1014 0%,#280608 62%,#090405 100%)}
    #promoCta.on{display:grid}
    #promoCta .big{font-family:'Russo One';font-size:\${C.ctaSize}px;color:#f3c440;
      line-height:1.06;letter-spacing:1px}
    #promoCta .big i{font-style:normal;display:block;color:#fff;
      font-size:.46em;margin-top:.55em;letter-spacing:0}
    #promoCta .url{font-family:'Russo One';font-size:\${C.urlSize}px;color:#fff;
      background:linear-gradient(180deg,#d92c20,#8d1410);border:2px solid #f3c440;
      border-radius:999px;padding:\${C.urlPad};margin-top:.3em;
      box-shadow:0 10px 34px rgba(217,44,32,.45)}
  \`;

  function mount(){
    if (document.getElementById("promoStage")) return;
    const style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    const stage = document.createElement("div"); stage.id = "promoStage";
    stage.innerHTML =
      '<div id="promoGame"></div>' +
      '<div id="promoBottom">' +
        '<div id="promoAmt"></div><div id="promoCap"></div>' +
        '<div id="promoLegal">' + C.legal + '</div>' +
      '</div>' +
      '<div id="promoCta"><div class="big">' + C.ctaLine + '<i>' + C.ctaSub + '</i></div>' +
        '<div class="url">' + C.url + '</div>' +
        '<div id="promoLegal" style="margin-top:.6em">' + C.legal + '</div></div>';
    document.body.appendChild(stage);
    stage.querySelector("#promoGame").appendChild(document.getElementById("app"));
  }
  if (document.readyState === "loading")
    window.addEventListener("DOMContentLoaded", mount);
  else mount();

  window.promo = {
    /* Measured, not guessed: the cabinet's height depends on the bet grid, so
       the scale that frames it is worked out once everything has rendered. */
    fit(){
      const g = document.getElementById("promoGame"), a = document.getElementById("app");
      a.style.transform = "translateX(-50%)";
      /* The "move winnings" bar appears the moment a player is ahead and makes
         the cabinet taller. Measure with it showing, or the frame jumps the
         first time somebody wins. */
      const mv = document.getElementById("moveRow");
      const was = mv ? mv.style.display : null;
      if (mv) mv.style.display = "block";
      const aw = a.offsetWidth, ah = a.offsetHeight;
      if (mv) mv.style.display = was;
      const gw = g.clientWidth, gh = g.clientHeight;
      const s = C.fitWidth ? gw / aw : Math.min(gw / aw, gh / ah);
      a.style.transform = "translateX(-50%) scale(" + s + ")";
      let top = (gh - ah * s) / 2;
      if (C.focusSel) {
        const f = document.querySelector(C.focusSel);
        if (f) {
          const mid = f.offsetTop + f.offsetHeight / 2;
          top = gh * (C.focusAt == null ? 0.5 : C.focusAt) - mid * s;
        }
      }
      a.style.top = Math.min(0, top) + "px";
      return { aw, ah, gw, gh, s: +s.toFixed(3), top: Math.round(top) };
    },
    cap(h){ const c=document.getElementById("promoCap");
      c.innerHTML=h||""; c.classList.toggle("on", !!h); },
    amt(h){ const a=document.getElementById("promoAmt");
      a.innerHTML=h||""; a.classList.toggle("on", !!h); },
    cta(){ document.getElementById("promoCta").classList.add("on"); },
    chip(v){ const b=[...document.querySelectorAll("#chips .chip")]
      .find(x=>x.textContent===String(v)); if(b) b.click(); },
    bet(k){ const b=document.getElementById("bet-"+k); if(b) b.click(); },
    spin(){ document.getElementById("spinBtn").click(); },
    label(){ return (document.getElementById("spinBtn")||{}).textContent; },
    boards(){ return {
      credit: (document.getElementById("balance")||{}).textContent,
      winnings: (document.getElementById("winnings")||{}).textContent }; },
  };
})();`;
};
