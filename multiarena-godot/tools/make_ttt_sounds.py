"""Synthesises the Tic Tac Toe sound set (original, generated here; no samples). Run: python3 tools/make_ttt_sounds.py
Replaces the earlier single-oscillator sounds with layered, noise-based ones."""
import math, random, struct, wave, os
SR = 22050
OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "audio", "ticTacToe")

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





def tap(f, dur=0.16, seed=1, body=0.7):
    n = lp(seed, 2200)
    return render(dur, lambda t: body * math.sin(2 * math.pi * f * (1 + 0.3 * math.exp(-t / 0.02)) * t) * math.exp(-t / 0.045) + 0.3 * n(t) * math.exp(-t / 0.01))

write("placeX", tap(330, 0.16, 1), 0.8)
write("placeO", tap(250, 0.18, 2), 0.8)
write("invalid", render(0.22, lambda t: 0.6 * math.sin(2 * math.pi * 140 * t) * math.exp(-t / 0.06) + 0.2 * lp(6, 800)(t) * math.exp(-t / 0.04)), 0.5)
write("turn", tap(700, 0.14, 8, 0.4), 0.4)
def note(f, d=0.5):
    return render(d, lambda t: 0.6 * math.sin(2 * math.pi * f * t) * math.exp(-t / 0.2) + 0.25 * math.sin(2 * math.pi * 2 * f * t) * math.exp(-t / 0.12))
write("win", mix(note(523, 0.9), delay(note(659, 0.8), 0.12), delay(note(784, 0.9), 0.24), delay(note(1046, 1.1), 0.36)), 0.7)
write("draw", mix(note(392, 0.7), delay(note(330, 0.9), 0.2)), 0.6)
write("tick", tap(1000, 0.06, 5, 0.3), 0.35)
