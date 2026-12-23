#!/usr/bin/env python3
"""Offline second pass for the public bank. Input is the dry bank, never a previous mix.
The download switch only stages source bytes. Nothing is fetched by the game at runtime.
"""
import argparse
import json
import shutil
import subprocess
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit

import numpy as np
from scipy.io import wavfile
from scipy import signal

RATE = 48000
takes = json.loads(Path(__file__).with_name('field_recordings.json').read_text())['takes']
recordings = {}
sources = set()
dry_inputs = {}
ms = lambda t: round(t * RATE / 1000)


def decode(folder, ffmpeg, download):
    verified = set()
    for key, info in takes.items():
        url = info['download']
        path = folder / (info.get('archive') or Path(urlsplit(url).path).name)
        if not path.exists() and (folder / (key + path.suffix)).exists():
            path = folder / (key + path.suffix)
        if path not in verified:
            if download and not path.exists():
                folder.mkdir(exist_ok=True, parents=True)
                subprocess.run(['curl','-L','--fail','--max-time','60','--max-filesize','62000000',url,'-o',str(path)],check=True)
            if sha256(path.read_bytes()).hexdigest() != info['sha256']:
                raise ValueError('Unexpected source file: '+str(path))
            verified.add(path)
        # Extract only the named member to stdout. Never unpack untrusted paths.
        data = subprocess.check_output(['bsdtar','-xOf',str(path),info['member']]) if 'member' in info else path.read_bytes()
        pcm = subprocess.check_output([ffmpeg,'-v','error','-nostdin','-i','pipe:0','-ac','1','-ar',str(RATE),
                                       '-f','f32le','-'],input=data)
        recordings[key] = np.frombuffer(pcm,'<f4').astype(np.float64)


def old(name):
    file = name + '.wav'
    info = dry_bank[file]
    path = base/file
    if sha256(path.read_bytes()).hexdigest() != info['sha256']:
        raise ValueError(file+' does not match the dry manifest')
    dry_inputs[file] = info['sha256']
    rate, raw = wavfile.read(str(path))
    assert rate == RATE and raw.ndim == 1
    return raw.astype(np.float64)/32768.


def cut(key,start=0,end=None):
    sources.add(key)
    return recordings[key][ms(start):None if end is None else ms(end)].copy()


def band(x,low=54,high=16000):
    return signal.sosfilt(signal.butter(2,[low,high],fs=RATE,btype='bandpass',output='sos'),x)


def normal(x):
    return x / max(1e-9,np.max(abs(x)))


def fade(x,attack=1,release=28):
    x=x.copy()
    for n,side in [(ms(attack),x),(ms(release),x[::-1])]:
        n=min(n,len(side))
        if n: side[:n] *= np.sin(np.linspace(0,np.pi/2,n))**2
    return x


def rate(x,pitch):
    if pitch==1:return x
    return signal.resample(x,round(len(x)/pitch))


def place(dst,x,at,gain,pitch=1,soft=0):
    x=rate(x,pitch)
    i=ms(at)
    if i<0:x=x[-i:];i=0
    size=min(len(dst)-i,len(x))
    if size>0:
        dst[i:i+size]+=normal(fade(x[:size],soft,min(28,size/144)))*gain


def silence(t):
    return np.zeros(ms(t))


def peak_ms(x):
    # Match the three millisecond contact window used by test_field_audio_timing.
    power=np.cumsum(np.r_[0,x*x])
    n=ms(3)
    return (np.argmax(power[n:]-power[:-n])+n/2)*1000/RATE


def write(name,x,level=0.86,tail=25,stop=None,contact=None):
    x=fade(band(x,32,18800),0,tail)
    x=normal(np.tanh(normal(x)*1.32))*level
    if stop is not None:
        shift=ms(stop-peak_ms(x))
        if abs(shift)>ms(10):raise ValueError((name,peak_ms(x),stop))
        x=np.roll(x,shift)
        if shift<0:x[shift:]=0
        else:x[:shift]=0
    if contact is not None and np.max(abs(x[:9]))<.015:
        # Preserve the initial catch as well as the louder, later travel stop.
        onset=normal(fade(contact[:ms(2)],0,1.6))
        x[:len(onset)]+=.11*onset
    assert np.isfinite(x).all()
    rel=name+'.wav'
    dst=out/rel
    dst.parent.mkdir(parents=True,exist_ok=True)
    wavfile.write(str(dst),RATE,np.round(x*32767).astype('<i2'))
    info={'recipe':'field_mix','channels':1,'duration':len(x)/RATE,'bytes':dst.stat().st_size,
          'sha256':sha256(dst.read_bytes()).hexdigest(),'takes':sorted(sources),'dry':dry_inputs.copy()}
    # Retain file hashes and original cut lists for owner-provided material.
    if dry_bank.get(rel,{}).get('recipe')=='field_take':
        info['original_take']=dry_bank[rel]
    bank[rel]=info
    sources.clear()
    dry_inputs.clear()


# Primary M82A1 takes, plus three distinct onset offsets (ms) into
# qubodup's mixed rifle reel. Do not layer the synthesized dry bank.
BARRETT_TAKES = [('855592',1005.6),('855594',5853.7),('855596',10592.0)]


def barrett_reports():
    length=ms(1750)
    t=np.arange(length)/RATE

    def match(x,level,window=115):
        # Match the attack, independent of the duration of the outdoor tail.
        return x*(level/np.sqrt(np.mean(x[:ms(window)]**2)))

    for i,(key,edge_at) in enumerate(BARRETT_TAKES,1):
        raw=cut(key)
        onset=np.flatnonzero(abs(raw)>.07)[0]
        shot=raw[max(0,onset-ms(.7)):][:length]
        assert len(shot)==length
        # Keep the original crack and outdoor reflections. Pull down the
        # metallic platform slap before the bolt plays on its own timeline.
        direct=match(band(shot,80,15700),.156)
        direct*=.36+.64*np.exp(-np.maximum(t-.049,0)/.062)
        edge=band(cut('182435',edge_at,edge_at+1060),388,15900)
        edge=match(edge,.245,25)
        edge=fade(edge,.26,205)*(.21+.79*np.exp(-t[:len(edge)]/.074))
        # Recover impact below the range mic's rolloff with a slowed copy
        # of the same shot's body. Leave both full-band recordings at 1x.
        chest=match(band(shot,101,337),.151)
        chest*=np.exp(-np.maximum(t-.091,0)/.183)
        low=signal.resample_poly(band(shot,98,192),2,1)
        low=band(low,36,102)[ms(53):ms(53)+length]
        low=match(low,.218)*np.exp(-np.maximum(t-.086,0)/.185)
        low=fade(low,4,0)
        # Suppress the short platform knock without ducking the rumble.
        knock=np.exp(-((t-.192)/.104)**2)
        x=direct*(1-.89*knock)+chest*(1-.42*knock)+low
        x[:len(edge)]+=edge
        # Roll off the platform chain and loose clicks late in the return.
        cutoff=np.clip((t-.38)/.23,0,1)
        cutoff=cutoff**2*(3-2*cutoff)
        x+=cutoff*(signal.sosfilt(signal.butter(2,1300,fs=RATE,output='sos'),x)-x)
        x=fade(x,.22,0)
        x=np.tanh(x*1.23)
        write('arms/heavy_shot_'+str(i),x,.884,240)


def reports():
    # Different close microphones feed a common body for each family.
    # Keep the stretch of reflected gunfire out of the automatic burst.
    groups={
        'm4':(['shotAr_0','shotAr_1','shotAr_4'],128,770,.95),
        'ak':(['shotAk_0','shotAk_2','shotAk_1'],103,704,.92),
        'side':(['shotMagnum_0']*5,139,735,.94),
    }
    for family,(shots,body,length,level) in groups.items():
        for i,mic in enumerate(shots):
            name=f'arms/{family}_shot_{i+1}'
            x=silence(length)
            own=old(name)
            report=cut(mic)
            # Direct pressure rises first. Trim low-frequency wind only.
            close=band(report,40,17100)
            start=np.flatnonzero(abs(close)>.078*abs(close).max())[0]
            close=close[max(0,start-ms(1)):]
            place(x,band(own,52),0,.86)
            place(x,close,.8,.74)
            place(x,band(close,body*.53,body*1.84),2,.37)
            if family=='m4':
                place(x,band(cut('shotAr_'+str(2+i%2),0,105),1250,14100),.5,.29)
            # A short, quiet mechanical return is audible through the muzzle blast.
            key,part={'m4':('bolt_1',381),'ak':('bolt_2',343),'side':('bolt_0',199)}[family]
            place(x,band(cut(key,part-12,part+58),750,13500),48+i*2,.084 if family!='side' else .126)
            t=np.arange(len(x))/RATE
            x*=.42+.58*np.exp(-np.maximum(0,t-.089)/.245)
            # Match the blast, not the duration of the reverb tail. Only
            # attenuate loud takes, always respecting the peak ceiling.
            direct=normal(np.tanh(normal(band(x,32,18800))*1.32))[:ms(160)]
            target={'m4':.229,'ak':.227,'side':.221}[family]
            gain=min(level,target/np.sqrt(np.mean(direct**2)))
            write(name,x,gain,88)


# The release and insertion sound have different mechanical stops. Place the
# two stops of the slide independently, never resample the action clock.
def mechanisms():
    for family,back,close,seat in [('m4',74,151,68),('side',57,102,60),('ak',89,181,82),('heavy',125,243,110)]:
        for action in ['release','seat','rack']+(['open','close'] if family=='side' else []):
            for take in range(2):
                name='arms/'+family+'_'+action
                key=name+('_b' if take else '')
                base_layer=old(name)
                x=silence(max(len(base_layer)*1000/RATE,{'release':426,'seat':334,'rack':384}.get(action,218)))
                place(x,base_layer,0,.63 if family=='ak' else .32)
                place(x,band(cut('778518',43+38*take,296),230,7100),3,.091,1+.08*take,8)
                stop=None
                if action=='release':
                    src='magOut_1' if family=='side' else 'magOut_0'
                    place(x,cut(src),0,.77,.93+.088*take)
                    place(x,cut('assault' if family!='side' else 'gun',109 if family=='side' else 222,256 if family=='side' else 349),
                          4,.42,.86 if family=='heavy' else 1,1)
                elif action=='seat':
                    src={'m4':3,'ak':1,'side':2,'heavy':0}[family]
                    mag=band(cut('magIn_'+str(src)),96)
                    place(x,mag,seat-peak_ms(mag),1.03)
                    click=band(cut('magIn_'+str((src+take+1)%4)),250,11400)
                    place(x,click,seat-peak_ms(click)+.4,.38)
                    place(x,band(mag,76,551),seat-peak_ms(mag)+3,.22)
                    stop=seat
                else:
                    # (pull, release) in ms in the edited recording.
                    source,a,b={'m4':('bolt_1',127,381),'ak':('bolt_2',71,343),
                                'side':('bolt_0',29,199),'heavy':('boltHeavy_0',239,483)}[family]
                    if action!='close':
                        pull=band(cut(source,max(a-85,0),a+37),120)
                        place(x,pull,back-peak_ms(pull),.94 if action=='open' else .72)
                        if action=='open':stop=back
                    if action!='open':
                        snap=band(cut(source,b-(7 if action=='close' else 27),b+126),108)
                        stop=2 if action=='close' else close
                        place(x,snap,stop-peak_ms(snap),1.32)
                        place(x,band(cut('assault',1271,1380),480,13200),stop-11,.31 if take else .16)
                # Give the catch a trailing hand movement. Print this under
                # the action so cancellation and animation timing stay atomic.
                if action=='release':
                    t=4680 if take else 2070
                    place(x,band(cut('555307',t-128,t+232),130,8650),49,.27,1.04,32)
                    place(x,band(cut('magOut_1',24,173),180,4200),148,.17,.76+.05*take,16)
                elif action=='seat':
                    place(x,band(cut('778518',10,225),240,6700),seat+15,.185,1.04-.12*take,9)
                if take:
                    place(x,band(cut('788342',13117,13349),380,10000),9,.106,1.2,6)
                    place(x,band(cut('magOut_0',38,89),560,12000),18,.15,.91,1)
                write(key,x,.78 if action=='release' else .83,26,stop,base_layer)


def steps():
    # Six real heel / toe pairs, with foot mass, clothing and the grit
    # layer printed into the same short buffer. No extra live voices.
    cloth=[1360,2520,4760,9150,10330,11520]
    for surface,count in [('stone',6),('wood',4),('metal',4),('grit',4),('water',4)]:
        for i in range(count):
            x=silence(407 if surface=='water' else 335)
            boot=cut('stepHard_'+str(i))
            sleeve=cloth[i]
            place(x,band(boot,95,11700),11,.68 if surface=='stone' else .36)
            place(x,band(boot,72,215),17,.31)
            place(x,band(cut('788342',sleeve-107,sleeve+146),230,9600),2,.128,.93+.027*i,16)
            if surface=='stone':
                place(x,band(cut('stone01'),200,11600),9,.23,1.08-i*.021,4)
                place(x,band(cut('gravel',37+9*i,162+i*12),1020,12700),58,.114,1.07,5)
            elif surface=='grit':
                place(x,band(cut('gravel',i*76,i*76+307),140),11,.64,1,10)
                place(x,cut(['leaves01','leaves02'][i%2]),64,.23,.91+.04*i,8)
                place(x,cut('mud02'),20,.24,1+.037*i,5)
            elif surface=='wood':
                place(x,band(cut('wood0'+str(i%3+1)),64,10400),8,.79,.945+.039*i,1)
                place(x,band(cut('qubodupImpactWood',0,183),75,524),15,.21,1-.032*i)
            elif surface=='metal':
                place(x,cut('stepMetal_'+str(i%2*2)),2,.61,.928+.032*i,2)
                place(x,band(cut('qubodupImpactMetal'),550,6400),21,.24,.874+.061*i)
            else:
                t=[980,1500,3650,5380][i]
                place(x,band(cut('861369',t-81,t+326),230,15600),3,.84,1,13)
            write(f'steps/{surface}_{i+1}',x,.58 if surface=='water' else .64,49)

    for i,t in enumerate([2130,4820,13370]):
        for action in ['lift','sling']:
            vault=action=='lift'
            x=silence(358 if vault else 222)
            place(x,band(cut('555307',t-102,t+244),125,12400),0,.7,1.06 if vault else 1.43,14)
            place(x,band(cut('778518',23,404),390,9900),7,.46,.98+.09*i,5)
            place(x,band(cut('magOut_1',32,153),310,9890),53+i*7,.22,.97+.05*i,4)
            write(f'steps/{action}_{i+1}',x,.56,65 if vault else 36)


def impacts():
    stone='qubodupImpactStone'
    metal='qubodupImpactMetal'
    timber='qubodupImpactWood'
    for surface,count,src in [('wall',6,stone),('wood',3,timber),('metal',3,metal)]:
        for i in range(count):
            x=silence(365 if surface=='metal' else 291)
            place(x,band(cut(src),130,13900),0,.82,1.24-.081*i)
            place(x,band(old('impacts/wall_'+str(i+1)),730,12500),2,.53,1.16)
            if surface=='metal':
                place(x,band(cut('casing_1'),1600),38+11*i,.24,.78)
                place(x,band(cut(metal),130,1600),1,.29,.81)
            else:
                place(x,band(cut('gravel',i*34,i*34+263),1304,15800),17,.29,1+.041*i,2)
                if surface=='wood':place(x,cut('leaves0'+str(i%2+1),0,138),11,.31,1.1)
            write(f'impacts/{surface}_{i+1}',x,.76,64)
    for i in range(1,6):
        x=silence(376)
        place(x,old('impacts/brass_'+str(i)),0,.21)
        for j,(t,v) in enumerate([(0,.88),(81+9*i,.48),(165+14*i,.27)]):
            place(x,band(cut('casing_1'),560),t,v,1.04-.045*i+.047*j)
        write('impacts/brass_'+str(i),x,.6)
    for i in [1,2,3]:
        x=silence(243)
        place(x,band(cut('qubodupImpactMeat0'+str(1+i%2),3,196),115,8500),0,.72,1.17-i*.049)
        place(x,old('impacts/flesh_'+str(i)),2,.52)
        place(x,band(cut('hitFlesh_2',9,141),320,11000),1,.27,.916+.039*i)
        write('impacts/flesh_'+str(i),x,.69)
    for i in [1,2]:
        x=silence(824)
        place(x,band(cut('bodyfall',213,1042),66,11500),0,.78,.83+.11*i,14)
        place(x,band(old('impacts/body_'+str(i)),70,310),9,.33)
        place(x,band(cut('magOut_0'),450),280-35*i,.19,.78)
        write('impacts/body_'+str(i),x,.75,115)


def equipment():
    # Preserve the attack timing and distinct swing speed of each authored
    # action. A separate contact plays only when the game confirms a hit.
    for i,(kind,t,pitch) in enumerate([('cut',4760,1.21),('heavy',10290,.88),
                                      ('thrust',2520,1.39),('draw',1360,1.15)]):
        name='arms/axe_'+kind
        x=silence(420)
        place(x,old(name),0,.68 if kind!='draw' else .38)
        place(x,band(cut('555307',t-96,t+320),135,11900),0,.47,pitch,12)
        if kind=='draw':
            place(x,band(cut('magOut_1'),330,12000),0,.64,.85)
            place(x,band(cut('qubodupImpactMetal'),640,9400),82,.26,.7)
        else:
            place(x,band(cut('778518',42,280),100,7100),45,.17,pitch,26)
        write(name,x,.65 if kind=='heavy' else .71,58)
    for i in [1,2]:
        name=f'impacts/blade_{i}'
        x=silence(258)
        place(x,old(name),0,.42)
        place(x,band(cut('qubodupImpactStone'),91,12300),0,.9,.87+.091*i)
        place(x,band(cut('qubodupImpactMetal'),780,13400),3,.52,.8+.074*i)
        write(name,x,.81,34)
    for i,t in enumerate([2070,4760,11520],1):
        for kind in ['strike','slice','bounce']:
            name=f'impacts/{kind}_{i}'
            dry=old(name)
            x=np.zeros_like(dry)
            place(x,dry,0,.51)
            if kind=='bounce':
                place(x,band(cut('qubodupImpactMetal'),79,8200),0,.64,.58+.076*i)
                place(x,band(cut('qubodupImpactStone'),90,2300),1,.6,.89-.066*i)
                place(x,band(cut('casing_1',0,85),1100,8700),15+i*6,.18,.81)
            else:
                place(x,band(cut('555307',t-62,t+180),150,13500),1,.36,1.48,6)
                place(x,band(cut('qubodupImpactMeat0'+str(1+i%2)),71,9100),0,.73,.74+.067*i)
                if kind=='strike':
                    place(x,band(cut('hitFlesh_2'),190),0,.61,.82+.09*i)
                else:
                    place(x,band(cut('qubodupImpactWood'),125,3400),5,.47,.68+.07*i)
            write(name,x,.82,37)
    x=silence(350)
    place(x,old('arms/pin'),0,.61)
    place(x,band(cut('magOut_0',3,137),430,9800),5,.66,1.32)
    place(x,band(cut('casing_1',14,207),1350,12900),82,.45,1.11)
    write('arms/pin',x,.74,51)
    x=silence(300)
    place(x,old('arms/release'),0,.29)
    place(x,band(cut('555307',2028,2432),106,8700),0,.72,1.18,18)
    place(x,band(cut('magIn_2',77,155),820,11700),17,.18,1.21)
    write('arms/release',x,.65,55)



def feedback():
    # Keep the center short and intelligible. An actual metal tick and
    # fabric impact carry the onset, with a subdued tonal cue behind.
    for kind in ['marker','hit','confirm','precision']:
        for i in range(2 if kind in ['marker','confirm'] else 1):
            head=kind in ('hit','precision')
            kill=kind in ('confirm','precision')
            x=silence(438 if kill else 147)
            place(x,band(cut('hitFlesh_2',14,182),150,7400),0,.61 if kill else .35,1.19-i*.08)
            place(x,band(cut('qubodupImpactMetal',9,205),1440,12500),2 if head else 7,.68 if head else .36,1.53-i*.1)
            place(x,band(cut('magIn_2',41,162),500,14700),1,.62,1.24-.081*i)
            if kill:
                place(x,band(cut('qubodupImpactWood'),79,460),8,.36,.83)
                place(x,band(cut('bolt_0',185,264),870),46+i*4,.31,1.15)
                place(x,band(cut('555307',4680,5029),550,9800),27,.13,1.32,23)
            if head:place(x,band(cut('casing_1'),2300),12,.51,1.25)
            if kill:
                # Short sympathetic ring *after* the shot. Tune two damped
                # resonances of the recorded metal impact for a headshot.
                strike=cut('qubodupImpactMetal',4,119)
                for freq,gain in ([(1348,.14),(2012,.087)] if head else [(812,.12),(1218,.077)]):
                    b,a=signal.iirpeak(freq,115,fs=RATE)
                    ring=signal.lfilter(b,a,np.pad(strike,(0,ms(201))))
                    place(x,ring,67 if head else 44,gain,1,6)
                place(x,band(cut('bolt_2',337,415),610,9200),91,.20,.93+i*.044,1)
            tone=old('interface/'+kind)
            place(x,band(tone,520,6500),18 if kill else 4,.105 if kill else .078,.91)
            write('interface/'+kind+('_b' if i else ''),x,.78 if kill else .67,91 if kill else 31)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ffmpeg',default='ffmpeg')
    parser.add_argument('--sources',type=Path,required=True)
    parser.add_argument('--base',type=Path,required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--download',action='store_true')
    parser.add_argument('--barrett-only',action='store_true',
                        help='Replace the three reports in a copy of an existing bank. Requires only four CC0 files.')
    args=parser.parse_args()
    out,base=args.out,args.base
    dry_bank=json.loads((base/'manifest.json').read_text())
    if args.barrett_only:
        # The report mix takes no audio from the old bank.
        takes={key:takes[key] for key in ['182435',*(k for k,_ in BARRETT_TAKES)]}
    elif any(v.get('recipe')=='field_mix' for v in dry_bank.values()):
        parser.error('Use the unprocessed bank to avoid double mixing')
    if out.resolve()==base.resolve() or base.resolve() in out.resolve().parents:
        parser.error('Please choose a separate output directory')
    decode(args.sources,args.ffmpeg,args.download)
    bank=dry_bank.copy()
    shutil.copytree(base,out,dirs_exist_ok=True,ignore=shutil.ignore_patterns('README.md'))
    barrett_reports()
    if not args.barrett_only:
        reports()
        mechanisms()
        steps()
        impacts()
        equipment()
        feedback()
        assert set(takes)==set().union(*(v.get('takes',[]) for v in bank.values()))
    (out/'manifest.json').write_text(json.dumps(bank,sort_keys=True,indent=2)+'\n')
    print(len(bank),'files,',sum(v['recipe']=='field_mix' for v in bank.values()),'field mixes')
