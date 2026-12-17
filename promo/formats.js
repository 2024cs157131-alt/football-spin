/* Facebook placements. css = the viewport we lay out in; the capture runs at
   deviceScaleFactor 2, so the pixels delivered are exactly 2x these. */
const WHEEL = ["star","star","allprize","zebra","giraffe","leopard","buffalo","diamond",
  "zebra","lion","rhino","elephant","giraffe","leopard","buffalo","zebra","lion","rhino",
  "elephant","diamond","giraffe","leopard","buffalo","allprize"];

const K = sh => sh * 100;            // shillings -> cents

/* KSh 1,000 spread over five animals, 200 each, three rounds.
   The miss is deliberate: an advert made only of wins is the thing a
   regulator pulls, and it makes the bonus round land harder. */
const SPINS = [
  /* order matters: the captions in timeline.js narrate these in sequence */
  { key:"rhino",    slot:10, payout:0 },                          // not backed
  { key:"lion",     slot:9,  payout:K(4000) },                    // 20x on 200
  { key:"bonus",    slot:7,  payout:0, extras:[
      { key:"star",    odds:50, slot:0, payout:K(10000) },
      { key:"zebra",   odds:5,  slot:3, payout:K(1000) },
      { key:"buffalo", odds:15, slot:6, payout:K(3000) } ] },
];

const BASE = {
  startBalance: K(5000),
  pool: K(128450),
  spins: SPINS,
  /* The play is scripted on the real client, so the footage must say so.
     Claiming a genuine customer's winning session would be a false statement
     about the recording, and showing only wins is what regulators pull. */
  legal: "18+ only &middot; Play responsibly &middot; Illustrative play &middot; T&amp;Cs apply",
  ctaLine: "PLAY NOW",
  ctaSub: "Stakes from KSh 10",
  /* swap for the custom domain once it is live */
  url: "football-spin.vercel.app",
};

module.exports = {
  SPINS, WHEEL,
  formats: {
    /* Reels and Stories: the cabinet is a phone app already, so it fits whole. */
    "9x16": { ...BASE, css:[540,960], out:[1080,1920],
      appW:540, fitWidth:false, focusSel:null,
      botPad:"0 18px 22px", gap:7,
      amtSize:46, capSize:21, legalSize:11.5,
      ctaSize:62, urlSize:26, urlPad:".42em 1.15em" },

    /* Feed and square are far shorter. Shrinking the whole cabinet to fit
       makes it unreadable, so these frame the wheel at full width and let the
       caption carry what is cropped out. */
    "4x5":  { ...BASE, css:[540,675], out:[1080,1350],
      appW:540, fitWidth:true, focusSel:"#wheel", focusAt:0.46,
      botPad:"0 18px 17px", gap:6,
      amtSize:42, capSize:20, legalSize:11,
      ctaSize:54, urlSize:24, urlPad:".4em 1.05em" },

    "1x1":  { ...BASE, css:[540,540], out:[1080,1080],
      appW:540, fitWidth:true, focusSel:"#wheel", focusAt:0.44,
      botPad:"0 16px 14px", gap:5,
      amtSize:38, capSize:18.5, legalSize:10.5,
      ctaSize:48, urlSize:22, urlPad:".38em 1em" },
  },
};
