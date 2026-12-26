"""Synthesises the Ping Pong sound set (original, generated here; no samples used). Run: python3 tools/make_pingpong_sounds.py"""
import math, random, struct, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "pingPong")

def render(dur, fn):
    return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, samples, peak=0.8):
    m = max(abs(x) for x in samples) or 1
    k = peak / m
    fin, fout = int(0.0005 * SR), int(0.006 * SR)
    for i in range(fin):  # de-click both ends (short in so the strike transient survives)
        samples[i] *= i / fin
    for i in range(fout):
        samples[-1 - i] *= i / fout
    with wave.open(os.path.join(OUT, name + ".wav"), "w") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, x * k)) * 32767)) for x in samples))

def lp_noise(seed, cutoff):
    r = random.Random(seed); y = 0.0; a = min(1.0, 2 * math.pi * cutoff / SR)
    def n(_t):
        nonlocal y
        y += a * (r.uniform(-1, 1) - y); return y
    return n

def paddle(seed, f0):
    noise = lp_noise(seed, 5000)
    def f(t):
        body = math.sin(2 * math.pi * f0 * t * (1 + 0.25 * math.exp(-t * 90))) * math.exp(-t * 55)
        over = 0.35 * math.sin(2 * math.pi * f0 * 2.76 * t) * math.exp(-t * 110)
        click = 0.9 * noise(t) * math.exp(-t * 400)
        return body + over + click
    return render(0.16, f)

def wall(seed):
    noise = lp_noise(seed, 2500)
    def f(t):
        return 0.8 * math.sin(2 * math.pi * 520 * t * (1 + 0.1 * math.exp(-t * 70))) * math.exp(-t * 48) + 0.6 * noise(t) * math.exp(-t * 300)
    return render(0.14, f)

def serve():
    noise = lp_noise(3, 1800)
    def f(t):
        env = math.sin(math.pi * min(1, t / 0.18)) ** 2
        return 0.5 * noise(t) * env + 0.5 * math.sin(2 * math.pi * (300 + 700 * t) * t) * math.exp(-t * 20) * 0.5
    return render(0.22, f)

def score():
    def note(t, f, start, dec):
        if t < start: return 0.0
        u = t - start
        return math.sin(2 * math.pi * f * u) * math.exp(-u * dec) + 0.3 * math.sin(2 * math.pi * f * 2 * u) * math.exp(-u * dec * 1.6)
    return render(0.7, lambda t: note(t, 659.25, 0, 7) + note(t, 880.0, 0.11, 6) + 0.8 * note(t, 1318.5, 0.11, 9))

os.makedirs(OUT, exist_ok=True)
write("paddleHit", paddle(1, 940)); write("paddleHit2", paddle(2, 880)); write("paddleHit3", paddle(3, 1010))
write("wallBounce", wall(4)); write("serve", serve(), 0.6); write("score", score(), 0.75)
print("ok")
