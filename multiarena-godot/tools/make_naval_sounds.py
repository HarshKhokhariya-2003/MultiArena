"""Synthesises the Naval Battle sound set (original, generated here; no samples). Run: python3 tools/make_naval_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "navalBattle")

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



def boom(dur=0.9, seed=1, low=55):
    """A deck gun: a hard crack, a falling low thump and a rolling tail of rumble."""
    n = lp(seed, 700)
    c = Band(seed + 5)
    return render(dur, lambda t: 0.9 * math.sin(2 * math.pi * low * (1 + 1.4 * math.exp(-t / 0.05)) * t) * math.exp(-t / 0.22)
        + 0.8 * c(3000, 0.15) * math.exp(-t / 0.012) + 0.6 * n(t) * math.exp(-t / 0.35) * (1 - math.exp(-t / 0.01)))

def splash(dur=0.7, seed=3):
    """A shell hitting the sea: a soft slap, then water falling back as bubbly noise."""
    b = Band(seed)
    n = lp(seed + 1, 2600)
    return render(dur, lambda t: 0.5 * b(900 + 1800 * math.exp(-t / 0.1), 0.3) * math.exp(-t / 0.25) * min(1.0, t / 0.01)
        + 0.35 * n(t) * math.exp(-t / 0.12) + 0.25 * math.sin(2 * math.pi * (500 + 900 * math.exp(-t / 0.05)) * t) * math.exp(-t / 0.05))

write("fire", boom(1.0, 1, 60), 0.9)
write("splash", splash(0.8, 3), 0.7)
hit = mix(boom(0.9, 7, 70), delay(Band(9) and render(0.5, lambda t: 0.35 * lp(11, 1800)(t) * math.exp(-t / 0.15)), 0.02))
write("hit", hit, 0.9)
# a ship going down: two explosions, then a long groan and bubbling
bub = Band(21)
sunk = mix(boom(1.2, 31, 50), delay(boom(0.9, 32, 80), 0.28),
           delay(render(1.8, lambda t: 0.4 * math.sin(2 * math.pi * (130 - 60 * t / 1.8) * t) * math.exp(-t / 0.9) * min(1.0, t / 0.2)
               + 0.3 * bub(500 + 600 * abs(math.sin(t * 17)), 0.3) * math.exp(-t / 0.8)), 0.4))
write("sunk", sunk, 0.9)
# sonar ping for the turn change
def ping():
    return render(1.1, lambda t: 0.8 * math.sin(2 * math.pi * 1180 * t) * math.exp(-t / 0.18) + 0.3 * math.sin(2 * math.pi * 1770 * t) * math.exp(-t / 0.1))
p = ping()
write("ping", mix(p, delay([x * 0.35 for x in p], 0.32)), 0.55)
# a ship set down on the grid: a metallic clunk
write("place", render(0.22, lambda t: 0.7 * math.sin(2 * math.pi * 240 * t) * math.exp(-t / 0.04) + 0.4 * math.sin(2 * math.pi * 860 * t) * math.exp(-t / 0.02) + 0.3 * lp(5, 1500)(t) * math.exp(-t / 0.01)), 0.6)
# rejected placement
write("deny", render(0.25, lambda t: 0.6 * math.sin(2 * math.pi * 150 * t) * math.exp(-t / 0.07) + 0.2 * lp(6, 900)(t) * math.exp(-t / 0.05)), 0.5)
