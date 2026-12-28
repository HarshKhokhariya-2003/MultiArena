"""Synthesises the Penalty Shootout sound set (original, generated here; no samples). Run: python3 tools/make_penalty_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones. The crowd bed is a seamless loop (cross-faded)."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "penaltyShootout")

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
def scale(s, k): return [x * k for x in s]

def thump(f0, dur, decay, slap, seed, drop=0.7, cut=2400):
    noise = lp(seed, cut)
    def f(t):
        fr = f0 * (1 + drop * math.exp(-t * 55))
        return math.sin(2 * math.pi * fr * t) * math.exp(-t * decay) + slap * noise(t) * math.exp(-t * 90)
    return render(dur, f)

def ring(base, dur, decay, parts, seed):
    nz = lp(seed, 6000)
    def f(t):
        s = 0.0
        for i, (m, a) in enumerate(parts):
            s += a * math.sin(2 * math.pi * base * m * t + 0.7 * i) * math.exp(-t * decay * (1 + 0.45 * i))
        return s * 0.5 + 0.8 * nz(t) * math.exp(-t * 160)
    return render(dur, f)

def crowd_noise(dur, seed, lo, hi, env):
    a = Band(seed); b = Band(seed + 1)
    def f(t):
        return (a(lo + (hi - lo) * 0.35, 0.5) + 0.8 * b(hi, 0.45) + 0.6 * a(lo * 2.2, 0.6)) * env(t)
    return render(dur, f)

def voices(dur, f0s, env, vib=5.5, seed=3):
    """A few 'oh/ah' voices: harmonic stacks shaped by two vowel formants."""
    r = random.Random(seed)
    ph = [r.uniform(0, 6.28) for _ in f0s]
    def f(t):
        out = 0.0
        for k, f0 in enumerate(f0s):
            fr = f0(t) if callable(f0) else f0
            fr *= 1 + 0.012 * math.sin(2 * math.pi * (vib + k * 0.7) * t + ph[k])
            for h in range(1, 14):
                hf = fr * h
                form = math.exp(-((hf - 650) / 280) ** 2) + 0.6 * math.exp(-((hf - 1100) / 350) ** 2)
                out += math.sin(2 * math.pi * hf * t + ph[k] * h) * form / h * 0.8
        return out / len(f0s) * env(t)
    return render(dur, f)

# --- ball and goal ---
write("kick", mix(thump(150, 0.28, 16, 0.9, 1), scale(thump(2400, 0.05, 90, 0.0, 2, 0.0), 0.12)), 0.85)
write("kickPower", mix(thump(110, 0.4, 11, 1.2, 3, 0.9, 3200), render(0.2, lambda t: Band(4)(2800 - 1800 * t / 0.2, 0.25) * math.exp(-t * 14) * 0.6)), 0.95)
nb = Band(5)
write("net", mix(render(0.7, lambda t: nb(3200 - 1800 * min(1, t / 0.5), 0.35) * (math.exp(-t * 6.5)) * (0.7 + 0.3 * math.sin(2 * math.pi * 23 * t)) * 2.2), scale(thump(90, 0.3, 14, 0.2, 6), 0.35)), 0.8)
write("post", mix(ring(1040, 0.9, 5.5, [(1, 1.0), (2.32, 0.7), (4.18, 0.5), (6.9, 0.3)], 7), scale(thump(220, 0.12, 40, 0.6, 8), 0.5)), 0.85)
write("bar", mix(ring(610, 1.2, 3.8, [(1, 1.0), (2.18, 0.8), (3.6, 0.6), (5.9, 0.4), (8.1, 0.25)], 9), scale(thump(150, 0.15, 30, 0.6, 10), 0.6)), 0.9)
gb = Band(11)
write("save", mix(render(0.3, lambda t: gb(1800, 0.45) * math.exp(-t * 36) * 2.4), thump(120, 0.25, 22, 0.5, 12, 0.5, 1800)), 0.85)
# --- crowd ---
def groan_env(t): return min(1, t / 0.18) * math.exp(-max(0, t - 0.5) * 2.2)
write("miss", mix(voices(1.4, [lambda t: 190 - 55 * min(1, t / 1.2), lambda t: 150 - 40 * min(1, t / 1.2), lambda t: 230 - 70 * min(1, t / 1.2)], groan_env, 4.8, 13),
                  crowd_noise(1.4, 14, 500, 1500, lambda t: groan_env(t) * 0.35)), 0.7)
def cheer_env(t): return min(1, t / 0.12) * (0.6 + 0.4 * math.sin(2 * math.pi * 1.6 * t)) * math.exp(-max(0, t - 1.4) * 1.5)
horn = render(0.9, lambda t: (math.sin(2 * math.pi * 466 * t) + 0.8 * math.sin(2 * math.pi * 698 * t) + 0.35 * math.sin(2 * math.pi * 932 * t + 1)) * min(1, t / 0.02) * math.exp(-max(0, t - 0.5) * 6) * 0.25)
cheer = mix(crowd_noise(2.6, 15, 600, 3200, cheer_env), voices(2.6, [lambda t: 260 + 90 * min(1, t / 0.6), lambda t: 330 + 80 * min(1, t / 0.6), lambda t: 210 + 110 * min(1, t / 0.6)], lambda t: cheer_env(t) * 0.5, 6.3, 16), delay(horn, 0.08))
write("goal", cheer, 0.9)
# --- referee whistle (pea whistle: ~2.9 kHz with a fast trill and breath) ---
wn = lp(17, 5200)
write("whistle", render(0.65, lambda t: (math.sin(2 * math.pi * (2900 + 140 * math.sin(2 * math.pi * 30 * t)) * t) * 0.7 + 0.25 * math.sin(2 * math.pi * 5800 * t) + 0.4 * wn(t)) * min(1, t / 0.015) * (1 if t < 0.45 else math.exp(-(t - 0.45) * 22))), 0.7)
# --- crowd bed: noise swells, cross-faded so the loop is seamless ---
DUR, XF = 4.0, 0.5
a = Band(18); b = Band(19); c = Band(20)
raw = render(DUR + XF, lambda t: (a(520, 0.6) * 1.0 + b(1400, 0.5) * 0.7 + c(2600, 0.5) * 0.35) * (0.78 + 0.22 * math.sin(2 * math.pi * 0.5 * t) + 0.08 * math.sin(2 * math.pi * 1.25 * t + 1)))
n_loop, n_xf = int(DUR * SR), int(XF * SR)
bed = raw[:n_loop]
for i in range(n_xf):
    f = i / n_xf
    bed[i] = raw[i] * f + raw[n_loop + i] * (1 - f)
write("crowd", bed, 0.5, loop=True)
print("penalty sounds written")
