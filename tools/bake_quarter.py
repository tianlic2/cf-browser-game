"""Bake directional sky access and local contact from the public scene.
Requires Node 24, NumPy, mapbox-earcut and embreex. No private files needed.
"""
from pathlib import Path
import gzip, json, subprocess, tempfile, struct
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
    verts[:,axis] = (dist/1000-coords@n[ab])/n[axis]
    triangles.append(verts[indices].astype('f'))
    low = coords.min(axis=0)
    rate = 27 if kind=='case' else 12
    dim = np.ceil((coords.max(axis=0)-low)*rate).astype(int)+5
    turn = int(dim[1]>dim[0])
    w,h = dim[::1-2*turn]
    charts.append((int(h),int(w),key,axis,ab,n,dist,rate,low,turn,dim))

scene = rtcore_scene.EmbreeScene()
geo = TriangleMesh(scene,np.ascontiguousarray(np.concatenate(triangles),dtype='f'))
width=4096
atlas=np.full((4096,width),255,dtype='u1')
x=y=row=0
# Cosine weighted hemisphere, two scales: contact at the plinth/trim and
# bounce occluded by the facing wall. Keep direct shadows in the renderer.
rays=24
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
    points[:,axis]=(dist/1000-coords@n[ab])/n[axis]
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
        occlusion+=.69*np.exp(-distance*3.2)+.31*np.exp(-distance*.49)
    shade=np.maximum(.1,1-occlusion*(1.57/rays))
    # Light filtering is confined to a single chart, never across floors.
    plane=shade.reshape(u.shape)
    for k in [0,1]:
        plane=.68*plane+.16*(np.roll(plane,1,k)+np.roll(plane,-1,k))
    atlas[y:y+h,x:x+w]=np.rint((plane.T if turn else plane)*255).astype('u1')
    x+=w
    if idx%500==0:print(idx,y,flush=True)

header=json.dumps([width,y+row,layout],separators=(',',':')).encode()
out=struct.pack('<I',len(header))+header+atlas[:y+row].tobytes()
(DIR/'quarter-contact.u8').write_bytes(gzip.compress(out,compresslevel=6,mtime=0))
print('Baked',len(charts),width,y+row)
