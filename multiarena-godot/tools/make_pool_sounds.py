"""Synthesises the Pool Billiards sound set (original, generated here; no samples). Run: python3 tools/make_pool_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "pool")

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


def click(f, dur, seed, bright=0.6, ring=0.045):
    """Phenolic ball on ball: a sharp noise transient, a bright ceramic ring and a short body knock."""
    n = Band(seed)
    return render(dur, lambda t: bright * n(5200, 0.15) * math.exp(-t / 0.0015)
        + 0.55 * (math.sin(2 * math.pi * f * t) + 0.45 * math.sin(2 * math.pi * f * 2.76 * t)) * math.exp(-t / ring)
        + 0.5 * math.sin(2 * math.pi * 210 * t) * math.exp(-t / 0.02))

def rail(f, dur, seed, soft=0.7):
    """Ball into a rubber cushion: a dull thud with a rubbery wobble and a trace of the wooden rail."""
    n = lp(seed, 1500)
    return render(dur, lambda t: soft * math.sin(2 * math.pi * f * (1 + 0.35 * math.exp(-t / 0.03)) * t) * math.exp(-t / 0.06)
        + 0.5 * n(t) * math.exp(-t / 0.012) + 0.12 * math.sin(2 * math.pi * f * 3.1 * t) * math.exp(-t / 0.02))

def drop(seed, f0, dur=0.55):
    """Ball falling into a leather pocket: the clack at the jaws, then a rolling rumble down the net."""
    n = lp(seed, 900)
    rumble = lp(seed + 7, 420)
    a = render(0.06, lambda t: 0.7 * Band(seed + 3)(3600, 0.2) * math.exp(-t / 0.002) + 0.5 * math.sin(2 * math.pi * 900 * t) * math.exp(-t / 0.015))
    b = render(dur, lambda t: (0.55 * rumble(t) * (1 - math.exp(-t / 0.05)) * math.exp(-t / 0.22)
        + 0.5 * math.sin(2 * math.pi * f0 * (1 - 0.3 * t) * t) * math.exp(-t / 0.12)
        + 0.25 * n(t) * math.exp(-t / 0.05)))
    return mix(a, delay(b, 0.045))

# cue tip on cue ball: a tight tock
cue = render(0.16, lambda t: 0.9 * math.sin(2 * math.pi * 1250 * t) * math.exp(-t / 0.012) + 0.6 * math.sin(2 * math.pi * 3100 * t) * math.exp(-t / 0.006)
    + 0.7 * Band(1)(4500, 0.2) * math.exp(-t / 0.002) + 0.35 * math.sin(2 * math.pi * 180 * t) * math.exp(-t / 0.03))
write("cue", cue, 0.85)
write("ballA", click(2300, 0.28, 11), 0.8)
write("ballB", click(2050, 0.28, 12), 0.8)
write("ballC", click(2650, 0.28, 13), 0.8)
write("cushionA", rail(140, 0.3, 21), 0.8)
write("cushionB", rail(170, 0.3, 22), 0.8)
write("pocketA", drop(31, 150), 0.85)
write("pocketB", drop(32, 190, 0.5), 0.85)
# the break: a cannon crack, then the rack scattering
brk = mix(click(1900, 0.5, 41, 1.0, 0.07),
          rail(110, 0.5, 42, 0.8),
          delay(click(2400, 0.3, 43), 0.035), delay(click(2200, 0.3, 44), 0.07), delay(click(2700, 0.3, 45), 0.11),
          delay(rail(150, 0.3, 46), 0.15), delay(click(2000, 0.3, 47), 0.2), delay(rail(135, 0.3, 48), 0.3))
write("break", brk, 0.95)
# foul: two falling, slightly sour tones with a soft knock
foul = mix(render(0.5, lambda t: 0.6 * (math.sin(2 * math.pi * 311 * t) + 0.4 * math.sin(2 * math.pi * 622 * t)) * env(t, 0.004, 0.14)),
           delay(render(0.5, lambda t: 0.6 * (math.sin(2 * math.pi * 233 * t) + 0.4 * math.sin(2 * math.pi * 466 * t)) * env(t, 0.004, 0.2)), 0.16))
write("foul", foul, 0.7)
# turn change: a soft two-note chime
turn = mix(render(0.45, lambda t: 0.5 * math.sin(2 * math.pi * 660 * t) * env(t, 0.004, 0.12)),
           delay(render(0.5, lambda t: 0.5 * math.sin(2 * math.pi * 880 * t) * env(t, 0.004, 0.16)), 0.09))
write("turn", turn, 0.55)
# cue ball placed on the cloth: a light felt tap
place = render(0.2, lambda t: 0.7 * math.sin(2 * math.pi * 520 * t) * math.exp(-t / 0.03) + 0.4 * lp(5, 1800)(t) * math.exp(-t / 0.01))
write("place", place, 0.6)
