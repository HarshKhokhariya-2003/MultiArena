"""Synthesises the Dots and Boxes sound set (original, generated here; no samples). Run: python3 tools/make_dots_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "dotsAndBoxes")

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



def pluck(f, dur=0.45, seed=1, bright=0.5):
    """A soft marimba-like note: a pure tone with a quick bright overtone and a wooden knock."""
    n = Band(seed)
    return render(dur, lambda t: 0.8 * math.sin(2 * math.pi * f * t) * math.exp(-t / 0.16)
        + 0.3 * math.sin(2 * math.pi * f * 4.0 * t) * math.exp(-t / 0.03) * bright
        + 0.25 * n(2400, 0.2) * math.exp(-t / 0.004))

# a pencil stroke: a short scratch of band-passed noise with a tick at the start and the end
def stroke():
    n = Band(7)
    dur = 0.13
    return render(dur, lambda t: 0.5 * n(2800 + 1200 * (t / dur), 0.25) * (min(1.0, t / 0.01)) * (0.55 + 0.45 * math.sin(math.pi * t / dur))
        + 0.45 * n(5000, 0.2) * math.exp(-t / 0.002) + 0.35 * n(4200, 0.2) * math.exp(-(dur - t) / 0.002))
write("line", stroke(), 0.7)
write("box", mix(pluck(784, 0.5, 11), delay(pluck(1047, 0.55, 12), 0.08)), 0.75)
write("again", mix(pluck(784, 0.5, 13), delay(pluck(988, 0.5, 14), 0.07), delay(pluck(1319, 0.6, 15), 0.14)), 0.75)
# the turn passes: a soft low knock
write("turn", render(0.16, lambda t: 0.8 * math.sin(2 * math.pi * 300 * (1 - 0.3 * t) * t) * math.exp(-t / 0.04)), 0.5)
# a sacrifice or a mistake: two soft falling notes
write("oops", mix(pluck(392, 0.45, 21, 0.2), delay(pluck(294, 0.55, 22, 0.2), 0.12)), 0.6)
