"""Synthesises the Sword Duel sound set (original, generated here; no samples). Run: python3 tools/make_sword_sounds.py"""
import math, random, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "swordDuel")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    fin, fout = int(0.0005 * SR), int(0.015 * SR)
    for i in range(fin): s[i] *= i / fin
    for i in range(fout): s[-1 - i] *= i / fout
    with wave.open(os.path.join(OUT, name + ".wav"), "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x * k)) * 32767)) for x in s))

class Band:
    """Noise through a swept band-pass (state-variable filter): a whoosh."""
    def __init__(self, seed): self.r = random.Random(seed); self.lo = 0.0; self.bp = 0.0
    def __call__(self, freq, q=0.25):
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

def whoosh(dur, f0, f1, seed, peak_at=0.45):
    b = Band(seed)
    def f(t):
        k = t / dur
        env = math.sin(math.pi * min(1, k ** (math.log(0.5) / math.log(peak_at)))) ** 1.4
        return b(f0 + (f1 - f0) * k, 0.18) * env * 3.0
    return render(dur, f)

def clang(base, dur, decay, bright=1.0, seed=3, ring=0.0):
    # inharmonic partials of struck steel
    parts = [(1.0, 1.0), (2.76, 0.75), (5.40, 0.55), (8.93, 0.38), (13.3, 0.22)]
    noise = lp(seed, 7000)
    def f(t):
        s = 0.0
        for i, (m, a) in enumerate(parts):
            s += a * math.sin(2 * math.pi * base * m * t + i) * math.exp(-t * decay * (1 + 0.55 * i))
        s += ring * math.sin(2 * math.pi * base * 3.0 * t) * math.exp(-t * decay * 0.5)
        return s * 0.5 + bright * 0.9 * noise(t) * math.exp(-t * 140)
    return render(dur, f)

def thud(f0, dur, decay, slap, seed, drop=0.6, cut=2600):
    noise = lp(seed, cut)
    def f(t):
        fr = f0 * (1 + drop * math.exp(-t * 40))
        return math.sin(2 * math.pi * fr * t) * math.exp(-t * decay) + slap * noise(t) * math.exp(-t * 110)
    return render(dur, f)

def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] if i < len(t) else 0.0 for t in tracks) for i in range(n)]

def delay(s, secs): return [0.0] * int(secs * SR) + s

def scale(s, k): return [x * k for x in s]

os.makedirs(OUT, exist_ok=True)
write("swingLight", whoosh(0.2, 1500, 4200, 11, 0.5), 0.6)
write("swingHeavy", mix(whoosh(0.4, 500, 2600, 12, 0.6), scale(thud(60, 0.4, 9, 0.1, 13), 0.35)), 0.75)
write("hit", mix(thud(150, 0.25, 22, 0.8, 14), scale(clang(900, 0.12, 60, 0.3, 15), 0.25)), 0.8)
write("hitHeavy", mix(thud(85, 0.45, 12, 1.0, 16, 0.8, 2000), scale(clang(640, 0.25, 30, 0.3, 17), 0.3)), 0.9)
write("block", clang(1250, 0.45, 10, 1.0, 18), 0.8)
write("perfect", mix(clang(1650, 0.7, 7, 1.0, 19, 0.5), delay(scale(clang(2480, 0.5, 9, 0.2, 20), 0.5), 0.03)), 0.85)
write("clash", mix(clang(980, 0.7, 6, 1.2, 21, 0.4), scale(clang(1470, 0.6, 8, 0.4, 22), 0.7)), 0.9)
write("dodge", whoosh(0.22, 700, 2400, 23, 0.35), 0.5)
write("guardBreak", mix(clang(520, 0.6, 9, 1.2, 24), scale(thud(70, 0.5, 8, 0.6, 25, 1.0), 0.8)), 0.9)
write("ko", mix(thud(110, 0.6, 7, 0.7, 26, 1.2, 1800), delay(scale(thud(70, 0.5, 9, 0.3, 27), 0.7), 0.25)), 0.85)
print("ok")
