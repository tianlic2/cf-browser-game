"""Rebuild the architectural survey from user-provided level measurements.
Requires numpy, shapely, embreex. No bitmaps, lightmaps, UVs or original
triangle buffers are copied to the public runtime. Supply the source folder
of the project conversion and the associated original map as arguments.
"""
import sys,json,struct,re,gzip
from collections import defaultdict,Counter
from pathlib import Path
import numpy as np
from shapely import Polygon,union_all, get_parts
from embreex import rtcore_scene
from embreex.mesh_construction import TriangleMesh

folder,bsp=map(Path,sys.argv[1:3])
out=Path(__file__).resolve().parents[1]/'assets/ui/field'
model=json.loads((folder/'map.json').read_text())
raw=(folder/'map.bin').read_bytes()
level=bsp.read_bytes()
offset,length=struct.unpack_from('<ii',level,4)
items=re.findall(r'\{[^{}]*\}',level[offset:offset+length].decode('latin1'))
zones=[]
for item in items:
    if 'func_bomb_target' not in item:continue
    idx=int(re.search(r'"model"\s+"\*(\d+)"',item)[1])
    a,b,c,d,e,f=struct.unpack_from('<6f',level,struct.unpack_from('<i',level,116)[0]+64*idx)
    zones.append([round(v*.03048,6) for v in (a-4,c+301,815-e,d-4,f+301,815-b)])
assert len(zones)==9

def kind(name):
    if name.startswith('box'):return 'case'
    if 'window' in name:return 'sash'
    if 'door' in name:return 'entry'
    if name.startswith('wood') or name=='cfbk_wood02':return 'wood'
    if 'brick' in name:return 'brick'
    if name=='car':return 'plant'
    if name=='wtower':return 'tank'
    if name=='fakewater':return 'water'
    if name=='{bt_fence' or name=='{cf_net':return 'grid'
    if name.startswith('metal') or name=='ac':return 'steel'
    if name=='roof':return 'roof'
    if name=='glass':return 'glass'
    if 'ground' in name:return 'yard' if 'sand' not in name else 'sand'
    if name.startswith('wallbot') or name in ['wall06','wall05dark','wall05dark1','walldark']:return 'base'
    return 'lime'

# Solve each plane in its dominant two axes and union coplanar footprints.
# Keep boundaries and voids. Floors above tunnels must stay separate.
groups=defaultdict(list)
walls=[]
for part in model['parts']:
    name=part['material']['name']
    if name in ('{invisible','{bt_sign_A','{bt_sign_B','{bt_mblack') or re.match(r'^(?:409)?ad\d*$',name):continue
    tri=np.frombuffer(raw,dtype='<f4',offset=part['offset'],count=part['count']*7).reshape(-1,3,7)[:,:,:3].astype(float)
    if kind(name) not in ('grid','glass','water'):walls.append(tri)
    normals=np.cross(tri[:,2]-tri[:,0],tri[:,1]-tri[:,0])
    for t,n in zip(tri,normals):
        length=np.linalg.norm(n)
        if length<1e-6:continue
        n/=length
        axis=int(np.argmax(abs(n)))
        r=np.delete(t,axis,axis=1)
        key=(kind(name),axis,*np.round(n,4),round(float(n@t[0]),3))
        groups[key].append(Polygon(np.round(r,4)))
profiles=[];counts=Counter()
for (category,axis,nx,ny,nz,d),polys in groups.items():
    solid=union_all(polys,grid_size=.0002)
    for shape in get_parts(solid):
        if shape.area<.00005 or shape.geom_type!='Polygon':continue
        shape=shape.simplify(.001,preserve_topology=True)
        rings=[]
        for edge in [shape.exterior,*shape.interiors]:
            coords=np.round(np.array(edge.coords)[:-1]*10000).astype(int)
            rings.append(coords.flatten().tolist())
        profiles.append([category,axis,int(nx*10000+.5*np.sign(nx)),int(ny*10000+.5*np.sign(ny)),int(nz*10000+.5*np.sign(nz)),round(d*1000),rings])
        counts[category]+=1
print(len(profiles),counts,flush=True)

# Compact collision inequalities to the active planes of each convex cell.
cells=[]
for c in model['colliders']:
    lo=np.array([c['x']-c['hx'],c['y0'],c['z']-c['hz']])
    hi=np.array([c['x']+c['hx'],c['h'],c['z']+c['hz']])
    p=np.asarray(c['planes']);n=p[:,:3]
    active=(n*np.where(n>0,hi,lo)).sum(axis=1)>=p[:,3]-.0001
    p=p[active].round(7)
    cells.append([np.rint(np.r_[lo,hi]*1e5).astype(int).tolist(),np.unique(p,axis=0).ravel().tolist()])
data=dict(profiles=profiles,cells=cells,zones=zones,starts=model['spawns'],angles=model['spawnYaws'],bounds=model['bounds'])
def store(name,content):
    (out/('quarter-'+name+'.u8')).write_bytes(gzip.compress(content,compresslevel=9,mtime=0))
store('survey',json.dumps(data,separators=(',',':')).encode())

# A voxel field of visibility to the upper hemisphere and nearby occlusion.
# Sample empty space just above the receiver, never the far side of a wall.
scene=rtcore_scene.EmbreeScene()
geo=TriangleMesh(scene,np.ascontiguousarray(np.concatenate(walls),dtype='f'))
n=232;ny=40
z,x=np.mgrid[0:n,0:n]
field=[]
for j in range(ny):
    pts=np.stack([(x+.5)*136/n-68,x*0+(j+.5)*24/ny-5,(z+.5)*136/n-68],axis=-1).reshape(-1,3).astype('f')
    v=np.zeros(len(pts))
    for k in range(24):
        y=(k+.5)/24
        theta=2.399963*k
        r=(1-y*y)**.5
        ray=np.array([r*np.sin(theta),y,r*np.cos(theta)],'f')
        dist=scene.run(pts,np.tile(ray,(len(pts),1)),output=1)['tfar']
        v+=(.47+.53*np.minimum(1,dist/9))*(1-.78*np.exp(-dist*2.3))
    field.append(np.rint(v*255/24).astype('u1'))
store('sky',np.stack(field).tobytes())
print('Ambient field ready',flush=True)
