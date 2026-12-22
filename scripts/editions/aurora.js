import * as T from 'three';
const spectrum=`
  vec3 polar(float f){
    vec3 sea=mix(vec3(.68,.91,1.),vec3(.15,.68,1.),smoothstep(.12,.68,f));
    return mix(sea,vec3(.18,.35,.96),smoothstep(.59,1.,f));
  }`;

// Capture the resolved world once, before the hands, shadows or overlays.
// No readPixels, second scene render, depth changes or feedback from the rig.
// One allocation shared by all three finishes, resized with the drawing buffer.
export function sceneGlass(){
  const frame={value:null},size={value:new T.Vector2()},origin=new T.Vector2();
  const viewport=new T.Vector4();
  function capture(renderer){
    const tex=frame.value;
    if(renderer.getRenderTarget()||renderer.getScissorTest()){
      size.value.set(0,0);return;
    }
    renderer.getCurrentViewport(viewport);
    const w=viewport.z,h=viewport.w;
    if(!w||!h||w>renderer.capabilities.maxTextureSize||h>renderer.capabilities.maxTextureSize){
      size.value.set(0,0);return;
    }
    if(!tex||tex.image.width!==w||tex.image.height!==h){
      tex?.dispose();
      frame.value=new T.FramebufferTexture(w,h);
      frame.value.name='aurora-world-color';
      frame.value.magFilter=frame.value.minFilter=T.LinearFilter;
    }
    origin.set(viewport.x,viewport.y);
    renderer.copyFramebufferToTexture(origin,frame.value);
    size.value.set(w,h);
  }
  return {capture,uniforms:{crystalFrame:frame,crystalSize:size}};
}

class PolarCrystal extends T.MeshPhysicalMaterial{
  copy(m){super.copy(m);this.court=m.court;this.pane=m.pane;return this}
  customProgramCacheKey(){return 'polar-polished-'+(this.pane?'pane':this.map?'body':'trim')+(this.court?.crystalFrame&&this.map?'-live':'')}
  onBeforeCompile(shader,renderer){
    // Retain the source UV mask and, crucially, the live sight fade uniform.
    if(this.pane)this.pane.onBeforeCompile(shader,renderer);
    Object.assign(shader.uniforms,this.court);
    shader.uniforms.tide??={value:new T.Vector2()};
    shader.vertexShader='attribute vec3 artRest; varying vec3 polarPos;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n polarPos=artRest;');
    const live=this.court.crystalFrame&&this.map;
    const sky=T.ShaderChunk.envmap_physical_pars_fragment
      .replace('textureCubeUV( envMap, worldNormal,','textureCubeUV( envMap, royalBasis * worldNormal,')
      .replace('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );',`
        vec3 ray=royalBasis*reflectVec;
        vec4 envMapColor=textureCubeUV(envMap,ray,roughness);
        float h=dot(ray,vec3(.16,.963,.21)),w=.009+roughness*roughness*.78;
        float strip=exp(-abs(h-.31)/w)+.62*exp(-abs(h-.45)/(.48*w));
        float rim=exp(-abs(dot(ray,vec3(-.79,.45,.41))+.28)/w);
        envMapColor.rgb*=.4+.58*smoothstep(-w,w,h);
        envMapColor.rgb+=(vec3(.79,.94,1.)*strip*3.3+vec3(.48,.78,1.)*rim*1.8)*(1.-smoothstep(.24,.51,roughness));
      `);
    shader.fragmentShader=`
      uniform mat3 royalBasis;
      uniform float ceremony,laurel;
      uniform vec2 tide;
      varying vec3 polarPos;
      ${live?'uniform sampler2D crystalFrame; uniform vec2 crystalSize;':''}
    `+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',sky)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 q=polarPos;
        float x=q.y+.19*q.x,y=q.z+.27*q.x;
        float plate=1.,clarity=.86,edgeTrim=0.;
        #ifdef USE_MAP
          vec3 baseRGB=diffuseColor.rgb;
          float luma=sqrt(max(0.,dot(baseRGB,vec3(.32,.56,.12))));
          // Preserve the original engravings and joints as depth, strip
          // all warm pigment. Keep the optical pane on its native UV mask.
          edgeTrim=smoothstep(.04,.33,abs(baseRGB.r-baseRGB.b));
          clarity=.15+.57*smoothstep(.035,.53,luma)+.28*smoothstep(.39,.94,luma);
          clarity=mix(.74,mix(clarity,.74+.24*luma,.63*edgeTrim),.73);
          ${this.pane?'plate=1.-scarLensUv*scarLensCyan;':''}
          vec3 ice=mix(vec3(.012,.067,.16),vec3(.53,.825,1.),clarity*clarity);
          diffuseColor.rgb=mix(baseRGB,ice*(.10+.28*clarity),plate);
        #endif
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.034*(1.-clarity)-.014*edgeTrim,.085,.27);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 eye=normalize(vViewPosition);
        // On mirrored or double-sided source islands the authored shading
        // normal can face into the volume. Always enter through the near side.
        vec3 surface=dot(normal,eye)<0.?-normal:normal;
        float facing=clamp(dot(surface,eye),0.,1.);
        float bevel=pow(1.-facing,3.);
        // The polished front follows the authored surface exactly. Fine
        // texture markings affect absorption, never the ray direction.
        vec3 inside=refract(-eye,surface,.63);
        vec2 bend=inside.xy+.63*eye.xy;
        float path=1./max(.63,-dot(inside,surface));
        float depth=(.63+.62*(1.-clarity)+.07*edgeTrim)*path;
        // Three wide, longitudinal planes under the polish. Keep the
        // centre clear. Filter both transitions at grazing angles.
        float ridge=y+.075*(x-42.)+.66*bend.y;
        float width=.43+min(1.5,fwidth(ridge));
        float lower=1.-smoothstep(-2.6-width,-2.6+width,ridge);
        float upper=smoothstep(1.85-width,1.85+width,ridge);
        vec2 slope=lower*vec2(.068,-.15)+upper*vec2(-.053,.13);
        vec3 exitFace=normalize(surface+vec3(slope,0.));
        float cost=clamp(-dot(inside,exitFace),0.,1.);
        float tir=1.-smoothstep(.70,.89,cost);
        // The thinner blade has a wider clear table and shorter light path.
        #ifdef POLAR_BLADE
          depth*=.73;
          tir*=.61;
          bevel*=.68;
        #endif
        vec3 bounce=reflect(inside,exitFace);
        vec3 skyRay=royalBasis*inverseTransformDirection(bounce,viewMatrix);
        float windowLight=.5+.5*skyRay.y;
        #if defined(USE_ENVMAP) && defined(ENVMAP_TYPE_CUBE_UV)
          vec3 through=textureCubeUV(envMap,skyRay,.09).rgb;
          windowLight+=.63*min(2.,dot(through,vec3(.21,.72,.07)));
        #endif
        vec3 attenuation=exp(-depth*vec3(.81,.325,.059));
        float glint=pow(max(0.,dot(skyRay,vec3(.27,.853,.447))),96.);
        float flash=exp(-abs(skyRay.y-.38)*29.);
        float wave=exp(-.49*abs(x+.35*y-(19.+57.*tide.x)))*tide.y;
        float brilliance=.06+.20*windowLight+.14*tir+.34*flash;
        vec3 body=attenuation*brilliance*(.18+.82*clarity);
        vec3 rim=vec3(.62,.85,1.)*(.41*bevel+.41*wave+.15*laurel+
          glint*(1.48+1.2*ceremony));
        totalEmissiveRadiance+=plate*(body+rim);
      `)
      .replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        ${live?`
        // The framebuffer has already been tone mapped. Decode it once
        // and mix in display-linear space, leaving the sight pane alone.
        if(crystalSize.x>0. && plate>.5){
          vec2 screen=gl_FragCoord.xy/crystalSize;
          // Use the smooth optical path instead of texture brightness
          // so an engraved line cannot break a straight background edge.
          float magnify=clamp(.042/max(.18,vViewPosition.z),.045,.098)*path;
          vec2 delta=(bend*.78+slope*.43)*magnify*vec2(crystalSize.y/crystalSize.x,1.);
          vec2 sampleUV=screen+delta;
          vec2 border=min(sampleUV,1.-sampleUV);
          float valid=smoothstep(.0,.046,min(border.x,border.y));
          vec2 dispersion=delta*.023;
          vec3 background=vec3(texture2D(crystalFrame,sampleUV-dispersion).r,
                               texture2D(crystalFrame,sampleUV).g,
                               texture2D(crystalFrame,sampleUV+dispersion).b);
          background=pow(background,vec3(2.2))*attenuation;
          float transmit=.89*valid*(1.-.83*tir)*(1.-.79*bevel)
            *(.49+.51*clarity);
          float sparkle=clamp(glint+flash*.47+wave*.55+laurel*.23,0.,1.);
          vec3 shell=gl_FragColor.rgb*mix(vec3(.31,.58,.87),vec3(1.),max(clarity,sparkle));
          gl_FragColor.rgb=mix(shell,background,transmit*(1.-.88*sparkle));
        }`:''}
      `);
  }
}

export function crystal(u,map,role){
  u.tide={value:new T.Vector2()};
  const m=new PolarCrystal({name:'aurora-'+role,map,metalness:0,roughness:.108,
    ior:1.59,envMapIntensity:.91,clearcoat:.35,clearcoatRoughness:.074,side:T.DoubleSide});
  if(role==='knife')m.defines.POLAR_BLADE=1;
  m.court=u;return m;
}

// World-space veil, one transparent draw per live event. A narrow white
// star erupts first, then the folded vertical curtains rise into stardust.
export function createCurtain(){
  const age={value:0},tier={value:1},critical={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{age,tier,critical},transparent:true,premultipliedAlpha:true,
    depthTest:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 coord;
      varying float clarity;
      void main(){
        coord=uv*2.-1.;
        // Keep the close-range veil translucent without changing its footprint.
        clarity=.34+.66*smoothstep(.9,2.9,-modelViewMatrix[3].z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float clarity;
      uniform float age,tier,critical;
      ${spectrum}
      float hash(vec2 v){return fract(52.982*fract(dot(v,vec2(.06711,.005837))));}
      float star(vec2 p){
        vec2 a=abs(p);
        return exp(-25.*length(p))+exp(-125.*min(a.x,a.y)-5.*max(a.x,a.y));
      }
      void main(){
        float t=age;
        float life=smoothstep(0.,.05,t)*(1.-smoothstep(.54,1.,t));
        vec2 p=coord;
        float x=p.x,y=p.y;
        float spread=.18+.82*(1.-pow(1.-t,5.));
        float mask=1.-smoothstep(.68*spread,.99*spread,abs(x));
        float edge=mask*(1.-smoothstep(.7,.99,abs(y)));
        if(edge<.001)discard;
        vec3 color=vec3(0.);
        float opacity=0.;
        for(int i=0;i<3;i++){
          float j=float(i),drift=x*6.3+t*3.1+j*2.1;
          float h=y+.29-.34*t+.12*sin(drift)+.068*sin(2.4*drift+j)-.15*j;
          float folded=x*31.+4.*sin(drift)+sin(3.*drift)+t*6.+j+h*.95;
          float filaments=.34+.4*pow(.5+.5*cos(folded),2.)+.26*pow(.5+.5*cos(4.1*folded),4.);
          float top=.38+.18*sin(drift*1.4)+.09*cos(folded)+.11*tier;
          float glow=exp(-abs(h)*19.);
          float rays=smoothstep(-.028,.024,h)*(1.-smoothstep(.0,top,h))*filaments;
          float arc=exp(-abs(h)*111.);
          float amount=i==0?1.:i==1?.68:.29*(tier-1.);
          vec3 hue=polar(.5+.49*sin(x*3.6-2.*t+j*2.1+h*3.));
          color+=amount*(hue*(rays*1.45+.53*glow)+vec3(.72,.94,1.)*arc*.83);
          opacity+=amount*(rays*.83+.64*glow);
        }
        vec2 grid=(p-vec2(.024*sin(8.*t+8.*y),.72*t))*vec2(17.,12.);
        float seed=hash(floor(grid));
        vec2 dust=fract(grid)-vec2(.22+.56*seed,.22+.56*fract(seed*47.));
        float stars=step(.68-.086*tier,seed)*pow(.5+.5*cos(seed*123.+t*16.),3.)*star(dust*1.65);
        float burst=exp(-4.5*abs(t-.14));
        vec2 center=p-vec2(0.,.045*t);
        float ray=star(center*vec2(.76,.53))+.37*star(mat2(.71,.71,-.71,.71)*center*1.64);
        float flash=burst*(ray*(2.6+critical)+.68*exp(-length(p)*6.));
        color+=vec3(.86,.97,1.)*(stars*1.9+flash);
        opacity+=flash+stars;
        gl_FragColor=vec4(color,min(.95,opacity))*edge*life*clarity;
      }`
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2.32,2.02),material);
  mesh.name='aurora-award';mesh.renderOrder=6;
  return {mesh,age,tier,critical};
}
