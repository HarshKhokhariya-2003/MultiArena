#!/usr/bin/env python3
"""Synthesises the original MultiArena sound effects (no samples, no third-party material).

Usage: python3 scripts/generateSounds.py
Writes 16-bit mono 22.05 kHz WAV files under assets/audio/. Output is deterministic.
"""
import math
import os
import random
import struct
import wave

RATE = 22050
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'audio')


def env(i, n, attack=0.004, release=0.6):
    t = i / RATE
    dur = n / RATE
    a = min(1.0, t / attack) if attack > 0 else 1.0
    r = max(0.0, 1.0 - max(0.0, t - dur * (1 - release)) / (dur * release)) if release > 0 else 1.0
    return a * r


def tone(freq, dur, vol=0.8, decay=18.0, harmonics=((1, 1.0),), sweep=0.0):
    n = int(RATE * dur)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / RATE
        f = freq + sweep * t
        phase += 2 * math.pi * f / RATE
        s = sum(a * math.sin(phase * h) for h, a in harmonics)
        out.append(s * vol * math.exp(-decay * t) * min(1.0, t / 0.002))
    return out


def noise(dur, vol=0.6, decay=40.0, seed=1, lowpass=0.0):
    rnd = random.Random(seed)
    n = int(RATE * dur)
    out = []
    prev = 0.0
    for i in range(n):
        t = i / RATE
        x = rnd.uniform(-1, 1)
        if lowpass > 0:
            prev = prev + lowpass * (x - prev)
            x = prev
        out.append(x * vol * math.exp(-decay * t))
    return out


def mix(*parts):
    n = max(len(p) for p in parts)
    out = [0.0] * n
    for p in parts:
        for i, v in enumerate(p):
            out[i] += v
    return out


def seq(*parts):
    out = []
    for p in parts:
        out.extend(p)
    return out


def silence(dur):
    return [0.0] * int(RATE * dur)


def save(path, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    gain = min(1.0, 0.92 / peak)
    full = os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with wave.open(full, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s * gain)) * 32767)) for s in samples))


# Ping Pong
save('pingPong/paddleHit.wav', mix(tone(1250, 0.09, 0.9, 45, ((1, 1), (2.4, 0.35))), noise(0.02, 0.35, 150, 2)))
save('pingPong/wallBounce.wav', mix(tone(720, 0.08, 0.8, 55, ((1, 1), (2.0, 0.2))), noise(0.015, 0.2, 180, 3, 0.5)))
save('pingPong/serve.wav', tone(380, 0.16, 0.6, 9, ((1, 1), (2, 0.3)), sweep=1400))
save('pingPong/score.wav', seq(tone(660, 0.09, 0.7, 12), tone(880, 0.09, 0.7, 12), tone(1175, 0.18, 0.75, 9, ((1, 1), (2, 0.25)))))

# Air Hockey
save('airHockey/strikerHit.wav', mix(tone(210, 0.12, 0.9, 30, ((1, 1), (2.7, 0.5), (5.1, 0.2))), noise(0.03, 0.55, 90, 4, 0.7)))
save('airHockey/wallHit.wav', mix(tone(150, 0.12, 0.8, 32, ((1, 1), (1.9, 0.3))), noise(0.025, 0.35, 110, 5, 0.35)))
save('airHockey/postHit.wav', mix(tone(1580, 0.35, 0.7, 11, ((1, 1), (2.76, 0.6), (5.4, 0.35), (8.9, 0.15))), noise(0.01, 0.4, 250, 6)))
save('airHockey/goal.wav', seq(mix(tone(196, 0.5, 0.55, 3.5, ((1, 1), (2, 0.5), (3, 0.3))), tone(247, 0.5, 0.5, 3.5, ((1, 1), (2, 0.4))), tone(294, 0.5, 0.5, 3.5, ((1, 1), (2, 0.4)))),
                                    mix(tone(262, 0.55, 0.55, 3.2, ((1, 1), (2, 0.5))), tone(330, 0.55, 0.5, 3.2, ((1, 1), (2, 0.4))), tone(392, 0.55, 0.5, 3.2, ((1, 1), (2, 0.4))))))

# Shared
save('common/countdown.wav', tone(880, 0.14, 0.75, 14, ((1, 1), (2, 0.15))))
save('common/go.wav', mix(tone(1320, 0.3, 0.75, 7, ((1, 1), (2, 0.2))), tone(1760, 0.3, 0.35, 7)))
save('common/win.wav', seq(tone(523, 0.12, 0.7, 6), tone(659, 0.12, 0.7, 6), tone(784, 0.12, 0.7, 6), mix(tone(1047, 0.5, 0.7, 4, ((1, 1), (2, 0.3))), tone(784, 0.5, 0.4, 4))))
save('common/lose.wav', seq(tone(392, 0.2, 0.65, 6, ((1, 1), (2, 0.2))), tone(330, 0.2, 0.65, 6, ((1, 1), (2, 0.2))), tone(262, 0.45, 0.65, 4, ((1, 1), (2, 0.2)))))
save('common/button.wav', mix(tone(900, 0.04, 0.6, 70), noise(0.01, 0.2, 300, 7)))
save('common/matchStart.wav', seq(tone(440, 0.07, 0.6, 18), silence(0.03), tone(660, 0.07, 0.6, 18), silence(0.03), tone(880, 0.16, 0.7, 10)))

# Spinner Battle
save('spinnerBattle/launch.wav', mix(tone(220, 0.45, 0.6, 5, ((1, 1), (2, 0.4))), tone(180, 0.45, 0.4, 4, ((1, 1),), sweep=900), noise(0.2, 0.18, 8, 11, 0.3)))
save('spinnerBattle/hitLight.wav', mix(tone(1900, 0.07, 0.65, 55, ((1, 1), (2.3, 0.4))), noise(0.015, 0.3, 200, 12)))
save('spinnerBattle/hitHeavy.wav', mix(tone(1200, 0.2, 0.8, 22, ((1, 1), (2.4, 0.5), (4.1, 0.25))), tone(130, 0.2, 0.7, 25), noise(0.04, 0.5, 90, 13, 0.6)))
save('spinnerBattle/boost.wav', mix(tone(300, 0.25, 0.6, 7, ((1, 1), (2, 0.3)), sweep=1500), noise(0.18, 0.25, 10, 14, 0.2)))
save('spinnerBattle/lowEnergy.wav', seq(tone(520, 0.08, 0.5, 20), silence(0.05), tone(520, 0.08, 0.5, 20)))
# Seamless 1-second hum: every partial completes a whole number of cycles in the buffer.
save('spinnerBattle/hum.wav', [0.5 * math.sin(2 * math.pi * 96 * i / RATE) + 0.25 * math.sin(2 * math.pi * 192 * i / RATE) + 0.12 * math.sin(2 * math.pi * 288 * i / RATE + 1.0) + 0.08 * math.sin(2 * math.pi * 7 * i / RATE) * math.sin(2 * math.pi * 384 * i / RATE) for i in range(RATE)])

# Sumo Battle
save('sumoBattle/step.wav', mix(tone(95, 0.09, 0.9, 38), noise(0.04, 0.3, 70, 15, 0.4)))
save('sumoBattle/charge.wav', mix(tone(150, 0.3, 0.7, 6, ((1, 1), (2, 0.5)), sweep=420), noise(0.22, 0.3, 9, 16, 0.25)))
save('sumoBattle/body.wav', mix(tone(80, 0.2, 0.95, 16, ((1, 1), (1.6, 0.4))), noise(0.07, 0.6, 50, 17, 0.5)))
save('sumoBattle/guard.wav', mix(tone(310, 0.14, 0.7, 24, ((1, 1), (2.1, 0.35))), noise(0.03, 0.4, 100, 18, 0.55)))

# Sword Duel
save('swordDuel/swingLight.wav', noise(0.13, 0.5, 14, 19, 0.35))
save('swordDuel/swingHeavy.wav', mix(noise(0.3, 0.55, 7, 20, 0.2), tone(120, 0.3, 0.4, 7, ((1, 1),), sweep=-60)))
save('swordDuel/block.wav', mix(tone(920, 0.12, 0.7, 28, ((1, 1), (2.7, 0.5), (5.2, 0.25))), noise(0.02, 0.4, 150, 21)))
save('swordDuel/clash.wav', mix(tone(1480, 0.34, 0.7, 10, ((1, 1), (2.76, 0.6), (5.4, 0.35))), tone(990, 0.3, 0.5, 12, ((1, 1), (2.3, 0.4))), noise(0.02, 0.5, 180, 22)))
save('swordDuel/dodge.wav', mix(noise(0.16, 0.35, 11, 23, 0.15), tone(500, 0.16, 0.25, 10, ((1, 1),), sweep=-300)))
save('swordDuel/guardBreak.wav', seq(mix(tone(700, 0.1, 0.8, 20, ((1, 1), (2.5, 0.5))), noise(0.04, 0.6, 80, 24, 0.5)), mix(tone(240, 0.3, 0.7, 8, ((1, 1), (1.5, 0.4))), tone(180, 0.3, 0.5, 8))))

# Shared combat
save('common/ringOut.wav', mix(tone(700, 0.55, 0.6, 5, ((1, 1), (2, 0.2)), sweep=-1000), noise(0.12, 0.2, 12, 25, 0.2)))
save('common/roundWin.wav', seq(tone(587, 0.1, 0.65, 8), tone(740, 0.1, 0.65, 8), tone(880, 0.25, 0.7, 6, ((1, 1), (2, 0.25)))))

# Snake Battle
save('snakeBattle/eat.wav', mix(tone(660, 0.09, 0.6, 30, ((1, 1), (2, 0.3)), sweep=500), tone(990, 0.07, 0.3, 40)))
save('snakeBattle/rare.wav', seq(tone(880, 0.07, 0.55, 14, ((1, 1), (2, 0.3))), tone(1175, 0.07, 0.55, 14, ((1, 1), (2, 0.3))), mix(tone(1568, 0.3, 0.6, 6, ((1, 1), (2, 0.35), (3, 0.15))), tone(1175, 0.3, 0.3, 6))))
save('snakeBattle/power.wav', seq(tone(392, 0.06, 0.55, 12), tone(523, 0.06, 0.55, 12), tone(659, 0.06, 0.55, 12), mix(tone(784, 0.22, 0.6, 7, ((1, 1), (2, 0.3))), tone(1047, 0.22, 0.3, 7))))
save('snakeBattle/boost.wav', mix(noise(0.2, 0.3, 9, 31, 0.15), tone(260, 0.2, 0.5, 8, ((1, 1), (2, 0.3)), sweep=700)))
save('snakeBattle/crash.wav', mix(tone(95, 0.35, 0.95, 9, ((1, 1), (1.7, 0.4))), noise(0.12, 0.6, 30, 32, 0.4), tone(420, 0.1, 0.4, 30)))
save('snakeBattle/shield.wav', mix(tone(1200, 0.3, 0.5, 8, ((1, 1), (1.5, 0.5), (2.01, 0.3)), sweep=500), noise(0.05, 0.2, 80, 33)))

# Racing Cars: engine loops are one second long and every partial is a whole number of cycles, so they loop without a click.
def engine(base, partials, wobble_hz, wobble_depth, grit):
    out = []
    for i in range(RATE):
        t = i / RATE
        v = 0.0
        for k, a in partials:
            v += a * math.sin(2 * math.pi * base * k * t + 0.7 * k)
        v *= 1.0 + wobble_depth * math.sin(2 * math.pi * wobble_hz * t)
        v += grit * math.sin(2 * math.pi * base * 0.5 * t) * math.sin(2 * math.pi * 3 * t)
        out.append(0.42 * v)
    return out
save('racingCars/engineLow.wav', engine(46, ((1, 0.55), (2, 0.5), (3, 0.34), (4, 0.22), (5, 0.12), (6, 0.08)), 23, 0.18, 0.1))
save('racingCars/engineHigh.wav', engine(138, ((1, 0.5), (2, 0.45), (3, 0.36), (4, 0.26), (5, 0.18), (6, 0.1)), 46, 0.1, 0.05))
random.seed(77)
_n = [random.uniform(-1, 1) for _ in range(RATE + 1200)]
_sk = []
for i in range(RATE):
    v = _n[i] if i >= 1200 else _n[i] * (i / 1200) + _n[i + RATE] * (1 - i / 1200)
    t = i / RATE
    _sk.append(0.3 * v * (0.7 + 0.3 * math.sin(2 * math.pi * 5 * t)) + 0.12 * math.sin(2 * math.pi * 1900 * t) + 0.09 * math.sin(2 * math.pi * 2350 * t))
save('racingCars/skid.wav', _sk)
save('racingCars/brake.wav', mix(noise(0.14, 0.18, 22, 34, 0.1), tone(210, 0.14, 0.15, 20)))
save('racingCars/nitro.wav', mix(noise(0.6, 0.35, 3.5, 35, 0.12), tone(180, 0.6, 0.5, 3.5, ((1, 1), (2, 0.4)), sweep=900)))
save('racingCars/crash.wav', mix(tone(110, 0.3, 0.9, 12, ((1, 1), (2.1, 0.4))), noise(0.1, 0.65, 35, 36, 0.5), tone(520, 0.12, 0.4, 28)))
save('racingCars/lap.wav', seq(tone(784, 0.08, 0.55, 10), tone(1047, 0.2, 0.6, 7, ((1, 1), (2, 0.25)))))
save('racingCars/raceWin.wav', seq(tone(523, 0.1, 0.65, 7), tone(659, 0.1, 0.65, 7), tone(784, 0.1, 0.65, 7), tone(1047, 0.1, 0.65, 7), mix(tone(1319, 0.5, 0.65, 4, ((1, 1), (2, 0.3))), tone(1047, 0.5, 0.4, 4))))

# Penalty Shootout
save('penaltyShootout/kick.wav', mix(tone(150, 0.12, 0.8, 30, ((1, 1), (2, 0.3))), noise(0.05, 0.5, 70, 41, 0.4)))
save('penaltyShootout/kickPower.wav', mix(tone(110, 0.2, 0.95, 22, ((1, 1), (2, 0.4))), noise(0.09, 0.7, 50, 42, 0.5), tone(300, 0.06, 0.4, 60)))
save('penaltyShootout/post.wav', mix(tone(880, 0.5, 0.7, 7, ((1, 1), (2.76, 0.5), (5.4, 0.25))), tone(220, 0.25, 0.5, 14)))
save('penaltyShootout/bar.wav', mix(tone(660, 0.6, 0.7, 6, ((1, 1), (2.76, 0.55), (5.4, 0.3))), tone(165, 0.3, 0.55, 12)))
save('penaltyShootout/save.wav', mix(noise(0.08, 0.6, 55, 43, 0.3), tone(240, 0.14, 0.7, 24, ((1, 1), (2, 0.2)))))
save('penaltyShootout/net.wav', mix(noise(0.35, 0.5, 8, 44, 0.12), noise(0.2, 0.25, 14, 45, 0.5)))
save('penaltyShootout/goal.wav', seq(tone(523, 0.09, 0.6, 8), tone(659, 0.09, 0.6, 8), tone(784, 0.09, 0.6, 8), mix(tone(1047, 0.45, 0.65, 4, ((1, 1), (2, 0.3))), tone(784, 0.45, 0.4, 4), noise(0.4, 0.15, 5, 46, 0.1))))
save('penaltyShootout/miss.wav', seq(tone(330, 0.14, 0.55, 10, ((1, 1), (2, 0.2))), tone(247, 0.3, 0.55, 6, ((1, 1), (2, 0.2)))))
save('penaltyShootout/whistle.wav', mix(tone(2300, 0.5, 0.45, 2.2, ((1, 1), (1.5, 0.15))), tone(2380, 0.5, 0.35, 2.2)))
save('penaltyShootout/crowd.wav', mix(noise(1.1, 0.35, 1.6, 47, 0.08), noise(1.1, 0.2, 1.2, 48, 0.2)))

# Basketball Shoot
save('basketballShoot/release.wav', mix(noise(0.07, 0.25, 45, 51, 0.3), tone(330, 0.07, 0.35, 40)))
save('basketballShoot/bounce.wav', mix(tone(130, 0.16, 0.85, 22, ((1, 1), (2, 0.35))), noise(0.03, 0.4, 90, 52, 0.4)))
save('basketballShoot/rim.wav', mix(tone(520, 0.4, 0.65, 9, ((1, 1), (2.3, 0.45), (4.1, 0.25))), tone(160, 0.14, 0.5, 22)))
save('basketballShoot/backboard.wav', mix(tone(95, 0.22, 0.9, 16, ((1, 1), (2.2, 0.4))), noise(0.05, 0.5, 60, 53, 0.3), tone(310, 0.12, 0.35, 30)))
save('basketballShoot/swish.wav', mix(noise(0.36, 0.55, 6.5, 54, 0.1), noise(0.3, 0.25, 9, 55, 0.35)))
save('basketballShoot/basket.wav', mix(noise(0.3, 0.4, 8, 56, 0.12), tone(180, 0.1, 0.5, 26), tone(900, 0.12, 0.25, 22)))
save('basketballShoot/miss.wav', seq(tone(294, 0.12, 0.5, 10, ((1, 1), (2, 0.2))), tone(220, 0.26, 0.5, 6, ((1, 1), (2, 0.2)))))
save('basketballShoot/combo.wav', seq(tone(659, 0.06, 0.5, 14), tone(784, 0.06, 0.5, 14), tone(988, 0.06, 0.5, 14), mix(tone(1319, 0.28, 0.6, 5, ((1, 1), (2, 0.3))), tone(988, 0.28, 0.3, 5))))
save('ticTacToe/place.wav', mix(tone(240, 0.09, 0.8, 30, ((1, 1), (2, 0.3))), noise(0.025, 0.3, 90, 61, 0.45)))
save('ticTacToe/invalid.wav', seq(tone(180, 0.07, 0.5, 20), tone(140, 0.1, 0.5, 18)))
save('ticTacToe/turn.wav', tone(620, 0.06, 0.35, 28))
save('ticTacToe/win.wav', seq(tone(523, 0.08, 0.5, 12), tone(659, 0.08, 0.5, 12), tone(784, 0.14, 0.55, 9)))
save('ticTacToe/draw.wav', seq(tone(330, 0.12, 0.45, 9), tone(330, 0.2, 0.4, 7)))
save('ticTacToe/victory.wav', seq(tone(523, 0.1, 0.5, 9), tone(659, 0.1, 0.5, 9), tone(784, 0.1, 0.5, 9), mix(tone(1047, 0.35, 0.55, 5), tone(523, 0.35, 0.3, 5))))
save('connectFour/select.wav', tone(700, 0.04, 0.3, 40))
save('connectFour/drop.wav', mix(noise(0.22, 0.2, 9, 62, 0.15), tone(420, 0.22, 0.2, 7, ((1, 1),), -200)))
save('connectFour/land.wav', mix(tone(150, 0.14, 0.85, 24, ((1, 1), (2.4, 0.4))), noise(0.03, 0.4, 90, 63, 0.4)))
save('connectFour/invalid.wav', seq(tone(200, 0.07, 0.5, 20), tone(150, 0.1, 0.5, 18)))
save('connectFour/win.wav', seq(tone(440, 0.07, 0.5, 12), tone(554, 0.07, 0.5, 12), tone(659, 0.07, 0.5, 12), tone(880, 0.16, 0.55, 8)))
save('connectFour/victory.wav', seq(tone(392, 0.1, 0.5, 9), tone(494, 0.1, 0.5, 9), tone(587, 0.1, 0.5, 9), mix(tone(784, 0.4, 0.55, 5), tone(392, 0.4, 0.3, 5))))
save('fiveInARow/stone.wav', mix(tone(900, 0.05, 0.6, 45, ((1, 1), (2, 0.3))), noise(0.02, 0.3, 120, 64, 0.5)))
save('fiveInARow/invalid.wav', seq(tone(170, 0.07, 0.5, 20), tone(130, 0.1, 0.5, 18)))
save('fiveInARow/threat.wav', seq(tone(466, 0.07, 0.4, 14), tone(466, 0.07, 0.4, 14)))
save('fiveInARow/win.wav', seq(tone(494, 0.07, 0.5, 12), tone(622, 0.07, 0.5, 12), tone(740, 0.07, 0.5, 12), tone(988, 0.18, 0.55, 8)))
save('fiveInARow/draw.wav', seq(tone(294, 0.12, 0.45, 9), tone(294, 0.22, 0.4, 7)))
save('fiveInARow/victory.wav', seq(tone(440, 0.1, 0.5, 9), tone(554, 0.1, 0.5, 9), tone(659, 0.1, 0.5, 9), mix(tone(880, 0.4, 0.55, 5), tone(440, 0.4, 0.3, 5))))
save('boardGames/timeout.wav', seq(tone(330, 0.1, 0.5, 12), tone(262, 0.1, 0.5, 12), tone(196, 0.25, 0.55, 7)))
save('boardGames/tick.wav', tone(1100, 0.03, 0.3, 60))

# Strategy games (Chess / Checkers): wooden placement clacks with variations, captures, castling, check, promotion
def clack(body, click, seed, dur=0.11, vol=0.9):
    return mix(tone(body, dur, vol, 38, ((1, 1), (2.3, 0.45), (3.7, 0.2))), tone(click, 0.02, 0.35, 160), noise(0.03, 0.4, 100, seed, 0.38))
save('strategy/select.wav', mix(tone(980, 0.035, 0.28, 70), noise(0.012, 0.15, 200, 71, 0.5)))
save('strategy/move1.wav', clack(210, 1900, 72))
save('strategy/move2.wav', clack(185, 1700, 73))
save('strategy/move3.wav', clack(235, 2100, 74))
save('strategy/capture.wav', seq(clack(150, 1500, 75, 0.12, 1.0), silence(0.03), clack(240, 2000, 76, 0.1, 0.75)))
save('strategy/castle.wav', seq(clack(200, 1800, 77), silence(0.09), clack(225, 2000, 78)))
save('strategy/check.wav', seq(clack(210, 1900, 79, 0.08), tone(1040, 0.22, 0.45, 9, ((1, 1), (2, 0.25)))))
save('strategy/promote.wav', seq(clack(210, 1900, 80, 0.07), tone(784, 0.06, 0.4, 12), tone(988, 0.06, 0.4, 12), tone(1319, 0.2, 0.5, 7, ((1, 1), (2, 0.3)))))
save('strategy/multi.wav', seq(clack(160, 1600, 81, 0.09, 0.9), silence(0.05), clack(185, 1800, 82, 0.09, 0.9), silence(0.05), clack(215, 2000, 83, 0.1, 0.95)))
save('strategy/king.wav', seq(clack(200, 1800, 84, 0.07), tone(523, 0.07, 0.4, 12), tone(784, 0.2, 0.5, 8, ((1, 1), (2, 0.3)))))
save('strategy/mate.wav', seq(clack(150, 1500, 85, 0.12, 1.0), tone(196, 0.35, 0.55, 4, ((1, 1), (2, 0.4), (3, 0.2)))))
# Pool Billiards: hard resin balls, cue tip, rubber cushions, pocket drops
def ballclick(f, seed, dur=0.09, vol=0.9, mid=2.6):
    return mix(tone(f, dur, vol, 52, ((1, 1), (mid, 0.5), (4.9, 0.22))), tone(f * 0.5, 0.05, 0.3, 80), noise(0.008, 0.45, 260, seed, 0.6))
save('pool/cue.wav', mix(tone(310, 0.06, 0.8, 70, ((1, 1), (2.2, 0.4))), noise(0.02, 0.7, 150, 101, 0.5), tone(1900, 0.015, 0.3, 200)))
save('pool/ballA.wav', ballclick(2350, 102))
save('pool/ballB.wav', ballclick(2150, 103, 0.1, 0.9, 2.9))
save('pool/ballC.wav', ballclick(2550, 104, 0.085, 0.85, 2.4))
save('pool/break.wav', seq(ballclick(1900, 105, 0.11, 1.0), mix(ballclick(2300, 106, 0.09, 0.8), tone(120, 0.12, 0.4, 30)), ballclick(2500, 107, 0.08, 0.7)))
save('pool/cushionA.wav', mix(tone(170, 0.11, 0.9, 38, ((1, 1), (1.9, 0.3))), noise(0.025, 0.35, 110, 108, 0.3)))
save('pool/cushionB.wav', mix(tone(145, 0.12, 0.9, 34, ((1, 1), (2.1, 0.3))), noise(0.025, 0.3, 100, 109, 0.3)))
save('pool/pocketA.wav', seq(mix(tone(260, 0.07, 0.8, 30, ((1, 1), (2, 0.3))), noise(0.02, 0.4, 100, 110, 0.5)), silence(0.03), mix(tone(120, 0.14, 0.7, 18), noise(0.05, 0.25, 35, 111, 0.25))))
save('pool/pocketB.wav', seq(mix(tone(300, 0.06, 0.8, 30, ((1, 1), (2, 0.3))), noise(0.02, 0.4, 100, 112, 0.5)), silence(0.03), mix(tone(105, 0.16, 0.7, 16), noise(0.06, 0.25, 30, 113, 0.25))))
save('pool/place.wav', mix(tone(520, 0.05, 0.5, 60), noise(0.012, 0.2, 200, 114, 0.5)))
save('pool/foul.wav', seq(tone(220, 0.14, 0.6, 9, ((1, 1), (2, 0.4))), tone(165, 0.26, 0.65, 6, ((1, 1), (2, 0.4)))))
save('pool/turn.wav', seq(tone(660, 0.05, 0.4, 20), tone(880, 0.07, 0.4, 16)))

# Mini Golf: putter, short rolling ticks, walls, sand, water, the cup, scoring fanfares
save('miniGolf/putt.wav', mix(tone(420, 0.07, 0.85, 55, ((1, 1), (2.4, 0.4))), noise(0.02, 0.6, 120, 120, 0.55), tone(1700, 0.012, 0.25, 220)))
save('miniGolf/wallA.wav', mix(tone(260, 0.09, 0.85, 42, ((1, 1), (2.0, 0.4))), noise(0.02, 0.35, 130, 121, 0.4)))
save('miniGolf/wallB.wav', mix(tone(215, 0.1, 0.85, 38, ((1, 1), (2.2, 0.35))), noise(0.02, 0.35, 120, 122, 0.4)))
save('miniGolf/bumper.wav', seq(tone(880, 0.05, 0.6, 30, ((1, 1), (2, 0.4))), tone(1320, 0.12, 0.6, 14, ((1, 1), (2, 0.3)))))
save('miniGolf/sand.wav', noise(0.28, 0.5, 9, 123, 0.18))
save('miniGolf/splash.wav', mix(noise(0.45, 0.55, 6, 124, 0.22), tone(180, 0.3, 0.4, 8, ((1, 1),), sweep=-90), tone(900, 0.12, 0.25, 20, ((1, 1),), sweep=-500)))
save('miniGolf/hole.wav', seq(mix(tone(300, 0.08, 0.6, 30, ((1, 1), (2, 0.3))), noise(0.02, 0.3, 120, 125, 0.4)), silence(0.04), mix(tone(130, 0.2, 0.75, 14, ((1, 1), (1.5, 0.3))), noise(0.05, 0.25, 30, 126, 0.2))))
save('miniGolf/lip.wav', seq(tone(540, 0.04, 0.4, 40, ((1, 1), (2, 0.3))), silence(0.02), tone(420, 0.05, 0.35, 40)))
save('miniGolf/whoosh.wav', mix(noise(0.22, 0.28, 10, 127, 0.12), tone(260, 0.2, 0.15, 10, ((1, 1),), sweep=140)))
save('miniGolf/birdie.wav', seq(tone(587, 0.08, 0.6, 12), tone(740, 0.08, 0.6, 12), tone(880, 0.22, 0.65, 8, ((1, 1), (2, 0.25)))))
save('miniGolf/eagle.wav', seq(tone(523, 0.07, 0.6, 12), tone(659, 0.07, 0.6, 12), tone(784, 0.07, 0.6, 12), mix(tone(1047, 0.32, 0.65, 6, ((1, 1), (2, 0.3))), tone(784, 0.32, 0.3, 6))))
save('miniGolf/ace.wav', seq(tone(523, 0.06, 0.6, 12), tone(659, 0.06, 0.6, 12), tone(784, 0.06, 0.6, 12), tone(1047, 0.06, 0.6, 12), mix(tone(1319, 0.5, 0.7, 4, ((1, 1), (2, 0.3), (3, 0.15))), tone(988, 0.5, 0.35, 4), tone(659, 0.5, 0.3, 4))))
save('miniGolf/course.wav', seq(tone(392, 0.1, 0.55, 9), tone(494, 0.1, 0.55, 9), tone(587, 0.1, 0.55, 9), mix(tone(784, 0.45, 0.6, 5), tone(392, 0.45, 0.3, 5))))
# Phase 11: Memory Match cards, Rock Paper Scissors hands, Quick Tap reflex cues
save('memory/select.wav', mix(tone(700, 0.04, 0.4, 50, ((1, 1), (2, 0.3))), noise(0.012, 0.18, 200, 201, 0.5)))
save('memory/flip.wav', mix(noise(0.07, 0.55, 38, 202, 0.5), tone(190, 0.05, 0.3, 60), noise(0.03, 0.4, 90, 203, 0.7)))
save('memory/match.wav', seq(tone(660, 0.07, 0.55, 14, ((1, 1), (2, 0.3))), tone(880, 0.07, 0.55, 14, ((1, 1), (2, 0.3))), tone(1175, 0.2, 0.6, 7, ((1, 1), (2, 0.25)))))
save('memory/miss.wav', seq(tone(300, 0.08, 0.5, 14, ((1, 1), (2, 0.3))), tone(230, 0.16, 0.5, 9, ((1, 1), (2, 0.3)))))
save('memory/combo.wav', seq(tone(784, 0.05, 0.5, 14), tone(988, 0.05, 0.5, 14), tone(1319, 0.05, 0.5, 14), tone(1760, 0.2, 0.55, 7, ((1, 1), (2, 0.3)))))
save('memory/done.wav', seq(tone(523, 0.1, 0.55, 8), tone(659, 0.1, 0.55, 8), tone(784, 0.1, 0.55, 8), mix(tone(1047, 0.5, 0.6, 4, ((1, 1), (2, 0.3))), tone(659, 0.5, 0.3, 4), tone(523, 0.5, 0.3, 4))))
save('rps/select.wav', mix(tone(520, 0.05, 0.45, 40, ((1, 1), (2, 0.3))), noise(0.01, 0.2, 200, 211, 0.5)))
save('rps/lock.wav', seq(mix(tone(300, 0.05, 0.6, 30, ((1, 1), (2.3, 0.4))), noise(0.015, 0.4, 150, 212, 0.5)), tone(900, 0.08, 0.4, 20, ((1, 1), (2, 0.3)))))
save('rps/beat.wav', mix(tone(150, 0.12, 0.8, 22, ((1, 1), (2, 0.25))), noise(0.02, 0.25, 90, 213, 0.3)))
save('rps/reveal.wav', mix(noise(0.2, 0.4, 12, 214, 0.15), tone(240, 0.18, 0.25, 12, ((1, 1),), sweep=300), tone(110, 0.15, 0.5, 20)))
save('rps/rock.wav', mix(tone(95, 0.2, 0.9, 16, ((1, 1), (1.6, 0.4))), noise(0.05, 0.5, 40, 215, 0.2), tone(300, 0.05, 0.4, 60)))
save('rps/paper.wav', mix(noise(0.18, 0.5, 14, 216, 0.6), tone(1200, 0.05, 0.1, 40)))
save('rps/scissors.wav', seq(mix(tone(2400, 0.04, 0.5, 60, ((1, 1), (1.5, 0.4))), noise(0.02, 0.4, 100, 217, 0.8)), silence(0.03), mix(tone(2800, 0.05, 0.5, 55, ((1, 1), (1.5, 0.4))), noise(0.02, 0.4, 100, 218, 0.8))))
save('rps/draw.wav', seq(tone(440, 0.1, 0.5, 10, ((1, 1), (2, 0.3))), tone(440, 0.18, 0.5, 8, ((1, 1), (2, 0.3)))))
save('rps/roundwin.wav', seq(tone(587, 0.07, 0.55, 12), tone(784, 0.07, 0.55, 12), mix(tone(988, 0.22, 0.6, 6, ((1, 1), (2, 0.3))), tone(587, 0.22, 0.3, 6))))
save('rps/matchwin.wav', seq(tone(523, 0.08, 0.55, 9), tone(659, 0.08, 0.55, 9), tone(784, 0.08, 0.55, 9), tone(1047, 0.08, 0.55, 9), mix(tone(1319, 0.55, 0.65, 4, ((1, 1), (2, 0.3), (3, 0.15))), tone(784, 0.55, 0.3, 4))))
save('quickTap/ready.wav', seq(tone(440, 0.07, 0.5, 14), tone(440, 0.07, 0.5, 14)))
save('quickTap/go.wav', mix(tone(1320, 0.14, 0.7, 12, ((1, 1), (2, 0.3))), tone(660, 0.14, 0.4, 12)))
save('quickTap/tap.wav', mix(tone(480, 0.04, 0.6, 70, ((1, 1), (2.2, 0.35))), noise(0.01, 0.4, 220, 221, 0.5)))
save('quickTap/bad.wav', seq(tone(200, 0.09, 0.55, 14, ((1, 1), (2, 0.4))), tone(150, 0.16, 0.55, 9, ((1, 1), (2, 0.4)))))
save('quickTap/hit.wav', mix(tone(880, 0.06, 0.55, 30, ((1, 1), (2, 0.3))), tone(1320, 0.05, 0.3, 40)))
save('quickTap/combo.wav', seq(tone(660, 0.04, 0.5, 18), tone(880, 0.04, 0.5, 18), tone(1320, 0.12, 0.55, 9, ((1, 1), (2, 0.3)))))
save('quickTap/perfect.wav', mix(seq(tone(1047, 0.05, 0.55, 14), tone(1568, 0.22, 0.6, 6, ((1, 1), (2, 0.3), (3, 0.15)))), tone(523, 0.27, 0.25, 6)))
save('quickTap/false.wav', mix(tone(120, 0.26, 0.65, 8, ((1, 1), (1.5, 0.5))), tone(125, 0.26, 0.55, 8, ((1, 1), (1.5, 0.5))), noise(0.04, 0.2, 40, 222, 0.3)))
save('quickTap/round.wav', seq(tone(523, 0.08, 0.5, 11), tone(659, 0.08, 0.5, 11), tone(784, 0.2, 0.55, 7, ((1, 1), (2, 0.3)))))
save('quickTap/tick.wav', tone(1000, 0.025, 0.4, 90))
print('sounds written to', os.path.abspath(ROOT))
