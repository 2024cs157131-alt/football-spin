# Promo renders

Films the **real** game page with a scripted account, so what is on screen is
the actual product rather than a mock-up. Nothing here touches the live app.

    cd promo
    npm i                       # pulls the two fonts the game uses
    node render.js              # all three Facebook sizes
    node render.js 9x16         # one size
    CUT=short node render.js 9x16
    node shots.js 9x16          # stills at the busiest moments, to check before rendering

Outputs `safari-spin-<size>.mp4` at 1080x1920, 1080x1350 and 1080x1080,
H.264 + silent AAC, 30fps.

## Music

    python3 music.py full  47.03 bed-full.wav
    python3 music.py short 15.23 bed-short.wav
    ffmpeg -i bed-full.wav -af "volume=4.6dB,alimiter=limit=0.76:level=false:attack=5:release=60,aresample=48000" -c:a pcm_s16le bedn-full.wav
    ffmpeg -i safari-spin-9x16.mp4 -i bedn-full.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 160k -shortest safari-spin-9x16-music.mp4

Everything is synthesised from scratch - no samples, nothing to clear. That is
deliberate: Meta's audio matching mutes or blocks recognised recordings, and a
muted gambling ad is wasted spend.

The arrangement is pinned to the moments measured off the video, not to bar
lines, so the hits land on what is on screen: the floor drops out on the losing
spin, and the biggest hit is the KSh 18,000 total. If you retime the video,
retime `full()` in `music.py` to match.

Levels come out near -14 LUFS with true peak under -1.5 dBTP, which is what the
feed wants. `alimiter` needs `level=false` or it quietly adds make-up gain and
undoes the setting.

## Things you will want to change

- **The URL on the end card** — `url` in `formats.js`. It currently reads
  `football-spin.vercel.app`; swap it the day the custom domain is live.
- **The outcomes** — `SPINS` in `formats.js`. `slot` is the index into `WHEEL`
  and must match `key`, or the wheel stops on one animal while the hub names
  another.
- **The captions and their timing** — `timeline.js`. Times are milliseconds and
  are matched to the game's own pacing: the wheel takes 5.6s to settle and the
  three bonus landings take 12s between them. If you change a stake or an
  outcome, re-measure rather than guess.

## Two things to leave alone

- `Illustrative play` in the legal strip. The play is scripted, so the footage
  has to say so.
- The losing spin in the full cut. An advert made only of wins is the thing a
  regulator pulls, and it makes the bonus land harder.

Fonts are pulled from npm and inlined into the render, because the game loads
them from Google Fonts and that is a third-party request. Self-hosting them in
`public/` would also take a render-blocking request off the critical path.
