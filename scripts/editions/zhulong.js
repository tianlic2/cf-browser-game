// The lacquer, eyelid and lamellae share one heat front. All profiles are in
// grip millimetres. Only the rigid parts' buffers are shared across views.
import * as T from 'three';
import {vapour} from './aegis.js';
import {dragonOptic} from './catalog.js';

const ink=0x302529,jade=0x28242a,brass=0xd58b4c,lip=0xffcc86,
  red=0xbb2020,black=0x100e13,leather=0x241b19,steel=0x766764,hot=0xff6309,eye=0xebad38;
const kind=c=>c===red?1:c===hot?2:c===eye?3:c===leather?4:c===jade?5:c===brass||c===lip?6:0;
export function carveDragon({emit,plate,block,pin,ring,tube,handle,fingerBow,screws,mouth,section}){
  const both=fn=>{for(const s of [-1,1])fn(s)};
  function casting(shape,w,c,b,x=0){
    const g=new T.ExtrudeGeometry(shape,{depth:w-2*b,curveSegments:8,bevelSegments:2,bevelThickness:b,bevelSize:b});
    g.rotateY(Math.PI/2);g.translate(x-w/2+b,0,0);emit(g,c);
  }
  // Tapered, half-round raised chasing in a changing depth plane.
  function chase(c,r,x,...knots){
    const rail=new T.CatmullRomCurve3(knots.map(([a,h,d])=>new T.Vector3(Math.sign(x)*(d??Math.abs(x)),h,-a)));
    const n=knots.length*3,g=new T.TubeGeometry(rail,n,r,6,false),p=g.attributes.position;
    for(let i=0;i<=n;i++){
      const v=rail.getPointAt(i/n),k=.055+.945*Math.min(1,i*.27,(n-i)*.26);
      for(let j=i*7;j<(i+1)*7;j++)p.setXYZ(j,v.x+(p.getX(j)-v.x)*k,v.y+(p.getY(j)-v.y)*k,v.z+(p.getZ(j)-v.z)*k);
    }
    emit(g,c);
  }
  function whorl(a,h,x,k){
    const p=[[0,0],[-3,4],[-9,2],[-8,-5],[-1,-8],[7,-4],[8,5],[0,11],[-19,10],[-33,4],[-43,5]];
    chase(brass,1.55*Math.abs(k),x,...p.map(([u,v])=>[a+k*u,h+k*v]));
  }
  const comb=new T.Shape();
  comb.moveTo(-279,69);comb.bezierCurveTo(-234,121,-166,61,-103,105);
  comb.lineTo(-48,98);comb.lineTo(-50,43);comb.bezierCurveTo(-148,41,-179,-18,-275,-28);comb.closePath();
  const cut=new T.Path();
  cut.moveTo(-251,4);cut.bezierCurveTo(-243,78,-196,22,-119,67);
  cut.bezierCurveTo(-142,38,-202,8,-251,4);cut.closePath();comb.holes.push(cut);
  casting(comb,39,jade,2.8);
  plate(leather,46,[-286,-24,-285,66,-277,74,-268,69,-269,-27],2.5);
  const inlay=new T.Shape();
  inlay.moveTo(-270,74);inlay.bezierCurveTo(-227,118,-176,73,-118,99);
  inlay.bezierCurveTo(-148,66,-218,83,-238,68);inlay.lineTo(-270,67);inlay.closePath();
  casting(inlay,43,red,1.25);
  // Lacquer saddle and three fine transverse ribs at the cheek rest.
  plate(red,40,[-149,89,-112,101,-100,103,-88,100,-88,96,-149,83],1.4);
  for(const a of [-102,-97,-92])block(brass,41,a,101,1.6,4,.55);
  block(steel,35,-88,97,5,5,1.2);
  both(s=>{
    chase(brass,2.6,s*20,[-277,-23],[-212,-7],[-158,20],[-121,47],[-86,56],[-54,60]);
    chase(lip,1.3,s*19.4,[-255,-2],[-206,6],[-158,27],[-118,51]);
    chase(brass,2.05,s*20,[-266,-17],[-246,-6],[-214,1],[-169,21],[-145,37]);
    plate(ink,2.2,[-262,58,-240,62,-211,52,-167,58,-146,67,-178,66,-218,63,-244,69],.65,s*20);
    for(let i=0;i<5;i++)chase(brass,.76,s*21.2,[-186+i*12,76+i*2],[-170+i*12,82+i*2],[-156+i*12,87+i*2]);
    chase(brass,2.4,s*21,[-275,67],[-226,67],[-194,74],[-143,79],[-111,99]);
    whorl(-206,69,s*20.6,.65);whorl(-96,77,s*21,-.85);
    chase(brass,1.5,s*20,[-266,17],[-254,51],[-225,59],[-211,53],[-219,49],[-225,55]);
  });
  block(steel,48,-65,75,26,52,3);block(brass,49,-73,75,4,53);
  handle(leather,brass);fingerBow(11,75,45,6,ink);
  for(let j=0;j<10;j++){
    const a=-3-1.6*j,h=29-7.8*j;
    plate(j===9?brass:0x423639,37,[a-16,h-6,a+14,h+2,a+15,h+6,a-15,h-1],1);
  }
  plate(ink,44,[-63,97,202,98,223,76,211,42,15,42,-23,34,-56,41],2,0,true);
  ring(jade,21,-62,210,94);block(black,43,70,91,257,17,2);
  for(const a of [-53,-46,5,105,195])ring(a===-46?brass:steel,21.7,a,a+3,94);
  block(steel,27,-64,95,8,23,2);block(brass,14,-70,95,6,12,2);
  block(black,46,43,50,197,4,1);
  screws(46,[[-40,56],[-12,63],[11,58],[39,67],[78,60],[180,52]],3.2);
  plate(jade,38,[33,109,36,116,65,121,96,121,117,114,120,110],1.3);
  block(steel,43,76,121,48,3,.7);block(brass,44,76,122,42,1,.25);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)block(black,2,62+5*i,117,2.8,6,.5,s*19);
    plate(ink,2.4,[-47,72,-31,65,54,72,71,91,31,83],.65,s*23);
    plate(steel,1.6,[-44,73,13,75,46,79,39,77,16,72],.42,s*24.5);
    for(let i=0;i<5;i++)plate(i%2?ink:jade,3,[15+i*19,57,27+i*19,69,52+i*19,69,43+i*19,60],.65,s*22.4);
    chase(brass,1.15,s*24,[-51,40],[-25,41],[3,49],[62,51],[104,54]);
    chase(brass,2.2,s*25,[-47,81],[-5,87],[39,91],[99,112]);
    chase(steel,1.4,s*25,[-50,85],[-10,89],[39,95],[66,107]);
    for(let j=0;j<3;j++){
      const a=47+j*25;
      plate(jade,4,[a-15,105,a+9,107,a+31,115,a+25,104,a+19,94,a+8,89],1.05,s*23);
      chase(brass,1.3,s*25,[a-12,105],[a+5,100],[a+21,104],[a+30,110]);
    }
  }
  for(const a of [44,100])pin(brass,4,a,116,0,44);
  // Fitted heel ferrule and sprung dust-cover latch, visible from the rear.
  for(const a of [-80,-76,-61,-55])ring(a===-76?lip:brass,21.2,a,a+1.65,94);
  ring(ink,20.5,-81,-61,94);
  ring(brass,17,-82,-80,94);ring(jade,15.8,-83,-82,94);
  ring(steel,10,-84,-83,94);ring(black,9,-84.4,-84,94);
  ring(red,7,-85,-84.5,94);
  const gem=new T.OctahedronGeometry(1);gem.scale(4.8,7,1.25);gem.translate(0,94,85.4);emit(gem,hot);
  for(let i=0;i<24;i++){
    const g=new T.BoxGeometry(i%3?.54:1.3,i%3?2.2:3.9,1);
    g.translate(0,13,0);g.rotateZ(i*Math.PI/12);g.translate(0,94,83.2);emit(g,brass);
  }
  for(let i=0;i<6;i++)ring(i%2?ink:steel,21.27,-43+6*i,-40+6*i,94);
  // Two swept antlers rise out of the brow. Leave the right action free.
  both(s=>{
    const x=s*24;
    plate(jade,6,[46,108,103,111,137,107,205,99,238,65,205,72,176,64,140,59,115,73,149,92],1.7,x);
    plate(ink,5,[87,109,161,105,190,100,221,81,205,80,162,94,148,91,114,98],1.3,s*28);
    plate(black,3,[137,88,173,92,204,80,180,73,160,77],1,s*27);
    const iris=new T.SphereGeometry(1,28,14);
    iris.scale(4,8.1,21);iris.rotateX(-.14);iris.translate(s*27,84,-173);emit(iris,eye);
    chase(brass,3.1,s*26,[-46,99,14],[-14,112,20],[38,105,22],[97,118,23],[128,110,26],[180,99,30],[226,71,28]);
    chase(lip,1.15,s*26,[1,108,23],[44,104,26],[94,117,27],[132,108,30],[176,100,33],[215,79,31]);
    chase(brass,2.6,s*23,[5,124,16],[32,115,22],[59,110,23],[92,117,24]);
    chase(steel,2.9,s*22,[-63,99,18],[-22,106,20],[19,101,21],[53,104,23]);
    for(let i=0;i<4;i++){
      const a=-43+i*13;
      plate(ink,2.7,[a,98,a+8,106,a+26,106,a+11,100],.74,s*20.2);
    }
    chase(brass,2.2,s*26,[39,93],[76,106],[106,108],[146,97],[182,95],[214,80]);
    chase(lip,1.4,s*31,[124,91],[159,93],[182,90],[205,80],[231,69,26]);
    chase(brass,1.9,s*29,[125,70],[145,78],[176,74],[206,80],[220,74]);
    chase(brass,2.3,s*27,[96,61,23],[129,69],[160,60],[188,64],[192,71],[183,72],[180,68]);
    whorl(202,56,s*25,.72);
    chase(brass,1.3,s*23,[-55,49],[27,46],[95,47],[129,56],[165,53]);
    chase(brass,1.9,s*23,[-55,81],[-12,79],[36,86],[61,99],[103,103]);
    whorl(25,78,s*23,.48);
  });
  // Palm saddle and gas piston beneath the sliding lacquer armour.
  ring(black,10,200,599,86);ring(steel,11,205,465,107);
  tube(ink,10,462,107,489,88);ring(jade,20,210,392,70);
  ring(ink,21,212,386,101);
  for(const a of [212,383,395,439,466,493,548,566,579]){
    const h=a<400?89:a<470?106:86;
    ring(ink,a<400?24:14,a,a+9,h);ring(brass,a<400?24.6:14.5,a+6,a+8,h);
  }
  for(let i=0;i<5;i++){
    const a=207+36*i;
    ring(hot,22.1,a+2,a+35,102);
    section('scale'+i);
    // Wrapped shell with swept shoulders. The bronze returns and lacquer
    // travel together about the same pivots, exposing a hot seam.
    function shell(offset,span,r,c){
      const pts=[],ix=[],n=22;
      for(let j=0;j<=n;j++){
        const t=(j/n-.5)*4.81,side=1-Math.cos(t),u=a+offset+side*21;
        for(const [f,k] of [[0,-3],[0,-1.1],[1,0],[span*.53,.75],[span-1,.3],[span,-.7],[span,-3]]){
          pts.push((r+k)*Math.sin(t),99+(r+k)*Math.cos(t)*1.11,-u-f);
        }
        if(j)for(let l=0;l<7;l++){
          const v=(j-1)*7+l,w=(j-1)*7+(l+1)%7;
          ix.push(v,v+7,w,v+7,w+7,w);
        }
      }
      const g=new T.BufferGeometry();g.setIndex(ix);g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
      g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pts.length/3*2),2));emit(g,c);
    }
    shell(0,29,25,red);shell(28,2.8,25.25,brass);shell(31,2,24,hot);
    section('receiver');
  }
  for(let i=0;i<7;i++)ring(steel,20.5,225+23*i,229+23*i,70);
  block(ink,22,526,104,21,36,3);block(brass,6,526,124,6,11);
  ring(jade,17,572,611,86);ring(brass,17.6,578,582,86);ring(black,13,611,615,86);
  for(let j=0;j<8;j++){
    const t=j*Math.PI/4;
    for(const [c,w,y] of [[steel,7,16],[hot,2,17.5]]){
      const g=new T.BoxGeometry(w,2,23);g.translate(0,y,-596);g.rotateZ(t);g.translate(0,86,0);emit(g,c);
    }
  }
  section('magazine');
  plate(ink,32,[97,46,161,46,164,7,174,-24,192,-51,226,-83,180,-127,147,-96,127,-67,110,-31,99,4],2);
  plate(red,34,[102,39,156,39,159,6,171,-25,188,-54,220,-83,180,-121,151,-94,131,-65,114,-30,103,3],1.4);
  both(s=>{
    const spine=[[129,38],[131,9],[137,-18],[148,-45],[163,-68],[183,-88],[202,-107]];
    chase(brass,2.5,17*s,...spine);chase(lip,.78,19.4*s,...spine);
    for(let j=1;j<spine.length-1;j++){
      const [a,h]=spine[j],t=j*.15-.12;
      for(const k of [-1,1]){
        const at=(u,v)=>[a+k*u*Math.cos(t)+v*Math.sin(t),h+k*u*Math.sin(t)-v*Math.cos(t)];
        plate(brass,1.6,[...at(0,9),...at(2,-3),...at(16,-13),...at(5,-1)],.4,s*17.5);
        chase(ink,.84,17*s,at(0,1),at(12,-2),at(26,-5));
      }
    }
  });
  plate(brass,37,[175,-124,223,-79,230,-87,182,-132],1);
  plate(black,38,[178,-128,226,-83,230,-87,182,-132],.65);
  block(steel,38,127,33,71,9,1.3);
  mouth(129,48,65,32,11.9);
  section('action');
  block(steel,6,103,92,102,17,1.3,20);
  pin(ink,5,112,96,32,24);pin(steel,7,112,96,41,18);
  for(let i=0;i<5;i++)pin(brass,7.4,112,96,34+3*i,1.3);
  pin(black,4,112,96,50,2);
}

export const dragonAlloy=kind;
function coating(phase){
  const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.75,roughness:.29,envMapIntensity:1.33});
  mat.customProgramCacheKey=()=>'zhulong-cinnabar-1';
  mat.onBeforeCompile=s=>{
    s.uniforms.breath=phase;s.uniforms.vein={value:vapour()};
    s.vertexShader='attribute float alloy; varying vec4 dragon;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n dragon=vec4(position*1000.,alloy);');
    s.fragmentShader='varying vec4 dragon; uniform vec4 breath; uniform sampler2D vein;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float zone=dragon.w,t=breath.x,night=breath.y,power=breath.z;
        vec2 uvD=vec2(-dragon.z+.49*dragon.x,dragon.y+.61*dragon.x);
        float grain=texture2D(vein,uvD*vec2(.002,.04)).r;
        float ridge=texture2D(vein,uvD*.009+grain*.034).r;
        float wave=pow(.5+.5*cos(uvD.x*.027+uvD.y*.037-3.7*t+ridge),6.);
        float veinD=exp(-abs(ridge-.53)*68.);
        bool cinnabar=zone>.5&&zone<1.5;
        if(cinnabar){
          diffuseColor.rgb=mix(vec3(.035,.001,.003),vec3(.48,.014,.009),smoothstep(.21,.94,ridge));
          diffuseColor.rgb+=vec3(.12,.027,.012)*veinD;
          diffuseColor.rgb*=1.-night*.54;
        }else if(zone>4.5&&zone<5.5)diffuseColor.rgb*=.46+ridge;
        else diffuseColor.rgb*=.87+grain*.24;
      `)
      .replace('#include <roughnessmap_fragment>',`float roughnessFactor=zone>3.5&&zone<4.5?.73:
        (cinnabar?.145:zone>4.5&&zone<5.5?.19:.27)+.11*grain;`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=zone>3.5&&zone<5.5?.16:cinnabar?.38:.76;')
      .replace('#include <opaque_fragment>',`
        vec3 fire=mix(vec3(1.,.087,.008),vec3(1.,.53,.059),wave);
        if(cinnabar){
          float rimD=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          outgoingLight*=vec3(.89,.65,.61);
          outgoingLight+=fire*(rimD*.13+(.067+night*.61+power*.55)*veinD*(.26+wave)+.038*wave);
          float wake=smoothstep(.13,.47,power-.0011*max(0.,-dragon.z-210.));
          outgoingLight+=wake*fire*(.22+.4*wave+1.34*veinD);
        }else if(zone>5.5){
          float bloom=smoothstep(.12,.79,power+.21*night);
          float run=pow(.5+.5*cos(.035*dragon.z+t*5.8+.02*dragon.y),5.);
          outgoingLight+=bloom*vec3(1.,.29,.045)*(.28+1.6*run);
        }else if(zone>1.5&&zone<2.5){
          outgoingLight=fire*(.76+power*2.2+night+wave*.71)*breath.w;
        }else if(zone>2.5&&zone<3.5){
          vec2 p=vec2((-dragon.z-173.)/21.,(dragon.y-84.-.14*(dragon.z+173.))/8.);
          float slit=smoothstep(.116,.176,abs(p.x)+.10*p.y*p.y);
          float lids=1.-smoothstep(breath.w-.12,breath.w,abs(p.y)+.41*p.x*p.x);
          vec3 iris=mix(vec3(3.1,1.54,.09),vec3(.97,.064,.001),smoothstep(.03,.95,length(p)));
          outgoingLight=outgoingLight*.12+iris*slit*lids*(.82+power)*(.83+.45*grain);
        }
        #include <opaque_fragment>`);
  };
  return mat;
}
function lens(group){
  const shape=(s,p=0)=>{
    s.moveTo(-21-p,-13-p);s.lineTo(-21-p,2);
    s.lineTo(-14-p,14+p);s.lineTo(14+p,14+p);s.lineTo(21+p,2);
    s.lineTo(21+p,-13-p);s.closePath();return s;
  };
  const {height,station}=dragonOptic;
  function place(g,m,z,name){
    const mesh=new T.Mesh(g,m);mesh.name=name;
    mesh.position.set(0,height,-station+z);group.add(mesh);
  }
  for(const [outside,inside,depth,z,color] of [[3.4,.35,16,-8,jade],[2.45,.95,.58,8.36,brass]]){
    const frame=shape(new T.Shape(),outside);frame.holes.push(shape(new T.Path(),inside));
    place(new T.ExtrudeGeometry(frame,{depth,bevelSize:.33,bevelThickness:.34,bevelSegments:2}),
      new T.MeshStandardMaterial({color,metalness:.76,roughness:.24}),z,'dragon-brow');
  }
  const aim={value:0};
  const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{aim},
    vertexShader:`varying vec2 xy; void main(){xy=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float aim; varying vec2 xy;
      void main(){
        float r=length(xy),arc=(1.-smoothstep(.095,.31,abs(r-5.))) * smoothstep(.7,2.,abs(xy.x)) * smoothstep(.15,1.,xy.y+4.5);
        float dotD=1.-smoothstep(.24,.55,r);
        float f=(arc+dotD)*aim;
        gl_FragColor=vec4(mix(vec3(.89,.23,.025),vec3(1.,.84,.33),f),.08+.42*(1.-aim)+.17*smoothstep(9.,19.,r)+.91*f);
        #include <colorspace_fragment>
      }`});
  place(new T.ShapeGeometry(shape(new T.Shape())),glass,0,'dragon-sight');
  return aim;
}
export function dragonRig(view,source){
  const group=new T.Group(),badge=new T.Group();
  group.name='zhulong';group.scale.setScalar(.001);view.body.add(group);
  view.body.getObjectByName('magazine').add(badge);
  const aim=lens(group),phase={value:new T.Vector4()},m=coating(phase);
  const scales=[];
  for(let i=0;i<5;i++){
    const mesh=new T.Mesh(source.getObjectByName('scale'+i).geometry,m);
    mesh.name='dragon-scale-'+i;mesh.scale.setScalar(1000);scales.push(mesh);group.add(mesh);
  }
  let last=-1,shade=0,level=0;
  return {group,badge,mats:view.parts.map(()=>m),step(t,stage,fx){
    const dt=last<0?1:Math.min(.1,Math.max(0,t-last));last=t;
    const ramp=T.MathUtils.smoothstep,clip=view.clip;
    const p=clip?view.seconds/view.duration(clip):0;
    const draw=clip==='select',rack=clip==='reload',survey=view.zeusDisplay||0;
    const pulse=clip?.startsWith('fire')?Math.exp(-7*p):0;
    const open=draw?ramp(p,.24,.53):rack?1-.82*ramp(p,.1,.23)*(1-ramp(p,.48,.56)):1;
    shade=T.MathUtils.damp(shade,view.zeusShade||0,5,dt);
    level=T.MathUtils.damp(level,stage*.25,7,dt);
    aim.value=ramp(view.zeusAim||0,.58,.98);
    const power=(level*.95+.64*survey+pulse*.51)*(1-.92*aim.value);
    phase.value.set(fx?t:0,fx?shade:0,fx?power:0,fx?open:1);
    scales.forEach((mesh,i)=>{
      const lead=i*.067;
      const unlock=draw?ramp(p,.32+lead,.45+lead):rack?ramp(p,.49+lead*.38,.55+lead*.38):1;
      const awake=ramp(level,.165+.177*i,.25+.18*i);
      const charge=fx?unlock*(.37+awake*4.8+level*1.9+survey*3.4+pulse*1.14+.37*Math.sin(3*t-i*.87))*(1-aim.value):0;
      mesh.position.y=charge*(.8+i*.07);
      mesh.position.z=charge*.13*(2-i);
      // Flare outwards at the free edge and hinge at the base of each scale.
      mesh.rotation.x=charge*.008;
      mesh.position.y-=Math.sin(mesh.rotation.x)*(210+36*i);
      mesh.position.z-=Math.sin(mesh.rotation.x)*98;
    });
  }};
}
