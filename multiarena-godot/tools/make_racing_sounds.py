"""Synthesises the Racing Cars sound set (original, generated here; no samples). Run: python3 tools/make_racing_sounds.py
Loops (engineLow, engineHigh, skid) are built from partials with a whole number of cycles in the loop, so they repeat seamlessly."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "racingCars")

def render(dur, fn): return [fn(i / SR) for i in range(int(dur * SR))]

def write(name, s, peak=0.8, loop=False):
    m = max(abs(x) for x in s) or 1
    k = peak / m
    if not loop:
        fin, fout = int(0.001 * SR), int(0.03 * SR)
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

def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] if i < len(t) else 0.0 for t in tracks) for i in range(n)]
def delay(s, secs): return [0.0] * int(secs * SR) + s
def scale(s, k): return [x * k for x in s]

LOOP = 2.0   # seconds; every partial frequency is a multiple of 1/LOOP so the loop is seamless

def engine(f0, partials, pulse, noise_lo, noise_hi, noise_gain, seed):
    r = random.Random(seed)
    noise_parts = [(f, r.uniform(0, 2 * math.pi)) for f in [noise_lo + 0.5 * k for k in range(int((noise_hi - noise_lo) * 2))][::3]]
    def f(t):
        # firing pulse: amplitude modulation at half the fundamental (a four-stroke feel)
        am = 1.0 + pulse * math.sin(2 * math.pi * (f0 / 2) * t)
        v = 0.0
        for h, a in partials:
            v += a * math.sin(2 * math.pi * f0 * h * t + 0.6 * h)
        v *= am
        nz = sum(math.sin(2 * math.pi * fr * t + ph) for fr, ph in noise_parts) / math.sqrt(len(noise_parts))
        return v + noise_gain * nz
    return render(LOOP, f)

def skid():
    r = random.Random(4)
    parts = [(1600 + 0.5 * k, r.uniform(0, 2 * math.pi)) for k in range(0, 3200, 7)]
    def f(t):
        nz = sum(math.sin(2 * math.pi * fr * t + ph) for fr, ph in parts) / math.sqrt(len(parts))
        warble = 0.75 + 0.25 * math.sin(2 * math.pi * 3 * t)
        sq = math.sin(2 * math.pi * 2400 * t + 2.0 * math.sin(2 * math.pi * 5 * t)) * 0.35
        return (nz + sq) * warble
    return render(LOOP, f)

def crash():
    n = lp(1, 2600); n2 = lp(2, 9000)
    def f(t):
        thud = math.sin(2 * math.pi * (95 - 55 * min(1, t / 0.25)) * t) * math.exp(-t * 14)
        crunch = n(t) * math.exp(-t * 22) * 1.1 + n2(t) * math.exp(-t * 60) * 0.5
        clang = (math.sin(2 * math.pi * 520 * t) + 0.6 * math.sin(2 * math.pi * 1180 * t) + 0.4 * math.sin(2 * math.pi * 2410 * t)) * math.exp(-t * 18) * 0.3
        return thud + crunch + clang
    return render(0.6, f)

def brake():
    n = lp(5, 5000)
    def f(t):
        fr = 2300 - 600 * t
        return (math.sin(2 * math.pi * fr * t + 3 * math.sin(2 * math.pi * 17 * t)) * 0.5 + n(t) * 0.6) * min(1, t / 0.04) * math.exp(-t * 3.2)
    return render(0.7, f)

def nitro():
    n = lp(6, 4000); lo = lp(7, 220)
    def f(t):
        env = min(1, t / 0.08) * math.exp(-max(0, t - 0.25) * 4)
        sweep = 500 + 2600 * min(1, t / 0.6) ** 1.5
        band = math.sin(2 * math.pi * sweep * t + 4 * n(t)) * 0.35
        return (n(t) * 0.7 + band) * env + lo(t) * 2.0 * math.exp(-t * 3)
    return render(0.9, f)

def bell(freq, dur, decay, vol=1.0):
    def f(t):
        return (math.sin(2 * math.pi * freq * t) + 0.35 * math.sin(2 * math.pi * freq * 2.01 * t) * math.exp(-t * 6)
                + 0.15 * math.sin(2 * math.pi * freq * 3.02 * t) * math.exp(-t * 12)) * math.exp(-t * decay) * vol
    return render(dur, f)

def lap():
    return mix(bell(659.25, 0.5, 7), delay(bell(880.0, 0.7, 6), 0.11))

def race_win():
    notes = [523.25, 659.25, 783.99, 1046.5]
    tracks = [delay(bell(fr, 0.9, 4.5), 0.13 * i) for i, fr in enumerate(notes)]
    tracks.append(delay(mix(bell(523.25, 1.2, 3), bell(659.25, 1.2, 3), bell(783.99, 1.2, 3), bell(1046.5, 1.2, 3)), 0.55))
    return mix(*tracks)

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    write("engineLow", engine(46.0, [(1, 1.0), (2, 0.7), (3, 0.5), (4, 0.35), (5, 0.22), (6, 0.15), (8, 0.08)], 0.35, 80, 700, 0.5, 11), 0.6, loop=True)
    write("engineHigh", engine(124.0, [(1, 1.0), (2, 0.8), (3, 0.6), (4, 0.5), (5, 0.35), (6, 0.3), (7, 0.2), (9, 0.12)], 0.2, 300, 2600, 0.6, 12), 0.5, loop=True)
    write("skid", skid(), 0.55, loop=True)
    write("crash", crash(), 0.9)
    write("brake", brake(), 0.6)
    write("nitro", nitro(), 0.8)
    write("lap", lap(), 0.7)
    write("raceWin", race_win(), 0.75)
    print("ok")
