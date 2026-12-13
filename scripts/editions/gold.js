import * as T from 'three';
// Use the original engraved relief to vary polish, keeping the base colour
// independent of the painted atlas. Local coordinates follow the pose.
export class ImperialGold extends T.MeshPhysicalMaterial {
  copy(other){
    super.copy(other);this.court=other.court;
    if(other.defines.IMPERIAL_DRAGON)this.defines.IMPERIAL_DRAGON=1;
    return this;
  }
  customProgramCacheKey(){return this.map?'imperial-gold-body-2':'imperial-gold-trim-2';}
  onBeforeCompile(shader){
    Object.assign(shader.uniforms,this.court);
    shader.fragmentShader=`
      uniform float ceremony,sweep,laurel,chronos;
      uniform mat3 royalBasis;
    `+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',
      T.ShaderChunk.envmap_physical_pars_fragment
        .replace('textureCubeUV( envMap, worldNormal,','textureCubeUV( envMap, royalBasis * worldNormal,')
        .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',`
          // Two soft reflector strips in world space. Modulate the existing
          // radiance, keeping the PMREM's colour, highlights and occlusion.
          vec3 ray=royalBasis*reflectVec;
          vec4 envMapColor=textureCubeUV(envMap,ray,roughness);
          float elevation=dot(ray,vec3(.19,.962,-.195));
          float blur=.023+roughness*roughness*.94;
          float sky=smoothstep(-blur,blur,elevation-.1);
          float key=1.-smoothstep(.024,.024+blur,abs(elevation-.245));
          float edge=1.-smoothstep(.008,.008+blur,abs(dot(ray,vec3(.61,-.32,.725))+.26));
          float gloss=1.-smoothstep(.11,.44,roughness);
          vec3 radiance=envMapColor.rgb;
          float light=dot(radiance,vec3(.26,.64,.1));
          envMapColor.rgb*=mix(.36,1.32,sky);
          envMapColor.rgb+=vec3(1.,.965,.87)*(.23+min(1.,light))*gloss*(4.2*key+2.7*edge);
        `));
    shader.vertexShader='attribute vec3 artRest;varying vec3 crest;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\ncrest=artRest;');
    shader.fragmentShader='varying vec3 crest;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      // Keep cool sky reflections warm even at grazing angles.
      outgoingLight=mix(outgoingLight,vec3(1.,.63,.14)*dot(outgoingLight,vec3(.55,.7,.12)),.23);
      #include <opaque_fragment>
    `);
    if(!this.map){
      // Fan-cut finish radiates from the centre of the crest. Filter the
      // cuts by pixel width, leaving just the broad reflection at distance.
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec2 radial=vec2(40.6-crest.y,crest.z-.1);
        float angle=atan(radial.y,max(.001,radial.x));
        float rake=angle*198.;
        float cut=cos(rake)*exp(-.43*fwidth(rake));
        float band=pow(.5+.5*cos(10.*angle+3.*normalize(vViewPosition).x),6.);
        float rays=smoothstep(1.5,3.,radial.x)*(1.-smoothstep(5.6,6.4,crest.z));
        totalEmissiveRadiance+=vec3(1.,.59,.085)*rays*(.045+.035*cut+.25*band)*(.72+ceremony);
      `);
      return;
    }
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        vec3 paint=diffuseColor.rgb;
        vec3 p=crest;
        float value=dot(paint,vec3(.34,.54,.12));
        float detail=smoothstep(.05,.29,sqrt(value));
        float polish=smoothstep(.022,.135,value);
        float inlay=smoothstep(.032,.16,paint.b-paint.g*.83);
        // Two interlaced waves are cut into the satin flats. Fade details
        // below the pixel footprint so they won't sparkle when moving.
        float w=p.y*1.22+.37*p.x;
        float v=p.z+.43*p.x;
        float line=abs(fract((v+.32*cos(w))*1.86)-.5);
        float line2=abs(fract((v-.32*cos(w))*1.86)-.5);
        float footprint=fwidth(v)*1.86+.59*fwidth(w);
        float etch=(1.-smoothstep(.036,.08+footprint*.4,min(line,line2)))*
          (1.-smoothstep(.19,.74,footprint))*smoothstep(26.,33.,p.y)*(1.-smoothstep(64.,76.,p.y));
        float grainCoord=32.*v+.18*sin(1.4*p.y);
        float grain=(sin(grainCoord)+.45*sin(1.83*grainCoord))*exp(-.34*fwidth(grainCoord));
        float bevel=max(inlay,polish);
        float shade=(.31+.47*detail+.22*polish+.026*grain)*(1.-.25*etch);
        vec3 bullion=mix(vec3(.94,.44,.064),vec3(1.,.734,.29),.46*detail+.54*bevel);
        diffuseColor.rgb=bullion*shade;
        #ifdef IMPERIAL_DRAGON
          // The source blade has a higher-frequency etched atlas than the
          // other two pieces. Keep the flats warm and the grip in shadow.
          float clearBlade=smoothstep(30.,37.,p.y);
          diffuseColor.rgb=mix(vec3(.22,.078,.009),mix(diffuseColor.rgb,vec3(.94,.54,.083),.35),clearBlade);
        #endif
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.25-.13*bevel+.095*etch+.024*grain,.105,.36);
        #ifdef IMPERIAL_DRAGON
          roughnessFactor=mix(.41,.19-.05*bevel+.044*etch+.011*grain,clearBlade);
        #endif
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Micro-relief follows the original engraving rather than a moving
        // screen-space noise texture. Bound the slope at atlas seams.
        float relief=.048*detail+.032*polish;
        float groove=.034*smoothstep(.04,.18,min(line,line2));
        float resolved=1.-smoothstep(.15,.48,footprint);
        vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
        vec3 dx=cross(sy,normal),dy=cross(normal,sx);
        vec3 slope=(dFdx(relief)+resolved*dFdx(groove))*dx+(dFdy(relief)+resolved*dFdy(groove))*dy;
        #ifdef IMPERIAL_DRAGON
          slope*=.33;
        #endif
        normal=normalize(normal-sign(dot(sx,dx))*slope/max(1e-6,max(length(dx),length(dy))));
      `).replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        float beam=exp(-.067*pow(abs(p.y-sweep),2.))*ceremony;
        float tracer=pow(.5+.5*cos(p.y*.32-chronos*3.7),7.);
        totalEmissiveRadiance+=vec3(1.,.54,.079)*(.036*shade+inlay*(.21+.58*tracer)+etch*.025);
        totalEmissiveRadiance+=vec3(1.,.74,.289)*(beam*(.22+.88*bevel)+laurel*(inlay+.32*polish));
      `);
  }
}
export function uniforms(){
  return {royalBasis:{value:new T.Matrix3()},chronos:{value:0},ceremony:{value:0},sweep:{value:0},laurel:{value:0}};
}
