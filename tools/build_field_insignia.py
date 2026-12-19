"""Produce original HUD vector art and roster shoulder boards. No source images or fonts."""
from pathlib import Path
import re, math
root=Path(__file__).resolve().parents[1]
out=root/'assets'/'ui'/'field'
out.mkdir(exist_ok=True,parents=True)
def path(d,fill='#121820',stroke='none',w=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round"/>'
def disc(r,fill,s='none',w=1):
    return f'<circle r="{r}" fill="{fill}" stroke="{s}" stroke-width="{w}"/>'
def gradient(i,stops):
    return f'<linearGradient id="{i}" x2=".12" y2="1">'+''.join(f'<stop offset="{a}" stop-color="#{b}"/>' for a,b in stops)+'</linearGradient>'
def star(r,n=4,v=.32):
    pts=[]
    for i in range(n*2):
        R=r*(v if i%2 else 1);u=math.pi*i/n
        pts.append(f'{R*math.sin(u):.2f},{-R*math.cos(u):.2f}')
    return 'M'+' '.join(pts)+'Z'
def rotate(g,a):return f'<g transform="rotate({a})">{g}</g>'
def move(g,x=0,y=0):return f'<g transform="translate({x} {y})">{g}</g>'
def pair(g):return g+'<g transform="scale(-1 1)">'+g+'</g>'
gold='url(#alloy)';dark='#131921';light='#ffedb9';red='#f35321'
def make(name,design,mode=2,box='-168 -122 336 244'):
    colors=[['e6fffd','7ec3ea','294e70','b4dce8','4881ae'],['ffffff','d4e6ee','697984','feffff','8ca4b1'],['fff7b9','efad47','904616','fbe08c','c37725'],['fff9ce','ffb478','b32f0b','ffd76e','e94e11']][mode]
    defs=gradient('alloy',list(zip([0,.36,.56,.74,1],colors)))+gradient('obs',[(0,'46515d'),(.49,'10171e'),(1,'06080d')])+gradient('warm',[(0,'ffdf93'),(.52,'ff4b25'),(1,'601012')])
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}"><defs>{defs}</defs>{design}</svg>'
    (out/(name+'.svg')).write_text(svg)
def fins(n):
    g=''
    for i in range(n):
        x=160-i*14;y=-64+i*26
        g+=path(f'M52 {y+16} L{x} {y} l-22 23 -84 21Z',gold,dark,4)
        g+=path(f'M68 {y+17} L{x-6} {y+3} l-16 6 -66 12Z',light)
        g+=path(f'M75 {y+31} L{x-27} {y+20} l-11 6 -55 11Z','#522f1c')
    return pair(g)
def tally(i):
    # Hand-cut counter numerals. Etched tallies repeat the value on the lower bezel.
    digits=['','M-14 -13L2 -26V26','M-14 -18L-8 -26H9L15 -20V-9L-15 18V26H16','M-15 -26H10L16 -20V-8L8 0H-3 M8 0L16 7V20L10 26H-15','M10 26V-26L-18 8H18','M16 -26H-14V-2H10L16 4V20L10 26H-10L-15 21','M14 -26H-6L-15 -17V20L-10 26H10L15 21V4L10 -1H-13','M-17 -26H17L-5 26']
    g=path(digits[i],'none','#000',19)+path(digits[i],'none',gold,13)+path(digits[i],'none','#fff5cd',3)
    return g+''.join(rotate(path('M-3 50V58H3V50Z',light),11*(a-(i-1)/2)) for a in range(i))
def award(n=1,kind=''):
    wings=fins(min(4,1+n//2)) if not kind else fins(3)
    halo=rotate(path(star(115,8,.47),gold,dark,4),0)+rotate(path(star(97,8,.64),dark,gold,2),22.5)
    outer=disc(73,'url(#obs)',dark,8)+disc(71,'url(#obs)',gold,7)+disc(64,'none',light,1)
    ring=''.join(rotate(path('M-1 -56H1V-62H-1Z',gold),j*7.5) for j in range(48))
    inner=disc(50,dark,gold,2)+path('M-41 -13L0 -40 41 -13 30 20 0 38 -30 20Z','url(#obs)','#677077')
    lashes=pair(path('M47 -43 80 -65 67 -37 50 -16 59 -34Z',gold,dark,2)+path('M54 34 82 42 50 48 27 67Z',gold,dark,2))
    if not kind: centre=tally(n)
    elif kind=='grenade':
        centre=path('M-8 -25V-36H11L25 -24 33 1M-9 -23H9L19 -11 23 9 14 31H-14L-23 9 -19 -11Z',gold,dark,3)+path('M-20 -6H19M-21 9H20M-17 23H17M-6 -20V30M6 -20V30','none',dark,4)
    elif kind=='wall-kill':
        centre=path('M-34 -25H-10V-5L-22 2 -10 6V26H-34ZM34 -25H10V-4L21 -9 10 10V26H34Z',gold)+path('M-44 9L16 -13 14 -20 42 -17 17 -1 18 -8Z',red)
    else:
        centre=path('M-23 -9L-20 -23 -8 -32H8L20 -23 23 -8 13 2 13 18 0 30 -13 18 -13 3Z',gold,dark,3)
        centre+=pair(path('M-3 -6L-20 -13 -16 -2 -7 2Z M-4 10L-9 7 -6 18 -4 20Z',dark))
        centre+=disc(38,'none','#e77136',2)+''.join(rotate(path('M-2 -45H2V-29H-2Z',light),j*90) for j in range(4))
    if kind.startswith('wall'):centre+=path('M-61 24L-20 10 -37 23 -72 36Z M16 -8L56 -30 49 -19Z',red)
    crown=move(path(star(15,4,.29),light,'#62371a'),0,-85)
    return wings+halo+outer+ring+inner+lashes+centre+crown
for i in range(1,8):make('streak-'+str(i),award(i),0 if i<2 else 1 if i<3 else 2 if i<6 else 3)
for k in ['grenade','head','wall-head','gold-head','wall-gold-head','wall-kill']:make(k,award(2,k),2 if 'gold' in k else 1 if 'head' in k else 3)
for i,rank in enumerate(re.findall(r"id: '([a-z-]+)'",(root/'scripts/npc_ranks.js').read_text())[:15]):
    tier=i//5;step=i%5+1
    plate=path('M-49 -25L-37 -37H37L49 -25V18L0 39 -49 18Z','url(#obs)',gold,4)
    embroidery=path('M-41 -20L-32 -29H32L41 -20','none',gold,3)
    if tier==0:main=''.join(move(path('M-30 -7L0 2 30 -7V0L0 10 -30 0Z',gold),0,10*(n-(step-1)*.5)) for n in range(step))
    else:
        main=move(path(star(21,5,.52),gold),0,-4) if tier==1 else pair(path('M0 -24L31 -17 12 -6 23 2 0 14Z',gold,dark,2))+move(path(star(14,4,.44),dark),0,-5)
        main+=''.join(move(path(star(7,4,.64),'#ffefbc'),14*(j-(step-1)*.5),20-abs(j-(step-1)*.5)*2) for j in range(step))
    make(rank,plate+embroidery+main,tier,'-54 -43 108 86')

