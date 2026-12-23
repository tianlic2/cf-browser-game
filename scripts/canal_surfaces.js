import * as T from 'three';
import {lightGrid,lanternLight,roadNormal,roadColour,roadLight} from './canal_lighting.js';

export async function canalSurfaces(){
  const loader=new T.TextureLoader(),cache=new Map(),materials={};
  const base=new URL('../assets/lingyin/temple-textures/',import.meta.url);
  const load=(file,color=true)=>{
    if(!cache.has(file))cache.set(file,loader.loadAsync(new URL(file,base).href).then(t=>{
      if(color)t.colorSpace=T.SRGBColorSpace;
      t.wrapS=t.wrapT=T.RepeatWrapping;return t;
    }));
    return cache.get(file);
  };
  const lights={value:null};
  const lamps=[],field={value:null},clock={value:0};
  const defs={
    paving:['flags',0xc2ceda,.47,.78],stone:['granite',0xedeeee,.59,.42],
    brick:['brick',0xd6dee6,.81,.74],plaster:['chalk',0xe3eaf3,.94,.48],
    wood:['wood',0xf6e6d6,.57,.54],red:['wood',0xe6b3a0,.53,.46],
    roof:['roof',0x8999a8,.47,.8],dark:['wood',0x93877d,.55,.42],
    silk:['chalk',0xfef9e7,.64,.18],
    canopy:['granite',0x62758b,.28,.24],
    brass:['stone',0xc79a60,.51,.16],bale:['plaster',0xc39e78,.89,.46]
  };
  function finish(m,id){
    materials[id]=m;m.userData.envLock=true;m.envMapIntensity=id==='paving'?0:id==='brass'?1.12:.63;m.name=id;m.vertexColors=true;m.side=T.DoubleSide;
    m.customProgramCacheKey=()=> 'canal-wash-'+id;
    m.onBeforeCompile=s=>{
      const ground=id==='paving',wall=id==='plaster'||id==='brick'||id==='stone';
      s.uniforms.lampGrid=lights;
      s.uniforms.laneway=field;s.uniforms.cTime=clock;
      s.vertexShader='varying vec3 cPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ncPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader='uniform sampler2D lampGrid,laneway; uniform float cTime; varying vec3 cPos;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec4 f=texture2D(laneway,cPos.xz/vec2(100.,66.)+.5);
          float low=exp(-max(cPos.y,0.)*.63);
          diffuseColor.rgb*=mix(1.,max(.28,f.r),low);
          ${wall?`vec2 wallUV=vMapUv*vec2(2.83,.42);
          float streak=texture2D(roughnessMap,wallUV).g;
          float pits=texture2D(roughnessMap,vMapUv*.47+vec2(.27,.33)).g;
          float foot=(1.-smoothstep(.08,1.88,cPos.y+.88*(pits-.67)+.63*(streak-.7)));
          float runoff=smoothstep(.56,.94,streak*.56+pits*.44);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.38,.44,.41),foot*(.38+runoff*.62));
          diffuseColor.rgb*=.84+.27*runoff;`:''}
          ${id==='silk'?`vec2 weft=vec2(vMapUv.x*85.,cPos.y*14.);
          vec2 curl=cos(weft*6.28318+sin(weft.yx*3.14159)*1.68);
          float thread=abs(curl.x+.79*curl.y+.35*cos(weft.x*3.14159));
          float hem=abs(cPos.y-.648);
          float border=1.-smoothstep(.016,.024,min(hem,abs(hem-.081)));
          float stitch=(1.-smoothstep(.12,.22,thread))*.28;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.26,.085),max(border,stitch)*.78);`:''}
          ${id==='stone'?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.276,.296),.22);':''}
          ${id==='canopy'?'diffuseColor.rgb+=vec3(.027,.04,.058);':''}
          ${id==='plaster'?`float wash=texture2D(map,vMapUv*vec2(3.1,.47)).r;
          float drip=1.-smoothstep(.22,.72,wash);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.34,.43,.48),drip*min(1.,.55+foot));`:''}
          ${id==='red'?`float edgeWear=texture2D(map,vMapUv*vec2(1.64,.61)).r+texture2D(roughnessMap,vMapUv*4.1).g*.077;
          diffuseColor.rgb+=vec3(.23,.185,.105)*smoothstep(.17,.37,edgeWear)*(1.-smoothstep(.28,1.07,cPos.y));`:''}
          ${id==='stone'?`float exposed=abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
          diffuseColor.rgb*=1.-.27*exposed;`:''}
          ${ground?roadColour:''}`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          ${id==='stone'?'roughnessFactor=mix(roughnessFactor,.24+.14*streak,exposed);':''}
          ${id==='red'||id==='wood'?'roughnessFactor=clamp(roughnessFactor*.75,.24,.59);':''}
          ${ground?'roughnessFactor=mix(.31+.37*aggregate,.115+.076*aggregate,pool)+.18*joint;':''}`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          ${ground?roadNormal:''}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float amber=f.g*exp(-abs(cPos.y-1.94)*.64);
          totalEmissiveRadiance+=vec3(1.,.38,.105)*amber*diffuseColor.rgb*.49;
          ${id.startsWith('panel')?`float variation=.56+.44*sin(cPos.x*1.74+cPos.z*1.32+cPos.y*.86);
          float spread=texture2D(roughnessMap,vMapUv*vec2(3.6,1.3)).g;
          totalEmissiveRadiance*=.21+variation*(.39+.88*spread);`:''}`)
        .replace('#include <opaque_fragment>',`
          ${lanternLight}
          ${ground?roadLight:''}
          #include <opaque_fragment>`);
    };
  }
  await Promise.all(Object.entries(defs).map(async ([id,[src,color,roughness,power]])=>{
    const repeats={flags:[.57,.57],wood:[1.33,.87],granite:[1.56,1.56],chalk:[.63,.63],brick:[2.18,2.46]};
    const tile=repeats[src],file=(tile?'../../ui/field/canal-':'')+src;
    const [map,normalMap,roughnessMap]=await Promise.all([load(file+'-albedo.webp'),
      load(file+'-normal.webp',false),load((src==='roof'?'stone':file)+'-roughness.webp',false)]);
    if(tile)for(const t of [map,normalMap,roughnessMap]){
      if(src!=='flags')t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
      t.repeat.set(...tile);t.anisotropy=id==='paving'?8:4;
    }
    finish(new T.MeshStandardMaterial({color,map,normalMap,roughnessMap,roughness:Math.min(1,roughness*1.29),normalScale:new T.Vector2(power,power),metalness:id==='brass'?.65:0}),id);
  }));
  const garden=await load('../../ui/field/canal-garden.webp');
  garden.wrapS=garden.wrapT=T.ClampToEdgeWrapping;
  const atlas=await load('../../ui/field/canal-joinery.webp');
  for(let i=0;i<4;i++){
    const t=atlas.clone();t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
    t.repeat.set(.492,.492);t.offset.set(.004+.5*(i%2),.004+.5*(1-(i>>1)));t.needsUpdate=true;
    finish(new T.MeshStandardMaterial({map:t,roughnessMap:materials.wood.roughnessMap,normalMap:materials.wood.normalMap,
      normalScale:new T.Vector2(.25,.25),roughness:.76,emissiveMap:t,emissive:i<2?0xffb367:0x191f25,emissiveIntensity:i===1?.74:.55}),'panel'+i);
  }
  const paper=await load('plaster-albedo.webp');
  materials.lamp=new T.MeshStandardMaterial({color:0x906343,map:paper,vertexColors:true,
    normalMap:materials.plaster.normalMap,normalScale:new T.Vector2(.15,.15),
    roughnessMap:materials.plaster.roughnessMap,roughness:.88,
    emissiveMap:paper,emissive:0xff9e40,emissiveIntensity:4.9});

  materials.lamp.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float band=cos(vMapUv.y*496.);
      vec2 fibre=texture2D(map,vMapUv*5.62).rg;
      float rib=pow(abs(sin(vMapUv.x*37.)),18.);
      vec2 uv=vMapUv*vec2(15.,11.);
      float sprig=abs(fract(uv.y+.16*sin(uv.x*6.28))-.5);
      float ink=(1.-smoothstep(.006,.027,sprig))*(1.-smoothstep(.1,.43,abs(fract(uv.x)-.5)));
      vec2 petal=fract(uv+vec2(.0,.13))-.5;
      float theta=atan(petal.y,petal.x);
      ink+=1.-smoothstep(.072,.099,length(petal)-.043*sin(theta*5.));
      totalEmissiveRadiance*=.79+.09*band-.18*rib+.35*(fibre.r-.41)-.47*clamp(ink,0.,1.);`);
  };
  function bake(boxes){
    lights.value=lightGrid(lamps);
    // R contact, G lantern spill, B retained water, A sky exposure. Bake once, including
    // the arcade rain shadow. The audio lookup uses this same wetness field.
    const w=1200,h=792,p=new Uint8Array(w*h*4);
    for(let i=0;i<p.length;i+=4){p[i]=255;p[i+3]=255}
    function paint(x,z,sx,sz,r,lit){
      for(let j=Math.max(0,Math.floor((z-sz-r+33)*12));j<Math.min(h,(z+sz+r+33)*12);j++){
        const dz=Math.max(0,Math.abs((j+.5)/12-33-z)-sz);
        for(let i=Math.max(0,Math.floor((x-sx-r+50)*12));i<Math.min(w,(x+sx+r+50)*12);i++){
          const dx=Math.max(0,Math.abs((i+.5)/12-50-x)-sx),d=Math.sqrt(dx*dx+dz*dz);
          const f=Math.max(0,1-d/r),k=(j*w+i)*4;
          if(lit)p[k+1]=Math.min(255,p[k+1]+195*f*f);
          else p[k]=Math.min(p[k],255-178*f**3);
        }
      }
    }
    for(const b of boxes)if(b.y0<.26&&b.h>.45&&b.h<14)paint(b.x,b.z,b.hx,b.hz,b.h>3?3.4:1.05,false);
    for(const [x,y,z] of lamps)if(y<4)paint(x,z,0,0,4.7,true);
    const hash=(x,z)=>{
      let s=Math.imul(x,374761393)+Math.imul(z,668265263);
      s=Math.imul(s^(s>>>13),1274126177);
      return ((s^(s>>>16))>>>0)/4294967296;
    };
    function noise(x,z){
      const a=Math.floor(x),b=Math.floor(z);
      x-=a;z-=b;x*=x*(3-2*x);z*=z*(3-2*z);
      return (1-z)*((1-x)*hash(a,b)+x*hash(a+1,b))+z*((1-x)*hash(a,b+1)+x*hash(a+1,b+1));
    }
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const x=(i+.5)/12-50,z=(j+.5)/12-33,k=4*(j*w+i);
      const rain=Math.min(1,Math.max(0,8.72-Math.abs(x),5.4-Math.abs(z),Math.abs(z)-15.5,Math.abs(x)-10.2));
      const basin=noise(x*.77,z*.83)*.52+noise(x*2.6,z*2.1)*.29+noise(x*6,z*5)*.19;
      // Windblown rain reaches the outer gallery, then tapers toward the doors.
      const wet=basin*1.62-.16-.24*(1-rain)-.14*(1-p[k]/255);
      p[k+2]=Math.max(0,Math.min(255,255*wet));
      p[k+3]=Math.round(255*rain);
    }
    const t=new T.DataTexture(p,w,h);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;field.value=t;
  }
  const puddle=(x,z)=>field.value.image.data[4*(Math.floor((z+33)*12)*1200+Math.floor((x+50)*12))+2]>165;
  return {materials,lamps,bake,clock,garden,puddle};
}

// The bays use local UVs, independent of street orientation and storey height.
const panel=new T.PlaneGeometry(1,1);panel.userData.localUV=true;
const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),axis=new T.Vector3(0,1,0);
export function shutter(k,x,y,z,w,h,yaw,id,tint=0xffffff){
  k.add(panel,['panel'+id,tint],m.compose(p.set(x,y,z),q.setFromAxisAngle(axis,yaw),s.set(w,h,1)));
}
