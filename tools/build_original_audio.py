#!/usr/bin/env python3
"""Render the public sound bank from mathematical signals, without sampled inputs.

    python3 tools/build_original_audio.py

Python 3.9+, NumPy, SciPy and FFmpeg with libmp3lame. Times are seconds and frequencies Hz.
Every cue has a distinct stable random seed. Adding a cue will not change others.
"""
from pathlib import Path
from hashlib import sha256
import json
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / 'audio' / 'original'
SR = 48_000
PI = np.pi
TAU = 2 * PI
rng = np.random.default_rng(0)
manifest = {}


def clock(length):
    return np.arange(round(SR * length)) / SR


def unit(x):
    return x / max(1e-12, np.max(np.abs(x)))


def rms(x):
    return np.sqrt(np.mean(x*x))


def band(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], fs=SR, btype='band', output='sos')
    return signal.sosfilt(sos, x, axis=0)


def noise(t, lo, hi):
    x = band(rng.normal(size=len(t)), lo, hi)
    return x / max(rms(x), 1e-12)


def decay(t, tau, at=0, rise=.0004):
    u = np.maximum(t - at, 0)
    return -np.expm1(-u/rise) * np.exp(-u/tau)


def puff(t, at, width):
    return np.exp(-.5*((t-at)/width)**2)


def ring(t, root, ratios, gains, decay_s, at=0, rise=.0003):
    """Parallel resonating modes. High modes lose more energy to damping."""
    y = np.zeros_like(t)
    for ratio, gain in zip(ratios, gains):
        f = root * ratio * rng.uniform(.989, 1.011)
        if f < .405 * SR:
            y += gain * decay(t, decay_s/(ratio**.45), at, rise) * np.sin(TAU*f*(t-at))
    return y


def pitch_drop(t, start, end, tau, at=0):
    u = np.maximum(t-at, 0)
    return np.sin(TAU*(end*u+(start-end)*tau*(-np.expm1(-u/tau))))


def add_at(y, x, at, gain=1):
    i = round(at*SR)
    if i < len(y):
        n = min(len(x), len(y)-i)
        y[i:i+n] += gain*x[:n]


def room(x, width, mix, tail):
    """Sparse asymmetric wall returns followed by a diffuse band-limited field."""
    t = clock(tail)
    ir = (.92*noise(t, 65, 1300)*decay(t, .18*tail, .019*width, .017) +
          .38*noise(t, 700, 6400)*decay(t, .093*tail, .014*width, .009))
    ir *= mix / np.linalg.norm(ir)
    for ms, g in [(5,.72), (11,-.55), (22,.64), (39,.49), (54,-.29), (89,.20)]:
        i = round(ms*.001*width*rng.uniform(.92,1.08)*SR)
        if i < len(ir):
            ir[i] += mix*g
    return x + signal.fftconvolve(band(x, 48, 5800), ir)[:len(x)]


# Mechanical signatures are shared across the four actions for each weapon.
# root, time scale, shoe hardness, pitch of the weapon's thin metal components.
MECH = {'ak': (407, 1.07, .9, 2630), 'm4': (595, .87, .67, 3720),
        'heavy': (298, 1.45, 1.24, 1775), 'side': (801, .77, .84, 4200)}


def clack(t, f, bright, at=0, weight=1):
    shell = ring(t, f, [1, 1.52, 2.09, 3.64, 5.77], [.58,.62,.27,.34,.21], .019, at)
    pawl = ring(t, bright, [1, 1.81, 2.77], [.31,.18,.08], .012, at)
    snap = .55*noise(t, 880, 13200)*decay(t,.0032,at,.00013)
    wood = .46*noise(t, 115, 1360)*decay(t,.011,at)
    # Small tolerances scatter each contact into several much quieter ticks.
    scatter = np.zeros_like(t)
    for lag in rng.uniform(.0012,.011,6):
        scatter += .16*noise(t,1530,10800)*decay(t,.0018,at+lag)
    return (.53*shell+.86*pawl+snap+.77*wood+scatter)*weight


def action(model, kind):
    root, stretch, hardness, bright = MECH[model]
    # Each stop consists of a mechanical impulse, spring chatter and a muted
    # handling sound. Friction runs between stops, not under a stationary bolt.
    stops, spans = {
        'release': ([(0,1), (.015,.37), (.066,.43), (.118,.23)], [(.008,.12)]),
        'seat': ([(0,.59), (.026,.31), (.075,1.3), (.085,.29), (.105,.33)], [(0,.077)]),
        'rack': ([(0,.67),(.012,.25),(.082,.94),(.091,.24),(.166,1.16),(.177,.32)], [(.005,.081),(.102,.165)]),
        'open': ([(0,.63),(.072,1.04)], [(0,.067)]),
        'close': ([(0,1.2),(.012,.44),(.028,.32)], []),
    }[kind]
    t = clock((stops[-1][0]+.17)*stretch)
    y = np.zeros_like(t)
    for at, gain in stops:
        y += clack(t, root*rng.uniform(.8,1.27), bright, stretch*at, gain*hardness)
    for a, b in spans:
        u = np.clip((t/stretch-a)/(b-a), 0, 1)
        rasp = .17*noise(t,280,5100) + .09*noise(t,3700,9200)
        y += rasp*np.sin(PI*u)**.7*(1+.44*np.sin(TAU*(8*u+5*u*u)))
    y += .15*noise(t,100,1040)*decay(t,.068,0,.005)
    return .66*unit(room(np.tanh(.83*y),.35,.077,.12))


def report(model):
    # pressure modes, lock time, blast duration, reflected energy, tail duration
    low, body, cycle, spread, echo, length = {
        'ak': (84, 207, .064, 1., .28, .72),
        'm4': (114, 324, .042, .74, .23, .56),
        'heavy': (48, 132, .118, 1.86, .44, 1.91),
        'side': (133, 218, .054, .89, .31, .69),
    }[model]
    root, _, hardness, bright = MECH[model]
    t = clock(length)
    # A short positive overpressure front and shallower rarefaction followed
    # by turbulent air. Spectral bands decay at different rates. Avoid ringing
    # tuned resonators in the muzzle signal itself.
    pressure, air, mass, mid, vent = {
        'ak': (1.5, 1.11, .96, 1.21, .26),
        'm4': (1.84, 1.34, .69, .93, .62),
        'side': (1.40, 1.06, .62, 1.2, .42),
        'heavy': (1.66, 1.20, 1.32, .89, .21),
    }[model]
    front = (1-t/.00057)*np.exp(-t/.00057)
    blast = noise(t, 1370, 15400)*decay(t,.0054*spread,0,.000067)
    gas = noise(t, 420, 5250)*decay(t,.016*spread,.001)
    bark = noise(t, .72*body, 3.5*body)*decay(t,.021*spread)
    thump = noise(t, low*.51, low*2.50)*decay(t,.036*spread,.001)
    kick = pitch_drop(t,low*2.48,low*.71,.007)*decay(t,.012*spread)
    valve = noise(t,1470,11900)*decay(t,.027*spread,.0013)
    y = np.tanh(.66*(2.4*front+pressure*blast+air*gas+mid*bark+
                     mass*(thump+.64*kick)+vent*valve))
    if model=='side':
        y += .38*noise(t,870,2910)*decay(t,.018,.004)
    y += .16*clack(t, root, bright, .0016)
    y += .135*clack(t, root*.85, bright, cycle, hardness)
    y += .095*clack(t, root*1.11, bright, cycle*1.43)
    # Individual wall returns. For the diffuse tail use progressively less
    # high-frequency energy and short scattered bursts, not a pitched delay.
    dry = y.copy()
    for at, gain in [(.029,.25), (.056,.18), (.104,.10), (.157,.095), (.246,.041)]:
        add_at(y, band(dry, 119, 4800), at*spread*rng.uniform(.84,1.16), gain)
    wash = (.64*noise(t, 59, 435)*decay(t,.142*spread,.024,.015) +
            .51*noise(t, 231, 1560)*decay(t,.103*spread,.015,.013) +
            .36*noise(t, 930, 6590)*decay(t,.076*spread,.015,.013))
    y += echo*wash*(1+.23*noise(t,12,63))
    return .88*np.tanh(.98*y)+.15*noise(t,1140,13900)*decay(t,.007)


def detonator(kind):
    if kind == 'pin':
        t=clock(.35)
        return .67*unit(clack(t,1919,5300)+.7*clack(t,1634,4850,.054) +
                        .22*noise(t,270,5600)*puff(t,.043,.015) +
                        .31*ring(t,2640,[1,1.41,2.09],[1,.34,.55],.059,.055))
    if kind == 'smoke':
        t = clock(3.2)
        pressure = noise(t,245,6400)*decay(t,1.01,.045,.055)
        return .74*unit(.82*clack(t,323,2800)+.34*pressure*(1+.06*noise(t,4,24))+
                         .15*noise(t,130,970)*decay(t,.21,.04))
    flash = kind == 'flash'
    t = clock(.75 if flash else 2.82)
    y = noise(t,570,13500)*decay(t,.014) + 1.25*noise(t,87,2150)*decay(t,.041)
    if flash:
        y += .047*ring(t,2731,[1,1.6],[1,.3],.10,.013)
        return .78*np.tanh(room(y,1.02,.28,.43))
    y += 2.1*pitch_drop(t,138,35,.03)*decay(t,.18)
    y += 1.31*noise(t,34,160)*decay(t,.265,0,.013)
    for at, amp in [(.055,.73),(.105,.64),(.202,.55),(.294,.26),(.474,.18),(.781,.14)]:
        y += amp*noise(t,51,970)*decay(t,.12,at,.005)
    for _ in range(24):
        y += .065*noise(t,630,6800)*decay(t,.015,rng.uniform(.23,1.25))
    return .92*np.tanh(room(y,3.8,.57,1.88)*.86)


def flyby(air):
    # These offsets correspond to the lead times of SFX.bulletFlyby.
    if air:
        t = clock(.235)
        # A textured Doppler wake. Two lightly detuned clusters run past the
        # ear as the turbulent boundary layer fades. The pressure snap is
        # scheduled separately at its own arrival time.
        u = np.maximum(0,t-.006)
        base = rng.uniform(2100,2640)
        f = base*(.47+.83/(1+(u/.079)**2))*(1+.023*noise(t,40,121))
        ph = TAU*np.cumsum(f)/SR
        whirr = np.sin(ph)*(.17+.37*noise(t,30,385)) + .12*np.sin(1.32*ph)*noise(t,14,326)
        # The turbulent high edge dies first. The remaining broad low wake
        # sweeps behind the head and loses its strong near-ear bias.
        edge = 1/(1+(u/.057)**5)
        wind = (.54+.38*(1-edge))*noise(t,90,684)+(.048+.38*edge)*noise(t,940,7610)
        y = (whirr*(.32+.68*edge)+wind)*decay(t,.083,.001,.025)
        return .81*unit(np.tanh(.66*y)*np.clip((t-.004)/.008,0,1)*np.clip((.235-t)/.067,0,1))
    t = clock(.0425)
    u = (t-.0015)/rng.uniform(.00022,.00043)
    # Short compression and rarefaction, then scattered returns.
    front = band(np.where((u>=0)&(u<1),1-2*u,0.), 320,14500)
    return .86*unit(front+.22*noise(t,1250,10400)*decay(t,.0016,.0015,.00012) +
                    .095*noise(t,550,5000)*decay(t,.0049,.0032))


def drops(t, count, length):
    y = np.zeros_like(t)
    for _ in range(count):
        a, f = rng.uniform(.001,length), rng.uniform(550,3700)
        y += rng.uniform(.17,.6)*pitch_drop(t,f*.82,f*1.36,.003,a)*decay(t,.0035,a)
    return y


def step(surface):
    t = clock(.327)
    if surface == 'wet':
        return .64*unit(.22*noise(t,430,5270)*decay(t,.055,0,.019)+.46*drops(t,73,.13))
    profile = {
        'steel':(1.,145,7200,.31,277,.052),
        'wood':(.81,126,3920,.25,191,.037),
        'stone':(.72,173,6380,.42,0,0),
    }
    firmness,f,top,roughness,mode,tau = profile[surface]
    weight = rng.uniform(.86,1.14)
    toe = rng.uniform(.075,.114)
    y = np.zeros_like(t)
    for at, amp in [(.004,1), (toe,rng.uniform(.38,.69))]:
        y += amp*noise(t,65,f*1.69)*decay(t,.027,at,.0048)
        y += amp*.65*noise(t,125,f*3.1)*decay(t,.024,at,.0023)
        y += amp*.28*pitch_drop(t,f*weight,67*weight,.008,at)*decay(t,.025,at)
        y += amp*roughness*noise(t,720,top)*decay(t,.013,at,.0028)
        if mode:
            y += amp*.44*ring(t,mode*weight,[1,1.69,2.17,4.35,7.7],
                              [.62,.48,.35,.32,.17],tau,at)
            y += amp*.24*noise(t,mode*.82,mode*1.53)*decay(t,tau,at,.004)
    # Sole scrape and fine crunches between heel and toe contacts.
    grit = noise(t,1040,top)
    y += .34*roughness*grit*puff(t,.87*toe,.032)
    for at in rng.uniform(.002,toe+.068,17):
        y += roughness*rng.uniform(.13,.74)*grit*decay(t,.0035,at)
    return (.55+.04*firmness)*unit(np.tanh(.53*y))


def impact(kind):
    t=clock({'brass':.438, 'ricochet':.364, 'body':.68, 'blade':.258}.get(kind,.227))
    if kind == 'brass':
        y = np.zeros_like(t)
        f = rng.uniform(3140,4330)
        at = 0.
        for n in range(5):
            y += .63**n*(ring(t, f,[1,1.285,2.37,3.08],[.58,.61,.5,.27],.019,at) +
                          .73*noise(t,2010,13420)*decay(t,.003,at)+.37*noise(t,920,4870)*decay(t,.005,at))
            at += .146*.56**n*rng.uniform(.83,1.17)
        return .62*unit(y)
    if kind == 'body':
        y = .56*noise(t,157,1460)*decay(t,.146,.008,.043)
        for at, amp in [(.017,.87),(.095,1.42),(.22,.69),(.378,.28)]:
            y += amp*(noise(t,44,192)*decay(t,.052,at,.009)+.16*clack(t,394,2720,at))
        y += .25*noise(t,1280,4280)*puff(t,.23,.083)
        return .56*unit(np.tanh(.54*y))
    if kind == 'ricochet':
        f = rng.uniform(2370,3900)
        y = .66*clack(t,1102,4400)
        phase = TAU*np.cumsum(f*(.65+.63*np.exp(-t/.051))*(1+.08*noise(t,50,180)))/SR
        y += .25*np.sin(phase)*(.55+noise(t,16,249))*decay(t,.047,.007,.007)
        y += .33*noise(t,960,7330)*decay(t,.037,.003)
        for at in rng.uniform(.015,.18,7):
            y += .12*noise(t,2210,9400)*decay(t,.003,at)
        return .64*unit(y)
    if kind == 'blade':
        return .63*unit(clack(t,785,4360)+.39*ring(t,1150,[1,2.47,3.4],[1,.47,.35],.049)+.26*noise(t,910,7470)*decay(t,.021))
    if kind in ('flesh','slice'):
        y = noise(t,94,720)*decay(t,.022)+.34*noise(t,670,4800)*decay(t,.008)
        y += .29*drops(t,14,.064)
        if kind=='slice':
            y += .64*noise(t,330,2700)*puff(t,.07,.026)
        return .59*unit(np.tanh(.71*y))
    y = noise(t,180,7600)*decay(t,.011)+.73*noise(t,93,572)*decay(t,.021)
    for at in rng.uniform(.02,.15,9):
        y += rng.uniform(.05,.24)*noise(t,460,4320)*decay(t,.006,at)
    return .78*unit(y)


def blade_motion(kind):
    t = clock(.42)
    if kind == 'draw':
        y = clack(t,694,3620)+.53*clack(t,907,5290,.107)
        y += .29*noise(t,1380,9110)*puff(t,.067,.033)
        return .71*unit(y)
    speed, height = {'cut':(.074,1), 'thrust':(.046,1.32), 'heavy':(.113,.67)}[kind]
    body = noise(t, 190*height, 840*height)*puff(t,speed,speed*.39)
    edge = noise(t, 1210*height, 7180)*puff(t,speed*.93,speed*.21)
    air = noise(t,80,330)*puff(t,1.38*speed,speed*.57)
    y = body+.5*edge+.8*air+.13*ring(t,1140*height,[1,2.04],[1,.53],.041,speed)
    return .79*unit(np.tanh(.48*y))


def switch(name):
    root, bright, gap, amp = {
        'click':(1230,4310,.011,.31), 'switch':(1620,6400,.006,.26),
        'open':(930,3230,.037,.48), 'close':(572,2770,.029,.43),
        'dry':(718,4700,.009,.61), 'zoom':(985,2700,.059,.56), 'unzoom':(696,1970,.043,.54),
    }[name]
    t=clock(.182 if name in ('zoom','unzoom') else .123)
    y = clack(t,root,bright) + .48*clack(t,root*.83,bright*.91,gap)
    if name in ('zoom','unzoom'):
        y += .33*noise(t,350,4400)*puff(t,gap/2, gap*.35)
    return amp*unit(y)


def reward(name):
    t=clock({'hit':.20,'confirm':.29,'precision':.55}[name])
    y=np.zeros_like(t)
    notes={'hit':[(0,1840,.65)], 'confirm':[(0,720,1),(.048,1080,.73)],
           'precision':[(0,540,.65),(.067,1080,.76),(.114,1620,.42)]}[name]
    for at,f,gain in notes:
        y += gain*ring(t,f,[1,1.004,2.43,3.19,4.23],[1,.64,.52,.3,.19],.062,at)
        y += gain*.32*clack(t,f*.37,f*4,at)
    return .66*unit(np.tanh(room(y,.66,.22,.21)*.83))


# Short radio callouts. Values per articulation are three formant frequencies,
# source amplitude, high-frequency frication and the frication's centre.
# Consonant and vowel transitions are interpolated, with separate pitch contours.
PHONES = {
    '_': (420, 1400,2450, 0,0,2700),
    't': (370, 1850,2780, 0,.51,4820),
    'd': (360, 1750,2750,.21,.35,3520),
    'g': (320, 1670,2270,.19,.34,1950),
    'k': (280, 1650,2390, 0,.58,2440),
    's': (330, 1910,2800, 0,.70,5590),
    'th':(440, 1670,2740, 0,.33,2430),
    'f': (440, 1160,2450, 0,.32,3270),
    'v': (340, 1200,2450,.36,.22,2470),
    'n': (250, 1680,2470,.62,.02,1560),
    'r': (450, 1290,1630,.75,.02,1400),
    'ae':(720, 1730,2510,1,.03,1630),
    'ah':(738, 1140,2470,1,.03,1340),
    'e': (540, 1840,2530,1,.03,1900),
    'eh':(443, 2020,2660,.96,.02,2250),
    'i': (290, 2310,2960,.91,.02,2390),
    'ih':(397, 1900,2550,.91,.02,1910),
    'o': (515,  860,2430,1,.02,980),
    'u': (320,  787,2270,.96,.02,960),
    'a': (542, 1370,2430,.82,.02,1450),
    'h': (655, 1250,2370,.2,.65,1140),
}
# Hand-scored durations in milliseconds. The calls count the streak explicitly.
COUNTS = {
    2: ('t49 u245',      '_46 d44 ah134 u89 n92', [116,151,134,121,129,82]),
    3: ('th86 r72 i192', '_54 d41 ah120 u78 n88', [106,161,122,106,125,80]),
    4: ('f82 o146 r89',  '_67 d34 ah131 u94 n105',[147,143,108,105,130,78]),
    5: ('f112 ah158 ih80 v84','_37 d46 ah98 u79 n94',[122,140,105,103,124,89]),
    6: ('s82 ih157 _34 k31 s86','_51 d34 ah127 u80 n93',[117,166,117,108,135,86]),
    7: ('s84 e120 v64 a55 n82','_36 d41 ah105 u95 n115',[130,161,114,115,142,91]),
    8: ('e105 eh78 i90 _47 t54','_94 d46 ah155 u90 n107',[131,156,116,102,141,72]),
}


def speak(number):
    if number == 'pain':
        line = 'h48 ah82 a80 h91'
    elif number == 'throw':
        line = 'g48 r68 ih73 n72 eh140 ih60 d32 _56 ah155 u110 _31 t56'
    else:
        count, ending, pitches = COUNTS[number]
        line = count+' '+ending
    names, durations = [], []
    for mark in ('_33 '+line+' _50').split():
        name = mark.rstrip('0123456789')
        names.append(name)
        durations.append(int(mark[len(name):])*.001)
    edges = np.cumsum([0]+durations)
    mid = (edges[:-1]+edges[1:])*.5
    t = clock(edges[-1]+.21)
    # Hold the articulator in place for the centre of each phone, interpolate
    # quickly towards the next one. Maintain a continuous glottal phase.
    breaks = np.stack([mid-np.array(durations)*.23, mid+np.array(durations)*.23],1).flatten()
    def envelope(vals):
        return np.interp(t,breaks,np.repeat(vals,2))
    f1,f2,f3,voice,hiss,centre = [envelope(v) for v in zip(*(PHONES[n] for n in names))]
    if number==8:
        # Start with an open /ei/. Moving up from a neutral resting posture
        # before phonation would introduce an audible spurious consonant.
        f1[t<mid[1]],f2[t<mid[1]],f3[t<mid[1]] = PHONES[names[1]][:3]
        voice[t<mid[1]] = np.clip((t[t<mid[1]]-.032)/.011,0,1)
    nasal = envelope([float(n=='n') for n in names])
    if number == 'pain':
        f0 = np.interp(t,[0,.12,.28],[142,122,82])
    elif number == 'throw':
        f0 = np.interp(t,[0,.22,.34,.44,.55,.7],[132,155,178,140,165,111])
    else:
        m = edges[names.index('d')]
        f0 = np.interp(t,[0,m*.43,m-.07,m,m+.095,m+.31],pitches)
    f0 += 2.6*np.sin(TAU*5.4*t) + 1.05*noise(t,8,160)
    # Harmonic excitation with a slowly changing spectral envelope. Smooth
    # spectral tilt and breath keep the pitched part below the plosives.
    phase = TAU*np.cumsum(f0)/SR
    tone = np.zeros_like(t)
    energy = np.zeros_like(t)
    for n in range(1,49):
        f = n*f0
        g = (.18/n + .93/np.sqrt(1+((f-f1)/51)**4)
             + (1-nasal*.86)*.58/np.sqrt(1+((f-f2)/78)**4)
             + (1-nasal*.89)*.34/np.sqrt(1+((f-f3)/103)**4)
             + .11/np.sqrt(1+((f-3500)/141)**4))/(1+.00033*f)
        tone += np.sin(n*phase)*g
        energy += g*g
    tone /= np.sqrt(energy+.01)
    breath = noise(t,165,3200)*(.105+.068*np.sin(phase))
    s = (tone+breath)*voice
    high = np.clip((centre-1700)/4000,0,1)
    s += hiss*((1-high)*noise(t,1320,5480)+high*noise(t,3710,8740))
    s *= (1+.048*noise(t,5,28))*np.clip((edges[-1]-t)/.132,0,1)**.32
    # Add stop bursts. Maintain the consonant/noise onsets in the same voice.
    for name,at in zip(names, edges):
        if name in ('k','d','t','g'):
            s += .42*noise(t,890,6400)*decay(t,.006,at+.008)
    if number == 'pain':
        return .67*unit(band(s,94,3800))
    radio = band(np.tanh(.76*s),103,6500)
    radio += (.00 if number==8 else .024)*noise(t,1700,6500)*(puff(t,.021,.01)+puff(t,edges[-1]-.012,.01))
    if number!=8:
        radio += .046*ring(t,1298,[1,1.49],[1,.4],.019,.006)
    if number not in ('throw',8):
        # A short resonant tag grows brighter as the count rises.
        radio += .21*ring(t,115+8*number,[1,2.03,3.01],[1,.55,.31],.046,.001)
    add_at(radio, radio.copy(), .081, .051)
    return .79*unit(room(radio,.54,.16,.23))


def weather_hits():
    # Keep the twelve 160 ms cells in the order required by storm.impact.
    taps = []
    for steel in (True, False):
        for _ in range(6):
            t = clock(.16)
            f = rng.uniform(680,1810)
            y = noise(t,930,10830)*decay(t,.0025)
            if steel:
                y += ring(t,f,[1,1.83,3.12],[.69,.36,.26],.016)
            else:
                y += .57*noise(t,195,1740)*decay(t,.008)
                y = band(y,270,3590)
            y += .11*drops(t,4,.018)
            y[t>.148] = 0
            taps.append(rng.uniform(.086,.141)*unit(y))
    return np.concatenate(taps)


def weather():
    """Decorrelated rain on deck, with slower, shared wind motion."""
    t = clock(15.0)
    gust = 1+.17*np.sin(TAU*t*2/15)+.053*np.cos(TAU*t*7/15)
    base = .44*noise(t,90,460)+.24*noise(t,400,3300)
    stereo = []
    for _ in range(2):
        y = base + .21*noise(t,930,12000) + .42*noise(t,540,3200)
        # Dense distant patter; isolated bright drops are handled spatially.
        for at in rng.uniform(0,15,3400):
            u=clock(.048)
            f=rng.uniform(870,5110)
            drop=np.sin(TAU*f*(u+9*u**2))*decay(u,.0028)
            add_at(y,drop,at,rng.exponential(.45))
        stereo.append(y*gust)
    return np.stack(stereo,axis=1)*.062


def score():
    """'Sounding Line', 16 bars in D minor. All instruments are synthesized."""
    beat = .5625  # 36 seconds per loop
    total = beat*64
    y = np.zeros((round(total*SR),2))

    def place(x, when, amp=1, pan=0):
        # Circular addressing lets tails cross the loop boundary uninterrupted.
        start = int(round(when*beat*SR))%len(y)
        n = min(len(x),len(y)-start)
        gain = amp*np.sqrt(np.array([1-pan,1+pan])*.5)
        y[start:start+n] += x[:n,None]*gain
        if len(x)>n:
            y[:len(x)-n] += x[n:,None]*gain

    def hz(midi):
        return 440*2**((midi-69)/12)

    drum = clock(.75)
    kick = np.tanh((1.4*pitch_drop(drum,192,45,.023)*decay(drum,.124)+
                   .48*noise(drum,1380,7800)*decay(drum,.005))*1.32)
    snare = (noise(drum,920,7420)*decay(drum,.057,.004)+
             pitch_drop(drum,312,175,.012)*decay(drum,.054))
    tom = pitch_drop(drum,120,75,.031)*decay(drum,.115)+.28*noise(drum,112,1720)*decay(drum,.048)
    hat = noise(drum,6730,14520)*decay(drum,.025)
    melody = [[(0,74),(.75,69),(2.5,65),(3,67)], [(1,69),(1.75,72),(3.5,67)],
              [(0,65),(.75,62),(2.5,60)], [(.5,64),(2,61),(3.5,64)]]
    chords = [(38,53,57,64), (34,53,57,62), (41,53,60,64), (36,52,55,62),
              (38,53,57,65), (31,50,58,65), (34,53,60,65), (33,52,55,61),
              (38,53,57,64), (41,53,60,65), (34,53,57,62), (36,55,60,64),
              (31,50,58,65), (34,53,57,64), (33,52,57,62), (33,52,55,61)]
    for bar, (root,*voices) in enumerate(chords):
        b = 4*bar
        # Bowed pad with beating strings and different phase on either side.
        t = clock(4.85*beat)
        for n in voices:
            for pan in [-.68,.68]:
                f = hz(n)*(1+.002*pan)
                p = TAU*f*t+.12*np.sin(TAU*4.5*t)+rng.uniform(0,TAU)
                tone = sum(np.sin(p*h)*h**-1.65 for h in range(1,9))
                swell = np.interp(t/beat,[0,.72,3.4,4.84],[0,1,.79,0])
                place(tone*swell,b,.113,pan)
        # Pulsing bass, alternate scale degrees at phrase boundaries.
        for delay,interval,length in [(0,0,1.24),(1.5,12,.46),(2.5,0,.86),(3.5,7,.41)]:
            u = clock(beat*length)
            phase = TAU*hz(root+interval)*u
            core = np.sin(phase)+.35*np.sin(2*phase)+.18*np.sin(3*phase)
            core *= decay(u,.53,0,.017)*np.minimum(1,(u[-1]-u)/.047)
            place(core,b+delay,.72 if delay==0 else .59)
        if bar != 7:
            for off in ([0,1.5,2.5] if 4<=bar<14 else [0,2.5]):
                place(kick,b+off,.92 if off==0 else .73)
            place(snare,b+2,.24,.08)
        for j in range(8):
            if bar<4 and j%2==0:
                continue
            place(hat,b+.5*j+rng.uniform(-.008,.008),rng.uniform(.044,.092),.43*(-1)**j)
        if bar%4==3:
            for j in range(4):
                place(tom,b+3+j*.25,.21+.055*j,-.62+.32*j)
        # Glass and struck-metal motif, second voice in the answering phrase.
        if bar not in (6,7):
            for off, note in melody[bar%4]:
                if bar<4 and off>.8:
                    continue
                u = clock(1.76)
                sh = ring(u,hz(note),[1,2.006,3.007,4.32,6.9],[1,.51,.21,.18,.09],.35,0,.003)
                side = -.29 if off%1 else .28
                place(sh,b+off,.29,side)
                place(sh,b+off+.75,.096,-side)
                if bar in (9,10,13):
                    place(sh[::2],b+off+.5,.071,.41)
        if bar in (3,7,11,15):
            u=clock(2*beat)
            rise = noise(u,1660,7100)*np.sin(PI*(u/u[-1])**3)
            place(rise,b+2,.063,-.22)
    # Stereo late field using circular convolution, preserving metrical length.
    for ch in range(2):
        t = clock(1.63)
        ir = noise(t,215,4280)*decay(t,.35,.019,.024)
        ir /= np.linalg.norm(ir)
        tail = signal.fftconvolve(y[:,ch],ir)
        y[:,ch] += .23*tail[:len(y)]
        y[:len(ir)-1,ch] += .23*tail[len(y):]
    return .77*np.tanh(.82*y)


def render(name, factory, *args, loop=False):
    global rng
    rng = np.random.default_rng(int.from_bytes(sha256(name.encode()).digest()[:8], 'little'))
    y = factory(*args)
    if not loop:
        y = band(y,27,18800)
        y *= np.clip((len(y)-1-np.arange(len(y)))/(.008*SR),0,1)
        y[:6] *= np.linspace(0,1,6)
    assert np.isfinite(y).all() and rms(y)>1e-4, name
    if np.max(np.abs(y))>.92:
        y = .92*unit(y)
    data = np.round(y*32767).astype('<i2')
    path = BANK / (name + ('.mp3' if loop else '.wav'))
    path.parent.mkdir(parents=True,exist_ok=True)
    if loop:
        import subprocess
        subprocess.run([FFMPEG,'-hide_banner','-v','error','-y','-f','s16le',
                        '-ar',str(SR),'-ac','2','-i','pipe:0','-c:a','libmp3lame',
                        '-b:a','192k','-map_metadata','-1','-fflags','+bitexact',
                        str(path)],input=data.tobytes(),check=True)
    else:
        wavfile.write(path,SR,data)
    manifest[path.relative_to(BANK).as_posix()] = {
        'recipe': factory.__name__, 'parameters': list(args), 'duration':len(data)/SR,
        'channels':1 if data.ndim==1 else 2, 'bytes':path.stat().st_size,
        'sha256':sha256(path.read_bytes()).hexdigest(),
    }


def build():
    for model in MECH:
        for i in range(1,4):
            render(f'arms/{model}_shot_{i}',report,model)
        for action_name in ['release','seat','rack']+(['open','close'] if model=='side' else []):
            render(f'arms/{model}_{action_name}',action,model,action_name)
    for kind in ('frag','flash','smoke','pin'):
        render(f'arms/{kind}',detonator,kind)
    for kind in ('cut','thrust','heavy','draw'):
        render(f'arms/axe_{kind}',blade_motion,kind)
    for kind in ('click','switch','open','close','dry','zoom','unzoom'):
        render(f'interface/{kind}',switch,kind)
    for kind in ('hit','confirm','precision'):
        render(f'interface/{kind}',reward,kind)
    for kind in ('stone','steel','wood','wet'):
        for i in range(1,7 if kind=='stone' else 4):
            render(f'steps/{kind}_{i}',step,kind)
    for kind,count in [('wall',6),('flesh',3),('slice',3),('ricochet',3),('brass',5),('body',2),('blade',2)]:
        for i in range(1,count+1):
            render(f'impacts/{kind}_{i}',impact,kind)
    for i in range(1,4):
        render(f'impacts/wake_{i}',flyby,True)
        render(f'impacts/snap_{i}',flyby,False)
    for cue in [*COUNTS,'pain','throw']:
        render(f'radio/{cue}',speak,cue)
    render('weather/taps',weather_hits)
    render('weather/deck',weather,loop=True)
    render('interface/sounding_line',score,loop=True)
    (BANK/'manifest.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
    print(f'{len(manifest)} files, {sum(m["bytes"] for m in manifest.values()):,} bytes')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg',default='ffmpeg',help='FFmpeg executable with libmp3lame')
    parser.add_argument('--out', type=Path, default=BANK, help='output directory for an isolated rebuild')
    args = parser.parse_args()
    FFMPEG = args.ffmpeg
    BANK = args.out
    build()
