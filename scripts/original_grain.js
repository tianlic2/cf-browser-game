// Seeded seamless mill finish, hand-rubbed walnut, chequered stock and coated
// hardware. One shared physical-material atlas for every weapon and distance.
// RGB of the second texture are height, roughness and metalness respectively.
import * as T from 'three';

// The close-view finish carries a broad highlight from the sky on top faces,
// a narrow grazing highlight and abrasion along machined edges. Use albedo
// and roughness coordinates already attached to the moving part.
class BurnishedSteel extends T.MeshStandardMaterial {
  customProgramCacheKey(){return 'workshop-machining-3'}
  onBeforeCompile(shader){
    const hook=(chunk,code)=>{
      const token='#include <'+chunk+'>';
      shader.fragmentShader=shader.fragmentShader.replace(token,token+'\n'+code);
    };
    hook('color_fragment',`
      float steelPanel = 1.0-smoothstep(.299,.318,vMapUv.y);
      float coatedGlass=smoothstep(.977,.983,vMapUv.y);
      float walnutPanel=smoothstep(.318,.339,vMapUv.y)*(1.-smoothstep(.49,.525,vMapUv.y));
      // The fine lap follows the long axis. Broad patches use a sloped sample
      // to keep the vertical end caps free of stretched, high-contrast noise.
      vec2 metalUv=vec2(1.48*vMapUv.x+.44*vMapUv.y,.143+.121*sin(45.*vMapUv.y));
      vec2 metalGrain=texture2D(roughnessMap,metalUv).rg;
      float scratch = smoothstep(.53,.698,metalGrain.r);
      vec2 millPatch=vec2(vMapUv.x*.46+.47*vMapUv.y,.123+.102*sin(6.*vMapUv.y+.73*vMapUv.x));
      float cloud=texture2D(map,millPatch).r;
      float wear=clamp(1.+1.46*(cloud-.898)+.58*(metalGrain.g-.415),.78,1.17);
      vec3 blued=vec3(1.115,1.045,.981)*wear;
      diffuseColor.rgb*=mix(vec3(1.),blued,steelPanel*.81);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.846,.799,.762),walnutPanel);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.026,.037),coatedGlass);
    `);
    hook('roughnessmap_fragment',`
      roughnessFactor=clamp(roughnessFactor+.169*(wear-1.)-scratch*.054*steelPanel,.224,.79);
      roughnessFactor=mix(roughnessFactor,.166,coatedGlass);
    `);
    hook('emissivemap_fragment',`
      vec3 workshopRay=reflect(-normalize(vViewPosition),normal);
      float faceup=dot(workshopRay,vec3(-.28,.87,-.34));
      float lip=1.-smoothstep(.015,.182,abs(faceup-.285));
      float rim=1.-smoothstep(.008,.041,abs(faceup-.327));
      float polish=pow(1.-abs(clamp(dot(normal,normalize(vViewPosition)),-1.,1.)),3.2);
      float sky=.5+.5*workshopRay.y;
      vec3 steelLight=mix(vec3(.042,.045,.049),vec3(.099,.107,.116),sky);
      float gleam=lip*.38+rim*.285+polish*.69+sky*.084;
      float lightMask=smoothstep(.012,.105,dot(diffuseColor.rgb,vec3(.26,.64,.1)));
      totalEmissiveRadiance+=steelPanel*steelLight*gleam*wear*(.59+scratch*.46+.42*lightMask);
      totalEmissiveRadiance+=walnutPanel*vec3(.058,.033,.014)*(polish+.25*lip);
      // Angle-dependent coating on the curved rear optic. No screen pass.
      float slit=1.-smoothstep(.028,.23,abs(workshopRay.y+.42*workshopRay.x-.31));
      vec3 coating=mix(vec3(.006,.013,.016),vec3(.026,.114,.152),slit);
      totalEmissiveRadiance+=coatedGlass*(coating+polish*vec3(.146,.033,.158));
    `);
  }
}

// Linear reflectance for bead-blasted steel, satin stainless and rubber.
// Keep machining coordinates attached to the metal through slide travel.
class ServiceFinish extends T.MeshStandardMaterial {
  copy(source){
    super.copy(source);
    this.defines={...source.defines};
    return this;
  }
  customProgramCacheKey(){return 'service-finish-'+this.defines.STAINLESS}
  onBeforeCompile(s){
    s.vertexShader='attribute vec3 atelierPos; varying vec3 workshopUV;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nworkshopUV=atelierPos;');
    s.fragmentShader='varying vec3 workshopUV;\n'+s.fragmentShader;
    const hook=(name,code)=>{
      const token='#include <'+name+'>';
      s.fragmentShader=s.fragmentShader.replace(token,token+'\n'+code);
    };
    hook('color_fragment',`
      float coatedGlass=smoothstep(.977,.983,vMapUv.y);
      float steelPanel=1.-smoothstep(.30,.315,vMapUv.y);
      float milled=steelPanel*smoothstep(.009,.08,vColor.g);
      vec2 lapUV=vec2(vMapUv.x*.56,.018+vMapUv.y*.94);
      vec2 lap=texture2D(roughnessMap,lapUV).rg;
      float scratch=smoothstep(.576,.71,lap.r);
      float wear=clamp(1.+.34*(lap.g-.433)+.27*(lap.r-.52),.9,1.09);
      float along=workshopUV.x;
      float up=workshopUV.y;
      float across=abs(workshopUV.z);
      float cutLine=texture2D(map,vec2(vMapUv.x*.33,.04+vMapUv.y*.80)).r-.905;
      // Broad occlusion under the rail, the well, the rings and the slide.
      float seal=1.;
      #if STAINLESS == 1
        float seam=1.-smoothstep(.001,.035,abs(up-.255));
        seal-=.39*seam;
        seal-=.34*(1.-smoothstep(0.,.03,abs(up-.536)))*step(.65,along);
        float silver=milled*smoothstep(.08,.38,vColor.g);
      #else
        float seam=1.-smoothstep(.0,.035,abs(up-.30));
        seal-=.24*seam;
        seal-=.33*(1.-smoothstep(.0,.042,abs(up-.55)))*step(.48,along);
        float silver=0.;
      #endif
      // Limit the atlas' low-frequency mottling. Keep checkering, but
      // suppress oversized scratches on the satin finish.
      diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*(.86*wear+.018*scratch),steelPanel*.82);
      float valley=1.-smoothstep(.01,.20,across);
      diffuseColor.rgb*=seal*(1.-.25*valley*steelPanel);
      diffuseColor.rgb*=1.+cutLine*(.46+silver*.69);
      float polymer=smoothstep(.51,.55,vMapUv.y)*(1.-smoothstep(.78,.81,vMapUv.y));
      float tooth=texture2D(roughnessMap,vMapUv).r;
      diffuseColor.rgb*=mix(1.,clamp(.63+4.2*(tooth-.48),.35,1.75),polymer);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.005,.018,.021),coatedGlass);
    `);
    hook('roughnessmap_fragment',`
      float cutFinish=clamp(.372-.136*silver+.32*(lap.g-.433)-.052*scratch+.27*cutLine,.14,.61);
      roughnessFactor=mix(roughnessFactor,cutFinish,steelPanel);
      roughnessFactor=mix(roughnessFactor,.135,coatedGlass);
    `);
    hook('metalnessmap_fragment',`
      metalnessFactor=mix(metalnessFactor,.60+.175*milled+.143*silver,steelPanel);
    `);
    hook('emissivemap_fragment',`
      // Sky and floor bounce vary with the reflected view vector. Spread
      // by the surface finish and attenuate on dark oxide and in recesses.
      vec3 eye=normalize(vViewPosition);
      vec3 ray=reflect(-eye,normal);
      float grazing=pow(1.-abs(clamp(dot(normal,eye),-1.,1.)),3.);
      float slope=dot(ray,vec3(.21,.87,-.37))+.52*up+.21*along;
      float soft=1.-smoothstep(.02,.34,abs(slope-.58));
      float lip=1.-smoothstep(.003,.072,abs(slope+.24));
      float flank=1.-smoothstep(.0,.21,abs(slope+.77));
      float strength=.048+.23*silver;
      float spec=(.14+soft+.56*lip+.36*flank+.55*grazing)*strength;
      vec3 tint=mix(vec3(.79,.89,1.),vec3(1.,.978,.895),silver);
      totalEmissiveRadiance+=tint*spec*seal*wear*steelPanel*(.10+.90*milled);
      float slit=1.-smoothstep(.02,.20,abs(ray.y+.42*ray.x-.32));
      totalEmissiveRadiance+=coatedGlass*(vec3(.009,.024,.03)+slit*vec3(.022,.10,.137)+grazing*vec3(.13,.042,.13));
    `);
    // A broad reflected strip resolves on long, almost planar flats too.
    // Shade recesses less than the polished faces and preserve the cuts.
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float sweep=dot(ray,vec3(.29,.81,-.28))+.18*along;
      float ridge=1.-smoothstep(.015,.14,abs(sweep+up*1.18-.075));
      float band=1.-smoothstep(.006,.062,abs(sweep+up*1.18-.25));
      float fade=1.-smoothstep(.0,.12,abs(sweep+up*1.18+.12));
      float fresnel=mix(.18,.92,silver)*(.47+grazing*.53);
      float stripLight=.30*ridge+.16*fade;
      outgoingLight*=1.-.47*band*steelPanel*milled;
      outgoingLight+=steelPanel*milled*seal*fresnel*tint*(stripLight+.14*cutLine);
      outgoingLight=max(outgoingLight,vec3(.002));
      #include <opaque_fragment>`);
  }
}

let shared;
export function machineFinish(hi,precision=false,satin=false){
  if(precision){
    const mat=new ServiceFinish().copy(machineFinish(true));
    mat.defines={...mat.defines,STAINLESS:satin?1:0};
    mat.envMapIntensity=satin?.76:.72;
    mat.bumpScale=.000058;
    if(!hi)mat.bumpMap=null;
    return mat;
  }
  if(!hi){
    const base=machineFinish(true);
    const ordinary=new T.MeshStandardMaterial().copy(base);
    ordinary.bumpMap=null;return ordinary;
  }
  if(shared)return shared.clone();
  const w=1024,h=1024,hues=new Uint8Array(w*h*4),orm=new Uint8Array(w*h*4);
  let state=130709;
  const rng=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  const grain=Float32Array.from({length:w*64},()=>rng()-.5);
  const byte=v=>Math.round(Math.max(0,Math.min(255,v*255)));
  const {sin,cos,abs}=Math,turn=2*Math.PI/w;
  const sa=Array.from({length:w},(_,x)=>sin(x*turn));
  for(let y=0;y<h;y++){
    const line=rng()-.5;
    for(let x=0;x<w;x++){
      const index=4*(x+w*y),dust=rng()-.5;
      const trace=grain[((y&1023)<<6)+(x>>4)];
      let amp=.905+line*.056+trace*.055+dust*.102,relief=.52+dust*.14+trace*.045;
      let rough=.433+trace*.089+dust*.12,metal=.78;
      if(y>=320&&y<544){
        const f=y+6.5*sa[x]+2*sa[x*4&1023]+1.1*sa[(x*9+5*y)&1023];
        const burl=sin(.1*f+2.2*sa[(x*2+y)&1023]),fibres=cos(f*1.13+2.1*burl)+.54*sin(f*2.66);
        amp=.63+.17*burl+.116*fibres+.14*dust+.08*trace;
        relief=.51+.03*fibres+.1*dust;rough=.47-.03*fibres+.08*dust;metal=.025;
      }else if(y>=544&&y<816){
        const cut=Math.max(0,1-Math.min(abs((x+y)%10-5),abs((x+1024-y)%10-5))*.64);
        amp=.94-.32*cut+.16*dust;relief=.62-.27*cut+.18*dust;rough=.63+.09*cut+.17*dust;metal=.06;
      }else if(y>=816){
        amp=.87+.11*dust;relief=.5+.20*dust;rough=.48+.12*dust;metal=.25;
      }
      hues[index]=hues[index+1]=hues[index+2]=byte(amp);hues[index+3]=255;
      orm[index]=byte(relief);
      orm[index+1]=byte(rough);
      orm[index+2]=byte(metal);
      orm[index+3]=255;
    }
  }
  // Hairline burnishing, barely perceptible changes in specular reflection.
  for(let i=0;i<630;i++){
    const x=rng()*w,y=rng()*275+20,angle=(rng()-.5)*.36,len=4+Math.pow(rng(),4)*86;
    for(let j=0;j<len;j++){
      const k=4*(((x+j)&1023)+Math.round(y+j*angle)*w);
      orm[k]=135+Math.floor(rng()*50);orm[k+1]=58;
      hues[k]=hues[k+1]=hues[k+2]=255;
    }
  }
  function atlas(data,name){
    const t=new T.DataTexture(data,w,h);
    t.name=name;t.wrapS=T.RepeatWrapping;t.anisotropy=4;
    t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
    t.needsUpdate=true;return t;
  }
  // A small number of rubbed patches and oxide freckles, in UV space.
  for(let i=0;i<1400;i++){
    const x=rng()*w,y=8+rng()*289,r=1+rng()*rng()*7.5,pitted=i%7===0;
    for(let j=-8;j<=8;j++)for(let k=-8;k<=8;k++){
      const d=j*j+k*k*2;
      if(d>r*r)continue;
      const n=4*(((x+j)&1023)+Math.floor(y+k)*w);
      const t=(1-d/(r*r))*rng(),v=hues[n]/255;
      hues[n]=byte(v*(1-t*(pitted?.33:.097)));
      hues[n+1]=hues[n+2]=byte(v*(1-t*(pitted?.45:.134)));
      orm[n+1]=byte((orm[n+1]/255)*(1+t*(pitted?.39:-.31)));
    }
  }
  const finish=atlas(orm,'forge-profile');
  shared=new BurnishedSteel({name:'workshop',vertexColors:true,
    map:atlas(hues,'forge-brush'),roughness:1,metalness:1,envMapIntensity:1.24,
    metalnessMap:finish,roughnessMap:finish,bumpMap:finish,bumpScale:.000105});
  return shared.clone();
}
