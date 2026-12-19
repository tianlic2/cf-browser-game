// Shallow casts share a texture sheet, one geometry per material and room.
// Depth is sampled once at build time. Fine tooling uses per-pixel bump.
import * as T from 'three';
import {indexTransportMesh} from './transport_geometry_index.js';

export async function reliefMaps(){
  const loader=new T.TextureLoader();
  return Promise.all(['bronze','procession','dragons'].map(async name=>{
    const map=await loader.loadAsync(new URL('../assets/lingyin/palace-'+name+'.webp',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    const grid=document.createElement('canvas');
    grid.width=256;grid.height=Math.round(256*map.image.height/map.image.width);
    const ctx=grid.getContext('2d');
    ctx.drawImage(map.image,0,0,256,grid.height);
    const pixels=ctx.getImageData(0,0,256,grid.height).data;
    return {map,height(u,v){
      const i=(Math.round((1-v)*(grid.height-1))*256+Math.round(255*u))*4;
      return Math.min(1,(pixels[i]+2*pixels[i+1]+pixels[i+2])/680);
    }};
  }));
}

const mask=[.005,.488,.995,.994],scroll=[.002,.113,.998,.38],key=[.002,.016,.998,.099];
function relief(sheet,kind,indoors){
  const pos=[],uv=[],idx=[];
  function plate(x,y,z,yaw,w,h,rect,depth,cols,rows){
    const [l,b,r,t]=rect,dx=Math.cos(yaw),dz=Math.sin(yaw);
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,a=l+(r-l)*u,c=b+(t-b)*v;
      const d=depth*sheet.height(a,c)*Math.min(1,i,j,cols-i,rows-j);
      const p=pos.length/3;
      pos.push(x+dx*w*(u-.5)+dz*d,y+h*(v-.5),z-dz*w*(u-.5)+dx*d);
      uv.push(a,c);
      if(i&&j)idx.push(p-cols-2,p-cols-1,p,p-cols-2,p,p-1);
    }
  }
  function finish(group,obstacles){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const carved=kind==='intaglio',dragon=kind==='dragon';
    const m=new T.MeshStandardMaterial({name:kind,map:sheet.map,bumpMap:sheet.map,
      bumpScale:carved?.031:dragon?.019:.005,metalness:carved?.14:.39,roughness:carved?.72:.49,
      color:carved?0xbeb9b7:dragon?0xc7ac94:0xfff7e7,fog:!indoors});
    if(!indoors){
      m.emissiveMap=sheet.map;
      m.emissive.setRGB(.33,.34,.275);
    }
    if(indoors){
      // Local raking light from the overhead lanterns. No sky specular
      // or exterior sun below grade, even while standing in the doorway.
      m.customProgramCacheKey=()=>kind+'-gallery';
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec3 L=normalize(vec3(.55*sign(N.x),.79,-.63));
          float glow=.52+.84*max(dot(N,L),0.)+.26*max(N.y,0.);
          float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
          vec3 foil=vec3(1.,.74,.4)*pow(max(0.,dot(N,normalize(L+V))),34.);
          reflectedLight.directDiffuse=vec3(0.);
          reflectedLight.directSpecular=vec3(0.);
          reflectedLight.indirectDiffuse=diffuseColor.rgb*vec3(1.31,.99,.74)*glow;
          reflectedLight.indirectSpecular=(foil*.34+vec3(.36,.49,.54)*edge)*(.04+diffuseColor.r);
        `);
      };
    }
    const mesh=new T.Mesh(g,m);mesh.name='ruins-'+kind;mesh.receiveShadow=!indoors;
    mesh.userData.impactSurface=carved?'stone':dragon?'wood':'metal';
    group.add(mesh);indexTransportMesh(mesh);obstacles.push(mesh);
  }
  return {plate,finish};
}

function vessel(batch,x,y,z,s){
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    for(const [h,d,width,height,tile,rise] of [[1.25,.948,1.606,.611,mask,.032],[1.64,.949,1.67,.088,key,.009]]){
      batch.plate(x+Math.sin(a)*s*d,y+s*h,z+Math.cos(a)*s*d,a,s*width,s*height,tile,s*rise,56,height>.1?22:3);
    }
  }
}

export function courtRelief(root,[bronze],obstacles){
  const cast=relief(bronze,'casting',false);
  vessel(cast,5.56,0,5.87,1);
  cast.finish(root.getObjectByName('ruins-walls'),obstacles);
  const stele=relief(bronze,'casting',false);
  for(const [x,z,h] of [[-15.66,11.806,2.34],[-19.342,13.543,1.19]]){
    for(const s of [-1,1]){
      const n=h>2?4:2;
      for(let j=0;j<n;j++){
        const y=.32+.16+(h-.32)*(j+.5)/n;
        stele.plate(x,y,z+s*.296,s<0?Math.PI:0,1.046,(h-.32)/n-.013,j%2?mask:scroll,.021,26,11);
      }
    }
  }
  stele.finish(root.getObjectByName('ruins-belfry'),obstacles);
  const trim=relief(bronze,'casting',false);
  for(const [a,b] of [[-5.1,-3.96],[-3.95,0],[0,3.95],[3.95,7.3],[7.3,10.6]]){
    const n=Math.ceil((b-a)/1.44);
    for(let i=0;i<n;i++)trim.plate(a+(i+.5)*(b-a)/n,5.09,-7.664,0,(b-a)/n-.019,.324,scroll,.021,24,8);
  }
  for(let i=0;i<16;i++)trim.plate(-4.6+i*.99,5.313,-7.631,0,.989,.095,key,.005,24,2);
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.79,z=-16.23+Math.abs(i-2.5)*.133;
    for(const s of [-1,1])trim.plate(x,3.42+s*1.37,z+.112,0,.686,.151,scroll,.006,16,4);
  }
  trim.finish(root.getObjectByName('ruins-sanctum'),obstacles);
}

export function palaceRelief([bronze,parade,dragons],walls,vault,seat,obstacles){
  const cast=relief(bronze,'casting',true);
  vessel(cast,-21.8,-16.2,13.19,1.32);
  for(const [x,z,w,a] of [[-28.84,7.238,5.111,Math.PI/2],[-28.84,12.762,5.111,Math.PI/2],
      [-25.921,15.84,4.799,Math.PI],[-18.503,15.84,3.074,Math.PI],[-21.776,15.84,2.929,Math.PI],
      [-21.657,4.16,3.019,0],[-18.405,4.16,2.846,0],
      [-16.5,5.984,2.726,-Math.PI/2],[-16.5,14.016,2.726,-Math.PI/2]]){
    cast.plate(x,-13.45,z,a,w-.91,1.57,w>4?scroll:mask,.043,38,16);
  }
  cast.finish(vault,obstacles);
  const panel=relief(parade,'intaglio',true);
  // Alternate narrative scenes with the original mountain panoramas.
  // Detail crops isolate the vanguard, imperial standard and outriders.
  const crops=[[0,.01,1,.995],[0,.07,.61,.86],[.346,.08,.991,.86],[.126,.034,.897,.974]];
  for(const s of [-1,1])for(let i=0;i<7;i+=2){
    let [l,b,r,t]=crops[(i/2+(s>0?2:0))%4];
    if((s>0)!==(i%4===0))[l,r]=[r,l];
    panel.plate(2+s*17.784,-11.52+3.108,-8.6+(i+.5)*41.2/7,-s*Math.PI/2,5.29,3.48,[l,b,r,t],.067,64,40);
  }
  panel.finish(walls,obstacles);
  const carving=relief(dragons,'dragon',true);
  carving.plate(2,-15.12+3.592,25.045,Math.PI,6.73,3.64,[0,0,1,1],.088,112,64);
  carving.finish(seat,obstacles);
  const mount=relief(bronze,'casting',true);
  for(const s of [-1,1]){
    mount.plate(2+s*2.917,-15.12+2.06,21.718,Math.PI,.423,.791,scroll,.019,12,20);
    mount.plate(2+s*3.61,-15.12+.729,20.337,Math.PI,.39,.957,scroll,.021,12,20);
  }
  mount.plate(2,-15.12+1.278,21.467,Math.PI,7.27,.178,key,.012,86,4);
  mount.finish(seat,obstacles);
}
