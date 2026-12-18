"""Original music bed for the Safari Spin promos.

Written from scratch rather than licensed, because Meta's audio matching mutes
or blocks recognised recordings and a muted gambling ad is wasted spend. Every
sound here is synthesised: no samples, nothing to clear.

A minor pentatonic, 100 BPM, kalimba-led so it sits with the safari artwork.
The arrangement is pinned to the moments measured off the video rather than to
bar lines, so the hits land on what is happening on screen.
"""
import sys
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
BPM = 100.0
BEAT = 60.0 / BPM


def env(n, attack, decay, curve=4.0):
    """Percussive envelope: near-instant rise, exponential fall."""
    a = max(1, int(attack * SR))
    out = np.ones(n)
    out[:a] = np.linspace(0.0, 1.0, a)
    d = np.exp(-curve * np.arange(n) / max(1, int(decay * SR)))
    return out * d


def lp(x, cut, order=2):
    return sosfilt(butter(order, min(cut, SR / 2 - 100), "lowpass", fs=SR, output="sos"), x)


def hp(x, cut, order=2):
    return sosfilt(butter(order, max(cut, 20), "highpass", fs=SR, output="sos"), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [max(lo, 20), min(hi, SR / 2 - 100)], "bandpass",
                          fs=SR, output="sos"), x)


# ---------------------------------------------------------------- instruments
def kick(dur=0.42):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 48 + 90 * np.exp(-28 * t)                       # pitch drop gives the thump
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.13, 5)
    click = hp(np.random.randn(n), 1800) * env(n, 0.0005, 0.006, 8) * 0.25
    return np.tanh((body + click) * 1.6) * 0.9


def clap(dur=0.3):
    n = int(dur * SR)
    noise = np.random.randn(n)
    body = bp(noise, 900, 4200) * env(n, 0.002, 0.075, 6)
    # three quick repeats are what makes a clap read as a clap
    out = body.copy()
    for d, g in ((0.009, 0.7), (0.019, 0.5)):
        s = int(d * SR)
        out[s:] += body[: n - s] * g
    return out * 0.5


def hat(dur=0.09, open_=False):
    n = int(dur * SR)
    return hp(np.random.randn(n), 7000) * env(n, 0.0005, 0.03 if open_ else 0.012, 7) * 0.22


def kalimba(freq, dur=0.7, gain=1.0):
    """Plucked metal tine: a few partials, each dying at its own rate."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for mult, amp, dec in ((1.0, 1.0, 0.42), (2.0, 0.34, 0.22),
                           (3.01, 0.16, 0.13), (5.4, 0.07, 0.07)):
        out += amp * np.sin(2 * np.pi * freq * mult * t) * env(n, 0.001, dec, 4.2)
    click = hp(np.random.randn(n), 3000) * env(n, 0.0003, 0.004, 9) * 0.1
    return (out / 1.6 + click) * gain


def bass(freq, dur, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    saw = 2 * (t * freq - np.floor(0.5 + t * freq))
    sub = np.sin(2 * np.pi * freq * t)
    sig = lp(0.55 * saw + 1.0 * sub, 420)
    return sig * env(n, 0.006, dur * 0.7, 2.6) * 0.55 * gain


def pad(freqs, dur, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for det in (-5, 0, 5):
            ph = np.random.rand()
            out += np.sin(2 * np.pi * (f + det) * t + ph * 6.28)
    out = lp(out / (len(freqs) * 3), 1800)
    a = int(0.5 * SR)
    e = np.ones(n)
    e[:a] = np.linspace(0, 1, a)
    r = int(0.9 * SR)
    e[-r:] *= np.linspace(1, 0, r)
    return out * e * 0.3 * gain


def riser(dur, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    k = t / dur
    noise = np.random.randn(n)
    swept = np.zeros(n)
    step = 2048
    for i in range(0, n, step):                          # cheap moving filter
        seg = noise[i:i + step]
        swept[i:i + len(seg)] = bp(seg, 300 + 3500 * (i / n), 1200 + 7000 * (i / n))
    tone = np.sin(2 * np.pi * np.cumsum(220 + 440 * k ** 2) / SR) * 0.3
    return (swept * 0.6 + tone) * (k ** 2) * 0.5 * gain


def impact(dur=1.4, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 42 + 70 * np.exp(-9 * t)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.45, 3)
    crash = hp(np.random.randn(n), 4000) * env(n, 0.001, 0.5, 2.4) * 0.35
    return (boom + crash) * 0.8 * gain


def bell(freq, dur=1.3, gain=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for mult, amp in ((1.0, 1.0), (2.76, 0.5), (5.4, 0.25), (8.9, 0.12)):
        out += amp * np.sin(2 * np.pi * freq * mult * t) * env(n, 0.001, dur * 0.42, 3.2)
    return out / 1.9 * gain


# -------------------------------------------------------------------- helpers
class Track:
    def __init__(self, seconds):
        self.buf = np.zeros(int(seconds * SR) + SR)

    def add(self, at, sig, gain=1.0):
        i = int(at * SR)
        if i < 0:
            sig, i = sig[-i:], 0
        n = min(len(sig), len(self.buf) - i)
        if n > 0:
            self.buf[i:i + n] += sig[:n] * gain


# A minor pentatonic
A2, C3, D3, E3, G3 = 110.00, 130.81, 146.83, 164.81, 196.00
A3, C4, D4, E4, G4 = 220.00, 261.63, 293.66, 329.63, 392.00
A4, C5, D5, E5, G5 = 440.00, 523.25, 587.33, 659.25, 783.99

MOTIF = [A4, C5, E5, D5, C5, A4, G4, A4]       # the hook
LOWS = [A2, A2, G3 / 2, G3 / 2, C3, C3, D3, D3]


def groove(tr, start, end, level, hats=True, kicks=True, bassline=True, claps=True):
    """Lays the rhythm section over a span, in beats."""
    b = start
    i = 0
    while b < end:
        if kicks and i % 2 == 0:
            tr.add(b, kick(), level)
        if claps and i % 4 == 2:
            tr.add(b, clap(), level * 0.8)
        if hats:
            tr.add(b, hat(), level * 0.9)
            tr.add(b + BEAT / 2, hat(open_=(i % 4 == 3)), level * 0.6)
        if bassline:
            tr.add(b, bass(LOWS[i % len(LOWS)], BEAT * 0.9), level)
        b += BEAT
        i += 1


def hook(tr, start, end, level, octave=1.0, speed=1.0):
    """The kalimba line, looping until the span runs out."""
    step = BEAT / 2 / speed
    b, i = start, 0
    while b < end:
        f = MOTIF[i % len(MOTIF)] * octave
        tr.add(b, kalimba(f, 0.75, 0.75), level)
        b += step
        i += 1


# ----------------------------------------------------------------- arrangement
def full(dur):
    """47s cut: intro, miss, win, bonus, payoff, call to action."""
    tr = Track(dur)
    hook(tr, 0.0, 2.9, 0.45, speed=0.5)                  # sparse opening
    tr.add(0.0, pad([A3, C4, E4], 3.2), 0.35)

    groove(tr, 2.9, 8.4, 0.75)                           # first spin
    hook(tr, 2.9, 8.4, 0.5)
    tr.add(7.2, riser(1.3), 0.5)

    # the miss: pull the floor out, but leave something breathing under it or
    # the ad reads as a dropout rather than a beat
    tr.add(8.5, impact(1.0), 0.35)
    tr.add(8.6, pad([A3, C4], 2.6), 0.34)
    hook(tr, 9.0, 11.4, 0.3, octave=0.5, speed=0.5)
    groove(tr, 10.0, 11.4, 0.45, kicks=False, claps=False, bassline=False)
    tr.add(10.8, bass(A2, BEAT * 1.2), 0.5)

    groove(tr, 11.4, 17.1, 0.85)                         # second spin
    hook(tr, 11.4, 17.1, 0.55)
    tr.add(15.9, riser(1.2), 0.55)

    tr.add(17.1, impact(1.6), 0.6)                       # the win
    for i, f in enumerate((A4, C5, E5)):
        tr.add(17.1 + i * 0.09, bell(f, 1.6), 0.4)
    groove(tr, 17.1, 20.7, 0.9)
    hook(tr, 17.1, 20.7, 0.6, octave=2.0)

    groove(tr, 20.7, 26.4, 0.9)                          # third spin, building
    hook(tr, 20.7, 26.4, 0.55)
    tr.add(24.6, riser(1.8), 0.7)

    tr.add(26.4, impact(1.8), 0.75)                      # DIAMOND
    tr.add(26.4, pad([A3, C4, E4, G4], 12.0), 0.5)
    groove(tr, 26.4, 38.1, 1.0)
    hook(tr, 26.4, 38.1, 0.6, speed=2.0)
    for i, at in enumerate((29.6, 33.2, 36.9)):          # the three landings
        tr.add(at, bell([C5, E5, G5][i], 1.5), 0.5)
        tr.add(at, impact(0.8), 0.3)

    tr.add(38.1, impact(2.0), 0.85)                      # the total
    for i, f in enumerate((A4, C5, E5, A5 := 880.0)):
        tr.add(38.1 + i * 0.07, bell(f, 2.2), 0.45)
    groove(tr, 38.1, 43.0, 1.0)
    hook(tr, 38.1, 43.0, 0.6, octave=2.0)

    tr.add(43.0, impact(2.4), 0.8)                       # call to action
    tr.add(43.0, pad([A3, E4, A4], 4.0), 0.55)
    groove(tr, 43.0, 45.4, 0.8, hats=False)
    hook(tr, 43.0, 45.2, 0.5, speed=0.5)
    return tr


def short(dur):
    """15s cut: open, spin, win, call to action."""
    tr = Track(dur)
    hook(tr, 0.0, 2.6, 0.5, speed=0.5)
    tr.add(0.0, pad([A3, C4, E4], 3.0), 0.35)

    groove(tr, 2.6, 8.3, 0.85)
    hook(tr, 2.6, 8.3, 0.55)
    tr.add(7.0, riser(1.3), 0.6)

    tr.add(8.3, impact(1.8), 0.7)
    for i, f in enumerate((A4, C5, E5)):
        tr.add(8.3 + i * 0.09, bell(f, 1.8), 0.45)
    groove(tr, 8.3, 11.4, 0.95)
    hook(tr, 8.3, 11.4, 0.6, octave=2.0)

    tr.add(11.4, impact(2.2), 0.8)
    tr.add(11.4, pad([A3, E4, A4], 3.6), 0.55)
    groove(tr, 11.4, 13.8, 0.8, hats=False)
    hook(tr, 11.4, 13.8, 0.5, speed=0.5)
    return tr


def master(x, dur):
    """Gentle bus compression, a fade either end, and headroom to spare."""
    x = x[: int(dur * SR)]
    x = lp(x, 16000)
    peak = np.max(np.abs(x)) or 1.0
    x = x / peak
    # soft knee: tame the transients without squashing the bed
    x = np.tanh(x * 1.25) / np.tanh(1.25)
    x *= 10 ** (-1.5 / 20)                               # about -1.5 dBFS ceiling
    f = int(0.05 * SR)
    x[:f] *= np.linspace(0, 1, f)
    g = int(0.8 * SR)
    x[-g:] *= np.linspace(1, 0, g)
    return x


if __name__ == "__main__":
    np.random.seed(7)                                    # same bed every render
    which, dur, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
    tr = (full if which == "full" else short)(dur)
    mono = master(tr.buf, dur)
    stereo = np.stack([mono, mono], axis=1)              # kept mono-safe for phones
    import wave
    with wave.open(out, "w") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((stereo * 32767).astype("<i2").tobytes())
    print(f"{out}  {dur:.2f}s  peak {np.max(np.abs(mono)):.3f}")
