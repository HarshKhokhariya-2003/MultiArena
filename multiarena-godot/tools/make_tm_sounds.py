"""Synthesises the Triple Match sound set (original, generated here; no samples). Run: python3 tools/make_tm_sounds.py
Soft, layered, noise-based sounds replacing the earlier single-oscillator ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "tripleMatch")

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
    return render(d, lambda t: vol * (math.sin(2 * math.pi * f * t) * math.exp(-t / dec) + 0.35 * math.sin(2 * math.pi * 2.01 * f * t) * math.exp(-t / (dec * 0.5))) * min(1.0, t / 0.004))

def pick():
    return chime(880.0, 0.12, 0.04, 0.5)

def clear():
    return mix(chime(659.25, 0.4, 0.12, 0.5), delay(chime(830.6, 0.4, 0.12, 0.45), 0.06), delay(chime(987.8, 0.5, 0.16, 0.45), 0.12))

def combo():
    return mix(clear(), delay(chime(1318.5, 0.6, 0.2, 0.4), 0.2), delay(chime(1568.0, 0.7, 0.24, 0.35), 0.3))

def wrong():
    return render(0.3, lambda t: 0.6 * math.sin(2 * math.pi * (180 - 70 * t) * t) * math.exp(-t / 0.12))

def end():
    return mix(chime(392.0, 1.0, 0.35, 0.5), delay(chime(523.25, 1.1, 0.4, 0.45), 0.18), delay(chime(659.25, 1.3, 0.5, 0.4), 0.36))

for name, fn in [("pick", pick), ("clear", clear), ("combo", combo), ("wrong", wrong), ("end", end)]:
    write(name, fn(), 0.7)
print("ok")
