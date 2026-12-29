"""Synthesises the Memory Match sound set (original, generated here; no samples). Run: python3 tools/make_mm_sounds.py
Soft, layered, noise-based sounds replacing the earlier single-oscillator ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "memory")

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









def chime(f, d=0.5, dec=0.16, vol=0.5):
    return render(d, lambda t: vol * (math.sin(2 * math.pi * f * t) * math.exp(-t / dec) + 0.35 * math.sin(2 * math.pi * 2.01 * f * t) * math.exp(-t / (dec * 0.5)) + 0.12 * math.sin(2 * math.pi * 3.02 * f * t) * math.exp(-t / (dec * 0.3))) * min(1.0, t / 0.004))

def flip():
    b = Band(3); n = lp(4, 2500)
    return render(0.16, lambda t: 0.9 * b(1800 + 5200 * (t / 0.1), 0.5) * math.exp(-t / 0.035) * min(1, t / 0.004) + 0.5 * n(t) * math.exp(-t / 0.004))

def match():
    return mix(chime(659.25, 0.55, 0.15), delay(chime(987.77, 0.6, 0.18), 0.09))

def miss():
    b = Band(9)
    return mix(render(0.3, lambda t: 0.6 * math.sin(2 * math.pi * (150 - 40 * t / 0.3) * t) * math.exp(-t / 0.09)), render(0.12, lambda t: 0.4 * b(420, 0.8) * math.exp(-t / 0.03)))

def combo():
    return mix(chime(659.25, 0.5, 0.13), delay(chime(830.61, 0.5, 0.13), 0.08), delay(chime(1046.5, 0.7, 0.2), 0.16))

def done():
    return mix(chime(523.25, 0.7, 0.2), delay(chime(659.25, 0.7, 0.2), 0.12), delay(chime(783.99, 0.7, 0.2), 0.24), delay(chime(1046.5, 1.0, 0.3), 0.36))

def select():
    n = lp(5, 3000)
    return render(0.07, lambda t: 0.6 * math.sin(2 * math.pi * 1100 * t) * math.exp(-t / 0.012) + 0.4 * n(t) * math.exp(-t / 0.005))

for name, fn in [("flip", flip), ("match", match), ("miss", miss), ("combo", combo), ("done", done), ("select", select)]:
    write(name, fn(), 0.7)
print("ok")
