"""Synthesises the Quick Tap sound set (original, generated here; no samples). Run: python3 tools/make_qt_sounds.py
Soft, layered, noise-based sounds replacing the earlier single-oscillator ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "quickTap")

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








def tone(f, d=0.4, dec=0.15, harm=0.3):
    return render(d, lambda t: 0.6 * math.sin(2 * math.pi * f * t) * math.exp(-t / dec) + harm * math.sin(2 * math.pi * 2 * f * t) * math.exp(-t / (dec * 0.6)))
def click(f=900, d=0.07, seed=1):
    n = lp(seed, 3500)
    return render(d, lambda t: 0.7 * math.sin(2 * math.pi * f * t) * math.exp(-t / 0.018) + 0.5 * n(t) * math.exp(-t / 0.006))
def buzz(f=140, d=0.35):
    return render(d, lambda t: 0.5 * (1 if math.sin(2 * math.pi * f * t) > 0 else -1) * math.exp(-t / 0.2) * (0.6 + 0.4 * math.sin(2 * math.pi * 30 * t)))
def sweep(f0, f1, d=0.25, dec=0.15):
    ph = [0.0]
    def fn(t):
        f = f0 + (f1 - f0) * (t / d)
        ph[0] += 2 * math.pi * f / SR
        return 0.6 * math.sin(ph[0]) * math.exp(-t / dec)
    return render(d, fn)

write("tap", click(1100, 0.06, 1), 0.55)
write("hit", mix(click(1500, 0.07, 2), delay(tone(1318, 0.18, 0.06, 0.2), 0.01)), 0.6)
write("perfect", mix(tone(1047, 0.35, 0.12, 0.3), delay(tone(1568, 0.45, 0.16, 0.25), 0.07)), 0.65)
write("bad", buzz(120, 0.28), 0.55)
write("false", mix(buzz(100, 0.45), delay(buzz(100, 0.35), 0.18)), 0.6)
write("combo", mix(tone(784, 0.25, 0.08), delay(tone(1047, 0.25, 0.08), 0.07), delay(tone(1319, 0.4, 0.14), 0.14)), 0.6)
write("go", mix(sweep(500, 1400, 0.22, 0.2), delay(tone(1400, 0.3, 0.12, 0.2), 0.2)), 0.7)
write("ready", tone(520, 0.18, 0.07, 0.2), 0.4)
write("round", mix(tone(659, 0.25, 0.09), delay(tone(880, 0.4, 0.16), 0.1)), 0.55)
write("tick", click(700, 0.05, 3), 0.4)
