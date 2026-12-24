import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {zeusOptic} from './catalog.js';
import {lustre} from './relief.js';

// A repeatable cloud bank, shared by the two view rigs. Bake once, not per frame.
let clouds;
export function vapour(){
  if(clouds)return clouds;
  const size=128,data=new Uint8Array(size*size),field=new Float32Array(data.length);
  let seed=173;
  const smooth=x=>x*x*(3-2*x);
  for(let n=4;n<=64;n*=2){
    const amplitude=Math.pow(4/n,.72);
    const wind=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x*n/size,v=y*n/size,i=u|0,j=v|0;
      const a=smooth(u-i),b=smooth(v-j),row=j*n,next=((j+1)%n)*n,k=(i+1)%n;
      field[x+size*y]+=amplitude*((wind[row+i]*(1-a)+wind[row+k]*a)*(1-b)+(wind[next+i]*(1-a)+wind[next+k]*a)*b);
    }
  }
  for(let i=0;i<data.length;i++)data[i]=T.MathUtils.clamp((field[i]-.45)*191,0,255);
  clouds=new T.DataTexture(data,size,size,T.RedFormat);
  clouds.wrapS=clouds.wrapT=T.RepeatWrapping;
  clouds.magFilter=T.LinearFilter;clouds.minFilter=T.LinearMipmapLinearFilter;
  clouds.generateMipmaps=true;clouds.needsUpdate=true;
  return clouds;
}

// Two depths of storm clouds and a fork under the enamel. The two moving
// assemblies keep independent local coordinates even when the mag is out.
const weather=`
  vec2 q=vec2(-vChase.z,vChase.y)*vec2(.011,.018);
  float clockT=zeusWeather.x;
  float dusk=zeusWeather.y;
  float heat=zeusWeather.z;
  float spark=zeusWeather.w;
  vec2 flowDir=vec2(clockT*.048,-.015*clockT);
  vec2 bend=normal.xy*.074;
  float high=texture2D(vapourMap,q*.57+flowDir+bend).r;
  float low=texture2D(vapourMap,q*.84-flowDir*.56+bend*.23+high*.12).r;
  float field=low*.46+high*.68;
  float ridge=smoothstep(.31,.89,field);
  vec3 air=mix(vec3(.003,.012,.062),vec3(.033,.14,.33),ridge);
  vec3 sunlit=mix(vec3(.11,.28,.58),vec3(.96,.77,.46),smoothstep(.71,1.04,field));
  vec3 backlit=mix(vec3(.06,.37,.98),vec3(.67,.156,1.),low);
  float lining=exp(-18.*abs(field-.68));
  vec3 sky=air+mix(sunlit,backlit,dusk)*(.48*ridge*ridge+.28*lining);
  float zig=q.y+.19*sin(5.*q.x+clockT)+.09*sin(q.x*18.+high*6.)+.036*sin(q.x*59.);
  float filament=abs(fract(zig+.7)-.5);
  float arc=exp(-filament*58.)+.17*exp(-filament*10.);
  float pulse=pow(.5+.5*cos(6.1*q.x-3.*clockT),6.);
  vec3 strobe=vec3(.34,.83,1.)*(arc*(.24+heat+pulse+spark*1.65)+spark*lining*.36);
  outgoingLight=outgoingLight*.39+sky*(.82+.26*heat)+strobe+.31*lip*vec3(.53,.74,1.);
`;

export function stormEnamel(materials,zeusWeather){
  for(const m of materials){
    if(!m.defines.COBALT_MAG && !m.defines.EAGLE_SILVER)continue;
    const compile=m.onBeforeCompile;
    const enamel=m.defines.COBALT_MAG;
    m.customProgramCacheKey=()=>enamel?'aegis-storm-1':'aegis-quill-1';
    m.onBeforeCompile=function(s,r){
      compile.call(this,s,r);
      s.uniforms.zeusWeather=zeusWeather;
      if(enamel)s.uniforms.vapourMap={value:vapour()};
      s.fragmentShader='uniform vec4 zeusWeather; uniform sampler2D vapourMap;\n'+s.fragmentShader
        .replace('#include <opaque_fragment>',(enamel?weather:`
          float quill=pow(.5+.5*cos(vChase.z*.083+zeusWeather.x*3.8+vChase.y*.054),8.);
          vec3 metalSky=mix(vec3(1.19,1.,.78),vec3(.26,.53,1.12),zeusWeather.y);
          outgoingLight*=metalSky;
          outgoingLight+=vec3(.11,.45,1.)*quill*(.12+zeusWeather.z*.46+zeusWeather.w)*(.22+lip+fres);
        `)+'\n#include <opaque_fragment>');
    };
  }
}

// The laminated lens and all three bevels share a gently swept outline.
// The hood is welded into the existing finish batches. Keep its centre hollow.
function windowPath(path,pad=0){
  const w=20+pad,h=12+pad;
  path.moveTo(-w+5,-h);
  path.lineTo(w-5,-h);
  path.quadraticCurveTo(w-3,-h,w-2,-h+4);
  path.lineTo(w,h-6);
  path.quadraticCurveTo(w,h-2,w-5,h-1);
  path.quadraticCurveTo(0,h+1,-w+5,h-1);
  path.quadraticCurveTo(-w,h-2,-w,h-6);
  path.lineTo(-w+2,-h+4);
  path.quadraticCurveTo(-w+3,-h,-w+5,-h);
  path.closePath();
  return path;
}

export function reflexHood(batch,shell,gold,silver){
  function lip(material,outer,inner,depth,z,bevel){
    const shape=windowPath(new T.Shape(),outer);
    shape.holes.push(windowPath(new T.Path(),inner));
    const g=new T.ExtrudeGeometry(shape,{depth,curveSegments:6,
      bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
    // The hood leans into the top rail while the glass stays perpendicular.
    g.applyMatrix4(new T.Matrix4().makeShear(0,0,0,-.185,0,0));
    batch.add(g,material,0,zeusOptic.height,z-zeusOptic.station);
  }
  lip(shell,2.7,.34,10,-5,.52);
  lip(gold,2.31,1.46,.42,5.47,.15);
  lip(silver,.76,.27,.25,5.47,.11);
  lip(gold,2.12,1.22,.37,-5.84,.16);
}

// A physical, stepped 12-point diadem below the rear peep. The rim and
// engraved scales move together and share one motion-vector pass.
export function diadem(group){
  const dial=new T.Group();
  dial.name='zeus-diadem';
  dial.position.set(0,126,49);
  group.add(dial);
  const gold=lustre(0xf1b453,.21);
  const parts=[new T.TorusGeometry(11.45,.53,6,48)];
  const obj=new T.Object3D();
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18;
    obj.position.set(-10.28*Math.sin(a),10.28*Math.cos(a),0);
    obj.rotation.z=a;
    obj.scale.set(i%3?.46:1.13,i%3?1.14:2.75,1.1);
    obj.updateMatrix();parts.push(new T.BoxGeometry().applyMatrix4(obj.matrix));
  }
  dial.add(new T.Mesh(mergeGeometries(parts),gold));
  // Amber reflex reticle fades when seen obliquely during carry or inspection.
  const sight=lustre(0x114ba8,.125,true);
  sight.transparent=true;sight.depthWrite=false;
  const coat=sight.onBeforeCompile;
  sight.customProgramCacheKey=()=> 'zeus-reticle';
  sight.onBeforeCompile=function(s,r){
    coat.call(this,s,r);
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 lens=vChase.xy/vec2(20.,12.);
      float rim=smoothstep(.74,1.,max(abs(lens.x)+.09*max(0.,-lens.y),abs(lens.y)+.12*lens.x*lens.x));
      vec2 mm=vChase.xy;
      float dist=length(mm);
      float dotCore=1.-smoothstep(.36,1.18,dist);
      float brackets=(1.-smoothstep(.19,.65,abs(dist-6.3)))*smoothstep(3.5,5.4,abs(mm.x));
      float alignment=smoothstep(.954,.993,abs(dot(normalize(vViewPosition),normal)));
      float mark=max(dotCore,brackets*.72)*alignment;
      vec3 coating=mix(vec3(.014,.09,.18),vec3(.08,.37,.65),rim);
      outgoingLight=mix(coating,vec3(4.2,1.06,.028),mark);
      diffuseColor.a=.034+.26*rim+.965*mark;
      #include <opaque_fragment>`);
  };
  const glass=new T.Mesh(new T.ShapeGeometry(windowPath(new T.Shape(),.1),8),sight);
  glass.name='zeus-sight';
  glass.position.set(0,zeusOptic.height,-zeusOptic.station);
  group.add(glass);
  return dial;
}

// A segmented solar corona emerges from the wing hinge while inspecting
// or reaching a new stage. Geometry stays in weapon space behind the vanes.
export function corona(group,zeusWeather){
  const mat=new T.ShaderMaterial({
    uniforms:{zeusWeather,reveal:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,toneMapped:false,
    vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float reveal;uniform vec4 zeusWeather;varying vec2 p;
    void main(){
      float r=length(p),a=atan(p.y,p.x+.0001),t=zeusWeather.x;
      float stroke=abs(r-.738);
      float gate=smoothstep(.07,.30,p.y+.19);
      float tick=pow(max(0.,cos(a*48.+t*3.)),6.);
      float spur=pow(max(0.,cos(a*12.+t*.75)),18.);
      float rays=smoothstep(.72,.755,r)*(1.-smoothstep(.77,.79+tick*.055+spur*.16,r));
      float inner=abs(r-.655);
      float bolt=abs(r-.563-.041*sin(7.*a+t*5.)-.022*sin(28.*a+t*11.)-.014*sin(67.*a+t*8.));
      float wake=pow(.5+.5*cos(3.*a-5.*t),4.);
      vec3 c=vec3(1.,.69,.23)*(exp(-stroke*142.)+.16*exp(-stroke*26.)+
        rays*(.94*spur+.51*tick)+exp(-inner*195.)*(.26+.9*wake));
      c+=vec3(.17,.6,1.)*(exp(-bolt*97.)+.37*exp(-bolt*21.))*(.12+wake);
      // The foreground film composites its own alpha. Empty space must
      // contribute neither coverage nor colour to the temporal history.
      float light=max(c.r,max(c.g,c.b));
      float coverage=gate*reveal*min(.96,light*1.55);
      if(coverage<.003)discard;
      gl_FragColor=vec4(c*(1.48/max(.18,light)),coverage);
    }`
  });
  const m=new T.Mesh(new T.PlaneGeometry(194,194),mat);
  m.name='zeus-corona';m.position.set(0,143,-24);m.visible=false;
  m.renderOrder=8;group.add(m);
  return amount=>{
    m.visible=amount>.008;
    mat.uniforms.reveal.value=amount;
    m.scale.setScalar(.59+.41*amount);
  };
}
