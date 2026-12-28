"""Synthesises the Snake Battle sound set (original, generated here; no samples). Run: python3 tools/make_snake_sounds.py"""
import math, random, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "snakeBattle")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    fin, fout = int(0.0005 * SR), int(0.02 * SR)
    for i in range(fin): s[i] *= i / fin
    for i in range(fout): s[-1 - i] *= i / fout
    with wave.open(os.path.join(OUT, name + ".wav"), "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x * k)) * 32767)) for x in s))

def lp(seed, cutoff):
    r = random.Random(seed); y = 0.0; a = min(1.0, 2 * math.pi * cutoff / SR)
    def n(_t):
        nonlocal y
        y += a * (r.uniform(-1, 1) - y); return y
    return n

class Band:
    def __init__(self, seed): self.r = random.Random(seed); self.lo = 0.0; self.bp = 0.0
    def __call__(self, freq, q=0.2):
        f = 2 * math.sin(math.pi * min(0.45, freq / SR))
        hi = self.r.uniform(-1, 1) - self.lo - q * self.bp
        self.bp += f * hi; self.lo += f * self.bp
        return self.bp

def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] if i < len(t) else 0.0 for t in tracks) for i in range(n)]
def delay(s, secs): return [0.0] * int(secs * SR) + s
def scale(s, k): return [x * k for x in s]

def pop(f0, f1, dur, decay):
    noise = lp(3, 3500)
    def f(t):
        fr = f0 + (f1 - f0) * min(1, t / 0.05)
        return math.sin(2 * math.pi * fr * t) * math.exp(-t * decay) + 0.25 * noise(t) * math.exp(-t * 120)
    return render(dur, f)

def bell(freq, dur, decay):
    def f(t):
        return (math.sin(2 * math.pi * freq * t) + 0.4 * math.sin(2 * math.pi * freq * 2.01 * t) * math.exp(-t * 6)
                + 0.2 * math.sin(2 * math.pi * freq * 3.02 * t) * math.exp(-t * 12)) * math.exp(-t * decay)
    return render(dur, f)

def whoosh(dur, f0, f1, seed):
    b = Band(seed)
    def f(t):
        k = t / dur
        return b(f0 + (f1 - f0) * k) * math.sin(math.pi * min(1, k)) ** 1.2 * 3.0
    return render(dur, f)

def crash():
    noise = lp(9, 2200)
    def f(t):
        body = math.sin(2 * math.pi * 70 * (1 + 0.8 * math.exp(-t * 30)) * t) * math.exp(-t * 9)
        return body + 0.9 * noise(t) * math.exp(-t * 22)
    return render(0.55, f)

os.makedirs(OUT, exist_ok=True)
write("eat", pop(380, 620, 0.16, 28), 0.6)
write("rare", mix(bell(988, 0.5, 7), delay(bell(1319, 0.55, 6), 0.09)), 0.7)
write("power", mix(bell(523, 0.3, 9), delay(bell(659, 0.3, 9), 0.07), delay(bell(784, 0.3, 9), 0.14), delay(bell(1047, 0.5, 7), 0.21)), 0.75)
write("boost", whoosh(0.35, 400, 2600, 11), 0.55)
write("shield", mix(bell(1568, 0.6, 6), delay(bell(2349, 0.5, 8), 0.04), scale(whoosh(0.3, 1000, 3000, 12), 0.3)), 0.7)
write("crash", crash(), 0.9)
print("ok")
