"""Build native-speed near-pass cues from six CC BY 4.0 C3GD field recordings."""
import argparse
import hashlib
import json
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
ONSET = 4800
DATASET = {
    'title': 'Certus Caliber Classification Gunshot Dataset (C3GD)',
    'authors': ['Sinclair Gurny', 'Ryan Quinn'],
    'page': 'https://doi.org/10.5281/zenodo.22286299',
    'paper': 'https://doi.org/10.48550/arXiv.2606.18135',
    'license': 'CC-BY-4.0', 'terms': 'https://creativecommons.org/licenses/by/4.0/',
    'event': 'nj_farm_2', 'distance_m': 84, 'azimuth_deg': 0,
}
# The two recorders have different file IDs. Each bank uses three distinct takes.
SOURCES = {
    'pass': ('calla_AKG-4fjlchfg107s_1', [
        '7e283f5323fd9acad55c8522eaf4559bf736cbe3da0dc6a6c202e82119574d8e',
        'ac1b878fb9a924990adf44eabb3bd49e6d7cbd8daa8b8745805099c83e8494d6',
        '71a334942cb7fdc8c4925ead67a7c3f4d5f58175f440b54ee761ccbd74bd787c']),
    'crack': ('bluebell_COMICA-g0lloh71ako8_1', [
        '4a956730561e139c1519ded3216e1cb3c91f1f6c25caa1d67f43d488181d0783',
        'e048d0b59f5bebd4902abe05612d818f9c14a665594476315c57abc0078969de',
        '296dfa6de595eeb4b2811bd4b495010b54b6cc155458ffabd85154af1c431ce6']),
}


def band(x, lo, hi):
    return sosfilt(butter(4, [lo, hi], btype='bandpass', fs=RATE, output='sos'), x)


def release(t, start, end):
    return np.cos(np.clip((t-start)/(end-start), 0, 1)*np.pi/2)**2


def air(x, t, index):
    # Correct the unusually bright recorder response with fixed, broad bands.
    # Keep the natural fluctuations within each take. No swept resonances.
    def layer(lo, hi):
        y = band(x, lo, hi)
        return y/np.std(y[500:4700])

    low = layer(240, 1000)
    mid = layer(900, 3200)
    high = layer(3300, 9900)
    near = release(t, .016, .102)
    rise = (.025, .021, .029)[index]
    env = np.sin(np.clip((t+.004)/rise, 0, 1)*np.pi/2)**2
    env *= np.exp(-np.maximum(t-.041, 0)/.082)*release(t, .084, .122)
    return (.70*low + (.61+.33*near)*mid + (.13+.56*near)*high)*env


def pressure(x, t, index):
    return band(x, 540, 9800)*np.exp(-np.maximum(t-.004, 0)/.010)*release(t, .025, .041)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', required=True, type=Path, help='Extracted C3GD/data directory')
    parser.add_argument('--out', type=Path, default=ROOT/'audio/impacts/flyby')
    args = parser.parse_args()
    cues, samples = {}, {}
    for bank, process, lead, tail in [('pass', air, .008, .122), ('crack', pressure, .0015, .041)]:
        stem, hashes = SOURCES[bank]
        for index, clip in enumerate([1, 2, 4]):
            source = args.source/f'13-nj_farm_2-savage_magpul_hunter_110-{stem}-{clip}.wav'
            if hashlib.sha256(source.read_bytes()).hexdigest() != hashes[index]:
                raise ValueError(f'Unexpected source recording: {source}')
            start, end = ONSET-round(lead*RATE), ONSET+round(tail*RATE)
            with wave.open(str(source), 'rb') as w:
                if w.getparams()[:3] != (1, 2, RATE):
                    raise ValueError(f'Expected mono 48 kHz PCM16: {source}')
                w.setpos(start)
                x = np.frombuffer(w.readframes(end-start), '<i2').astype(float)
            y = process(x, (np.arange(start, end)-ONSET)/RATE, index)
            y[:24] *= np.sin(np.linspace(0, np.pi/2, 24))**2
            y *= .80/np.max(np.abs(y))
            key = f'{bank}_{index+1}'
            samples[key] = np.rint(y*32767).astype('<i2').tobytes()
            cues[key] = dict(file=source.name, source_sha256=hashes[index],
                             start=start/RATE, end=end/RATE, attack=lead,
                             peak=round(int(np.argmax(abs(y)))/RATE, 6))

    args.out.mkdir(parents=True, exist_ok=True)
    for key, pcm in samples.items():
        path = args.out/(key+'.wav')
        with wave.open(str(path), 'wb') as w:
            w.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
            w.writeframes(pcm)
        cues[key]['sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
    manifest = dict(dataset=DATASET, cues=cues, processing=(
        'Mono 48 kHz PCM. Native-speed cuts of early live-fire audio, fixed EQ, fades and gain. '
        'Source times and playback anchors in seconds. The field recordings have no isolated shockwave labels.'))
    (args.out/'provenance.json').write_text(json.dumps(manifest, indent=2)+'\n')
    print({key: value['peak'] for key, value in cues.items()})


if __name__ == '__main__':
    main()
