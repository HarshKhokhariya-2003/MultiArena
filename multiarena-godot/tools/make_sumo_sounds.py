"""Synthesises the Sumo Battle sound set (original, generated here; no samples). Run: python3 tools/make_sumo_sounds.py"""
import math, random, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "sumoBattle")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    fin, fout = int(0.0005 * SR), int(0.012 * SR)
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

def thud(f0, dur, decay, slap=0.5, slap_cut=2500, seed=1, drop=0.5):
    noise = lp(seed, slap_cut)
    def f(t):
        fr = f0 * (1 + drop * math.exp(-t * 35))
        body = math.sin(2 * math.pi * fr * t) * math.exp(-t * decay)
        body += 0.4 * math.sin(2 * math.pi * fr * 1.9 * t) * math.exp(-t * decay * 1.6)
        return body + slap * noise(t) * math.exp(-t * 90)
    return render(dur, f)

def charge():
    noise = lp(4, 1800)
    def f(t):
        env = math.sin(math.pi * min(1, t / 0.34)) ** 1.3
        stomp = math.sin(2 * math.pi * 70 * t * (1 + 0.5 * math.exp(-t * 30))) * math.exp(-t * 18)
        return 0.55 * noise(t) * env * (0.5 + 1.4 * t) + 0.9 * stomp
    return render(0.4, f)

def guard():
    noise = lp(6, 5200)
    def f(t):
        return (0.9 * noise(t) * math.exp(-t * 60) + 0.6 * math.sin(2 * math.pi * 210 * t) * math.exp(-t * 26)
                + 0.3 * math.sin(2 * math.pi * 420 * t) * math.exp(-t * 40))
    return render(0.22, f)

os.makedirs(OUT, exist_ok=True)
write("body", thud(95, 0.3, 17, slap=0.55, seed=2), 0.75)
write("bodyHeavy", thud(62, 0.5, 11, slap=0.75, slap_cut=1800, seed=3, drop=0.8), 0.88)
write("charge", charge(), 0.75)
write("guard", guard(), 0.7)
write("step", thud(78, 0.14, 40, slap=0.18, slap_cut=900, seed=5, drop=0.3), 0.55)
print("ok")
