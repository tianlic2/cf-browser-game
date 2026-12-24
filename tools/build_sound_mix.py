"""Offline mixdown of the studio recordings. Runtime needs no generator or stems.
All positions refer to the 48 kHz source takes. Read only from the previous bank.
"""
import argparse
import json
import re
import subprocess
from hashlib import sha256
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 48000
BED = 24000
FAMILIES = ('ak','m4','side','heavy')
MASTERS = 'kit stride contact reports courts lanes signets tackle windage puddle field controls relics clay ocular shard strike'.split()


def digest(p):
    return sha256(p.read_bytes()).hexdigest()


def rms(x):
    return np.sqrt(np.mean(x*x))


def peak(x):
    return np.max(np.abs(x))


def band(x, lo, hi, sr=SR):
    for hz, mode in ((lo, 'highpass'),(hi,'lowpass')):
        if hz:
            x = signal.sosfilt(signal.butter(2, hz, mode, fs=sr, output='sos'), x, axis=0)
    return x


def fade(x, attack=.001, release=.016):
    a, b = max(1, round(attack*SR)), min(len(x), round(release*SR))
    x[:a] *= np.linspace(0,1,a).reshape((-1,)+(1,)*(x.ndim-1))
    x[-b:] *= np.linspace(1,0,b).reshape((-1,)+(1,)*(x.ndim-1))
    return x


def fit(x, target, ceiling):
    return x * min(target / max(1e-7,rms(x)), ceiling / max(1e-7,peak(x)))


def cut(key, src, length, speed=1, lo=50, hi=None, stereo=False):
    m = masters[key]
    a = round(src*SR)
    data = m[a:a+round(length*SR*speed)]
    if not stereo:
        data = data.mean(axis=1)
    if speed != 1:
        data = signal.resample_poly(data,100,round(100*speed),axis=0)
    return band(data,lo,hi)


def optics(key):
    # Dry, mono ear perspective. The eye seats against the stock on the first
    # move. Twisting the ring is a different physical gesture from shouldering.
    # Each .25 s slot has a guard at both ends so interrupted actions fade cleanly.
    if key=='zoom':
        cues=[
            [('tackle',.698,.154,0,.54,1.39,96,7200),('ocular',2.859,.146,.013,.48,1.09,280,11900),
             ('tackle',15.251,.133,.069,.92,1.03,55,1270),('ocular',.721,.079,.093,.63,.86,240,11000)],
            [('tackle',1.388,.17,0,.45,1.14,102,7800),('ocular',5.675,.125,.005,.45,1.36,95,6700),
             ('tackle',18.389,.149,.07,1,1.18,68,1500),('ocular',7.024,.102,.084,.58,.92,296,10000)],
            [('controls',6.473,.1,0,.65,1.29,151,6800),('ocular',4.085,.116,.012,1,.94,112,12200),
             ('kit',11.329,.076,.095,.32,.86,290,6000)],
            [('controls',6.495,.091,0,.60,1.16,150,8100),('ocular',7.017,.105,.036,.9,.98,160,12900),
             ('ocular',7.549,.075,.092,.43,.91,280,7500)],
        ]
    else:
        cues=[
            [('ocular',9.312,.154,0,.86,1.08,106,8900),('tackle',.745,.184,.021,.85,1.21,76,4800),
             ('ocular',7.532,.103,.082,.31,.85,350,9900)],
            [('ocular',2.896,.12,0,.71,1.13,110,10500),('tackle',1.361,.162,.032,1,.92,69,4650),
             ('ocular',9.543,.117,.087,.41,1.1,120,8700)],
        ]
    lane=np.zeros(round(.25*len(cues)*SR))
    used=set()
    for i,layers in enumerate(cues):
        mix=np.zeros(round(.227*SR))
        for reel,start,length,delay,level,speed,low,high in layers:
            used.add(reel)
            clip=fade(cut(reel,start,length,speed,low,high),.0015,.022)
            j=round(delay*SR)
            mix[j:j+len(clip)]+=clip*(level/peak(clip))
        a=round((.25*i+.004)*SR)
        lane[a:a+len(mix)]=fit(mix,.074 if key=='zoom' else .062,.64)
    return lane,sorted(used)



def mix_cue(path, original):
    # Preserve the source transients and the game's authored event offsets.
    # A layer's level is a ceiling relative to the original peak, not a
    # per-sample normalizer. Keep long tails out of the rate-of-fire band.
    name = Path(path).stem
    key = re.sub(r'_(?:[1-9]|b)$','',name)
    i = int(name[-1])-1 if name[-1].isdigit() else int(name.endswith('_b'))
    out = original.copy()
    ref = peak(original)
    target = 1
    edits = []

    def layer(reel, start, length, pos, level, speed=1, lo=70, hi=None, attack=.001, decay=.012):
        at = round(pos*SR)
        clip = cut(reel, start, length, speed, lo, hi)[:len(out)-at]
        assert len(clip)>128 and peak(clip)>1e-5, (path, reel)
        clip = fade(clip,attack,decay)
        if out.ndim==2:
            clip=clip[:,None]
        out[at:at+len(clip)] += clip*(level*ref/peak(clip))
        edits.append(reel)

    if key in ('zoom','unzoom'):
        return optics(key)
    family = name.split('_')[0]
    if family in FAMILIES and '_shot' in name:
        # Keep the identity of the original reports, especially the first
        # pressure transient and the unpitched M82. Blend different bodies.
        if family=='heavy':
            layer('reports',10.533,1.43,.032,.24,[.91,.98,1.04][i],38,1080,.018,.26)
            layer('field',12.291,.35,.084,.11,1,360,5600,.007,.08)
        elif family=='ak':
            layer('field',[.003,4.05,8.053][i],.41,.005,.35,[.82,.87,.84][i],85,5500)
            layer('kit',[2.962,8.456,5.82][i],.075,.045,.14,.85,570)
        elif family=='m4':
            layer('field',[4.05,8.052,.002][i],.42,.004,.31,[1.05,1.08,1.10][i],130,11000)
            layer('kit',[11.33,12.45,14.135][i],.066,.038,.17,1.11,870)
        else:
            layer('field',[8.052,.002,4.05][i%3],.28,.004,.27,[.94,1.03,.98,.89,1.06][i],160,8250)
            layer('kit',[15.458,14.225,12.526,11.421,14.134][i],.079,.035,.23,1.03,460)
    elif key=='distant_shot':
        layer('field',12.191,.74,.002,.37,[.97,.85,.93,1.04,1.08][i],100,4800,.003,.16)
        layer('reports',15.915,.69,.125,.18,1,110,2800,.025,.14)
    elif family in FAMILIES:
        j = FAMILIES.index(family)
        speed = [.91,1.05,1.13,.79][j]+.03*i
        action = key.split('_')[1]
        if action=='release':
            layer('kit',[2.962,5.824,11.329,8.455][j],.068,.003,.46,speed,170)
            layer('tackle',[.699,1.398][i],.217,.12,.25,speed,180,8600,.016,.04)
        elif action=='seat':
            stop = [.082,.068,.060,.110][j]
            layer('kit',[.423,1.306][i],stop-.012,.002,.22,speed,280)
            layer('tackle',[15.248,22.139,21.437,18.39][j],.14,stop+.004,.33,speed,65,1900,.004)
            layer('kit',[2.964,5.822,12.527,8.454][j],.069,stop+.017,.18,speed,510)
        else:
            # Place additional tension between, not across, the two stops.
            if action!='close':
                layer('kit',[.431,1.329][i],[.068,.057,.042,.098][j],.002,.21,speed,450,10400)
            end = .057 if action=='open' else .002 if action=='close' else [.181,.151,.102,.243][j]
            layer('kit',([5.963,2.969,11.423,8.616] if not i else [8.617,5.828,12.528,3.092])[j],
                  .105,end+.008,.31,speed,195,12600)
    elif path.startswith('steps/'):
        surfaces = {
            'stone':('stride',[13.94,14.78,15.39,16.11,16.91,17.47],.58,100,9000),
            'wood':('stride',[7.28,8.109,8.903,9.785],.52,75,2450),
            'grit':('stride',[3.724,4.292,5.14,6.041],.54,280,10500),
            'metal':('stride',[10.829,11.53,12.32,13.09],.38,90,4900),
            'water':('puddle',[.06,.976,1.97,2.97],.68,120,10500),
            'lift':('stride',[3.727,15.4,16.907],.46,140,7700),
            'sling':('tackle',[.685,1.36,2.09],.73,110,10200),
        }
        reel, starts, level, lo, hi = surfaces[key]
        layer(reel,starts[i],.33,.002,level,1,lo,hi,.002,.038)
        if key in ('metal','stone','wood','grit'):
            # Weight rests under the front of the boot. Keep the high band for its surface.
            layer('stride',[.061,.873,1.782,2.594][i%4],.159,.004,.25,1.21,58,350,.005,.04)
        elif key=='water':
            layer('puddle',[5.228,6.259,7.133,8.127][i],.197,.155,.22,1.09,480)
    elif key=='wake':
        # Retain the live pass and its crest. These are turbulent air textures,
        # not a separate pitched crack or a pre-panned projectile.
        slot=i%4
        rate=[1.10,1.04,1.13,1.27,1.03,.93,1.08][i]
        anchor = [.516,2.387,4.45,6.592][slot]
        layer('windage',anchor-rate*.135,.29,.016,.41,rate,142,7800,.028,.045)
    elif key=='snap':
        layer('field',[8.053,4.052,.004][i],.025,.002,.24,1.5,2400,14500,.0005,.009)
    elif key in ('wall','wood','metal','blade','ricochet'):
        rate = [.93,1.17,1.03,1.11,1.23,1.29][i]
        if key=='wall':
            layer('contact',4.618,.236,.004,.47,rate,140)
            layer('contact',[4.789,4.9,5.19,5.029,4.82,5.239][i],.143,.088,.21,rate,1100)
        elif key=='wood':
            layer('contact',8.19,.23,.004,.45,rate,110)
            layer('tackle',[3.37,4.54,6.313][i],.195,.011,.32,rate,75,2600)
        elif key=='metal':
            layer('contact',11.741,.32,.007,.36,rate,245,7900,.002,.09)
        elif key=='blade':
            layer('tackle',[3.372,6.31][i],.217,.002,.63,.93,80)
        else:
            layer('contact',15.392,.196,.007,.21,rate,2100,11000,.001,.057)
    elif key in ('body','strike','flesh','slice'):
        starts=[15.248,21.436,22.138,22.843,23.65]
        layer('tackle',starts[(i+{'body':2,'strike':0,'flesh':3,'slice':1}[key])%5],.23,.002,.63,
              [.88,1.01,.92][i],60,5500)
        if key=='body':
            layer('tackle',18.38,.44,.105,.49,.84+.09*i,52,3600)
            layer('tackle',.686,.276,.34,.24,1.01,260)
    elif key in ('rifle_land','pistol_land','bounce','brass'):
        if key=='brass':
            layer('contact',15.39,.282,.012+i*.006,.36,.87+.063*i,900,11300,.002,.055)
        elif key=='bounce':
            layer('tackle',[12.187,12.313,12.446][i],.106,.001,.66,.89+i*.067,125)
        else:
            layer('tackle',12.185,.414,.003,.38,.78+.08*i if key=='rifle_land' else 1.09+.05*i,100,6900)
            layer('kit',[8.456,5.82,11.33,2.959][i],.095,.052,.32,1,510)
    elif key.startswith('axe_') or key=='release':
        if key=='axe_draw':
            layer('tackle',.672,.28,.008,.58,1,100)
            layer('kit',1.297,.18,.09,.42,.96,510)
        else:
            anchor,at,speed={'axe_cut':(.52,.102,1.14),'axe_heavy':(6.618,.168,1.22),
                             'axe_thrust':(2.38,.093,1.2),'release':(4.452,.108,1.25)}[key]
            layer('windage',anchor-at*speed,.409,.002,.87,speed,90,9900,.013,.05)
    elif key=='pin':
        layer('tackle',9.386,.316,.009,.78,1,240)
    elif key in ('smoke','flash','frag'):
        if key=='smoke':
            layer('controls',12.037,.48,.008,.52,.7,520)
        elif key=='flash':
            layer('field',8.05,.41,.006,.43,1.29,310)
        else:
            layer('reports',10.527,1.91,.026,.39,.81,36,3200,.006,.3)
            layer('contact',4.756,.85,.23,.15,.87,1400)
    elif key=='zeus_arc':
        layer('signets',24.426,.144,.001,.8,1.21,430,12200)
        target=.8
    elif key=='zeus':
        layer('signets',8.995,1.285,.056,.42,.92,62,7650,.001,.18)
        layer('signets',24.075,.26,.005,.31,1.12,1200)
    elif path.startswith('interface/'):
        point, rate, level = {
            'click':(.224,1.01,.97),'open':(3.043,.91,.93),'close':(4.546,.83,.94),
            'switch':(.599,.94,1.11),
            'dry':(6.021,1,.62),'marker':(.975,1.15,.66),'hit':(6.023,1.11,.74),
            'precision':(9.015,.92,.73),'confirm':(9.014 if not i else 10.514,1.03+.07*i,.88)
        }[key]
        layer('controls',point,.183,.002,level,rate,260,13600)
        if key in ('precision','confirm'):
            layer('signets',14.996,.252,.076,.26 if key=='precision' else .16,.92,1000)
    else:
        raise ValueError(path)
    # Preserve relative levels between weapon families. A high crest factor
    # must not turn the quieter UI, brass and gear tracks into loud transients.
    mixed = fit(out,rms(original)*target,min(.908,ref*1.06*target))
    return mixed, sorted(set(edits))


def decode(path):
    data = subprocess.check_output([args.ffmpeg,'-nostdin','-v','error','-i',path,
                                    '-ar',str(BED),'-ac','2','-f','f32le','-'])
    return np.frombuffer(data,'<f4').reshape(-1,2).astype(float)


def mp3(path, data, rate, bitrate):
    n = 2 if data.ndim==2 else 1
    subprocess.run([args.ffmpeg,'-nostdin','-v','error','-y','-ar',str(rate),
        '-ac',str(n),'-f','f32le','-i','-','-map_metadata','-1','-codec:a','libmp3lame',
        '-b:a',str(bitrate)+'k',path],input=data.astype('<f4').tobytes(),check=True)
    test=decode(path)
    assert abs(len(test)/BED-len(data)/rate)<.01 and peak(test)<.98 and rms(test)>.002, path


def circular(reel, start, period, lo, hi):
    # Equal power overlap plus a short cyclic handle either side for MP3 priming.
    n=period*BED
    length=1*BED
    pcm=cut(reel,start,period+1,lo=lo,hi=hi,stereo=True)
    a=signal.resample_poly(pcm,1,2,axis=0)
    assert len(a)==n+length
    mix=np.linspace(0,np.pi/2,length)[:,None]
    a[:length]=a[:length]*np.sin(mix)+a[n:]*np.cos(mix)
    return a[:n]


def landscape():
    for name, reel, start, sec, lo, hi, goal, strength in [
        ('canopy','courts',.52,17,130,9400,.077,.48),
        ('vault','courts',26.5,12,57,4500,.079,.73),
        ('grotto','lanes',20.32,12,115,8500,.037,.7),
        ('district','lanes',34.63,14,135,7600,.078,.45),
        ('rain','lanes',1.33,17,110,10500,.115,1),
        ('ripples','lanes',20.84,11,92,9550,.071,1),
    ]:
        path='space/'+name+'.mp3'
        pcm=circular(reel,start,sec,lo,hi)
        if path in bank:
            meta=bank[path]
            sec=int(meta['loop_end']-.25)
            # Wrap a second phase of the new recording into the original loop.
            # A slow equal-power dissolve avoids pitch changes and hard repeats.
            old=decode(args.base/path)[BED//4:BED//4+BED*sec]
            assert len(old)==sec*BED
            j=np.arange(len(old))
            cross=np.clip((j/len(old)-.31)/.38,0,1)[:,None]*np.pi/2
            layer=pcm[j%len(pcm)]*np.cos(cross)+pcm[(j-len(old))%len(pcm)]*np.sin(cross)
            pcm=old/rms(old)+strength*layer/rms(layer)
        else:
            meta=bank[path]={'recipe':'sound'}
        pcm=fit(pcm,goal,.72)
        full=np.concatenate((pcm[-BED//4:],pcm,pcm[:BED//4]))
        mp3(args.out/path,full,BED,112)
        meta.update(channels=2,duration=sec+.5,loop_start=.25,loop_end=sec+.25)
        finish(path,[reel])


def signets():
    # Guarded 1.2 second slots. All nine forms share a single download;
    # the actual voice is played from the corresponding offset, never stacked.
    atlas=np.zeros((9*round(1.2*SR),2))
    for index,(at,duration,rate) in enumerate([
        (.014,.85,1.00),(2.993,.94,1.04),(6.167,.97,1.07),(9.002,.93,1.1),
        (11.997,.99,.85),(14.989,.68,.86),(18.26,.70,.86),
        (21.106,.89,1.05),(24.166,.61,1.17),
    ]):
        x=fit(cut('signets',at,duration,rate,lo=52,hi=13400,stereo=True),.105,.69)
        # Double stops for the brass lock, ceramic highlights for the bright
        # forms. Keep the M4 thunder shorter and drier than the separate bolt.
        extras=[
            ('contact',8.192,.22,.003,.25),('contact',4.789,.56,.17,.12),
            ('contact',15.393,.37,.042,.14),('signets',24.44,.27,.008,.32),
            ('reports',10.55,.83,.071,.22),('controls',10.517,.15,.001,.54),
            ('tackle',15.248,.19,.184,.41),('kit',14.134,.14,.001,.26),
            ('controls',9.015,.17,.002,.48)]
        src,start,dur,t,level=extras[index]
        fx=cut(src,start,dur,stereo=True)
        a=round(t*SR)
        x[a:a+len(fx)]+=fade(fx)*level/peak(fx)
        x=fit(fade(x,.0005,.09),.109,.805)
        begin=round((index*1.2+.08)*SR)
        atlas[begin:begin+len(x)]=x
    path='interface/signatures.mp3'
    mp3(args.out/path,signal.resample_poly(atlas,2,3,axis=0),32000,144)
    bank[path]=dict(recipe='sound',channels=2,duration=10.8,slots=9)
    finish(path,['signets','contact','reports','controls','tackle','kit'])



def details():
    # Guarded 800 ms slots. Mechanics and material signatures are edited from
    # the Sound masters only. No live oscillator chains during automatic fire.
    slots = [
        [('windage',4.275,.31,1.08,0,1),('tackle',.692,.26,1,.05,.33)],  # dash
        [('kit',5.808,.31,.89,0,.84),('controls',9.014,.18,.76,.19,.92)],
        [('contact',11.744,.16,1.14,0,1),('kit',11.33,.055,1.15,.036,.58)],
        [('controls',3.037,.22,1.12,0,1),('kit',14.225,.078,1.15,.09,.66)],
        [('contact',8.185,.35,.91,0,.95),('signets',.026,.31,.86,.04,.63)],
        [('windage',6.236,.44,1.05,0,.96),('kit',.433,.22,.74,.057,.62)],
        [('signets',12.005,.6,1,0,.93),('tackle',12.187,.4,.72,.04,.88)],
        [('kit',8.454,.18,1.23,0,.82),('contact',11.74,.18,1,.02,.72)],
        [('contact',4.616,.44,.71,0,.98),('tackle',12.28,.35,.81,.07,.63)],
        # Eclipse, imperial, aurora, thunder, solar. Shot texture first.
        [('signets',.023,.133,1.22,0,1),('windage',2.30,.115,1,0,.45)],
        [('signets',3.23,.148,1.2,0,1),('contact',4.75,.097,1.14,.03,.46)],
        [('signets',21.11,.145,1.24,0,1),('controls',12.04,.12,1.33,.02,.35)],
        [('signets',24.453,.148,1.2,0,1)],
        [('reports',10.588,.173,.88,0,1),('kit',8.615,.104,.93,.04,.65)],
        # A separate detail follows each draw or inspection.
        [('signets',18.249,.42,1.03,0,1),('signets',.112,.27,.9,.1,.42)],
        [('kit',.398,.285,.9,0,.85),('signets',15.078,.29,.73,.104,.94)],
        [('windage',2.225,.252,1.12,0,.63),('signets',21.373,.33,1.1,.092,.72)],
        [('controls',6.452,.13,1.04,0,.63),('signets',24.034,.384,1.01,.023,.8)],
        [('tackle',.681,.236,1,0,.83),('kit',8.451,.32,.76,.088,.94)],
        [('controls',9.017,.18,.84,0,.7),('signets',6.245,.52,1.14,.081,.81)]
    ]
    lane=np.zeros(len(slots)*round(.8*SR))
    used=set()
    for i,events in enumerate(slots):
        mix=np.zeros(round(.68*SR))
        for key,start,length,rate,delay,level in events:
            used.add(key)
            pcm=fade(cut(key,start,length,rate,90,12500),.0008,.023)
            k=round(delay*SR)
            mix[k:k+len(pcm)]+=pcm*level/peak(pcm)
        at=round((i*.8+.08)*SR)
        lane[at:at+len(mix)]=fit(mix,.078,.76)
    path='arms/details.mp3'
    mp3(args.out/path,signal.resample_poly(lane,2,3),32000,96)
    bank[path]=dict(recipe='sound',channels=1,duration=len(lane)/SR,slots=len(slots))
    finish(path,sorted(used))


def objects():
    for name,source,start,length,speed,low,level in [
        ('bell','relics',0,5.24,.96,65,.082),
        ('cabinet','relics',7.047,3.22,1.27,80,.089),
        ('pottery','clay',.252,.95,.92,145,.089),
    ]:
        path='impacts/'+name+'.mp3'
        x=fade(cut(source,start,length,speed,low,12900),.0006,.13)
        mp3(args.out/path,fit(x,level,.79),SR,112)
        bank[path]=dict(recipe='sound',duration=length,channels=1)
        finish(path,[source])


# Edit only the six isolated nonverbal impacts. Keep the independent, always
# audible confirmation from the interruptible streak resonance.
def kill_feedback():
    def impact(index, length, speed=1, lo=35, hi=14000):
        start = max(0, index*1.8-.008)
        return fade(cut('shard',start,(length+.001),speed,lo,hi)[:round(length*SR)],.00025,.08)

    def export(path, clip):
        pcm = fade(.88*np.tanh(clip), .0002, .19)
        assert np.isfinite(pcm).all() and .035 < rms(pcm) < .24
        dest = args.out/path
        dest.parent.mkdir(parents=True, exist_ok=True)
        wavfile.write(dest,SR,np.rint(pcm*32768).astype('<i2'))
        bank[path] = dict(recipe='impact_feedback',channels=1,duration=len(pcm)/SR)
        finish(path,['shard'])

    # Keep the leading edge of the original strike. Lift the ringing metal
    # after it clears the gunshot. The quieter, slower take carries the decay.
    def resonance(length, speed):
        tail = impact(5,length,speed,340,9500)
        t = np.arange(len(tail))/SR
        return tail*np.clip((t-.018)/.052,0,1)*np.interp(t,
            [0,.12,.32,.56,.87,1.4],[.73,.93,1.38,1.52,1.3,.66])

    for index,suffix in [(0,''),(2,'_b')]:
        body = impact(index,.96,.92)
        export('interface/confirm'+suffix+'.wav',
               body*3.8 + band(body,390,4800)*1.95 + resonance(.96,.55)*1.94)
    export('interface/precision.wav',impact(4,.54,1.04,1700)*4.65)

    # The upper strike brightens across tiers. The lower ring arrives later
    # and opens out, so the top tiers still carry after the first transient.
    for count,index in enumerate((1,2,3,4,2,4,5),2):
        tier = count-2
        length = 1.05 + .07*tier
        punch = impact(index,length,1,65,13000)
        rim = band(punch,1300,9700)
        metal = resonance(length,.65+.06*tier)
        bed = resonance(length,.5-.02*tier)
        t = np.arange(len(bed))/SR
        bed *= np.clip((t-.092)/.16,0,1)
        export(f'radio/{count}.wav',punch*3.4 + rim*1.65 +
               metal*(2.89+.092*tier) + bed*(1.58+.202*tier))

def strike_mix(path, dry):
    """Layer recorded impacts in the existing mono slots. No additional voices."""
    take = {'impacts/flesh_1.wav':0, 'impacts/flesh_2.wav':1,
            'impacts/flesh_3.wav':2, 'interface/marker.wav':3,
            'interface/marker_b.wav':4, 'interface/hit.wav':5}.get(path)
    if take is None:
        return dry
    n = len(dry)
    def layer(i, speed, gain, lo, hi, offset=0):
        delay = round(offset*SR)
        x = cut('strike', max(0, i*1.2-.003), n/SR+.004, speed, lo, hi)[:n-delay]
        x = fade(x, .00028, .019)
        return np.pad(x*gain/max(peak(x),1e-6), (delay,0))
    if take < 3:
        # One fabric-covered thud, without a second, late hit in the texture.
        tail = np.interp(np.arange(n)/SR, [0,.073,.135,.21],[1,.86,.11,0])
        x = .5*dry*tail+layer(take, .83+.03*take, .80, 63, 7100)
    elif take == 5:
        x = .50*dry + layer(5,1.07,.84,380,14500)+layer(2,.73,.56,91,3500,.006)
    else:
        x = .60*dry + layer(take,.87,.69,142,8200)+layer(5,.78,.29,1700,9300,.009)
    x = fade(np.tanh(x*1.48),.0003,.015)
    return fit(x,.119 if take<3 else .148,.88)



def finish(path,reels):
    f=args.out/path
    meta=bank[path]
    meta['sound']={'reels':reels}
    if 'sha256' in meta:
        meta['sound']['base_sha256']=meta['sha256']
    meta.update(bytes=f.stat().st_size,sha256=digest(f))


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',required=True,type=Path)
    cli.add_argument('--masters',required=True,type=Path)
    cli.add_argument('--out',required=True,type=Path)
    cli.add_argument('--ffmpeg',default='ffmpeg')
    args=cli.parse_args()
    if args.out.resolve()==args.base.resolve():
        raise SystemExit('Use separate directories for input and output.')
    bank=json.loads((args.base/'manifest.json').read_text())
    assert len(bank)==168 and not any('sound' in m for m in bank.values())
    sources=json.loads(Path(__file__).with_name('sound_sources.json').read_text())
    masters={}
    for key in MASTERS:
        path=args.masters/(key+'.wav')
        assert digest(path)==sources[key]['sha256'],key
        sr,x=wavfile.read(path)
        assert sr==SR and x.dtype==np.int16 and x.shape[1]==2
        masters[key]=x.astype(float)/32768
    for path,meta in bank.items():
        if re.fullmatch(r'(radio/[2-8]|interface/(confirm(_b)?|precision))\.wav',path):
            continue  # These are replaced in full, including legacy announcer files.
        name=args.base/path
        assert digest(name)==meta['sha256'], path
        dest=args.out/path
        dest.parent.mkdir(parents=True,exist_ok=True)
        if path.startswith('radio/') or path.endswith('heist_menu.mp3') or path in ('arms/aegis.wav','arms/tempest.wav','arms/dragon.wav','arms/scales.wav','arms/ravine.wav','arms/ravine_b.wav'):
            if not dest.exists():dest.write_bytes(name.read_bytes())
            assert digest(dest)==digest(name)
        elif path.endswith('.wav'):
            sr,x=wavfile.read(name)
            assert sr==SR and x.dtype==np.int16
            pcm,used=mix_cue(path,x.astype(float)/32768)
            assert np.isfinite(pcm).all() and .015<peak(pcm)<.95
            wavfile.write(dest,SR,np.rint(pcm*32768).astype('<i2'))
            if path in ('interface/zoom.wav','interface/unzoom.wav'):
                meta.update(duration=len(pcm)/SR,slots=len(pcm)//(SR//4),recipe='optic')
            finish(path,used)
    kill_feedback()
    landscape()
    signets()
    objects()
    details()
    for path in ('impacts/flesh_1.wav','impacts/flesh_2.wav','impacts/flesh_3.wav',
                 'interface/marker.wav','interface/marker_b.wav','interface/hit.wav'):
        dest=args.out/path
        sr,pcm=wavfile.read(dest)
        assert sr==SR and pcm.ndim==1
        pcm=strike_mix(path,pcm.astype(float)/32768)
        wavfile.write(dest,SR,np.rint(pcm*32768).astype('<i2'))
        bank[path]['sound']['reels'].append('strike')
        bank[path].update(bytes=dest.stat().st_size,sha256=digest(dest))
    (args.out/'manifest.json').write_text(json.dumps(bank,indent=2,sort_keys=True)+'\n')
    print(len(bank),'clips,',sum('sound' in m for m in bank.values()),'Sound mixes,',
          sum(m['bytes'] for m in bank.values()),'audio bytes')
