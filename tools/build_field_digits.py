"""Original compact tabular figures for the match overlay. Requires fontTools."""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

# Contours use cap-height 800. Holes wind in the opposite direction.
zero = '30,705 125,800 465,800 560,705 560,95 465,0 125,0 30,95'
counter = '182,625 182,175 215,142 375,142 408,175 408,625 375,658 215,658'
drawings = {
    '0': [zero, counter],
    '1': ['55,630 259,800 405,800 405,140 543,140 543,0 61,0 61,140 245,140 245,614 55,465'],
    '2': ['30,705 125,800 465,800 560,705 560,452 182,216 182,142 560,142 560,0 30,0 30,296 408,532 408,625 375,658 215,658 182,625 182,548 30,548'],
    '3': ['32,800 465,800 560,705 560,488 478,404 560,322 560,95 465,0 32,0 32,142 375,142 408,175 408,300 373,335 152,335 152,473 373,473 408,508 408,625 375,658 32,658'],
    '4': ['12,301 302,800 490,800 490,316 580,316 580,177 490,177 490,0 340,0 340,177 12,177','173,316 340,316 340,605'],
    '5': ['40,800 550,800 550,658 190,658 190,494 465,494 560,399 560,95 465,0 30,0 30,142 375,142 408,175 408,319 375,352 40,352'],
    '6': ['30,705 125,800 515,800 515,658 215,658 182,625 182,478 465,478 560,383 560,95 465,0 125,0 30,95','182,344 182,175 215,142 375,142 408,175 408,312 376,344'],
    '7': ['20,800 563,800 563,675 263,0 91,0 390,653 20,653'],
    '8': ['30,705 125,800 465,800 560,705 560,488 476,404 560,320 560,95 465,0 125,0 30,95 30,320 114,404 30,488','182,625 182,508 215,475 375,475 408,508 408,625 375,658 215,658','182,300 182,175 215,142 375,142 408,175 408,300 375,333 215,333'],
    ':': ['44,605 180,605 180,463 44,463','44,338 180,338 180,196 44,196'],
}
drawings['9'] = [' '.join(f'{590-x},{800-y}' for x,y in
                        (map(int,p.split(',')) for p in c.split())) for c in drawings['6']]
glyphs = {'.notdef': TTGlyphPen(None).glyph()}
metrics = {'.notdef': (590, 0)}
cmap = {}
for char, contours in drawings.items():
    pen = TTGlyphPen(None)
    left = 590
    for contour in contours:
        points = [tuple(map(int,p.split(','))) for p in contour.split()]
        left = min(left, min(p[0] for p in points))
        pen.moveTo(points[0])
        for point in points[1:]:
            pen.lineTo(point)
        pen.closePath()
    name = f'uni{ord(char):04X}'
    cmap[ord(char)] = name
    glyphs[name] = pen.glyph()
    metrics[name] = (224 if char == ':' else 590, left)
font = FontBuilder(1000, isTTF=True)
font.setupGlyphOrder(list(glyphs))
font.setupCharacterMap(cmap)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics)
font.setupHorizontalHeader(ascent=900, descent=-100)
font.setupNameTable(dict(familyName='Undertow Index', styleName='Regular',
                         fullName='Undertow Index', psName='UndertowIndex'))
font.setupOS2(sTypoAscender=900, sTypoDescender=-100, usWinAscent=900, usWinDescent=100)
font.setupPost()
font.setupMaxp()
font.font['head'].created = font.font['head'].modified = 3850070400
font.font.flavor = 'woff'
font.save(Path(__file__).resolve().parents[1]/'assets/ui/field/index-digits.woff')
