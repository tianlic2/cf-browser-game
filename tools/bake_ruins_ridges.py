"""Bake Shuanglin's granite ridges, autumn forest and directional light.

Run with Python 3, NumPy, SciPy and Pillow. No input images or external models.
One cylindrical chart per range. U goes from +X towards +Z. Each texel
samples a point on a displaced slope, including the depth of the ravines.
"""
from pathlib import Path
import struct
import numpy as np
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from PIL import Image

DEST = Path(__file__).resolve().parents[1] / 'assets/lingyin'
WIDTH = 3072
BANDS = (272, 304, 352)
GUTTER = 8
HEIGHT = sum(BANDS) + 2*len(BANDS)*GUTTER
SUN = np.array([-53, 32, -58], dtype='f')
SUN /= np.linalg.norm(SUN)
# Elevation at 15 degree intervals. Low saddle at the sun in the NW,
# staggered shoulders above the eastern walk and a cleft at the south gate.
PROFILES = [
    [16, 23, 13, 25, 19, 11, 15, 23, 25, 13, 26, 16,
     19, 27, 21, 10, 19, 25, 24, 21, 17, 25, 22, 11],
    [38, 28, 43, 35, 33, 41, 32, 20, 40, 42, 35, 28,
     32, 43, 29, 22, 31, 42, 37, 29, 46, 38, 19, 32],
    [44, 55, 47, 35, 52, 62, 42, 59, 51, 39, 46, 54,
     48, 56, 39, 31, 48, 43, 53, 61, 43, 41, 53, 63]
]


def sat(x):
    return np.clip(x, 0, 1)


def mix(a, b, weight):
    return a + (b-a)*weight


def blur(f, sigma):
    return gaussian_filter(f, sigma, mode=('nearest', 'wrap'))


def ridge(layer, binary, offset):
    rng = np.random.default_rng(35721 + layer)
    w, h = WIDTH, BANDS[layer]
    u = np.arange(w, dtype='f')[None, :]/w
    v = np.linspace(0, 1, h, dtype='f')[:, None]
    a = 2*np.pi*u
    sin, cos = np.sin(a), np.cos(a)

    def noise(nx, ny=0, s=u, t=v, order=1):
        if not ny:
            field = rng.standard_normal(nx, dtype='f')
            return map_coordinates(field, (s*nx,), mode='grid-wrap', order=order)
        field = rng.standard_normal((ny+4, nx), dtype='f')
        return map_coordinates(field, np.broadcast_arrays(t*ny+2, s*nx),
                               mode='grid-wrap', order=order)

    # Chart at equal angles, not a stretched strip from foot to peak.
    # Tangent of elevation occupies 512 texels per unit. Its origin is
    # shared with the runtime mesh, including on the compact atlas.
    zero = (56, 8, -24)[layer]
    elevation = (np.arange(h, dtype='f')[:, None]-zero)/512
    peak = map_coordinates(np.array(PROFILES[layer], dtype='f'), (24*u,),
                           mode='grid-wrap', order=3)*.0094
    ridge_line = (.023*noise(46, order=3) + .012*noise(114)
                  + .008*noise(242) + .0047*noise(521) + .0056*noise(1208))
    crest = np.clip(peak+ridge_line, .084, (h-6-zero)/512)

    # Tributaries descend from the high divides and split into scree
    # fans. Intersect them with oblique bands of more resistant stone.
    bias = noise(24, 5, order=3)
    dx = .00134*bias + .00068*noise(67, 13) + .00022*noise(224, 41)
    s = u + dx + (.4-elevation)*(.009*noise(16) + .004*noise(38))
    ribs = noise(54, 3, s, order=3)
    cracks = noise(149, 5, s+.00034*noise(152, 21))
    grain = noise(2899, h)
    stone = (noise(285, 14, s)*.46 + noise(543, 32, s)*.30 +
             noise(1120, 74, s)*.16 + noise(2169, 145, s)*.08)
    strata = v + .037*bias + .021*noise(26, 3) + .0047*noise(188, 24)
    beds = np.tanh(3*noise(100, 27, s, strata))
    spur = .48*ribs + .21*cracks + .24*bias + .20*stone
    cut = .078*spur + .009*np.abs(cracks) + .0032*beds + .00058*grain
    # Horizontal depth displacements, in units of the range's distance.
    scale = (109, 217, 417)[layer]
    rear = .049*noise(13, order=3) + .021*noise(39)
    radius = .658 + .366*(1-(1-v)**2.22) + rear - cut
    radius = np.clip(radius, .537, 1.19)
    def line(t, n):
        stride = w//n
        top = gaussian_filter1d(crest, .22*stride, mode='wrap')[0, ::stride]
        e = mix(elevation[0, 0], top, t)
        smooth = gaussian_filter1d(radius, .29*stride, axis=1, mode='wrap')
        d = map_coordinates(smooth, (zero+512*e, np.arange(n)*stride),
                            order=1, mode='nearest')*scale
        row = np.stack((d, e*d+64), axis=1)
        assert row.shape == (n, 2) and row.min() > 0 and row.max() < 1024
        binary.extend(struct.pack('<HH', n, offset+zero))
        binary.extend(np.rint(row*64).astype('<u2').tobytes())

    for level, n in [(0, 192), (.21, 192), (.41, 192), (.58, 384),
                     (.735, 384), (.858, 384), (1, 1536)]:
        line(level, n)

    # Derivatives of the surface (r*cos(a), r*e, r*sin(a)). The creases
    # of the actual bedrock determine shadow, exposed rock and tree cover.
    radial = cos*SUN[0]+sin*SUN[2]
    lateral = cos*SUN[2]-sin*SUN[0]
    def lighting(r):
        da = (np.roll(r, -1, axis=1)-np.roll(r, 1, axis=1))*(w/(4*np.pi))
        de = np.gradient(r, axis=0)*512
        back = r+elevation*de
        norm = 1/np.sqrt(back*back + da*da + de*de)
        return sat((-back*radial+da*lateral+de*SUN[1])*norm), sat(de*norm)

    # Trace the morning sun against the same depth field. Step further
    # between samples as the penumbra widens. No runtime shadow casters.
    shadow = np.zeros_like(radius)
    for t in (.004, .009, .016, .027, .043, .065, .094, .135, .19, .26, .36):
        outward = radius + t*radial
        dist = np.hypot(outward, t*lateral)
        phi = w*(u+np.arctan2(t*lateral, outward)/(2*np.pi))
        slope = (radius*elevation+t*SUN[1])/dist
        edge = crest[0, np.rint(phi).astype(int) % w]
        bank = map_coordinates(radius, (np.clip(zero+512*slope, 0, h-1), phi),
                               mode='grid-wrap', order=1)
        occluded = sat((dist-bank-.0015)/(.002+.07*t))*sat((edge-slope)/.01)
        shadow = np.maximum(shadow, occluded)

    wide, angle = lighting(blur(radius, 6))
    facing, tilt = lighting(blur(radius, 1.3))
    facets, _ = lighting(radius)
    daylight = (.15*wide + .32*facing + .53*facets)*(1-.87*blur(shadow, .76))
    pocket = (radius-blur(radius, 3))*24 + (radius-blur(radius, 10))*8
    ao = sat(.82-pocket)
    # Pine and maple thickets take root on ledges. Small clumps catch
    # light on their crowns, leaving pockets between them in skylight.
    zone = .55*noise(46, 6, s) + .34*noise(137, 13, s) + .17*noise(311, 40, s)
    growth = noise(624, 57)*.49 + noise(1277, 122)*.36 + grain*.29
    tree = (.41*angle+.22*tilt + .28*zone + .14*growth
            + (.48, .28, .15)[layer] - elevation*(1.05, 1.25, 1.22)[layer])
    wooded = sat(.47 + 6.1*tree)
    yellow = sat((noise(72, 8, s)*.55 + noise(295, 27)*.26 + growth*.35
                  + zone*.27 - .56)*2.35)
    forest = np.array([23, 44, 45]) + yellow[..., None]*[39, 12, -12]
    forest += daylight[..., None]*([61, 59, 31]+yellow[..., None]*[61, 15, -6])
    forest *= (1+.22*growth+.11*grain)[..., None]
    granite = [49, 60, 70] + daylight[..., None]*[91, 82, 67]
    granite *= (1+.062*beds+.096*grain+.067*stone+.047*cracks)[..., None]
    color = mix(granite, forest, wooded[..., None])*(.45+.67*ao[..., None])
    # Small overlapping tree crowns. Deep gaps and lit needles are
    # packed into the same sample as the slope, even under magnification.
    tops = noise(917, 91)*.63 + noise(1785, 151)*.42 + .23*grain
    rim = sat((tops-np.roll(tops, 1, axis=0))*.67)
    color *= 1+((.28*rim-.12)*wooded)[..., None]
    # Moisture collects in the bottom of the cirque and in deep clefts.
    y = elevation*radius
    veil = .63*sat(1-y/.19)**2 + .14*sat(1.13-v)*sat(.31-1.17*spur)
    cloud = (y-.157-.021*noise(14)-.006*noise(53)-.006*zone)
    veil += np.exp(-1250*cloud**2)*sat(.36+.12*bias-.14*spur)
    baked = mix(color, np.array([161, 185, 201]), sat(veil[..., None]))
    return np.pad(baked, ((GUTTER, GUTTER), (0, 0), (0, 0)), mode='edge')


def crags():
    """Seamless light, joints and lichen on the ledges above the ravine."""
    rng = np.random.default_rng(713)
    n = 768
    y, x = np.mgrid[0:n, 0:n].astype('f')/n

    def field(w, h, u=x, v=y):
        noise = rng.standard_normal((h, w), dtype='f')
        return map_coordinates(noise, (h*v, w*u), order=1, mode='grid-wrap')

    grain = field(525, 623)
    rough = field(98, 143)*.64 + field(252, 185)*.33 + grain*.18
    u = x + .018*field(5, 6) + .005*field(23, 22) + .0024*rough
    v = y + .036*field(4, 4) + .008*field(16, 23) + .0016*rough
    # Intersect oblique bedding with near-vertical joints. Dark recesses
    # and chipped, sun-facing edges come from the same displacement.
    strata = field(12, 31, u, v)
    blocks = field(17, 5, u, v)
    faults = np.minimum(np.abs(strata), np.abs(blocks))
    chip = .6*field(45, 72, u, v) + .24*field(98, 102, u, v)
    displacement = (np.minimum(faults*2, 1)*3.1 + 4*strata + 6*blocks +
                    1.8*chip + .7*rough + .18*grain)
    def smooth(sigma):
        return gaussian_filter(displacement, sigma, mode='wrap')
    dy, dx = np.gradient(smooth(.67))
    light = np.clip((.64-.58*dx+.67*dy)/np.sqrt(1+dx*dx+dy*dy), -.23, 1)
    cavity = sat(.86+.048*(displacement-smooth(6))+.013*(displacement-smooth(16)))
    moss = sat(.92*field(8, 7, u, v)+.42*chip+.19*rough-.68)
    stone = mix(np.array([148, 142, 129]), np.array([81, 94, 53]), moss[..., None])
    stone *= ((.53+.68*light)*(.35+.8*cavity)*(.94+.14*rough+.09*grain))[..., None]
    Image.fromarray(np.clip(stone, 0, 255).astype('uint8')).save(
        DEST/'ruins-schist.webp', quality=86, method=4)



def crowns():
    """Small repeatable relief of overlapping forest crowns for close views."""
    n = 384
    rng = np.random.default_rng(9431)
    canopy = np.full((n, n), .35, dtype='f')
    # Work from higher to lower ground. Wrap each tree at all four edges.
    y, x = np.mgrid[-19:20, -9:10]
    for j in range(n+50, -20, -1):
        for _ in range(3):
            h = rng.uniform(9, 30)
            k = (y+h*.5)/h
            width = h*rng.uniform(.13, .26)
            lean = rng.uniform(-2, 2)*k
            spread = (1-k)**2*.65 + .48*(1-k)
            spread *= .81+.19*np.cos(k*21)
            q = np.abs(x-lean)/width
            mask = (k > 0) & (k < 1) & (q+.13*rng.normal(size=x.shape) < spread)
            glow = .36 + .45*k + rng.uniform(-.23, .23) + .24*mask*rng.normal(size=x.shape)
            i = rng.integers(n)
            xx, yy = x[mask]+i, y[mask]+j
            canopy[yy % n, xx % n] = glow[mask]
    field = .5 + (canopy-gaussian_filter(canopy, 8, mode='wrap'))*.87
    Image.fromarray((255*sat(field)).astype('uint8')).save(
        DEST/'ruins-crowns.webp', quality=86, method=4)



def bake():
    crowns()
    crags()
    data = bytearray(struct.pack('<4H', WIDTH, HEIGHT, len(BANDS), 7))
    rows = []
    for i, h in enumerate(BANDS):
        rows.append(ridge(i, data, sum(BANDS[:i]) + (i*2+1)*GUTTER))
    (DEST/'ruins-ridges.u8').write_bytes(data)
    radiance = np.concatenate(rows, axis=0)
    for name, field in [('ridges', radiance),
                        ('ridges-small', radiance.reshape(HEIGHT//2, 2, WIDTH//2, 2, 3).mean((1, 3)))]:
        texels = np.rint(np.clip(field, 0, 255)).astype('uint8')
        Image.fromarray(texels).save(DEST/f'ruins-{name}.webp', quality=85, method=4)


if __name__ == '__main__':
    bake()
