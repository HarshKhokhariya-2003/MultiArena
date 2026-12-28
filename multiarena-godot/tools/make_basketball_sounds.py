"""Synthesises the Basketball Shoot sound set (original, generated here; no samples). Run: python3 tools/make_basketball_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones. The crowd bed is a seamless loop (cross-faded)."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "basketballShoot")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8, loop=False):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    if not loop:
        fin, fout = int(0.001 * SR), int(0.04 * SR)
        for i in range(fin): s[i] *= i / fin
        for i in range(fout): s[-1 - i] *= i / fout
    with wave.open(os.path.join(OUT, name + ".wav"), "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x * k)) * 32767)) for x in s))

class Band:
    """Noise through a (swept) band-pass state-variable filter."""
    def __init__(self, seed): self.r = random.Random(seed); self.lo = 0.0; self.bp = 0.0
    def __call__(self, freq, q=0.3):
        f = 2 * math.sin(math.pi * min(0.45, freq / SR))
        x = self.r.uniform(-1, 1)
        hi = x - self.lo - q * self.bp
        self.bp += f * hi; self.lo += f * self.bp
        return self.bp

def lp(seed, cutoff):
    r = random.Random(seed); y = 0.0; a = min(1.0, 2 * math.pi * cutoff / SR)
    def n(_t):
        nonlocal y
        y += a * (r.uniform(-1, 1) - y); return y
    return n

def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] if i < len(t) else 0.0 for t in tracks) for i in range(n)]
def delay(s, secs): return [0.0] * int(secs * SR) + s
def env(t, a, d): return min(1.0, t / a) * math.exp(-t / d)

def ringing(freqs, decays, amps, dur, seed):
    """Struck metal / wood: a few inharmonic partials plus a short noise click."""
    n = Band(seed)
    return render(dur, lambda t: sum(a * math.sin(2 * math.pi * f * t) * math.exp(-t / d) for f, d, a in zip(freqs, decays, amps)) + 0.5 * n(3000) * math.exp(-t / 0.004))

def thump(f0, dur, seed, body=0.9, click=0.4):
    n = lp(seed, 1800)
    return render(dur, lambda t: body * math.sin(2 * math.pi * (f0 * (1 + 0.6 * math.exp(-t / 0.03))) * t) * math.exp(-t / 0.07) + click * n(t) * math.exp(-t / 0.008))

# rim: bright metallic ring
write("rim", ringing([420, 1130, 1790, 2610, 3320], [0.16, 0.11, 0.08, 0.05, 0.03], [1.0, 0.6, 0.45, 0.3, 0.2], 0.5, 1))
# backboard: dull wooden/glass knock
write("backboard", mix(thump(150, 0.35, 2, 1.0, 0.7), ringing([310, 770, 1210], [0.09, 0.05, 0.03], [0.5, 0.3, 0.2], 0.3, 3)))
# bounce: soft rubber thud on a floor
write("bounce", thump(95, 0.3, 4, 1.0, 0.5))
# release: light hand-leather whoosh
bn = Band(5)
write("release", render(0.22, lambda t: bn(500 + 2500 * min(1.0, t / 0.2), 0.5) * env(t, 0.04, 0.07)))
# swish: airy net rustle that falls in pitch
sn, sn2 = Band(6), Band(7)
write("swish", render(0.55, lambda t: (sn(5200 - 2800 * min(1.0, t / 0.45), 0.35) + 0.5 * sn2(2400, 0.4)) * env(t, 0.03, 0.16)))
# basket: net rustle with a low thump of the ball dropping through
bk = Band(8)
write("basket", mix(render(0.5, lambda t: bk(4200 - 2000 * min(1.0, t / 0.4), 0.4) * env(t, 0.03, 0.14)), delay(thump(120, 0.3, 9, 0.7, 0.2), 0.12)))
# miss: low dull bump and a muted falling tone
write("miss", render(0.45, lambda t: 0.7 * math.sin(2 * math.pi * (200 - 90 * min(1.0, t / 0.4)) * t) * env(t, 0.005, 0.12)))
# combo: rising bell arpeggio
def bell(f, dur):
    return render(dur, lambda t: (math.sin(2 * math.pi * f * t) + 0.4 * math.sin(2 * math.pi * f * 2.76 * t)) * env(t, 0.004, 0.18))
write("combo", mix(bell(660, 0.5), delay(bell(880, 0.5), 0.08), delay(bell(1320, 0.6), 0.16)))
