"""Cut the two Field No. 9 display faces from our own centreline drawings.
No font file is read. Needs only FontTools, supports the ASCII HUD alphabet.
Chinese and running text continue to use the player's system fonts.
"""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
import math
out=Path(__file__).resolve().parents[1]/'assets'/'hud'
out.mkdir(parents=True,exist_ok=True)
blueprints={
 ' ':'','0':'20 40 61 67 48 28 07 01 20','1':'02 30 38/08 68','2':'02 01 20 40 61 63 05 08 68',
 '3':'00 40 61 63 44 24/44 65 67 48 08','4':'50 05 65/50 58','5':'60 00 04 44 65 67 48 08',
 '6':'60 20 01 07 28 48 67 65 44 04','7':'00 60 28','8':'20 40 61 63 44 24 03 01 20/24 05 07 28 48 67 65 44',
 '9':'08 48 67 61 40 20 01 03 24 64',':':'32 32/36 36','.':'38 38','/':'08 60','-':'04 64','+':'04 64/32 36',
 'A':'08 02 20 40 62 68/05 65','B':'00 40 61 63 44 04/44 65 67 48 08 00','C':'61 40 20 01 07 28 48 67',
 'D':'00 40 62 66 48 08 00','E':'60 00 08 68/04 54','F':'60 00 08/04 54','G':'61 40 20 01 07 28 48 67 64 44',
 'H':'00 08/60 68/04 64','I':'10 50/30 38/18 58','J':'20 60 67 48 28 07 06','K':'00 08/60 04 68',
 'L':'00 08 68','M':'08 00 34 60 68','N':'08 00 68 60','O':'20 40 61 67 48 28 07 01 20',
 'P':'08 00 40 61 63 44 04','Q':'20 40 61 66 48 28 07 01 20/46 68','R':'08 00 40 61 63 44 04/34 68',
 'S':'60 20 01 03 24 44 65 67 48 08','T':'00 60/30 38','U':'00 07 28 48 67 60','V':'00 38 60','W':'00 18 34 58 60',
 'X':'00 68/60 08','Y':'00 34 60/34 38','Z':'00 60 08 68'}
for label,w,r in [('FieldNine',238,57),('FieldMono',342,43)]:
    f=FontBuilder(1000,isTTF=True)
    names={ord(c):'uni%04X'%ord(c) for c in blueprints}
    f.setupGlyphOrder(['.notdef',*names.values()])
    f.setupCharacterMap(names)
    glyphs={'.notdef':TTGlyphPen(None).glyph()}; metrics={'.notdef':(500,0)}
    for c,b in blueprints.items():
        pen=TTGlyphPen(None)
        def outline(points):
            a=[(round(x),round(y)) for x,y in points]
            if sum(x*j-i*y for (x,y),(i,j) in zip(a,a[1:]+a[:1]))>0:a.reverse()
            pen.moveTo(a[0])
            for v in a[1:]:pen.lineTo(v)
            pen.closePath()
        for segment in b.split('/') if b else ():
            pts=[(38+r+int(k[0])*w/6,760-r-int(k[1])*(760-2*r)/8) for k in segment.split()]
            for x,y in pts:
                q=r*.83
                outline([(x-r,y+q),(x-q,y+r),(x+q,y+r),(x+r,y+q),(x+r,y-q),(x+q,y-r),(x-q,y-r),(x-r,y-q)])
            for (x,y),(X,Y) in zip(pts,pts[1:]):
                d=math.hypot(X-x,Y-y)
                if d:
                    dx,dy=r*(Y-y)/d,-r*(X-x)/d
                    outline([(x+dx,y+dy),(x-dx,y-dy),(X-dx,Y-dy),(X+dx,Y+dy)])
        g=pen.glyph()
        if g.numberOfContours:g.flags[0]|=0x40
        glyphs[names[ord(c)]]=g
        metrics[names[ord(c)]]=(76+w+2*r,min((i for i,j in getattr(g,'coordinates',[])),default=0))
    f.setupGlyf(glyphs);f.setupHorizontalMetrics(metrics)
    f.setupHorizontalHeader(ascent=870,descent=-130)
    f.setupNameTable({'familyName':label,'styleName':'Regular','uniqueFontIdentifier':label+'1','fullName':label,'psName':label})
    f.setupOS2(sTypoAscender=870,sTypoDescender=-130,sTypoLineGap=0,usWinAscent=870,usWinDescent=130)
    f.setupPost();f.font.recalcTimestamp=False;f.font['head'].created=f.font['head'].modified=3786912000
    f.font.flavor='woff';f.save(out/(label+'.woff'))

