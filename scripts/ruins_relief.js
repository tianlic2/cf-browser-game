// Shallow casts share a texture sheet, one geometry per material and room.
// Depth is sampled once at build time. Fine tooling uses per-pixel bump.
import * as T from 'three';
import {processionBays} from './ruins_palace_treasury.js?v=palace-2';
import {indexTransportMesh} from './transport_geometry_index.js';

export async function reliefMaps(){
  const loader=new T.TextureLoader();
  return Promise.all(['bronze','procession','dragons','polychrome'].map(async name=>{
    const map=await loader.loadAsync(new URL('../assets/lingyin/palace-'+name+'.webp',import.meta.url).href);
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    if(name==='polychrome')return {map};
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
function relief(sheet,kind,indoors,lighting){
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
      bumpScale:carved?.031:dragon?.009:.005,metalness:carved?.14:.39,roughness:carved?.72:.49,
      color:carved?0xbeb9b7:dragon?0xc7ac94:0xfff7e7,fog:!indoors});
    if(!indoors){
      m.emissiveMap=sheet.map;
      m.emissive.setRGB(.149,.153,.137);
    }
    if(indoors){
      // Local raking light from the overhead lanterns. No sky specular
      // or exterior sun below grade, even while standing in the doorway.
      m.customProgramCacheKey=()=>kind+'-gallery-return';
      m.onBeforeCompile=s=>{
        s.uniforms.litVault=lighting.litVault;
        s.uniforms.occluded=lighting.occluded;
        s.fragmentShader='uniform highp sampler3D litVault,occluded;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          // Rake from the left, low bounce from the opposite windows.
          // Do not flip the source at the normal map's zero crossing.
          vec3 L=normalize(vec3(.47,.84,-.59));
          float glow=.45+.77*max(dot(N,L),0.)+.32*max(dot(N,vec3(-.72,.57,.39)),0.);
          vec3 base=diffuseColor.rgb;
          float reliefMetal=base.r;
          ${dragon?`
            // Separate the gilt peaks from the red lacquer recesses using
            // the green channel of the cast, in linear light.
            float gilt=smoothstep(.018,.128,base.g);
            float lip=min(min(vMapUv.x,1.-vMapUv.x)*6.73,min(vMapUv.y,1.-vMapUv.y)*3.64);
            glow*=mix(.48,1.,smoothstep(.0,.134,lip));
            base=mix(base*vec3(.44,.82,.92)+vec3(.047,.012,.007),
              vec3(.129,.068,.021)+base*vec3(.67,1.12,1.17),gilt);
            reliefMetal=.04+.61*gilt;
          `:''}
          float edge=pow(1.-clamp(dot(N,V),0.,1.),3.);
          vec3 foil=vec3(1.,.74,.4)*pow(max(0.,dot(N,normalize(L+V))),34.);
          reflectedLight.directDiffuse=vec3(0.);
          reflectedLight.directSpecular=vec3(0.);
          float path=length(vViewPosition);
          float clearAir=exp(-.00031*path*path);
          vec3 world=cameraPosition-V*path;
          vec3 cell=(world.xzy+vec3(31.,25.,18.)+.28*N.xzy)/vec3(55.,66.,18.);
          vec4 fixture=texture(litVault,cell);
          vec4 indirect=texture(occluded,cell);
          vec3 lightDir=fixture.xyz*2.-1.;
          float facing=max(0.,dot(N,lightDir));
          float lampPower=min(2.,fixture.w*fixture.w*6.5);
          glow*=.71+.24*lampPower*(.61+facing);
          vec3 localGold=vec3(1.18,.74,.29)*lampPower;
          float lobe=pow(max(.0,dot(reflect(-V,N),normalize(lightDir+vec3(.011)))),32.);
          foil+=localGold*lobe;
          vec3 bounce=vec3(.075,.091,.117)*(.6+.4*N.y);
          bounce+=.33*localGold*indirect.rgb*indirect.rgb*7.2;
          vec3 reflected=reflect(-V,N);
          float windowLight=smoothstep(.27,.91,reflected.y);
          vec3 sheen=foil*.79+vec3(.166,.194,.217)*edge+vec3(.21,.168,.094)*windowLight;
          reflectedLight.indirectDiffuse=mix(vec3(.095,.083,.077),base*(vec3(1.08,.938,.78)*glow+bounce)*(.62+.38*indirect.a),clearAir);
          reflectedLight.indirectSpecular=sheen*reliefMetal*clearAir;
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
  const trim=relief(bronze,'casting',false);
  for(let i=0;i<6;i++){
    const x=(i-2.5)*.79,z=-16.23+Math.abs(i-2.5)*.133;
    for(const s of [-1,1])trim.plate(x,3.42+s*1.37,z+.112,0,.686,.151,scroll,.006,16,4);
  }
  trim.finish(root.getObjectByName('ruins-sanctum'),obstacles);
}

export function palaceRelief([bronze,parade,dragons],walls,vault,seat,obstacles,lighting){
  const cast=relief(bronze,'casting',true,lighting);
  vessel(cast,-21.8,-16.2,13.19,1.32);
  cast.finish(vault,obstacles);
  const history=relief(parade,'intaglio',true,lighting);
  // The viewer faces +Z. Sample one world-space span right to left,
  // leaving the hidden strips of the scene behind the intervening piers.
  const u=x=>(-17.1-x)/11.104;
  for(const {center,opening:w} of processionBays){
    const l=u(center+w*.5),r=u(center-w*.5);
    history.plate(center,-16.2+2.744,15.892,Math.PI,w,3.354,
      [l,.152,r,.757],.053,Math.ceil(w*10),30);
  }
  history.finish(vault,obstacles);
  const panel=relief(parade,'intaglio',true,lighting);
  // Alternate narrative scenes with the original mountain panoramas.
  // Detail crops isolate the vanguard, imperial standard and outriders.
  const crops=[[0,.01,1,.995],[0,.07,.61,.86],[.346,.08,.991,.86],[.126,.034,.897,.974]];
  for(const s of [-1,1])for(let i=0;i<7;i+=2){
    let [l,b,r,t]=crops[(i/2+(s>0?2:0))%4];
    if((s>0)!==(i%4===0))[l,r]=[r,l];
    panel.plate(2+s*17.784,-11.52+3.108,-8.6+(i+.5)*41.2/7,-s*Math.PI/2,5.29,3.48,[l,b,r,t],.067,64,40);
  }
  panel.finish(walls,obstacles);
  const carving=relief(dragons,'dragon',true,lighting);
  carving.plate(2,-15.12+3.592,25.045,Math.PI,6.73,3.64,[0,0,1,1],.088,112,64);
  carving.finish(seat,obstacles);
  const mount=relief(bronze,'casting',true,lighting);
  for(const s of [-1,1]){
    const x=2+s*4.173;
    for(const y of [.89,2.4,3.91]){
      mount.plate(x,-15.12+y,25.188,Math.PI,.801,.462,y===2.4?mask:scroll,.023,14,9);
      for(const sign of [-1,1])mount.plate(x,-15.12+y+sign*.396,25.188,Math.PI,.763,.137,scroll,.012,10,3);
    }
    for(const a of [-1,1])for(let j=0;j<3;j++)
      mount.plate(2+s*2.917+a*.267,-15.12+2.01,22.4+1.13*j,a*Math.PI/2,.864,.494,j===1?mask:scroll,.017,12,7);
    mount.plate(2+s*1.391,-15.12+5.872,25.279,Math.PI,1.06,.281,scroll,.018,16,5);
    mount.plate(2+s*2.917,-15.12+2.06,21.718,Math.PI,.423,.791,scroll,.019,12,20);
    mount.plate(2+s*3.61,-15.12+.729,20.337,Math.PI,.39,.957,scroll,.021,12,20);
  }
  mount.plate(2,-15.12+1.278,21.467,Math.PI,7.27,.178,key,.012,86,4);
  mount.plate(2,-15.12+6.183,25.275,Math.PI,1.042,.626,mask,.039,20,13);
  for(let i=-3;i<=3;i++)mount.plate(2+i*.968,-15.12+.83,21.526,Math.PI,.745,.394,i%2?scroll:mask,.019,12,6);
  mount.finish(seat,obstacles);
}
