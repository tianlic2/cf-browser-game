import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {deckY} from './transport_refit_layout.js';

const low=-5.15, bench=-3.76, tide=-3.42, left=-22.87, right=-11.45;
const cx=-19.20,cz=4.86,radius=1.78;
const amber=0xe2a33f,steel=0x495861,metal=0xb5bfb9,black=0x23353c,sea=0x2c696b,red=0xa54a31;
const ports=[[-22.78,-4.21,10.25],[-22.78,-4.21,13.7],[-22.78,-4.21,17.0],[-22.78,-4.21,20.35]];
const lamps=[[-14.1,-3.13,4.4],[-13.48,-3.13,11.81],[-13.53,-3.13,18.62],
  [-21.85,-.91,4.6],[-16.16,-.91,4.6],[-19.3,-.91,9.8],[-17.16,-1.09,17.8],[-17.12,-1.09,21.5]];

function shell(k,radar){
  const {block,box,pipe,collide}=k;
  block(left,right,low-.17,low,1,22.5,0xb7c6cc,true,'deck');
  block(left-.05,left,low,-.2,1,22.5,0xe8ede9,true,'wall');
  for(const [a,b] of [[.93,1],[22.5,22.57]])block(left,right,low,-.2,a,b,0xf4f6f1,true,'wall');
  // The existing cargo hold provides the east wall and portal up to z=13.8.
  block(right,right+.075,low,-2.86,13.8,22.5,0xf4f6f1,true,'wall');
  // The older tunnel crosses the bay above the lower service passage. Keep
  // the original support under the tunnel, with a new lining below it.
  block(-15.30,right,-2.95,-2.86,1,22.5,0x9eaaa9,true,'wall');
  block(-15.39,-15.30,-2.95,-.2,1,22.5,0xcdd9da,true,'wall');
  for(const [x,X,z,Z] of [[left,-15.39,1,11.9],[left,-21.66,11.9,20.92],[-18.55,-15.39,11.9,20.92],[left,-15.39,20.92,22.5]]){
    block(x,X,-.21,-.17,z,Z,0x728185,false,'wall');
  }

  for(const z of [1.14,3.4,6.5,8.68,11.7,15.4,18.6,21.08,22.3]){
    box(left+.054,-2.69,z,.105,4.97,.142,steel);
    box(-15.43,-1.58,z,.087,2.76,.147,steel);
    if(z<11.9||z>20.92){
      box(-19.13,-.327,z,7.48,.238,.12,steel);
      box(-19.13,-.433,z,7.48,.047,.274,metal);
    }else box(-16.96,-.327,z,3.16,.235,.12,steel);
    for(const y of [-.83,-2.45,-3.72,-4.99])box(left+.118,y,z,.023,.048,.048,metal);
  }
  for(const z of [1.025,22.475]){
    box(-17.16,-4.71,z,11.42,.87,.049,sea);
    box(-17.16,-5.07,z,11.42,.16,.064,black);
    box(-17.16,-2.94,z,11.42,.175,.109,steel);
    for(const x of [-21.55,-18.63,-16.26,-13.51])box(x,-2.68,z,.13,4.96,.12,steel);
  }
  for(const [x,s] of [[left,1],[right,-1]]){
    for(const [a,b] of (s>0?[[1,22.5]]:[[1,10.72],[12.91,22.5]])){
      box(x+s*.024,-4.71,(a+b)/2,.05,.87,b-a,sea);
      box(x+s*.03,-5.07,(a+b)/2,.067,.16,b-a,black);
    }
  }
  // Cable trays and paired mains run beside the open stair, clear of its headroom.
  for(const [x,y,r,col] of [[-15.65,-.71,.145,metal],[-15.67,-1.1,.099,red],[-22.51,-1.12,.085,sea]]){
    pipe([x,y,1.02],[x,y,22.46],r,col,'steel',12);
    for(const z of [1.28,3.6,6.8,9.4,11.7,15.4,18.6,21.3]){
      pipe([x,y,z-.046],[x,y,z+.046],r+.035,steel);
      box(x,y+.28,z,.078,.54,.064,metal);
    }
  }
  for(const [x,y,z] of lamps){
    const mount=y< -3?-2.95:-.21;
    for(const s of [-1,1])box(x+s*.413,(mount+y)/2,z,.037,mount-y,.04,steel);
    box(x,y+.08,z,1.17,.15,.35,black);
    box(x,y+.014,z,1.10,.058,.31,metal);
    for(const s of [-1,1])box(x,y-.025,z+s*.071,1.013,.028,.108,0xffdfa4,false,'glow');
    for(const u of [-.38,0,.38])box(x+u,y-.048,z,.023,.025,.32,steel);
  }
  // Two-toned pressure-tight jamb and the door sill, lit from the low passage.
  for(const z of [10.765,12.865]){
    box(-11.59,-4.049,z,.152,2.18,.102,steel);
    box(-11.653,-4.21,z,.046,.52,.109,amber);
  }
  box(-11.58,-3.015,11.815,.22,.124,2.14,metal);
  box(-11.58,low+.012,11.815,.255,.024,2.15,amber);
  for(const z of [10.58,13.06])box(-13.53,low+.004,z,4.15,.008,.066,amber);
  for(const z of [2.4,6.91,15.53,19.44]){
    box(-11.91,-4.38,z,.71,1.54,1.81,steel,true);
    for(const s of [-1,1]){
      box(-12.286,-4.39,z+s*.445,.055,1.42,.842,0x9aa9a4);
      box(-12.324,-4.35,z+s*.127,.062,.266,.057,black);
      for(let j=0;j<4;j++)box(-12.317,-3.81-j*.052,z+s*.445,.029,.025,.57,steel);
    }
  }
  // Yellow guide stripe leads around the tank and back to the hatch.
  box(-14.81,low+.004,11.74,.052,.008,19.1,amber);
  box(-17.48,low+.004,11.47,5.28,.008,.064,amber);
  for(const z of [1.5,2.4,3.3,4.2,5.1,6,6.9,7.8])box(-15.12,low+.004,z,.123,.008,.47,metal);
  for(const z of [15.7,20.03]){
    const x=-16.49;
    box(x,low+.40,z,1.38,.80,1.06,steel,true);
    for(let i=-1;i<=1;i++){
      const X=x+i*.385;
      pipe([X,low+.79,z],[X,low+2.01,z],.158,i===0?amber:sea,'steel',16);
      for(const h of [.93,1.69,1.99])pipe([X,low+h,z],[X,low+h+.063,z],.171,metal);
      pipe([X,low+2.06,z],[X,low+2.19,z],.072,black);
    }
    collide(x-.545,x+.545,low+.8,low+2.19,z-.178,z+.178,true,sea);
    for(const h of [1.22,1.81])box(x,low+h,z,1.23,.046,.398,steel);
  }
  radar.push({x:-20.105,z:16.41,hx:1.555,hz:4.51,kind:'stairs'});
}

// Port-side life buoy, retaining clips, sounding marks and station number.
// Their paint, outlines and fixings use the same batch as the coamings.
function fittings(k){
  const {box,add,pipe}=k;
  const x=-20.52,y=-2.16;
  box(x,y,1.089,1.14,1.36,.111,sea);
  for(const d of [-1,1]){
    box(x+d*.526,y,1.153,.036,1.32,.025,metal);
    box(x+d*.243,y-.343,1.225,.078,.112,.23,steel);
  }
  add(new THREE.TorusGeometry(.356,.085,9,40).translate(x,y,1.247),0xf1692e);
  for(let i=0;i<4;i++) {
    const patch=new THREE.TorusGeometry(.356,.088,9,4,.323).rotateZ(i*Math.PI/2-.161);
    add(patch.translate(x,y,1.247),0xf2e5c6);
  }
  box(-17.424,-2.053,1.096,1.714,1.11,.114,black);
  box(-17.424,-2.053,1.158,1.612,1.008,.019,sea);
  for(const dx of [-.74,.74])for(const dy of [-.441,.441])
    pipe([-17.424+dx,-2.053+dy,1.163],[-17.424+dx,-2.053+dy,1.185],.024,metal,'steel',6);
  for(const [X,segments] of [[-17.745,'abcdef'],[-17.105,'abdeg']]){
    const bars={a:[0,.345,.398,.093],b:[.20,.176,.095,.307],c:[.20,-.176,.095,.307],
      d:[0,-.345,.398,.093],e:[-.20,-.176,.095,.307],f:[-.20,.176,.095,.307],g:[0,0,.404,.093]};
    for(const ch of segments){
      const [dx,dy,w,h]=bars[ch];
      box(X+dx,-2.053+dy,1.175,w,h,.012,0xf0efdf);
    }
  }
  for(let i=0;i<=18;i++)box(-22.73,bench+.065+i*.153,3.395,.033,.037,i%3===0?.304:.145,metal);
  for(const z of [2.13,7.14]) {
    box(cx,bench+.005,z,4.11,.01,.091,black);
    for(let i=-10;i<=10;i++)box(cx+i*.187,bench+.012,z,.13,.005,.035,steel);
  }
}

function stairs(k,x0,x1,z0,z1,y0,y1,n,col){
  const {box,block,rail}=k;
  const step=(z1-z0)/n,dy=(y1-y0)/n,x=(x0+x1)*.5;
  for(let i=0;i<n;i++){
    const y=y0+(i+1)*dy,z=z0+(i+.5)*step;
    block(x0,x1,low-.026,y,z-Math.abs(step)/2,z+Math.abs(step)/2,steel);
    box(x,y-.015,z,x1-x0-.029,.034,Math.abs(step)-.006,metal);
    for(const off of [-.065,.065])box(x,y+.003,z+off,x1-x0-.05,.005,.016,black);
    box(x,y-.016,z-step*.45,x1-x0,.035,.027,i%5===0?col:0xd2d4c6);
  }
  for(const side of [x0+.05,x1-.05]){
    const beam=new THREE.BoxGeometry(.106,.206,Math.hypot(z1-z0,y1-y0));
    beam.rotateX(-Math.atan((y1-y0)/(z1-z0)));
    k.add(beam.translate(side,(y0+y1)*.5-.074,(z0+z1)*.5),black);
    rail([side,y0+dy,z0],[side,y1,z1],.941,col);
  }
}

function access(k){
  stairs(k,-21.66,-18.55,11.9,20.92,low,deckY,30,amber);
  for(const x of [-21.7,-18.51]){
    k.box(x,-.078,16.41,.093,.315,9.02,black);
    k.box(x,.075,16.41,.101,.027,9.02,amber);
    k.rail([x,.081,11.91],[x,.081,20.90],1.04,amber);
  }
  k.box(-20.105,.812,11.90,2.56,.36,.127,black);
  k.box(-18.51,.797,16.37,.124,.36,2.56,black);
  k.box(-20.105,-.085,11.9,3.11,.304,.094,steel);
  k.rail([-21.7,.064,11.9],[-18.51,.064,11.9],1.04,amber);
  // Leaning side skirt plates keep the tooth-shaped underside from catching light.
  for(const x of [-21.666,-18.544]){
    const g=new THREE.Shape();
    g.moveTo(11.9,low);g.lineTo(20.92,low);g.lineTo(20.92,deckY);g.lineTo(11.9,low);
    k.add(new THREE.ShapeGeometry(g).rotateY(-Math.PI/2).translate(x,0,0),sea);
  }
  k.block(left,-15.61,low,bench,1,8.18,0xb5cece,true,'deck');
  for(const x of [-21.535,-16.945])stairs(k,x-1.08,x+1.08,10.39,8.18,low,bench,8,amber);
  for(const x of [-22.72,-20.34,-18.14,-15.71]){
    k.box(x,(low+bench)/2,8.22,.165,bench-low,.127,steel);
  }
  k.rail([-15.67,bench,1.1],[-15.67,bench,8.18],1.02,amber);
  k.rail([-20.43,bench,8.165],[-18.05,bench,8.165],.95,amber);
  for(const h of [.086,.976,1.314])k.box(cx,low+h,8.247,2.37,.076,.068,black);
  k.box(cx,low+.63,8.259,1.79,.12,.027,0x77e7ef,false,'glow');
}

// A cage of seawater bottles hangs from the overhead carriage. Its top and
// bottom hoops are also the high contrast silhouette against the bright water.
function sampler(k){
  const {pipe,box,add,collide}=k;
  const loop=(y,r,thickness,color,finish='steel',sides=32)=>{
    const ring=new THREE.TorusGeometry(r,thickness,5,sides).rotateX(-Math.PI/2);
    add(ring.translate(cx,y,cz),color,finish);
  };
  const up=(x,z,a,b,r,col,n=10)=>pipe([x,a,z],[x,b,z],r,col,'steel',n);
  box(cx,-.554,cz,1.68,.24,6.58,steel);
  for(const s of [-1,1])box(cx+s*.8,-.66,cz,.12,.16,6.56,amber);
  box(cx,-.805,cz,1.53,.302,1.45,amber);
  up(cx,cz,-1.175,-.94,.22,black,16);
  for(const y of [-1.54,-2.91])loop(y,.787,.045,metal,'steel',24);
  up(cx,cz,-2.83,-1.52,.341,steel,18);
  for(let i=0;i<10;i++){
    const x=Math.sin(i*Math.PI/5),z=Math.cos(i*Math.PI/5),X=cx+x*.553,Z=cz+z*.553;
    up(X,Z,-2.777,-1.68,.129,i%2===0?amber:0xe5d198);
    for(const y of [-2.792,-1.78])up(X,Z,y,y+.096,.144,black);
    up(X,Z,-1.70,-1.58,.056,metal,6);
    if(i%2===0){
      up(cx+x*.787,cz+z*.787,-2.91,-1.54,.033,metal,6);
      pipe([cx+x*.781,-1.54,cz+z*.781],[cx,-1.11,cz],.026,steel,'steel',6);
      pipe([cx+x*.772,-2.91,cz+z*.772],[cx,-2.805,cz],.035,metal,'steel',6);
    }
  }
  collide(cx-.72,cx+.72,-2.95,-.50,cz-.72,cz+.72,false,amber);
  // A recessed horizontal grating under the water is also the safety catch
  // for a player vaulting the guard. The rim remains low enough to climb out.
  const side=new THREE.CylinderGeometry(radius+.055,radius+.055,.448,48,1,true);
  add(side.translate(cx,bench+.224,cz),steel);
  for(const [y,r,d,c] of [[bench+.053,radius+.087,.049,black],[bench+.444,radius+.07,.056,amber],
    [bench+.415,radius+.032,.027,0x83efff]]){
    loop(y,r,d,c,c===0x83efff?'glow':'steel',48);
  }
  // The break in the handrail is the access to the submerged grating.
  // Keep the lip at this sector below one climb, even at low tide.
  const handrail=new THREE.TorusGeometry(radius+.093,.038,6,45,5*Math.PI/3)
    .rotateZ(-Math.PI/3).rotateX(-Math.PI/2).translate(cx,bench+1.04,cz);
  add(handrail,amber);
  for(let j=0;j<24;j++){
    const a=(j+.5)*Math.PI/12;
    const strip=new THREE.RingGeometry(radius+.298,radius+.374,3,1,a-.101,.202)
      .rotateX(-Math.PI/2).translate(cx,bench+.008,cz);
    add(strip,j%3===1?metal:amber);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,X=cx+Math.cos(a)*(radius+.093),Z=cz+Math.sin(a)*(radius+.093);
    up(X,Z,bench+.01,bench+(i===3?.425:1.04),.039,metal,6);
    up(X,Z,bench,bench+.129,.075,black,6);
    // Narrow axis-aligned slices follow the round handrail, leaving the
    // walkable perimeter and a full-width gap to either stair unobstructed.
    for(let j=0;j<2;j++){
      const arc=t=>[cx+Math.cos(t)*(radius+.093),cz+Math.sin(t)*(radius+.093)];
      const [x,z]=arc(a+j*Math.PI/12),[u,v]=arc(a+(j+1)*Math.PI/12);
      collide(Math.min(x,u)-.017,Math.max(x,u)+.017,bench,bench+((i===2||i===3)?.49:1.04),
        Math.min(z,v)-.017,Math.max(z,v)+.017,false,amber);
    }
  }
}

// Pool waves and the observation glass share one material and clock. The
// shader uses the actual view and world-space tangent of each surface.
function water(k,clock){
  const panes=[new THREE.RingGeometry(.004,radius+.048,48,12)
    .rotateX(-Math.PI/2).translate(cx,tide,cz)];
  for(const [x,y,z] of ports){
    k.pipe([x-.089,y,z],[x+.03,y,z],.675,black,'steel',32);
    const trim=new THREE.TorusGeometry(.541,.081,6,32).rotateY(Math.PI/2).translate(x+.06,y,z);
    k.add(trim,metal);
    for(let i=0;i<12;i++){
      const Y=y+.623*Math.sin(i*Math.PI/6),Z=z+.623*Math.cos(i*Math.PI/6);
      k.pipe([x+.024,Y,Z],[x+.086,Y,Z],.034,metal,'steel',6);
    }
    panes.push(new THREE.CircleGeometry(.5,32).rotateY(Math.PI/2).translate(x+.056,y,z));
  }
  const geometry=mergeGeometries(panes);
  const material=new THREE.ShaderMaterial({
    uniforms:{uTime:clock},
    vertexShader:`
      varying vec3 vPosition;
      varying float vPane;
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vec3 p=position;
        vUv=uv;
        vPane=normal.x;
        if(vPane<.5)p.y+=.025*sin(p.x*3.7+p.z*1.81+uTime*1.64)+.016*sin(p.z*5.1-p.x*2.5-uTime*1.97);
        vPosition=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 vPosition;
      varying float vPane;
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vec3 eye=normalize(cameraPosition-vPosition);
        vec3 col;
        float t=uTime;
        if(vPane>.5){
          vec2 q=2.*vUv-1.;
          vec2 d=vPosition.zy+eye.zy*.25;
          float rays=sin(dot(d,vec2(8.6,2.3))+.4*t)+.55*sin(dot(d,vec2(15.,4.))-.8*t);
          float depth=clamp((d.y+5.1)*.52,0.,1.);
          col=mix(vec3(.003,.023,.045),vec3(.066,.53,.58),depth*depth);
          col+=vec3(.024,.132,.15)*max(rays,0.)*depth;
          col+=vec3(.28,.39,.41)*pow(1.-eye.x,4.);
          col*=1.-.76*smoothstep(.62,.99,length(q));
        }else{
          vec2 p=vPosition.xz-vec2(-19.20,4.86);
          float r=length(p),a=p.x*3.7+p.y*1.81+t*1.64,b=p.y*5.1-p.x*2.5-t*1.97;
          vec2 n=.025*cos(a)*vec2(3.7,1.81)+.016*cos(b)*vec2(-2.5,5.1)
            +.032*sin(p*21.+sin(p.yx*7.+t)+t*2.3)+.011*cos(p.yx*53.-t*4.);
          vec3 ray=reflect(-eye,normalize(vec3(-n.x,1.,-n.y)));
          float edge=smoothstep(.86,1.86,r);
          float band=pow(.5+.5*cos(a+b+sin(p.x*4.2+a)),7.);
          col=vec3(.004,.079,.115)+vec3(.014,.26,.27)*(edge+band*.37);
          vec2 lattice=(p-.31*eye.xz+n*.126)*7.;
          vec2 dist=abs(fract(lattice+.5)-.5);
          float mesh=1.-smoothstep(.032,.083+length(fwidth(lattice)),min(dist.x,dist.y));
          col*=1.-.17*mesh*smoothstep(.12,.87,eye.y);
          vec2 roof=p+ray.xz*2.41/max(.18,ray.y);
          vec2 strip=abs(roof)-vec2(2.77,.0);
          col+=vec3(.76,.89,.74)*exp(-.85*dot(strip,strip));
          col+=vec3(.025,.22,.28)*smoothstep(.12,.92,1.-ray.y);
          col+=vec3(.46,.86,.88)*smoothstep(1.67,1.84,r+.31*n.x);
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const surface=new THREE.Mesh(geometry,material);
  surface.name='transport-moonpool-water';
  surface.userData.decorative=true;
  k.group.add(surface);
}

function moonLight(material,clock){
  if(!material.isMeshStandardMaterial)return;
  const key=material.customProgramCacheKey();
  const warm=lamps.map(([x,y,z])=>'moonLamp(p-vec3('+[x,y-.10,z].map(v=>v.toFixed(3)).join(',')+'),N)').join('+');
  material.onBeforeCompile=shader=>{
    shader.uniforms.uMoonClock=clock;
    shader.vertexShader='varying vec3 vMoon;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'vMoon=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader=`
      varying vec3 vMoon;
      uniform float uMoonClock;
      float moonLamp(vec3 d,vec3 N){
        float r=dot(d,d);
        return (1.-smoothstep(8.,24.,r))*(.28+.72*max(0.,dot(-d,N)*inversesqrt(r+.08)))/(.59+r);
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      if(vMoon.y<.023){
        vec3 p=vMoon;
        vec3 N=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
        vec2 q=abs(p.xz-vec2(-20.105,16.41))-vec2(1.555,4.51);
        float sky=(1.-smoothstep(-.42,2.4,max(q.x,q.y)))*smoothstep(-5.2,-.2,p.y);
        vec3 delta=p-vec3(-19.2,-3.42,4.86);
        float fill=(1.-smoothstep(1.,5.68,length(delta)))*(.27+.73*max(dot(-delta,N)*inversesqrt(.1+dot(delta,delta)),0.));
        float ripple=.5+.5*sin(7.8*p.x-3.57*p.z+4.*p.y+uMoonClock*1.27+1.3*cos(p.z*6.71+p.y*2.-uMoonClock));
        float side=mod(p.z-10.25+1.68,3.36)-1.68;
        float glass=1.-smoothstep(.25,2.64,length(vec3(p.x+22.72,p.y+4.2,side)));
        float warm=${warm};
        float openness=.15+.86*sky;
        irradiance=irradiance*openness+vec3(.33,.46,.55)
          +vec3(4.2,2.74,1.42)*warm+vec3(.14,2.23,2.85)*(fill*(.68+.34*ripple*ripple)+.46*glass);
        reflectedLight.directDiffuse*=openness;
        reflectedLight.directSpecular*=openness;
        #ifdef USE_ENVMAP
          radiance*=.14+.68*sky;
          iblIrradiance*=.18+.68*sky;
        #endif
      }`);
  };
  material.customProgramCacheKey=()=>key+'-moonpool-coaming-1';
}

export function buildMoonpool(kit,radar){
  const clock={value:0};
  kit.shade=m=>moonLight(m,clock);
  shell(kit,radar);
  fittings(kit);
  access(kit);
  sampler(kit);
  water(kit,clock);
  return t=>{clock.value=t;};
}
