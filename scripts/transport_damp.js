// The deck BRDF and the reflection ray use the same world-space water surface.
export const deckFilmGLSL = `
uniform float uShipSurfaceTime;
uniform int uShipFilmImpactCount;
uniform vec4 uShipFilmImpacts[6];
vec2 shipImpactWaves(vec2 point){
  vec2 slope=vec2(0.);
  for(int index=0;index<6;index++){
    if(index>=uShipFilmImpactCount)break;
    vec4 impact=uShipFilmImpacts[index];
    float age=uShipSurfaceTime-impact.z;
    if(age<0. || age>.46)continue;
    vec2 delta=point-impact.xy;
    float radius=length(delta);
    float band=(radius-.045-age*.96)*65.;
    if(abs(band)>5.)continue;
    slope+=delta/max(radius,.015)*sin(2.4*band)*exp(-.33*band*band)
      *(1.-smoothstep(.035,.46,age))*.32*impact.w;
  }
  return slope;
}
vec2 shipRainRing(vec2 p,float offset){
  vec2 cell=floor(p/.73),v=p-.73*(cell+.5);
  float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
  float age=mod(uShipSurfaceTime+seed*2.7+offset,1.45+seed*.9);
  float r=length(v),radius=age*.67;
  float band=(r-radius)*83.;
  float shape=band*exp(-band*band*.5);
  float fade=(1.-smoothstep(.12,.42,age))*smoothstep(0.,.035,age);
  return v/max(r,.015)*shape*fade*.07;
}
vec2 shipFilmSlope(vec2 p){
  vec2 swell = .014*sin(dot(p,vec2(1.3,2.4))-uShipSurfaceTime*1.5)*vec2(.48,.88)
             + .008*sin(dot(p,vec2(-3.4,1.65))+uShipSurfaceTime*2.1)*vec2(-.90,.44);
  return swell + shipRainRing(p,0.) + .65*shipRainRing(p+vec2(.31,.43),.71) + shipImpactWaves(p);
}`;

// Added after the underlying material's colour, normal and wear adjustments.
// vShipLightPosition is the game-space position from lightTransportSurfaces,
// also correct for instanced hatch covers and the moving corner sheets.
export function dampenTransportMaterial(material, mask, finish,clock={value:0}) {
  const previous=material.onBeforeCompile;
  const previousKey=material.customProgramCacheKey();
  const cloth=finish==='side' || finish==='top' || finish==='sheet';
  const impactCount={value:0}, impacts={value:new Float32Array(24)};
  if(finish==='deck'){
    let cursor=0;
    material.userData.filmUniforms={uShipSurfaceTime:clock,uShipFilmImpacts:impacts,uShipFilmImpactCount:impactCount};
    material.userData.addWetImpact=(point,strength=1)=>{
      const start=cursor*4;
      impacts.value[start]=point.x;
      impacts.value[start+1]=point.z;
      impacts.value[start+2]=clock.value;
      impacts.value[start+3]=strength;
      cursor=(cursor+1)%6;
      impactCount.value=Math.min(6,impactCount.value+1);
    };
    material.userData.clearWetImpacts=()=>{impactCount.value=0;cursor=0;};
  }
  material.onBeforeCompile=function(shader,renderer) {
    previous.call(this,shader,renderer);
    shader.uniforms.uRainCover={value:mask};
    shader.fragmentShader='uniform sampler2D uRainCover;\n'+shader.fragmentShader;
    if(finish==='deck'){
      Object.assign(shader.uniforms,material.userData.filmUniforms);
      shader.fragmentShader=`${deckFilmGLSL}
        float shipFilmHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float shipFilmPatch(vec2 p){
          vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(shipFilmHash(a),shipFilmHash(a+vec2(1.,0.)),f.x),
            mix(shipFilmHash(a+vec2(0.,1.)),shipFilmHash(a+1.),f.x),f.y);
        }
\n`+shader.fragmentShader;
    }
    const coverage=cloth ? `
      // Read just outside the formed canvas, so its own brush does not
      // shelter its side. Real overhead boxes still occlude the sky.
      vec2 outside=worldFace.xz*.36;
      vec2 uvRain=(vShipLightPosition.xz+outside+vec2(24.,76.))/vec2(48.,152.);
      float canopy=texture2D(uRainCover,uvRain).r*40.-4.;
      float open=1.-smoothstep(.16,.38,canopy-vShipLightPosition.y);
      float crown=clamp(worldFace.y,0.,1.);
      float falling=smoothstep(.40,2.65,vShipLightPosition.y);
      float edge=dot(vShipLightPosition.xz,vec2(.73,.68));
      float runoff=.5+.5*sin(edge*7.3+.64*sin(edge*3.8)+.52*vShipLightPosition.y);
      float wet=open*mix(falling*(.42+.36*runoff),1.,crown);
      ${finish==='side' ? 'wet*=smoothstep(.02,.35,texelRoughness.r);' : ''}
      diffuseColor.rgb*=1.-wet*.30;
      roughnessFactor=mix(roughnessFactor,min(roughnessFactor,max(.63,roughnessFactor-.16)),wet);
    ` : `
      vec2 uvRain=(vShipLightPosition.xz+vec2(24.,76.))/vec2(48.,152.);
      vec2 rainCover=texture2D(uRainCover,uvRain).rg;
      float canopy=rainCover.r*40.-4.;
      float open=1.-smoothstep(.14,.36,canopy-vShipLightPosition.y);
      float foot=smoothstep(.22,.78,rainCover.g*1.5);
      float wet=open*max(foot,smoothstep(.16,.5,vShipLightPosition.y))*smoothstep(.72,.98,worldFace.y);
      ${finish==='deck' ? 'wet*=mix(.54,.98,smoothstep(.42,.76,grain))*(1.-.43*dust);' : ''}
      ${finish==='deck' ? `
        // One water level drives the dark damp margin, thin film and standing
        // water. The existing steel grain breaks the shoreline at close range.
        float basin=shipFilmPatch(vShipLightPosition.xz*.43);
        float level=basin-.56+(grain-.5)*.17+(wear-.5)*.12;
        float edgeAA=min(.07,fwidth(level));
        float soaked=wet*smoothstep(-.23-edgeAA,.015+edgeAA,level);
        float wetFilm=wet*smoothstep(-.035-edgeAA,.09+edgeAA,level);
        diffuseColor.rgb*=1.-.13*wet-.19*soaked-.09*wetFilm;
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.63),wet);
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.35),soaked);
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.17),wetFilm);
      ` : `
        diffuseColor.rgb*=1.-.25*wet;
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,max(.60,roughnessFactor-.17)),wet);
      `}
    `;
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>',
      `vec3 worldFace=inverseTransformDirection(normalize(vNormal),viewMatrix);
       if (dot(worldFace,cameraPosition-vShipLightPosition)<0.) worldFace=-worldFace;
       ${coverage}
       #include <metalnessmap_fragment>`);
    if(finish==='deck')shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      // Perturb the steel itself; roof and dry margins remain motionless.
      vec2 ripple=shipFilmSlope(vShipLightPosition.xz);
      normal=normalize(mix(normal,nonPerturbedNormal,.16*soaked+.72*wetFilm)+mat3(viewMatrix)*vec3(ripple.x,0.,ripple.y)*(.16*soaked+.84*wetFilm));
      #include <emissivemap_fragment>`);
  };
  material.customProgramCacheKey=()=>previousKey+'-rain-damp-'+finish+(finish==='deck'?'-graded-film-2':'');
}
