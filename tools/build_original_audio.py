#!/usr/bin/env python3
"""Build the dry bank for mix_field_audio.py. See audio/original/README.md for recording credits.

    python3 tools/build_original_audio.py --recordings /path/to/licensed-clips --out ../audio-dry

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
    if kind == 'flash':
        t = clock(.75)
        y = noise(t,570,13500)*decay(t,.014) + 1.25*noise(t,87,2150)*decay(t,.041)
        y += .047*ring(t,2731,[1,1.6],[1,.3],.10,.013)
        return .78*np.tanh(room(y,1.02,.28,.43))
    # Keep the recorded transient and the outdoor returns. Add a short
    # low-frequency pressure pulse, then sparse grit above the falling tail.
    blast = recording('explosion_2.mp3', 36, 15500)
    t = clock(2.12)
    y = np.zeros_like(t)
    add_at(y, unit(blast), 0, 1.15)
    y += .41*pitch_drop(t,123,43,.034)*decay(t,.15,.009,.006)
    y += .08*noise(t,52,260)*decay(t,.26,.028,.015)
    for _ in range(14):
        y += .024*noise(t,1100,7800)*decay(t,.009,rng.uniform(.17,.90))
    return .90*np.tanh(room(y,2.1,.15,1.05)*1.45)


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
    if surface != 'stone':
        raise ValueError(surface)
    firmness, f, top, roughness = .72, 173, 6380, .42
    weight = rng.uniform(.86,1.14)
    toe = rng.uniform(.075,.114)
    y = np.zeros_like(t)
    for at, amp in [(.004,1), (toe,rng.uniform(.38,.69))]:
        y += amp*noise(t,65,f*1.69)*decay(t,.027,at,.0048)
        y += amp*.65*noise(t,125,f*3.1)*decay(t,.024,at,.0023)
        y += amp*.28*pitch_drop(t,f*weight,67*weight,.008,at)*decay(t,.025,at)
        y += amp*roughness*noise(t,720,top)*decay(t,.013,at,.0028)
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


# Original filenames and track numbers identify the source takes on itch.io.
CALLS = {2:'03. Double Kill', 3:'04. Triple Kill', 4:'05. Dominating',
         5:'02. Rampage', 6:'06. Unstoppable', 7:'26. Eradication', 8:'24. Annihilation'}


def recording(filename, lo, hi):
    import subprocess
    raw = subprocess.check_output([FFMPEG, '-v','error','-i',str(RECORDINGS/filename),
                                   '-ar',str(SR),'-ac','1','-f','f32le','-'])
    return band(np.frombuffer(raw, '<f4').astype(float), lo, hi)


def spoken(filename, kind):
    # Match level across performances without speeding up the delivery.
    lo, hi = {'announcer':(86,13500),'throw':(135,10000),'pain':(100,8350)}[kind]
    x = recording(filename, lo, hi)
    frame = SR//100
    env = np.sqrt(np.mean(x[:len(x)//frame*frame].reshape(-1,frame)**2, axis=1))
    active = np.flatnonzero(env > env.max()*.027)
    x = x[max(0,active[0]-2)*frame:(active[-1]+7)*frame].copy()
    if kind=='announcer':
        # Leave space for the kill confirmation; tame the recorded reverb.
        x += .25*band(x,1400,4300)
        x *= np.clip(np.arange(len(x))[::-1]/(.16*SR),0,1)
    level = np.percentile(env[env > env.max()*.1], 75)
    target = {'announcer':.22, 'throw':.33, 'pain':.29}[kind]
    x = .83*np.tanh(x*target/level)
    x[:96] *= np.linspace(0,1,96)
    return x


def combat(kind):
    if kind=='throw':
        t=clock(.30)
        sleeve = noise(t,190,1580)*puff(t,.064,.033)
        air = noise(t,800,5100)*puff(t,.102,.046)
        return .78*unit(.32*sleeve+.16*air+.80*clack(t,1250,4720,.014)
                        +.30*ring(t,2150,[1,1.83,2.51],[1,.43,.16],.042,.028))
    if kind=='bounce':
        t=clock(.27)
        shell = ring(t,rng.uniform(670,825),[1,1.78,3.18,4.42],[1,.69,.49,.21],.034)
        contact = .72*noise(t,140,1750)*decay(t,.014)
        rattle = clack(t,1630,4800,rng.uniform(.019,.038),.42)
        return .87*unit(room(shell+contact+rattle,.78,.14,.18))
    if kind=='strike':
        t=clock(.21)
        thump = pitch_drop(t,rng.uniform(170,225),66,.017)*decay(t,.050)
        punch = noise(t,110,720)*decay(t,.031)
        fabric = noise(t,1050,6200)*decay(t,.019,.002)+.37*noise(t,350,2400)*puff(t,.049,.021)
        return .86*np.tanh(1.34*thump+.65*punch+.38*fabric)
    if kind=='marker':
        t=clock(.105)
        return .62*unit(.40*noise(t,1400,7200)*decay(t,.008)
                        +ring(t,1310,[1,1.61,2.32],[1,.58,.29],.014)
                        +.32*clack(t,625,2800,.012))
    raise ValueError(kind)


def coil_discharge():
    # The corona emerges just behind the dry rifle transient. The uneven
    # sputter ends before the next shot, without a continuous oscillator.
    t = clock(.144)
    air = noise(t,2850,11500)
    v = t*98 + .45*np.sin(185*t) + .17*np.sin(411*t)
    flicker = np.maximum(0,np.sin(TAU*v))**4
    arc = noise(t,930,5150)*(.26+.88*flicker)
    arc += .47*np.sin(TAU*(640*t+29*(1-np.exp(-36*t)))+.42*air)
    y = .48*arc*decay(t,.058,.008,.003)
    for start in (.002,.018,.033,.057,.069,.094):
        y += .36*air*decay(t,.004,start,.0001)
    return .87*np.tanh(y*1.36)*np.clip((t[-1]-t)/.033,0,1)


def thunderclap():
    # Infinita08, Lightning Thunder Crack (CC0). Keep both stereo channels
    # of the field recording. Centre the initial corona for mono playback.
    import subprocess
    source = RECORDINGS/'thunder.mp3'
    if sha256(source.read_bytes()).hexdigest() != '5770b84504726a386b7fa2cbe55ca335a1da677e2b80fc0fc4786b3cf213c2e2':
        raise ValueError('Expected the CC0 HQ preview listed in audio/original/README.md')
    raw = subprocess.check_output([FFMPEG,'-v','error','-i',str(source),'-ar',str(SR),'-ac','2','-f','f32le','-'])
    t = clock(2.48)
    x = np.frombuffer(raw,'<f4').reshape(-1,2).astype(float)
    start = round(7.292*SR)
    x = band(x[start:start+len(t)],34,15500)
    y = 3.25*x + 1.65*band(x,48,205) + 1.15*band(x,1750,8500)
    # Leader, contact and a weaker restrike. Leave the middle of the
    # spectrum quiet during the voice callout and fade the rolling thunder.
    snap = np.zeros_like(t)
    for at,gain,tail in [(.006,.075,.009),(.026,.089,.007),(.064,.27,.028),(.079,.12,.014),(.217,.136,.026)]:
        snap += gain*noise(t,2100,13200)*decay(t,tail,at,.00035)
    u = np.maximum(0,t-.064)
    punch = np.sin(TAU*(47*u+3.9*(1-np.exp(-u*26))))*decay(t,.118,.064,.003)
    y += (snap + .42*punch)[:,None]
    y += .58*band(np.roll(x,round(SR*.154),axis=0),47,560)*decay(t,.61,.215,.024)[:,None]
    y *= (1-.49*np.clip((t-.39)/.55,0,1))[:,None]
    return .925*np.tanh(y)*np.clip((t[-1]-t)/.64,0,1)[:,None]


def combat_bank():
    render('impacts/zeus',thunderclap)
    render('arms/zeus_arc',coil_discharge)
    render('arms/frag',detonator,'frag')
    render('arms/release',combat,'throw')
    for i in range(1,4):
        render(f'impacts/bounce_{i}',combat,'bounce')
        render(f'impacts/strike_{i}',combat,'strike')
    render('interface/marker',combat,'marker')
    for n, name in CALLS.items():
        render(f'radio/{n}',spoken,name+'.wav','announcer')
    render('radio/throw',spoken,'throw.ogg','throw')
    for key, take in [('pain',5), ('pain_2',6), ('pain_3',4)]:
        render('radio/'+key,spoken,f'pain_{take}.mp3','pain')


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
        fade = np.clip((len(y)-1-np.arange(len(y)))/(.008*SR),0,1)
        fade[:6] *= np.linspace(0,1,6)
        y *= fade[:,None] if y.ndim == 2 else fade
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
        if model == 'ak':
            continue
        if model == 'heavy':
            for i in range(1,4):
                render(f'arms/{model}_shot_{i}',report,model)
        for action_name in ['release','seat','rack']+(['open','close'] if model=='side' else []):
            render(f'arms/{model}_{action_name}',action,model,action_name)
    for kind in ('flash','smoke','pin'):
        render(f'arms/{kind}',detonator,kind)
    for kind in ('cut','thrust','heavy','draw'):
        render(f'arms/axe_{kind}',blade_motion,kind)
    for kind in ('click','switch','open','close','zoom','unzoom'):
        render(f'interface/{kind}',switch,kind)
    for kind in ('hit','confirm','precision'):
        render(f'interface/{kind}',reward,kind)
    for i in range(1,7):
        render(f'steps/stone_{i}',step,'stone')
    for kind,count in [('wall',6),('flesh',3),('slice',3),('ricochet',3),('brass',5),('body',2),('blade',2)]:
        for i in range(1,count+1):
            render(f'impacts/{kind}_{i}',impact,kind)
    for i in range(1,4):
        render(f'impacts/snap_{i}',flyby,False)
    # The user-supplied track is already mastered. Keep its gapless MP3 frames intact.
    music = 'interface/heist_menu.mp3'
    source = ROOT / 'audio' / 'original'
    info = json.loads((source/'manifest.json').read_text())[music]
    track = (source/music).read_bytes()
    if sha256(track).hexdigest() != info['sha256']:
        raise ValueError('Unexpected lobby track')
    if BANK.resolve() != source:
        (BANK/music).write_bytes(track)
    manifest[music] = info


def save_manifest():
    (BANK/'manifest.json').write_text(json.dumps(manifest,indent=2,sort_keys=True)+'\n')
    print(f'{len(manifest)} files, {sum(m["bytes"] for m in manifest.values()):,} bytes')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg',default='ffmpeg',help='FFmpeg executable with libmp3lame')
    parser.add_argument('--out', type=Path, default=BANK, help='output directory for an isolated rebuild')
    parser.add_argument('--recordings',type=Path,required=True)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--combat-only',action='store_true',help='update a previously built bank')
    mode.add_argument('--field-only',action='store_true',help='update only the six supplied MP3 takes')
    args = parser.parse_args()
    RECORDINGS = args.recordings
    FFMPEG = args.ffmpeg
    BANK = args.out
    existing = BANK/'manifest.json'
    if existing.is_file() and any(entry.get('recipe') == 'field_mix'
                                  for entry in json.loads(existing.read_text()).values()):
        parser.error('This is the mixed bank. Rebuild the base separately with --out ../audio-dry')
    if args.combat_only or args.field_only:
        manifest.update(json.loads((BANK/'manifest.json').read_text()))
    else:
        build()
    if not args.combat_only:
        from build_field_takes import extract
        extract(RECORDINGS, FFMPEG, BANK, manifest)
    if not args.field_only:
        combat_bank()
    save_manifest()
