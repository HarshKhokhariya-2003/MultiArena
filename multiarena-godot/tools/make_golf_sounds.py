"""Synthesises the Mini Golf sound set (original, generated here; no samples). Run: python3 tools/make_golf_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones. The crowd bed is a seamless loop (cross-faded)."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "miniGolf")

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

def thump(f0, dur, seed, body=0.9, click=0.4, cut=2200):
    n = lp(seed, cut)
    return render(dur, lambda t: body * math.sin(2 * math.pi * (f0 * (1 + 0.5 * math.exp(-t / 0.02))) * t) * math.exp(-t / 0.05) + click * n(t) * math.exp(-t / 0.006))

def tick(freqs, decays, dur, seed, noise=0.5):
    n = Band(seed)
    return render(dur, lambda t: sum(math.sin(2 * math.pi * f * t) * math.exp(-t / d) for f, d in zip(freqs, decays)) + noise * n(4000) * math.exp(-t / 0.003))

def bell(f, dur, amp=1.0):
    return render(dur, lambda t: amp * (math.sin(2 * math.pi * f * t) + 0.35 * math.sin(2 * math.pi * f * 2.0 * t) + 0.2 * math.sin(2 * math.pi * f * 3.0 * t)) * env(t, 0.004, 0.22))

write("putt", mix(thump(210, 0.16, 1, 0.8, 0.9, 3500), tick([1400, 2900], [0.025, 0.012], 0.12, 2, 0.4)))
write("wallA", mix(thump(260, 0.14, 3, 0.7, 0.6, 3000), tick([820, 1650], [0.03, 0.015], 0.12, 4, 0.3)))
write("wallB", mix(thump(190, 0.16, 5, 0.8, 0.5, 2600), tick([640, 1320], [0.035, 0.02], 0.14, 6, 0.3)))
write("bumper", mix(render(0.3, lambda t: math.sin(2 * math.pi * (520 + 380 * math.exp(-t / 0.05)) * t) * env(t, 0.003, 0.09)), tick([1560], [0.05], 0.2, 7, 0.4)))
sn = Band(8)
write("sand", render(0.35, lambda t: sn(1400 + 600 * math.exp(-t / 0.1), 0.6) * env(t, 0.02, 0.1)))
sp = Band(9); sp2 = Band(10)
write("splash", mix(render(0.6, lambda t: sp(900 + 2600 * math.exp(-t / 0.08), 0.35) * env(t, 0.005, 0.14)), delay(render(0.4, lambda t: sp2(450, 0.5) * env(t, 0.03, 0.11)), 0.06)))
write("hole", mix(thump(90, 0.35, 11, 0.9, 0.3, 900), delay(tick([1180, 1770], [0.12, 0.09], 0.4, 12, 0.1), 0.18)))
write("lip", mix(tick([980, 1470], [0.06, 0.03], 0.25, 13, 0.3), delay(tick([760], [0.04], 0.2, 14, 0.2), 0.08)))
wh = Band(15)
write("whoosh", render(0.5, lambda t: wh(300 + 2200 * min(1.0, t / 0.35), 0.5) * env(t, 0.12, 0.2)))
write("birdie", mix(bell(784, 0.7), delay(bell(1047, 0.8), 0.12)))
write("eagle", mix(bell(659, 0.7), delay(bell(880, 0.7), 0.1), delay(bell(1319, 0.9), 0.2)))
write("ace", mix(bell(523, 0.8), delay(bell(659, 0.8), 0.1), delay(bell(784, 0.8), 0.2), delay(bell(1047, 1.1), 0.3)))
write("course", mix(bell(392, 0.9, 0.8), delay(bell(523, 0.9, 0.8), 0.15), delay(bell(659, 0.9, 0.8), 0.3), delay(bell(784, 1.4), 0.45)))
