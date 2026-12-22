"""Bake directional sky access and local contact from the public scene.
Requires Node >=22.15, NumPy, SciPy, mapbox-earcut and embreex. No private files needed.
"""
from pathlib import Path
import argparse, gzip, json, subprocess, tempfile, struct
import numpy as np
import mapbox_earcut as earcut
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT/'assets/ui/field'
data = json.loads(gzip.decompress((DIR/'quarter-survey.u8').read_bytes()))
with tempfile.TemporaryDirectory() as where:
    trim = Path(where)/'detail.bin'
    subprocess.run(['node', str(ROOT/'tools/quarter_geometry.mjs'), str(trim)], check=True)
    triangles = [np.fromfile(trim,dtype='<f4').reshape(-1,3,3)]

charts = []
layout = [None]*len(data['profiles'])
for key,(kind,axis,ix,iy,iz,dist,rings) in enumerate(data['profiles']):
    if kind in ('grid','water'):
        continue
    n = np.array([ix,iy,iz],dtype=float)/1e4
    ab = [a for a in range(3) if a!=axis]
    coords = np.concatenate([np.array(r).reshape(-1,2) for r in rings])/1e4
    indices = earcut.triangulate_float64(coords,np.cumsum([len(r)//2 for r in rings],dtype='uint32')).reshape(-1,3)
    verts = np.zeros((len(coords),3))
    verts[:,ab] = coords
    verts[:,axis] = (dist/1000-(coords[:,0]*n[ab[0]]+coords[:,1]*n[ab[1]]))/n[axis]
    triangles.append(verts[indices].astype('f'))
    low = coords.min(axis=0)
    rate = 27 if kind=='case' else 12
    dim = np.ceil((coords.max(axis=0)-low)*rate).astype(int)+5
    turn = int(dim[1]>dim[0])
    w,h = dim[::1-2*turn]
    charts.append((int(h),int(w),key,axis,ab,n,dist,rate,low,turn,dim))

scene = rtcore_scene.EmbreeScene()
geo = TriangleMesh(scene,np.ascontiguousarray(np.concatenate(triangles),dtype='f'))

def sky_field():
    # A single volume shared by the surveyed shells and trim. RGB+A store
    # sky access, sunlit diffuse return and two horizontal sky moments.
    # Trace both hemispheres: the sun-facing paving can light soffits too.
    from scipy.ndimage import gaussian_filter
    n,ny,samples=176,36,88
    sun=np.array([-73,49,38],dtype='f')
    direction=sun/np.linalg.norm(sun)
    z,x=np.mgrid[0:n,0:n]
    field=np.zeros((ny,n,n,4),dtype='f')
    for j in range(ny):
        pts=np.stack([(x+.5)*136/n-68,x*0+(j+.5)*24/ny-5,(z+.5)*136/n-68],axis=-1).reshape(-1,3).astype('f')
        layer=field[j].reshape(-1,4)
        for k in range(samples):
            y=2*(k+.5)/samples-1
            theta=2.399963*k
            r=np.sqrt(1-y*y)
            ray=np.array([r*np.sin(theta),y,r*np.cos(theta)],'f')
            hit=scene.run(pts,np.broadcast_to(ray,pts.shape).copy(),output=1)
            d=hit['tfar']
            if y>0:
                free=d>110
                layer[free,0]+=.56+.88*y
                layer[free,2:]+=ray[[0,2]]
            # Gather a single diffuse reflection, requiring a second clear
            # ray all the way from that surface to the actual sun.
            idx=np.flatnonzero((d<40)&(d>.014))
            normals=hit['Ng'][idx]
            normals/=np.maximum(1e-10,np.linalg.norm(normals,axis=1,keepdims=True))
            normals[np.sum(normals*ray,axis=1)>0]*=-1
            cosine=np.sum(normals*direction,axis=1)
            front=cosine>.012
            ids=idx[front]
            if not len(ids):continue
            origin=pts[ids]+d[ids,None]*ray+normals[front]*.012
            clear=scene.run(origin,np.broadcast_to(direction,origin.shape).copy())<0
            layer[ids,1]+=cosine[front]*clear/(1+.025*d[ids])
        if j%6==0:print('Radiance',j,flush=True)
    field*=2/samples
    field=gaussian_filter(field,(.44,.66,.66,0),mode='nearest')
    field[...,1]*=2.95
    field[...,2:]=.5+1.35*field[...,2:]
    assert np.isfinite(field).all()
    # Delta-friendly channel planes, quantized below visible steps after
    # trilinear sampling. Store bounds and the sun vector with the bake.
    pixels=np.rint(np.clip(field,0,1)*63).astype('u1')
    header=struct.pack('<6h',n,n,ny,*sun.astype(int))
    stream=header+pixels.transpose(3,0,1,2).tobytes()
    (DIR/'quarter-sky.u8').write_bytes(gzip.compress(stream,compresslevel=7,mtime=0))
    print('Radiance ready',np.percentile(field,[5,50,95],axis=(0,1,2)).round(3))


def contact_field():
    width=4096
    atlas=np.full((4096,width),255,dtype='u1')
    x=y=row=0
    # Cosine weighted hemisphere, two scales: contact at the plinth/trim and
    # bounce occluded by the facing wall. Keep direct shadows in the renderer.
    rays=32
    for idx,(h,w,key,axis,ab,n,dist,rate,low,turn,dim) in enumerate(sorted(charts,reverse=True)):
        if x+w>width:
            x=0
            y+=row
            row=0
        row=max(row,h)
        assert y+row<=4096
        layout[key]=[x,y,turn,rate,*low.tolist()]
        v,u=np.mgrid[:dim[1],:dim[0]]
        uv=np.stack((u.ravel(),v.ravel()),axis=1)
        coords=low+np.clip(uv-2,0,dim-5)/rate
        points=np.zeros((len(coords),3),dtype='f')
        points[:,ab]=coords
        points[:,axis]=(dist/1000-(coords[:,0]*n[ab[0]]+coords[:,1]*n[ab[1]]))/n[axis]
        assert np.isfinite(points).all()
        points+=.011*n
        normal=n/np.linalg.norm(n)
        tangent=np.cross(normal,np.eye(3)[ab[0]])
        tangent/=np.linalg.norm(tangent)
        other=np.cross(normal,tangent)
        occlusion=np.zeros(len(coords),dtype='f')
        for i in range(rays):
            a=i*2.399963
            r=np.sqrt((i+.5)/rays)
            ray=normal*np.sqrt(1-r*r)+r*(tangent*np.cos(a)+other*np.sin(a))
            distance=scene.run(points,np.tile(ray.astype('f'),(len(coords),1)),output=1)['tfar']
            occlusion+=.64*np.exp(-distance*3.8)+.36*np.exp(-distance*.64)
        shade=np.maximum(.12,1-occlusion*(1.68/rays))
        # Light filtering is confined to a single chart, never across floors.
        plane=shade.reshape(u.shape)
        for k in [0,1]:
            j=np.arange(plane.shape[k])
            plane=.70*plane+.15*(plane.take(j-1,k,mode="clip")+plane.take(j+1,k,mode="clip"))
        atlas[y:y+h,x:x+w]=np.rint((plane.T if turn else plane)*255).astype('u1')
        x+=w
        if idx%500==0:print(idx,y,flush=True)

    header=json.dumps([width,y+row,layout],separators=(',',':')).encode()
    out=struct.pack('<I',len(header))+header+atlas[:y+row].tobytes()
    (DIR/'quarter-contact.u8').write_bytes(gzip.compress(out,compresslevel=6,mtime=0))
    print('Baked',len(charts),width,y+row)

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--only',choices=['contact','sky'])
choice=parser.parse_args().only
if choice!='sky':contact_field()
if choice!='contact':sky_field()
