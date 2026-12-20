"""Rebuild the three original standalone loops with Python, NumPy and FFmpeg (optional)."""
from pathlib import Path
import subprocess
import numpy as np

RATE = 24000
DEST = Path(__file__).resolve().parents[1] / 'audio'


def render(name, bpm, roots, intensity):
    beat = round(RATE * 60 / bpm)
    mix = np.zeros(beat * 32)
    rng = np.random.default_rng(30)
    tau = 2 * np.pi

    def add(start, length, midi, gain, kind):
        index = (int(start * beat) + np.arange(int(length * beat))) % len(mix)
        t = np.arange(len(index)) / RATE
        phase = tau * 440 * 2 ** ((midi - 69) / 12) * t
        if kind == 'bed':
            tone = np.sin(phase) + .4 * np.sin(phase * 1.003) + .12 * np.sin(phase * 2)
            amp = np.sin(np.pi * t / t[-1]) ** 2
        elif kind == 'pulse':
            tone = np.sin(tau * (51 * t + 2.4 * (1 - np.exp(-35 * t))))
            amp = np.exp(-13 * t)
        elif kind == 'hat':
            tone = np.diff(rng.standard_normal(len(t) + 1))
            amp = np.exp(-46 * t)
        else:
            tone = np.sin(phase + .55 * np.sin(2 * phase) * np.exp(-6 * t))
            amp = np.exp(-4.8 * t / length)
        amp *= np.minimum(1, 300 * t) * np.minimum(1, 60 * (t[-1] - t))
        mix[index] += gain * tone * amp

    for i, root in enumerate(roots):
        start = 4 * i
        third = 4 if root % 12 in [0, 5, 7] else 3
        for interval in (0, 7, 12, 12 + third, 26):
            add(start - 1, 6, root + interval, .12 if interval else .32, 'bed')
        for j, step in enumerate([19, 26, 31, 24 + third, 19, 24, 26, 31]):
            if not intensity and j not in [1, 4, 7]:
                continue
            when = start + j / 2
            note = root + step + (12 if i == 7 and j == 6 else 0)
            add(when, 1.7, note, .11, 'bell')
            add(when + .75, 1.8, note, .035, 'bell')
            if intensity and j in ([0, 3, 4, 6] if intensity == 2 else [0, 4]):
                add(when, .65, root, .49, 'pulse')
                add(when, .85, root, .28, 'bass')
            if intensity and j % 2:
                add(when, .32, root, .026, 'hat')
    # Each note wraps at 32 beats. Encode with gapless length metadata, not silence padding.
    data = (.48 * mix / np.max(np.abs(mix))).astype('<f4')
    path = DEST / (name + '.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE),
                    '-ac', '1', '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-b:a', '48k', str(path)],
                   input=data.tobytes(), check=True)
    print(path.name, path.stat().st_size, 'bytes')


if __name__ == '__main__':
    render('transit', 105, [38, 38, 41, 36, 34, 38, 36, 33], 1)
    render('aftershock', 132, [33, 33, 36, 35, 38, 36, 35, 32], 2)
    render('high-orbit', 78, [38, 41, 36, 43, 38, 45, 41, 36], 0)
