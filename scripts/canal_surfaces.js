import * as T from 'three';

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
  const lamps=[],field={value:null},clock={value:0};
  const defs={
    paving:['courtyard',0xbcc8d3,.41,.65],stone:['stone',0xc6c7c3,.64,.43],
    brick:['courtyard',0x848d92,.79,.69],plaster:['plaster',0xfffcec,.91,.42],
    wood:['wood',0xd8c3b2,.56,.48],red:['wood-red',0xd8a391,.58,.46],
    roof:['roof',0x8999a8,.47,.8],dark:['wood',0x625247,.55,.42],
    brass:['stone',0xc79a60,.51,.16],bale:['plaster',0xc39e78,.89,.46]
  };
  function finish(m,id){
    materials[id]=m;m.userData.envLock=true;m.envMapIntensity=id==="brass"?1.12:.75;m.name=id;m.vertexColors=true;m.side=T.DoubleSide;
    m.customProgramCacheKey=()=> 'canal-wash-'+id;
    m.onBeforeCompile=s=>{
      s.uniforms.laneway=field;s.uniforms.cTime=clock;
      s.vertexShader='varying vec3 cPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ncPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader='uniform sampler2D laneway; uniform float cTime; varying vec3 cPos;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 f=texture2D(laneway,cPos.xz/vec2(100.,66.)+.5).rgb;
          float low=exp(-max(cPos.y,0.)*.63);
          float pool=smoothstep(.4,1.54,sin(cPos.x*.95+cPos.z*.4)+sin(cPos.z*1.6-cPos.x*.2)
            +sin(cPos.x*5.3-cPos.z*2.9)*.23+(diffuseColor.r-.19)*1.53);
          diffuseColor.rgb*=mix(1.,max(.28,f.r),low);
          ${id==='paving'?'diffuseColor.rgb*=.885-.19*pool;':''}`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          ${id==='paving'?'roughnessFactor=clamp(.41+.26*texelRoughness.g-.33*pool+(diffuseColor.r-.22)*.24,.17,.71);':''}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float amber=f.g*exp(-abs(cPos.y-1.65)*.49);
          totalEmissiveRadiance+=vec3(1.,.402,.118)*amber*(diffuseColor.rgb*1.87+.037);
          ${id==='paving'?`vec3 viewDir=normalize(cameraPosition-cPos);
          float fres=pow(1.-max(0.,viewDir.y),2.);
          float glint=clamp(.68+.24*sin(cPos.x*4.+cPos.z*11.)+.11*sin(cPos.z*46.),0.,1.);
          totalEmissiveRadiance+=vec3(1.,.43,.134)*f.g*(.065+pool*.87*glint)*fres;
          float ripple=fract(cTime*.82+fract(sin(dot(floor(cPos.xz*1.42),vec2(17.3,7.31)))*317.5));
          float ring=abs(length(fract(cPos.xz*1.42)-.5)-ripple*.39);
          totalEmissiveRadiance+=vec3(.11,.16,.19)*pool*(1.-smoothstep(.0,.017,ring))*(1.-ripple);`:''}`);
    };
  }
  await Promise.all(Object.entries(defs).map(async ([id,[src,color,roughness,power]])=>{
    const surface=src.startsWith('wood')?'wood':src;
    const [map,normalMap,roughnessMap]=await Promise.all([load(src+'-albedo.webp'),
      load(surface+'-normal.webp',false),load((surface==='roof'?'stone':surface)+'-roughness.webp',false)]);
    finish(new T.MeshStandardMaterial({color,map,normalMap,roughnessMap,roughness:Math.min(1,roughness*1.29),normalScale:new T.Vector2(power,power),metalness:id==='brass'?.65:0}),id);
  }));
  const atlas=await load('../../ui/field/canal-joinery.webp');
  for(let i=0;i<4;i++){
    const t=atlas.clone();t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
    t.repeat.set(.492,.492);t.offset.set(.004+.5*(i%2),.004+.5*(1-(i>>1)));t.needsUpdate=true;
    finish(new T.MeshStandardMaterial({map:t,roughnessMap:materials.wood.roughnessMap,normalMap:materials.wood.normalMap,
      normalScale:new T.Vector2(.25,.25),roughness:.76,emissiveMap:t,emissive:i<2?0xffb367:0x191f25,emissiveIntensity:i===1?.96:.68}),'panel'+i);
  }
  const paper=await load('plaster-albedo.webp');
  materials.lamp=new T.MeshStandardMaterial({color:0x906343,map:paper,vertexColors:true,
    normalMap:materials.plaster.normalMap,normalScale:new T.Vector2(.15,.15),
    roughnessMap:materials.plaster.roughnessMap,roughness:.88,
    emissiveMap:paper,emissive:0xff9331,emissiveIntensity:2.85});

  materials.lamp.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float band=cos(vMapUv.y*496.);
      totalEmissiveRadiance*=1.+.092*band-.086*pow(abs(sin(vMapUv.x*37.)),18.);`);
  };
  function bake(boxes){
    // Red stores ground contact, green the spill of the lanterns. Both are static.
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
    for(const [x,,z] of lamps)paint(x,z,0,0,4.7,true);
    const t=new T.DataTexture(p,w,h);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;field.value=t;
  }
  return {materials,lamps,bake,clock};
}

// The bays use local UVs, independent of street orientation and storey height.
const panel=new T.PlaneGeometry(1,1);panel.userData.localUV=true;
const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),axis=new T.Vector3(0,1,0);
export function shutter(k,x,y,z,w,h,yaw,id,tint=0xffffff){
  k.add(panel,['panel'+id,tint],m.compose(p.set(x,y,z),q.setFromAxisAngle(axis,yaw),s.set(w,h,1)));
}
