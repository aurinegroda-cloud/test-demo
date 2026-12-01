"""Música del video (15 s): arreglo propio de "Deck the Halls"
(villancico tradicional galés — dominio público) para marimba, campanitas,
bajo pizzicato y percusión suave.
Uso: python3 scripts/musica-deck.py public/musica-deck-the-halls.wav
"""

import sys
import wave

import numpy as np

SR = 44100
BPM = 144
BEAT = 60 / BPM
DURACION = 15.2  # segundos

NOTAS = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def hz(nota: str) -> float:
    semi = NOTAS[nota[0]] + (1 if "#" in nota else 0)
    midi = 12 * (int(nota[-1]) + 1) + semi
    return 440 * 2 ** ((midi - 69) / 12)


FRASE = [("G5", 1.5), ("F5", 0.5), ("E5", 1), ("D5", 1),
         ("C5", 1), ("D5", 1), ("E5", 1), ("C5", 1),
         ("D5", 0.5), ("E5", 0.5), ("F5", 0.5), ("D5", 0.5), ("E5", 1.5), ("D5", 0.5),
         ("C5", 1), ("B4", 1), ("C5", 2)]
# armonía (una tercera abajo) para la segunda vuelta
TERCERAS = {"G5": "E5", "F5": "D5", "E5": "C5", "D5": "B4", "C5": "A4", "B4": "G4"}

# acordes cada 2 tiempos
ACORDES = {
    "C": ("C3", ["E4", "G4", "C5"]),
    "F": ("F2", ["F4", "A4", "C5"]),
    "G": ("G2", ["D4", "F4", "B4"]),
}
MEDIOS = ["C", "C", "F", "C", "G", "C", "G", "C"]

PICKUP = 2  # tiempos antes de la melodía
N = int(DURACION * SR)
mix = np.zeros(N)
rng = np.random.default_rng(11)


def poner(senal, inicio_beats, pan_vol=1.0):
    i = int(inicio_beats * BEAT * SR)
    if i >= N:
        return
    j = min(N, i + len(senal))
    mix[i:j] += senal[: j - i] * pan_vol


def t_(seg):
    return np.arange(int(seg * SR)) / SR


def marimba(f, vol):
    t = t_(1.2)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 5)
    s += 0.35 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 18)
    s += 0.15 * np.sin(2 * np.pi * f * 10 * t) * np.exp(-t * 40)
    return s * np.minimum(1, t / 0.002) * vol


def glock(f, vol):
    t = t_(1.6)
    s = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6)
    return s * np.exp(-t * 2.5) * np.minimum(1, t / 0.001) * vol


def pizz(f, vol):
    t = t_(0.6)
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t * 8)
    return s * np.exp(-t * 7) * np.minimum(1, t / 0.004) * vol


def bombo(vol):
    t = t_(0.35)
    f = 110 * np.exp(-t * 18) + 45
    fase = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(fase) * np.exp(-t * 9) * vol


def chasquido(vol):
    t = t_(0.18)
    r = np.diff(rng.standard_normal(len(t)), prepend=0)
    return r * np.exp(-t * 30) * vol


def shaker(vol):
    t = t_(0.07)
    r = np.diff(np.diff(rng.standard_normal(len(t)), prepend=0), prepend=0)
    env = np.sin(np.pi * np.minimum(1, t / 0.07))
    return r * env * vol


# pickup: campanitas subiendo
for k, n in enumerate(["C6", "E6", "G6", "C7"]):
    poner(glock(hz(n), 0.18), k * 0.5)

# melodía: dos vueltas
b = PICKUP
for vuelta in range(2):
    for nota, d in FRASE:
        poner(marimba(hz(nota), 0.42), b)
        if vuelta == 1:
            poner(marimba(hz(TERCERAS[nota]), 0.22), b)
            poner(glock(hz(nota) * 2, 0.10), b)
        b += d

# acorde final con campanas
fin = b
for n in ["C4", "E4", "G4", "C5", "E5"]:
    poner(marimba(hz(n), 0.25), fin)
for n in ["C6", "G6", "C7"]:
    poner(glock(hz(n), 0.14), fin)
poner(pizz(hz("C2"), 0.5), fin)
poner(bombo(0.5), fin)

# acompañamiento
for vuelta in range(2):
    for h, nombre in enumerate(MEDIOS):
        raiz, acorde = ACORDES[nombre]
        inicio = PICKUP + vuelta * 16 + h * 2
        poner(pizz(hz(raiz), 0.45), inicio)
        poner(pizz(hz(raiz) * 1.5, 0.30), inicio + 1)
        for n in acorde:
            poner(marimba(hz(n), 0.07), inicio + 0.5)
            poner(marimba(hz(n), 0.06), inicio + 1.5)

# percusión: bombo en 1 y 3, chasquido en 2 y 4, shaker en corcheas
for beat in range(32):
    inicio = PICKUP + beat
    if beat % 2 == 0:
        poner(bombo(0.45), inicio)
    else:
        poner(chasquido(0.10), inicio)
for k in range(64):
    poner(shaker(0.07 if k % 2 else 0.04), PICKUP + k / 2)

# reverb sencilla
wet = np.zeros(N)
for retardo, g in ((0.029, 0.32), (0.043, 0.28), (0.067, 0.24), (0.101, 0.2)):
    r = int(retardo * SR)
    eco = mix.copy()
    for _ in range(4):
        eco = np.concatenate([np.zeros(r), eco[:-r]]) * g
        wet += eco
mix = mix + wet * 0.5

# fade-out final
fade = int(0.8 * SR)
mix[-fade:] *= np.linspace(1, 0, fade)

mix /= np.max(np.abs(mix)) + 1e-9
mix *= 0.88
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(np.column_stack([pcm, pcm]).ravel().tobytes())
print(f"{sys.argv[1]}: {N / SR:.1f} s · melodía termina en {fin * BEAT:.1f} s")
