/* One continuous take, so nothing has to be cut together afterwards. Times are
   ms from the moment the account is on screen, and they are measured against
   the game's own pacing rather than estimated - the wheel takes 5.6s to settle
   and the three bonus landings take 12s between them.

   The full cut runs lose, win, bonus. An advert made only of wins is the thing
   a regulator pulls, and the miss makes the bonus land harder. */
const STAKE = ["star","elephant","lion","buffalo","zebra"];   // 200 each = KSh 1,000

function full(P) {
  const place = async () => { await P.chip(200); for (const k of STAKE) await P.bet(k); };
  return [
    [    0, async () => { await P.cap("Pick your animals"); }],
    [  700, place],
    [ 1800, async () => { await P.cap("<b>KSh 1,000</b> &middot; five animals &middot; KSh 200 each"); }],
    [ 2900, async () => { await P.cap(""); await P.spin(); }],
    [ 8600, async () => { await P.cap("Not this time &mdash; that happens"); }],   // "No win" at 8544
    [10300, async () => { await P.cap(""); }],
    [10600, place],
    [11400, async () => { await P.spin(); }],
    [17100, async () => { await P.amt("+ KSh 4,000");                              // WINNER at 16999
                          await P.cap("<b>LION</b> pays 20&times;"); }],
    [19600, async () => { await P.amt(""); await P.cap(""); }],
    [19900, place],
    [20700, async () => { await P.cap("<b>Blue slot</b>&hellip;"); await P.spin(); }],
    [26400, async () => { await P.cap("<b>DIAMOND</b> &mdash; three bonus landings"); }], // at 26228
    [38300, async () => { await P.amt("+ KSh 14,000");                             // TOTAL at 38105
                          await P.cap("Star &middot; Zebra &middot; Buffalo"); }],
    /* the boards tick over to KSh 18,000 at 41.0s - the single most
       persuasive frame in the take, so it is given time to register */
    [41100, async () => { await P.cap("Winnings: <b>KSh 18,000</b>"); }],
    [43000, async () => { await P.amt(""); await P.cap(""); await P.cta(); }],
    [47000, null],
  ];
}

/* A short cut for feed placements, where attention is measured in seconds. */
function short(P) {
  const place = async () => { await P.chip(200); for (const k of STAKE) await P.bet(k); };
  return [
    [    0, async () => { await P.cap("Pick your animals"); }],
    [  600, place],
    [ 1600, async () => { await P.cap("<b>KSh 1,000</b> &middot; five animals"); }],
    [ 2600, async () => { await P.cap(""); await P.spin(); }],
    [ 8300, async () => { await P.amt("+ KSh 4,000");
                          await P.cap("<b>LION</b> pays 20&times;"); }],
    [11400, async () => { await P.amt(""); await P.cap(""); await P.cta(); }],
    [15200, null],
  ];
}

module.exports = P => (process.env.CUT === "short" ? short(P) : full(P));
module.exports.STAKE = STAKE;
