"""Synthesises the Rock Paper Scissors sound set (original, generated here; no samples). Run: python3 tools/make_rps_sounds.py
Soft, layered, noise-based sounds replacing the earlier single-oscillator ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "rps")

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
def thud(f=110, d=0.28, seed=1):
    n = lp(seed, 900)
    return render(d, lambda t: 0.9 * math.sin(2 * math.pi * f * (1 + 0.6 * math.exp(-t / 0.03)) * t) * math.exp(-t / 0.08) + 0.35 * n(t) * math.exp(-t / 0.02))
def rustle(d=0.3, seed=2):
    b = Band(seed)
    return render(d, lambda t: 0.9 * b(2600 + 1500 * math.sin(t * 40), 0.25) * (math.sin(t * 60) * 0.4 + 0.6) * math.exp(-t / 0.12))
def snip(seed=3):
    b = Band(seed)
    one = lambda dly: delay(render(0.07, lambda t: 1.0 * b(4800, 0.15) * math.exp(-t / 0.012)), dly)
    return mix(one(0.0), one(0.09))
def hiss(d=0.35, seed=4):
    b = Band(seed)
    return render(d, lambda t: 0.8 * b(5200 - 1500 * t, 0.2) * min(1.0, t / 0.03) * math.exp(-t / 0.18))
def whoosh(d=0.3, seed=5):
    b = Band(seed)
    return render(d, lambda t: 1.0 * b(500 + 3200 * (t / d) ** 2, 0.3) * math.sin(math.pi * min(1.0, t / d)) ** 1.5)
def knock(f=190, seed=6):
    n = lp(seed, 1800)
    return render(0.14, lambda t: 0.8 * math.sin(2 * math.pi * f * t) * math.exp(-t / 0.035) + 0.4 * n(t) * math.exp(-t / 0.01))

write("select", tone(660, 0.12, 0.04, 0.2), 0.4)
write("lock", mix(knock(150, 7), delay(tone(880, 0.25, 0.09, 0.25), 0.03)), 0.7)
write("beat", knock(190, 8), 0.7)
write("reveal", mix(whoosh(0.32, 9), delay(thud(120, 0.3, 10), 0.24)), 0.85)
write("rock", thud(95, 0.34, 11), 0.9)
write("paper", rustle(0.36, 12), 0.7)
write("scissors", snip(13), 0.8)
write("lizard", mix(hiss(0.4, 14), delay(knock(420, 15), 0.28)), 0.7)
write("spock", mix(tone(523, 0.7, 0.3, 0.2), delay(tone(659, 0.7, 0.3, 0.2), 0.08), delay(tone(784, 0.8, 0.35, 0.2), 0.16)), 0.55)
write("roundwin", mix(tone(523, 0.3, 0.1), delay(tone(659, 0.3, 0.1), 0.09), delay(tone(784, 0.5, 0.2), 0.18)), 0.65)
write("lose", mix(tone(392, 0.4, 0.15), delay(tone(294, 0.6, 0.25), 0.16)), 0.6)
write("draw", mix(tone(440, 0.3, 0.12), delay(tone(440, 0.4, 0.16), 0.14)), 0.5)
write("matchwin", mix(tone(523, 0.35, 0.12), delay(tone(659, 0.35, 0.12), 0.12), delay(tone(784, 0.35, 0.12), 0.24), delay(tone(1047, 0.9, 0.4), 0.36), delay(tone(784, 0.9, 0.4, 0.15), 0.36)), 0.65)
