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
  const wet={roadLight:{value:null},roadVP:{value:new T.Matrix4()},roadReady:{value:0}};
  const lamps=[],field={value:null},clock={value:0};
  const defs={
    paving:['flags',0xc2ceda,.47,.78],stone:['granite',0xedeeee,.59,.42],
    brick:['brick',0xd6dee6,.81,.74],plaster:['chalk',0xe3eaf3,.94,.48],
    wood:['wood',0xf6e6d6,.57,.54],red:['wood',0xffb8a7,.53,.46],
    roof:['roof',0x8999a8,.47,.8],dark:['wood',0x93877d,.55,.42],
    canopy:['granite',0x62758b,.28,.24],
    brass:['stone',0xc79a60,.51,.16],bale:['plaster',0xc39e78,.89,.46]
  };
  function finish(m,id){
    materials[id]=m;m.userData.envLock=true;m.envMapIntensity=id==="brass"?1.12:.75;m.name=id;m.vertexColors=true;m.side=T.DoubleSide;
    m.customProgramCacheKey=()=> 'canal-wash-'+id;
    m.onBeforeCompile=s=>{
      const ground=id==='paving',wall=id==='plaster'||id==='brick'||id==='stone';
      if(ground)Object.assign(s.uniforms,wet);
      s.uniforms.laneway=field;s.uniforms.cTime=clock;
      s.vertexShader='varying vec3 cPos;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\ncPos=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader=(ground?'uniform sampler2D roadLight;uniform mat4 roadVP;uniform float roadReady;':'')+'uniform sampler2D laneway; uniform float cTime; varying vec3 cPos;\n'+s.fragmentShader
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec3 f=texture2D(laneway,cPos.xz/vec2(100.,66.)+.5).rgb;
          float low=exp(-max(cPos.y,0.)*.63);
          diffuseColor.rgb*=mix(1.,max(.28,f.r),low);
          ${wall?`vec2 wallUV=vMapUv*vec2(2.83,.42);
          float streak=texture2D(roughnessMap,wallUV).g;
          float pits=texture2D(roughnessMap,vMapUv*.47+vec2(.27,.33)).g;
          float foot=(1.-smoothstep(.08,1.88,cPos.y+.88*(pits-.67)+.63*(streak-.7)));
          float runoff=smoothstep(.56,.94,streak*.56+pits*.44);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.38,.44,.41),foot*(.38+runoff*.62));
          diffuseColor.rgb*=.84+.27*runoff;`:''}
          ${id==='stone'?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.265,.276,.296),.22);':''}
          ${id==='canopy'?'diffuseColor.rgb+=vec3(.027,.04,.058);':''}
          ${id==='plaster'?`float wash=texture2D(map,vMapUv*vec2(3.1,.47)).r;
          float drip=1.-smoothstep(.12,.64,wash);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.49,.59,.63),drip*min(1.,.34+foot));`:''}
          ${id==='red'?`float edgeWear=texture2D(map,vMapUv*vec2(1.64,.61)).r;
          diffuseColor.rgb+=vec3(.23,.185,.105)*smoothstep(.17,.37,edgeWear)*(1.-smoothstep(.28,1.07,cPos.y));`:''}
          ${ground?`float aggregate=texture2D(roughnessMap,vMapUv).g;
          float pool=smoothstep(.36,.74,f.b+.63*(.69-aggregate));
          diffuseColor.rgb*=.94-.27*pool;`:''}`)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          ${ground?'roughnessFactor=mix(.35+.43*aggregate,.133+.10*aggregate,pool);':''}`)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float amber=f.g*exp(-abs(cPos.y-1.65)*.49);
          totalEmissiveRadiance+=vec3(1.,.402,.118)*amber*(diffuseColor.rgb*1.87+.037);
          ${ground?'totalEmissiveRadiance+=vec3(1.,.45,.15)*f.g*.074;':''}`);
      if(ground)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        vec4 clipRoad=roadVP*vec4(cPos,1.);
        vec2 uvRoad=clipRoad.xy/max(.001,clipRoad.w)*.5+.5;
        float edge=max(abs(uvRoad.x-.5),abs(uvRoad.y-.5));
        float gate=roadReady*(1.-smoothstep(.415,.498,edge))*step(.1,clipRoad.w);
        if(gate>.001 && abs(cPos.y)<.008){
          vec2 grain=texture2D(normalMap,vNormalMapUv).rg-.5;
          vec2 micro=texture2D(normalMap,vNormalMapUv*2.37).rg-.5;
          vec2 cell=cPos.xz*1.27;
          float seed=fract(dot(fract(floor(cell)*vec2(.256,.391)),vec2(17.31,38.15)));
          vec2 delta=fract(cell)-.5+.28*vec2(sin(seed*33.),cos(seed*71.));
          float phase=fract(seed+cTime*(.76+seed*.5));
          float ring=1.-smoothstep(.0,.023,abs(length(delta)-phase*.31));
          uvRoad+=delta*.028*ring*(1.-phase)*pool;
          uvRoad+=(grain+.35*micro)*mix(.135,.043,pool);
          vec2 spread=vec2(.0022,.0062)*(1.34-pool);
          vec3 reflected=texture2D(roadLight,uvRoad).rgb*.44+
            .28*(texture2D(roadLight,uvRoad+spread).rgb+texture2D(roadLight,uvRoad-spread).rgb);
          float grazing=1.-clamp(normalize(cameraPosition-cPos).y,0.,1.);
          float amount=(.052+.81*pow(grazing,3.0))*(.13+.87*pool);
          outgoingLight=mix(outgoingLight,reflected,amount*gate);
        }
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
      normalScale:new T.Vector2(.25,.25),roughness:.76,emissiveMap:t,emissive:i<2?0xffb367:0x191f25,emissiveIntensity:i===1?.66:.48}),'panel'+i);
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
    // R contact, G lantern spill, B water held on the paving. Bake once, including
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
    for(const [x,,z] of lamps)paint(x,z,0,0,4.7,true);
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
      p[k+2]=Math.max(0,Math.min(255,255*(basin*1.94-.43)*(.32+.68*rain)*(.46+.54*p[k]/255)));
    }
    const t=new T.DataTexture(p,w,h);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;field.value=t;
  }
  const puddle=(x,z)=>field.value.image.data[4*(Math.floor((z+33)*12)*1200+Math.floor((x+50)*12))+2]>165;
  return {materials,lamps,bake,clock,wet,garden,puddle};
}

// The bays use local UVs, independent of street orientation and storey height.
const panel=new T.PlaneGeometry(1,1);panel.userData.localUV=true;
const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3(),axis=new T.Vector3(0,1,0);
export function shutter(k,x,y,z,w,h,yaw,id,tint=0xffffff){
  k.add(panel,['panel'+id,tint],m.compose(p.set(x,y,z),q.setFromAxisAngle(axis,yaw),s.set(w,h,1)));
}
