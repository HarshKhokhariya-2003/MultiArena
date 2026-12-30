"""Original synthesized sound effects for the benchmark games (numpy only, no samples used). Run with ~/.venvs/multiarena/bin/python.
Writes 44.1 kHz mono 16-bit WAVs into multiarena-godot/assets/audio/<pack>/."""
import numpy as np, wave, os
SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'multiarena-godot', 'assets', 'audio')
rng = np.random.default_rng(7)

def t(d): return np.arange(int(SR * d)) / SR
def env(n, a=0.002, dec=0.05):
    x = np.arange(n) / SR
    return np.minimum(1, x / a) * np.exp(-x / dec)
def noise(n): return rng.standard_normal(n)
def filt(x, lo=None, hi=None):
    f = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(fr)
    if lo: m *= 1 / (1 + (lo / np.maximum(fr, 1)) ** 4)
    if hi: m *= 1 / (1 + (fr / hi) ** 4)
    return np.fft.irfft(f * m, len(x))
def sine(f0, f1, d, dec):
    x = t(d); f = np.linspace(f0, f1, len(x)); ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * env(len(x), 0.001, dec)
def damped(freqs, d, dec, amps=None):
    x = t(d); s = np.zeros_like(x)
    for i, f in enumerate(freqs):
        s += (amps[i] if amps else 1) * np.sin(2 * np.pi * f * x) * np.exp(-x / (dec / (1 + 0.4 * i)))
    return s
def place(dst, src, at):
    i = int(at * SR); dst[i:i + len(src)] += src[:len(dst) - i]
def save(pack, name, x, peak=0.8):
    x = x / (np.abs(x).max() + 1e-9) * peak
    n = len(x); fade = int(0.004 * SR); x[-fade:] *= np.linspace(1, 0, fade)
    p = os.path.join(OUT, pack); os.makedirs(p, exist_ok=True)
    w = wave.open(os.path.join(p, name + '.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()

# ---- Sumo ----
n = int(0.42 * SR); x = t(0.42)
sw = filt(noise(n), 220, 1500) * np.sin(np.pi * np.clip(x / 0.42, 0, 1)) ** 1.5      # breathy whoosh swelling then falling
huff = sine(120, 80, 0.42, 0.12) * 0.7
save('sumoBattle', 'charge', sw * 1.0 + huff * 0.45, 0.75)
n = int(0.26 * SR)
slap = filt(noise(n), 300, 2600) * env(n, 0.001, 0.03)
thud = sine(170, 70, 0.26, 0.05)
cloth = filt(noise(n), 1200, 3200) * env(n, 0.01, 0.06) * 0.15
save('sumoBattle', 'guard', slap * 0.7 + thud * 1.0 + cloth, 0.75)
for i, (f, d) in enumerate([(95, 0.13), (80, 0.14), (105, 0.12)]):
    n = int(d * SR)
    s = sine(f * 1.4, f, d, 0.035) + filt(noise(n), 150, 700) * env(n, 0.002, 0.025) * 0.8
    save('sumoBattle', 'step' if i == 0 else 'step%d' % (i + 1), s, 0.55)
w = np.zeros(int(1.0 * SR))
for at, g in [(0.0, 0.8), (0.22, 1.0)]:
    n = int(0.6 * SR)
    place(w, (sine(110, 55, 0.6, 0.16) + filt(noise(n), 100, 900) * env(n, 0.001, 0.05) * 0.6) * g, at)
place(w, damped([523, 784, 1047], 0.7, 0.3, [0.25, 0.15, 0.08]), 0.45)
save('sumoBattle', 'win', w, 0.8)
# ---- Ping pong ----
w = np.zeros(int(0.32 * SR))
place(w, damped([980, 1960, 3100], 0.06, 0.02, [1, 0.35, 0.15]) , 0.0)           # ball bouncing on the table: hollow tock
place(w, (damped([2300, 3600, 5200], 0.05, 0.012) + filt(noise(int(0.05 * SR)), 1500, 6000) * 0.4) * 0.9, 0.17)  # paddle tick
save('pingPong', 'serve', w, 0.65)
# ---- Pool ----
for name, (fa, dec, g) in {'ballD': ((2450, 4100, 6300, 8800), 0.022, 1.0), 'ballE': ((2150, 3550, 5600, 7900), 0.03, 0.9)}.items():
    n = int(0.3 * SR)
    s = damped(list(fa), 0.3, dec, [1, 0.6, 0.35, 0.15]) + filt(noise(n), 2000, 9000) * env(n, 0.0005, 0.004) * 0.7
    save('pool', name, s * g, 0.75)
n = int(0.3 * SR)
save('pool', 'cushionC', sine(260, 110, 0.3, 0.05) * 0.9 + filt(noise(n), 100, 900) * env(n, 0.001, 0.03) * 0.8, 0.8)
n = int(0.2 * SR)
save('pool', 'cue2', filt(noise(n), 1500, 6000) * env(n, 0.0004, 0.006) * 0.6 + sine(190, 120, 0.2, 0.04) * 0.9 + damped([3300], 0.2, 0.012) * 0.3, 0.7)
print('ok')
