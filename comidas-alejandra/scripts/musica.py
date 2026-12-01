"""Genera la música navideña del video: arreglo propio de "Jingle Bells"
(James Lord Pierpont, 1857 — dominio público) con campanas, bajo,
acordes y cascabeles. Uso: python3 scripts/musica.py public/musica-navidad.wav
"""

import sys
import wave

import numpy as np

SR = 44100
BPM = 160
BEAT = 60 / BPM

NOTAS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(nota: str) -> float:
    nombre, octava = nota[:-1], int(nota[-1])
    semi = NOTAS[nombre[0]] + (1 if "#" in nombre else 0) - (1 if "b" in nombre[1:] else 0)
    midi = 12 * (octava + 1) + semi
    return 440 * 2 ** ((midi - 69) / 12)


# --- melodía (estribillo), en Do mayor, (nota, duración en tiempos) ---
L1 = [("E5", 1), ("E5", 1), ("E5", 2), ("E5", 1), ("E5", 1), ("E5", 2),
      ("E5", 1), ("G5", 1), ("C5", 1.5), ("D5", 0.5), ("E5", 4)]
L2 = [("F5", 1), ("F5", 1), ("F5", 1.5), ("F5", 0.5), ("F5", 1), ("E5", 1),
      ("E5", 1), ("E5", 0.5), ("E5", 0.5), ("E5", 1), ("D5", 1), ("D5", 1),
      ("E5", 1), ("D5", 2), ("G5", 2)]
L4 = [("F5", 1), ("F5", 1), ("F5", 1.5), ("F5", 0.5), ("F5", 1), ("E5", 1),
      ("E5", 1), ("E5", 0.5), ("E5", 0.5), ("G5", 1), ("G5", 1), ("F5", 1),
      ("D5", 1), ("C5", 4)]
MELODIA = L1 + L2 + L1 + L4

# acordes por compás (4 tiempos)
ACORDES = {
    "C": ["C3", "E4", "G4", "C5"],
    "F": ["F2", "F4", "A4", "C5"],
    "G": ["G2", "F4", "G4", "B4"],
    "D7": ["D3", "F#4", "A4", "C5"],
}
COMPASES = (["C", "C", "C", "C"] + ["F", "C", "D7", "G"]
            + ["C", "C", "C", "C"] + ["F", "C", "G", "C"])

INTRO = 4  # tiempos de intro (cascabeles + bajo)
total_beats = INTRO + sum(d for _, d in MELODIA) + 4
N = int((total_beats * BEAT + 2) * SR)
mix = np.zeros(N)


def env(n, ataque=0.005, caida=1.5):
    t = np.arange(n) / SR
    a = np.minimum(1, t / ataque)
    return a * np.exp(-t / caida * 4)


def campana(f, dur, vol):
    n = int((dur + 1.2) * SR)
    t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 1.8 * np.exp(-t * 3)
    s = np.sin(2 * np.pi * f * t + mod)
    s += 0.35 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 4)
    return s * env(n, 0.003, 1.4) * vol


def piano(f, dur, vol):
    n = int((dur + 0.4) * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.6 for k in range(1, 6))
    return s * env(n, 0.004, 0.9) * vol


def bajo(f, dur, vol):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t)
    e = np.minimum(1, t / 0.01) * np.exp(-t * 2.5)
    return s * e * vol


rng = np.random.default_rng(7)


def cascabel(vol):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    ruido = rng.standard_normal(n)
    ruido = np.diff(ruido, prepend=0)  # pasa-altos simple
    ruido = np.diff(ruido, prepend=0)
    tono = sum(np.sin(2 * np.pi * f * t) for f in (5200, 6900, 8300))
    return (ruido * 0.5 + tono * 0.3) * np.exp(-t * 45) * vol


def poner(señal, inicio_beats):
    i = int(inicio_beats * BEAT * SR)
    j = min(N, i + len(señal))
    mix[i:j] += señal[: j - i]


# melodía
b = INTRO
for nota, d in MELODIA:
    poner(campana(hz(nota), d * BEAT, 0.30), b)
    poner(campana(hz(nota) * 2, d * BEAT, 0.05), b)  # brillo
    b += d

# acompañamiento: bajo en 1 y 3, acorde en 2 y 4
for c in range(len(COMPASES) + 2):
    acorde = ACORDES[COMPASES[c - 1]] if 0 < c <= len(COMPASES) else ACORDES["C"]
    inicio = c * 4
    if c == len(COMPASES) + 1:
        poner(bajo(hz("C3"), 2.5, 0.4), inicio)
        for n in acorde[1:]:
            poner(piano(hz(n), 2.5, 0.12), inicio)
        break
    raiz = hz(acorde[0])
    poner(bajo(raiz, BEAT * 0.95, 0.40), inicio)
    poner(bajo(raiz * 1.5, BEAT * 0.95, 0.32), inicio + 2)
    for k in (1, 3):
        for n in acorde[1:]:
            poner(piano(hz(n), BEAT * 0.6, 0.09), inicio + k)

# cascabeles en corcheas
total = int(total_beats * 2)
for k in range(total):
    poner(cascabel(0.16 if k % 2 == 0 else 0.10), k / 2)

# reverb sencilla (delays con realimentación)
wet = np.zeros(N)
for retardo, g in ((0.031, 0.35), (0.047, 0.3), (0.073, 0.25), (0.113, 0.2)):
    r = int(retardo * SR)
    eco = mix.copy()
    for _ in range(4):
        eco = np.concatenate([np.zeros(r), eco[:-r]]) * g
        wet += eco
mix = mix + wet * 0.6

mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.85
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
estereo = np.column_stack([pcm, pcm]).ravel()

with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(estereo.tobytes())
print(f"{sys.argv[1]}: {N / SR:.1f} s")
