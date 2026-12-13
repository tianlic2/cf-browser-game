// A shared eclipsed accretion disk. The disk is evaluated analytically in
// its own tilted frame. Each piece of debris follows a separate 3D trajectory.
import * as T from 'three';

const disk=new T.PlaneGeometry(2,2);
const debris=(()=>{
  const points=[],seeds=[],indices=[];
  for(let i=0;i<104;i++){
    const n=points.length/3;
    for(let j=0;j<=7;j++){
      for(const side of [-1,0,1]){
        points.push(j/7,side,i);
        seeds.push((i*.61803399)%1,(i*.41421356)%1,(i*.7548777)%1);
      }
      if(j)for(let k=0;k<2;k++){
        const p=n+(j-1)*3+k;
        indices.push(p,p+3,p+1,p+1,p+3,p+4);
      }
    }
  }
  const g=new T.BufferGeometry().setIndex(indices);
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(seeds,3));
  return g;
})();

// Draw and inspect are part of the inlay itself. The two faces use the
// same coordinates as the sculpted bezel. There is no camera-facing plane
// in the first-person scene, even when the emblem turns edge-on.
export function bindHorizon(material,u,center,radius,knife){
  const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-etched-horizon';
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.uniforms.setting={value:new T.Vector4(center.x,center.y,1/radius,knife?1:0)};
    shader.uniforms.tide=u.tide;
    shader.vertexShader='uniform vec4 setting; varying vec2 bezelUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        bezelUV=(artRest.yz-setting.xy)*setting.z;
      `);
    shader.fragmentShader='varying vec2 bezelUV; uniform vec2 tide;\n'+shader.fragmentShader
      .replace('#include <dithering_fragment>',`
        #include <dithering_fragment>
        if(tide.y>0.){
          float ageFX=tide.x;
          vec2 localFX=mat2(.932,-.362,.362,.932)*bezelUV;
          float radiusFX=length(localFX);
          float ringFX=.46*(.58+.42*smoothstep(.06,.34,ageFX))*(1.-.62*smoothstep(.63,.94,ageFX));
          float arcFX=atan(localFX.y,localFX.x+.0001);
          float boundaryFX=abs(radiusFX-ringFX);
          float hotFX=exp(-22.*boundaryFX);
          float haloFX=exp(-6.3*boundaryFX);
          float streamFX=length(localFX*vec2(1.,4.4));
          float discFX=exp(-3.4*abs(streamFX-ringFX*1.42))*smoothstep(.23,.56,streamFX)
            *(1.-smoothstep(-.04,.025,localFX.y)*(1.-smoothstep(.28,.5,abs(localFX.x))));
          float gasFX=.65+.35*sin(29.*streamFX+3.*sin(arcFX*3.+ageFX*11.)-ageFX*25.);
          float edgeFX=pow(.5+.5*cos(arcFX*2.+ageFX*10.),6.);
          float fallFX=exp(-.135*radiusFX);
          float streakFX=exp(-2.9*abs(radiusFX-10.*(1.-smoothstep(.01,.57,ageFX))));
          float releaseFX=exp(-2.6*abs(radiusFX-9.*smoothstep(.54,.96,ageFX)));
          vec3 colorFX=gl_FragColor.rgb*(1.-.98*(1.-smoothstep(ringFX-.08,ringFX,radiusFX)));
          colorFX+=vec3(.39,.065,1.)*(haloFX*.8+discFX*gasFX*1.7+.17*fallFX);
          colorFX+=vec3(.74,.87,1.)*((.53+edgeFX)*hotFX+.7*discFX*gasFX*gasFX);
          colorFX+=vec3(.58,.35,1.)*(.81*streakFX+.58*releaseFX)*fallFX;
          gl_FragColor.rgb=mix(gl_FragColor.rgb,colorFX,tide.y);
        }
      `);
  };
}

export function setTide(u,phase,select,inspect){
  const smooth=T.MathUtils.smoothstep;
  const strength=(select?1:inspect?.79:0)*smooth(phase,.015,.29)*(1-smooth(phase,.63,.98));
  u.tide.value.set(phase,strength);
}

// The kill marker faces the viewer, but all lengths below are in local
// world units, including the depth of the infalling fragments.
const space=`
  uniform float phase,lean,tier;
  mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  vec4 projectHole(vec3 point){
    point.xy=turn(lean+.095*sin(phase*6.283)+.058*(tier-1.))*point.xy;
    return projectionMatrix*modelViewMatrix*vec4(point,1.);
  }`;

const fragment=`
  varying vec2 v;
  uniform float phase,tier,critical;
  float fall(float d,float width){return exp(-abs(d)/width);}
  float band(float x,float t){
    float b=sin(x*91.+t)*.43+sin(x*157.-t*1.4)*.28+cos(x*280.+t*2.)*.16;
    return .75+.28*b;
  }
  // Differential rotation: inner filaments travel faster than outer gas.
  float gas(float r,vec2 dir,float clock){
    float a=clock/(.25+r)+14.*r;
    vec2 w=vec2(cos(a),sin(a));
    float eddy=dot(w,dir);
    float streak=sin(38.*eddy+12.*r+clock)*.16+cos(11.*eddy-22.*r)*.4;
    return band(r+.014*eddy+.012*streak,clock)*(.93+.46*streak+.18*eddy);
  }
  void main(){
    float age=phase;
    float grow=smoothstep(.01,.25,age);
    float closeHole=smoothstep(.56,.855,age);
    float scale=(.04+.96*grow)*(1.-.985*closeHole)*(1.+.13*fall(age-.21,.065));
    float clock=age*(5.8+tier*.6)+closeHole*2.8;
    float flash=fall(age-.824,.073);
    float dist=length(v);
    vec2 q=v/max(.019,scale);
    float r=length(q);
    vec2 dir=q/max(.0001,r);
    float x=q.x,y=q.y;
    float aa=clamp(fwidth(r),.002,.045);
    float voidMask=1.-smoothstep(.237-aa*.5,.238+aa,r);
    float photon=fall(r-.238,.005+.31*aa);
    float innerRim=fall(r-.248,.032);
    float angle=atan(y,x+.000001);
    float doppler=.81+.36*dir.x;
    // Direct, nearly edge-on disk. Its back side vanishes behind the
    // shadow, and is seen again as two curved images above and below.
    float slope=.216+.058*sin(phase*4.7);
    vec2 plane=vec2(x,(y+.008)/slope);
    float pr=length(plane);
    float nearGas=gas(pr,plane/max(.0001,pr),clock);
    float front=smoothstep(.292,.36,pr)*(1.-smoothstep(.54,.914,pr));
    front*=1.-smoothstep(-.028,.035,y)*(1.-smoothstep(.24,.47,abs(x)));
    float frontHeat=front*nearGas*(.54+fall(pr-.388,.092)*1.38+fall(pr-.62,.012)*.48);
    float lift=dir.y>.0?.092:.039;
    float lens=r-lift*abs(dir.y);
    float lensed=gas(lens*1.95,dir,clock*.84);
    float farGas=fall(lens-.257,.039)*(1.-voidMask)*lensed;
    farGas*=mix(.52,1.6,smoothstep(-.06,.1,dir.y));
    float thin=fall(lens-.306,.005+.26*aa)*(.63+.29*cos(angle*7.-clock));
    float plasma=(innerRim*.63+farGas+.7*thin+frontHeat)*doppler;
    float spark=fall(length(q-vec2(.235,.048)),.038)+.7*fall(length(q+vec2(.237,.014)),.041);
    float aura=fall(r-.25,.159)*(1.-voidMask);
    float jet=fall(y,.012)*fall(x,.6);
    float flare=fall(y-.048,.005)*fall(x-.235,.43);
    float heat=plasma+photon*1.56+spark+jet*.45+flare*.68;
    vec3 violet=mix(vec3(.32,.038,.98),vec3(.57,.15,1.),.5+.5*dir.x);
    vec3 col=vec3(.012,.004,.038)+violet*(.92*heat+.34*aura);
    col+=vec3(.67,.84,1.)*smoothstep(.64,1.71,heat);
    col+=vec3(.11,.48,.85)*thin*(1.-dir.x);
    // A deep central shadow, crossed only by the foreground belt.
    col=mix(col,vec3(.006,.002,.022)+vec3(.045,.007,.1)*pow(min(1.,r/.239),5.),
      voidMask*(1.-smoothstep(0.,.33,frontHeat))*(1.-smoothstep(.06,.65,photon)));
    float a=min(1.,voidMask+.44*aura+1.74*heat+front*.6);
    float boundary=1.-smoothstep(.82,.99,r);
    a*=boundary*smoothstep(.00,.07,age)*(1.-smoothstep(.77,.86,age));
    float wave=fall(dist-(.155+.74*smoothstep(.035,.385,age)),.008)*(1.-smoothstep(.09,.39,age));
    float shock=fall(dist-(.035+.74*smoothstep(.80,1.,age)),.013)*smoothstep(.79,.84,age);
    float star=flash*(fall(v.y,.008)*fall(v.x,.46)*2.5+fall(dist,.095)*2.6+fall(v.x,.008)*fall(v.y,.24));
    float jets=fall(v.x,.008+.024*abs(v.y))*fall(abs(v.y)-.38,.14)*(.42+.58*critical+.44*(tier-1.));
    jets*=smoothstep(.32,.50,abs(v.y))*scale*(.29+.29*tier);
    float ripple=(wave*.72+shock*.96);
    float tidal=fall(dist-.58-.11*sin(age*9.),.009)*smoothstep(.32,.9,cos(angle*3.+clock*2.));
    // A spiralling front followed by the last outward pulse. Short
    // ion trails are broken by angle rather than a uniform solid ring.
    float shear=angle+4.7*dist+clock*.4;
    float lanes=pow(.5+.5*cos(6.*shear+sin(9.*angle)),5.);
    float plasmaArc=fall(dist-.52*scale,.16)*lanes*scale;
    float outer=fall(dist-.92*smoothstep(.04,.46,age),.021)*fall(age-.26,.15);
    float polar=fall(v.x,.012+.036*abs(v.y))*fall(abs(v.y)-.51,.19)
      *smoothstep(.27,.48,abs(v.y))*scale;
    float fragments=pow(max(0.,cos(29.*angle+sin(11.*angle)*4.)),9.)
      *fall(dist-.74*smoothstep(.78,1.,age),.115)*smoothstep(.78,.88,age);
    float glow=star*1.36+ripple+jets*1.4+tidal*scale*.44*(tier-1.)
      +.59*plasmaArc+.53*outer+polar*(.64+.29*tier)+.85*fragments;
    vec3 burst=vec3(.61,.29,1.)+vec3(.39,.76,1.)*min(1.,star+.6*jets);
    col=mix(col,burst,clamp(glow,0.,1.));
    float opacity=max(a,min(1.,glow))*(1.-smoothstep(.93,1.,age))*(1.-smoothstep(.91,.999,dist));
    // Soften extremely close overlays without changing their angular size.
    float nearFade=mix(.50,1.,smoothstep(.38,2.5,1./gl_FragCoord.w));
    gl_FragColor=vec4(col,opacity*nearFade);
  }`;

const dustVertex=space+`
  attribute vec3 seed;
  varying vec4 trail;
  varying float shine;
  void main(){
    float age=phase,t=position.x,side=position.y;
    float k=seed.x,h=seed.y,l=seed.z;
    float flow=clamp((age-.16*k)*1.37,0.,1.);
    float collapse=smoothstep(.48,.856,age);
    float arrival=clamp(flow+collapse*.5,0.,1.);
    float tail=(.13+.34*h)*arrival;
    float time=max(0.,arrival-tail*t);
    float radius=(.41+.61*l)*(1.-.79*time)*(1.-.83*collapse);
    float theta=k*6.2831853+time*(.95+1.74*l)+time*time*2.1;
    float launch=smoothstep(.002,.26,age);
    float needle=step(.42,l);
    float width=(.007+.019*h)*(1.4-needle*.75)*(1.-.73*t);
    float spike=1.-abs(t*2.-1.);
    width*=mix(spike,1.,needle);
    float y=mix(.83,.24,launch)*(.41+1.14*h);
    vec3 pos=vec3(cos(theta)*radius,sin(theta)*radius*y,.16*sin(theta)*radius);
    pos.xy+=turn(theta)*vec2(width*side,0.);
    pos.y+=(h-.53)*.43*(1.-time);
    pos.xy*=.91+.1*tier;
    gl_Position=projectHole(pos);
    float fade=smoothstep(.01+.19*k,.24+.16*k,age)*(1.-smoothstep(.61,.82,age));
    trail=vec4(t,side,needle,fade);
    shine=.5+.5*cos(h*55.+age*18.);
  }`;
const dustFragment=`
  varying vec4 trail;varying float shine;
  void main(){
    float t=trail.x,w=trail.y;
    vec3 tint=mix(vec3(.21,.036,.69),vec3(.64,.52,1.),shine);
    vec3 color=mix(tint,vec3(.86,.94,1.),pow(1.-t,6.)+.24*(1.-abs(w)));
    color=mix(mix(vec3(.035,.01,.13),color,step(.0,w)),color,trail.z);
    float a=trail.w*(1.-t*t)*mix(1.,1.-abs(w)*.87,trail.z);
    gl_FragColor=vec4(color,a);
  }`;

export function createMark(){
  const age={value:0},tier={value:1},critical={value:0};
  const uniforms={phase:age,age,tier,critical,lean:{value:.24}};
  function surface(g,vert,frag,order){
    const m=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=order;return o;
  }
  const mesh=surface(disk,space+`varying vec2 v;void main(){v=position.xy;gl_Position=projectHole(position);}`,fragment,6);
  const cloud=surface(debris,dustVertex,dustFragment,5);
  cloud.name='eclipse-infall';mesh.add(cloud);
  mesh.name='eclipse-award';
  return {mesh,age,tier,critical,start:0};
}
