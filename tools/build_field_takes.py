"""Extract the six supplied MP3s. Clip positions are decoded milliseconds at 48 kHz."""
import subprocess
from hashlib import sha256
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
AK, M4, SIDE, FAR, PASS, DRY = 'AK系列', 'M4系列', '手枪', '远处的枪声', '子弹划破空气', '没子弹了'


def ms(t):
    return round(t*48)


def unit(x):
    return x / max(1e-8, np.max(np.abs(x)))


def filt(x, hz, kind='highpass'):
    return signal.sosfilt(signal.butter(2, hz, kind, fs=SR, output='sos'), x)


def taper(x, attack, release):
    x = x.copy()
    for y, length in ((x, attack), (x[::-1], release)):
        n = min(len(x), ms(length))
        if n:
            y[:n] *= .5-.5*np.cos(np.linspace(0, np.pi, n))
    return x


def extract(folder, ffmpeg, bank, manifest):
    def take(name):
        return folder / (name+'.mp3')

    def decode(name):
        channels = 2 if name == M4 else 1
        data = subprocess.check_output([ffmpeg,'-v','error','-nostdin','-i',str(take(name)),
                                        '-map','0:a:0','-ar',str(SR),'-ac',str(channels),'-f','f32le','-'])
        y = np.frombuffer(data,'<f4').astype(float)
        return y.reshape(-1,2) if channels == 2 else y

    def write(name, src, cuts, y):
        key = name+'.wav'
        path = bank/key
        path.parent.mkdir(exist_ok=True, parents=True)
        assert np.isfinite(y).all() and np.std(y)>.003
        wavfile.write(path, SR, np.rint(.91*32767*unit(y)).astype('<i2'))
        manifest[key] = dict(recipe='field_take', source=take(src).name,
                             source_sha256=sha256(take(src).read_bytes()).hexdigest(),
                             cuts_ms=cuts, channels=1, duration=len(y)/SR,
                             bytes=path.stat().st_size, sha256=sha256(path.read_bytes()).hexdigest())

    # Keep each shot's own early reflections. Bound the bed under sustained fire.
    ak = decode(AK)
    for src, data, family, starts, length, hp in (
        (AK, ak, 'ak', [403,1310,2281], 650, 54),
        (SIDE, decode(SIDE), 'side', [65,1793,3272,5128,6554], 725, 76),
        (FAR, decode(FAR), 'distant', [4049,6549,9049,11625,14357], 910, 86),
    ):
        for i, start in enumerate(starts, 1):
            y = filt(data[ms(start):ms(start+length)], hp)
            t = np.arange(len(y))/SR
            y *= np.interp(t,[0,.085,.24,.65],[1,1,.82 if src!=AK else .55,.36])
            write(f'arms/{family}_shot_{i}',src,[[start,start+length]],
                  taper(np.tanh(unit(y)*(1.46 if src==SIDE else 1.28)),1,145))

    # One M4 discharge. Preserve the direct sound and change the balance of
    # the two recorded reflection channels without detuning the weapon.
    stereo = decode(M4)
    for i, (pan, end) in enumerate([(0,883),(-.87,800),(.87,952)],1):
        l,r = stereo[ms(130):ms(end)].T
        t = np.arange(len(l))/SR
        width = pan*np.interp(t,[0,.012,.052],[.12,.22,1])
        y = filt((l+r+(l-r)*width)*.5, 62)
        y *= np.interp(t,[0,.1,.32,.8],[1,1,.70,.42])
        write(f'arms/m4_shot_{i}', M4, [[130,end]], taper(np.tanh(unit(y)*1.42),1,155))

    # The second isolated click is a return, not another trigger pull.
    write('interface/dry',DRY,[[51,197]],taper(filt(decode(DRY)[ms(51):ms(197)],180),1,35))

    # Place each 3 ms energy centroid on its actual animation contact. Each
    # section is translated, never time stretched. Keep the clip in native pitch.
    def fit(a,b,at,length):
        y = taper(filt(ak[ms(a):ms(b)],270),1,14)
        peak = np.argmax(np.convolve(y*y,np.ones(ms(3)),mode='same'))
        j = ms(at)-peak
        out = np.zeros(ms(length))
        n = min(len(out)-max(0,j),len(y)-max(0,-j))
        out[max(0,j):max(0,j)+n] = y[max(0,-j):max(0,-j)+n]
        return unit(out)

    release = taper(filt(ak[ms(8685):ms(8898)],280),.12,47)
    write('arms/ak_release',AK,[[8685,8898]],release)
    seat = fit(8880,9190,82,270)
    write('arms/ak_seat',AK,[[8880,9190]],taper(seat,.10,65))
    rack = .78*fit(9350,9520,89,319) + fit(9610,9880,181,319)
    write('arms/ak_rack',AK,[[9350,9520],[9610,9880]],taper(rack,.10,70))

    # Isolate the moving crest. Diffuse only the receding part, with taps
    # made from that same pass so adjacent takes never bleed into one another.
    air = decode(PASS)
    for i,(peak,end) in enumerate([(239,308),(588,662),(982,1039),(1265,1371),
                                   (1645,1718),(1971,2070),(2341,2494)],1):
        start = peak-127
        end = min(end,start+235)
        rush = taper(filt(air[ms(start):ms(end)],245),15,19)
        y = np.zeros(ms(235))
        # Let the approach breathe. Roll off the edge as the pass recedes.
        t = np.arange(len(rush))/48
        dark = filt(rush,2850,'lowpass')
        fall = np.interp(t,[69,133],[0,.92])
        body = (1-fall)*rush + fall*dark
        y[:len(rush)] = np.tanh(1.85*body*np.interp(t,[20,75,130],[1.52,1.25,1.03]))
        for delay,level in [(34,.32),(55,-.24),(76,.15)]:
            n = min(len(dark),len(y)-ms(delay))
            y[ms(delay):ms(delay)+n] += level*dark[:n]
        write(f'impacts/wake_{i}',PASS,[[start,end]],taper(y,2,37))
