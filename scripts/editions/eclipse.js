import * as T from 'three';
class NightMetal extends T.MeshPhysicalMaterial{
  copy(other){super.copy(other);this.court=other.court;return this;}
  customProgramCacheKey(){return this.map?'eclipse-atlas-2':'eclipse-filigree-2'}
  onBeforeCompile(shader){
    Object.assign(shader.uniforms,this.court);
    shader.vertexShader='attribute vec3 artRest; varying vec3 nightPos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nnightPos=artRest;');
    const env=T.ShaderChunk.envmap_physical_pars_fragment
      .replace('textureCubeUV( envMap, worldNormal,','textureCubeUV( envMap, royalBasis * worldNormal,')
      .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',`
        vec3 ray=royalBasis*reflectVec;
        vec4 envMapColor=textureCubeUV(envMap,ray,roughness);
        float blur=.027+roughness*roughness*1.34;
        float key=exp(-abs(dot(ray,vec3(.38,.88,-.28))-.35)/blur);
        float rim=exp(-abs(dot(ray,vec3(-.78,.156,.605))+.41)/blur);
        float gloss=1.-smoothstep(.16,.5,roughness);
        // Broad sky, a darker horizon break and a pair of narrow reflected strips.
        float horizon=dot(ray,vec3(.11,.984,.14));
        float strip=exp(-abs(horizon-.16)/(.012+roughness*roughness*.45));
        float slit=exp(-abs(horizon-.24)/(.008+roughness*roughness*.21));
        envMapColor.rgb*=mix(.31,1.04,smoothstep(-blur,blur,horizon));
        envMapColor.rgb+=gloss*(vec3(.86,.95,1.)*(key*3.8+strip*4.2+slit*1.8)+vec3(.56,.30,1.)*rim*2.55);
      `);
    shader.fragmentShader=`
      uniform mat3 royalBasis;
      uniform float ceremony,sweep,laurel,chronos;
      varying vec3 nightPos;
    `+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',env)
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 q=nightPos;
        float t=q.y*.82+q.x*.36;
        float phase=q.z+.32*q.x+.26*sin(t);
        float groove=abs(fract(phase*1.72)-.5);
        float footprint=fwidth(phase)*1.72;
        float etch=(1.-smoothstep(.016,.047+.42*footprint,groove))*exp(-2.9*footprint);
        // Brushing follows the rest surface even on a moving part. Suppress
        // frequencies above a pixel instead of resolving them as glitter.
        float axis=q.z+.61*q.x;
        float cutAxis=axis*19.+.14*sin(q.y*1.3);
        float brush=sin(cutAxis)*exp(-.72*fwidth(cutAxis));
        brush+=.53*sin(axis*42.+1.4*sin(axis*12.))*exp(-.64*fwidth(axis)*42.);
        float flute=(axis+.055*sin(q.y*2.1)+.12*cos(q.y*.87))*4.1;
        float lip=abs(fract(flute)-.5);
        float filigree=(1.-smoothstep(.018,.078+.35*fwidth(flute),lip))*exp(-3.1*fwidth(flute));
        float relief=etch*.038+filigree*.009+brush*.002;
        float bright=.0;
        #ifdef USE_MAP
          float luma=sqrt(max(0.,dot(diffuseColor.rgb,vec3(.43,.46,.11))));
          bright=smoothstep(.59,.94,luma);
          vec3 dark=mix(vec3(.008,.009,.018),vec3(.044,.051,.082),smoothstep(.04,.6,luma));
          vec3 silver=vec3(.76,.81,.92);
          diffuseColor.rgb=mix(dark,silver,pow(bright,3.)*.89);
          diffuseColor.rgb+=vec3(.06,.04,.14)*etch*(.17+bright);
        #endif
        diffuseColor.rgb*=1.+.081*brush-.27*filigree-.31*etch;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 ux=dFdx(-vViewPosition),uy=dFdy(-vViewPosition);
        vec3 rv=cross(uy,normal),ru=cross(normal,ux);
        float jac=dot(ux,rv);
        vec3 slope=(rv*dFdx(relief)+ru*dFdy(relief))*sign(jac);
        normal=normalize(normal-slope*(.009/max(abs(jac),1.e-9))/(1.+.24*length(slope)/max(abs(jac),1.e-9)));
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.112*bright+.094*etch+.044*brush+.07*filigree,.095,.48);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float crest=exp(-.33*abs(q.y-sweep));
        float current=.5+.5*cos(t*1.35-chronos*2.3);
        float veins=etch*pow(current,4.)*(.31+smoothstep(.16,.64,bright));
        float orbit=abs(q.z+.54*sin(q.y*.32)-.7);
        float line=exp(-6.*orbit)*(.42+.58*current)+.18*exp(-1.12*orbit);
        totalEmissiveRadiance+=vec3(.30,.079,1.)*(line+.085*filigree);
        float glint=exp(-2.6*abs(q.y-sweep+.8*q.z));
        totalEmissiveRadiance+=vec3(.30,.064,1.)*(veins*(.34+laurel)+
          (ceremony*crest+laurel*.32)*(.09+.7*bright+.59*etch));
        totalEmissiveRadiance+=vec3(.66,.81,1.)*glint*ceremony*(.33+1.9*bright+filigree);
      `);
  }
}
export function night(u,map,role){
  const m=new NightMetal({name:'eclipse-'+role,map,metalness:.985,roughness:.273,
    anisotropy:.38,envMapIntensity:1.22,clearcoat:.085,clearcoatRoughness:.19,side:T.DoubleSide});
  m.court=u;return m;
}
