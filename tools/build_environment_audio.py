"""Build the local ambience and hard-surface contacts after mix_field_audio.py.

Run with --sources containing the seven numbered MP3s from environment_recordings.json.
The source directory is outside the deployable game. Python, NumPy, SciPy and FFmpeg.
"""
from pathlib import Path
from hashlib import sha256
import argparse
import json
import subprocess

import numpy as np
from scipy import signal, ndimage
from scipy.io.wavfile import write

HERE = Path(__file__).resolve().parent
TAKES = json.loads((HERE / 'environment_recordings.json').read_text())['takes']


def read(args, number, channels, rate):
    path = args.sources / f'{number}.mp3'
    if sha256(path.read_bytes()).hexdigest() != TAKES[str(number)]['sha256']:
        raise ValueError(f'Wrong source for {number}')
    pcm = subprocess.check_output([args.ffmpeg, '-v', 'error', '-nostdin', '-i', str(path),
                                   '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-'])
    return np.frombuffer(pcm, '<f4').astype(float).reshape(-1, channels)


def highpass(x, hz, rate):
    return signal.sosfilt(signal.butter(2, hz, 'highpass', fs=rate, output='sos'), x, axis=0)


def build(args):
    index = args.out / 'manifest.json'
    bank = json.loads(index.read_text())

    def record(file, number, start, duration, channels, **extra):
        data = (args.out / file).read_bytes()
        bank[file] = dict(bytes=len(data), channels=channels, duration=duration,
                          recipe='environment', source=str(number), start_ms=round(start*1000),
                          sha256=sha256(data).hexdigest(), **extra)

    # Retain the independent rebounds of each object. A few ms of leading
    # room tone and a short tail fade avoid clicks at the contact marker.
    rate = 48000
    for number, sound, starts, length in [
        (755987, 'rifle_land', [.399, 2.295, 4.456, 6.840], .745),
        (677157, 'pistol_land', [.083, 3.134, 6.165], .678),
        (490309, 'brass', [0, 1.789, 3.258, 4.429, 5.955], 1.19),
    ]:
        pcm = highpass(read(args, number, 1, rate)[:, 0], 160 if sound == 'brass' else 48, rate)
        for i, start in enumerate(starts, 1):
            n, a = round(length * rate), round(start * rate)
            x = pcm[a:a+n].copy()
            assert len(x) == n
            x[:80] *= np.linspace(0, 1, 80)
            x[-3840:] *= np.linspace(1, 0, 3840)**2
            rms = np.mean(x[:12000]**2)**.5
            x *= min(.87/np.max(abs(x)), (.065 if sound == 'brass' else .116)/rms)
            file = f'impacts/{sound}_{i}.wav'
            write(args.out / file, rate, np.rint(x * 32767).astype('<i2'))
            record(file, number, start, length, 1)

    rate = 24000
    (args.out / 'space').mkdir(exist_ok=True)
    for number, sound, start, length, hz in [
        (523389, 'canopy', 11, 27, 78),
        (460114, 'district', 10, 25, 68),
        (343741, 'grotto', 2, 19, 140),
        (609161, 'vault', 8, 29, 95),
    ]:
        pcm = highpass(read(args, number, 2, rate), hz, rate)
        n, overlap, guard = length * rate, round(2.5 * rate), rate//4
        x = pcm[start*rate:start*rate+n+overlap]
        y = x[:n].copy()
        t = np.linspace(0, np.pi/2, overlap)[:, None]
        y[:overlap] = x[n:] * np.cos(t) + x[:overlap] * np.sin(t)
        # Linked stereo envelope. Preserve the attack of individual drips
        # while controlling large level changes between long gusts.
        peak = np.max(abs(y.reshape(-1, rate//100, 2)), axis=(1, 2))
        peaks = ndimage.maximum_filter1d(peak, 15, mode='wrap')
        target = .038 if sound == 'grotto' else .087
        gain = np.minimum(.73/np.maximum(1e-8, peaks), target/np.mean(y*y)**.5)
        gain = ndimage.gaussian_filter1d(gain, 2., mode='wrap')
        y *= np.interp(np.arange(n)*100/rate, np.arange(len(gain)), gain, period=len(gain))[:, None]
        y *= min(1, .79/np.max(abs(y)))
        # Wrap the same cyclic waveform beyond both loop points to keep
        # encoder padding and the first synthesis frames outside playback.
        # Put the join in the quietest 40 ms of both channels, far from
        # individual droplets or an isolated branch snapping.
        envelope = np.max(abs(y.reshape(-1, rate//25, 2)), axis=(1, 2))
        y = np.roll(y, -(int(np.argmin(envelope))*rate//25 + rate//50), axis=0)
        padded = np.concatenate((y[-guard:], y, y[:guard])).astype('<f4')
        file = f'space/{sound}.mp3'
        subprocess.run([args.ffmpeg, '-v', 'error', '-y', '-f', 'f32le', '-ac', '2',
                        '-ar', str(rate), '-i', '-', '-map_metadata', '-1', '-b:a', '112k',
                        str(args.out / file)], check=True, input=padded.tobytes())
        record(file, number, start, length+.5, 2, loop_start=.25, loop_end=length+.25)
        print(sound, 'RMS', round(np.mean(y*y)**.5, 4))
    index.write_text(json.dumps(bank, indent=2, sort_keys=True)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sources', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=HERE.parent / 'audio' / 'original')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    build(parser.parse_args())
