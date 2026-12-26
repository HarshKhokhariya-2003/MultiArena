"""Synthesises the Spinner Battle sound set (original, generated here; no samples). Run: python3 tools/make_spinner_sounds.py"""
import math, random, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "spinnerBattle")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    fin, fout = int(0.0005 * SR), int(0.01 * SR)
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

def clang(parts, dec, thud=0.0, thud_f=130, dur=0.4, seed=1, click=0.7):
    noise = lp(seed, 7000)
    def f(t):
        v = sum(a * math.sin(2 * math.pi * fr * t) * math.exp(-t * d) for fr, a, d in [(p[0], p[1], p[2] * dec) for p in parts])
        v += thud * math.sin(2 * math.pi * thud_f * t * (1 + 0.4 * math.exp(-t * 40))) * math.exp(-t * 28)
        v += click * noise(t) * math.exp(-t * 350)
        return v
    return render(dur, f)

def boost():
    noise = lp(5, 3500)
    def f(t):
        env = math.sin(math.pi * min(1, t / 0.32)) ** 1.5
        return 0.7 * noise(t) * env * (0.4 + 1.2 * t) + 0.35 * math.sin(2 * math.pi * (240 + 900 * t) * t) * env
    return render(0.34, f)

def launch():
    noise = lp(6, 2200)
    def f(t):
        env = min(1, t / 0.12) * math.exp(-t * 3.2)
        return 0.5 * noise(t) * env + 0.5 * math.sin(2 * math.pi * (110 + 420 * t) * t) * env + 0.25 * math.sin(2 * math.pi * (220 + 840 * t) * t) * env
    return render(0.6, f)

def low():
    def beep(t, f0, s):
        if t < s: return 0.0
        u = t - s
        return math.sin(2 * math.pi * f0 * u) * math.exp(-u * 9) * min(1, u / 0.004)
    return render(0.38, lambda t: beep(t, 560, 0.0) + 0.9 * beep(t, 420, 0.17))

def hum():
    def f(t):
        return 0.6 * math.sin(2 * math.pi * 92 * t) + 0.25 * math.sin(2 * math.pi * 184 * t + 0.3) + 0.12 * math.sin(2 * math.pi * 276 * t)
    return render(1.0, f)  # seamless: all partials complete whole cycles in 1 s

os.makedirs(OUT, exist_ok=True)
write("hitLight", clang([(1820, 0.9, 38), (2740, 0.6, 52), (4100, 0.35, 75)], 1.0, dur=0.26, seed=2), 0.75)
write("hitHeavy", clang([(640, 0.8, 11), (930, 0.7, 15), (1430, 0.6, 20), (2310, 0.4, 32)], 1.0, thud=1.1, thud_f=120, dur=0.5, seed=3, click=0.9), 0.85)
write("boost", boost(), 0.7); write("launch", launch(), 0.7); write("lowEnergy", low(), 0.6)
h = hum(); write("hum", h, 0.35)
print("ok")
