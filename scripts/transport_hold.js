import * as THREE from 'three';
import { createWorklights } from './transport_worklights.js';

// World-space stations on the port side, measured from the three deck plates.
// The upper and lower flights face opposite ways, with a U-shaped landing
// connecting them to the original tween-deck passage on the starboard wall.
const top=.0254, mid=-2.4384, low=-5.15;
const port=-11.45, starboard=-4.20, end=13.8;
const frame=0x424f52, flange=0x707c7b, zinc=0xa4aa9e, ochre=0xc89642;
const fire=0xa04b38, boot=0x364447, enamel=0x959889;
const lamps=[
  [-4.22,-.36,6.10,-Math.PI/2],[-8.08,-.44,.035,0],
  [-8.15,-2.83,.035,0],[-8.22,-2.86,13.77,Math.PI],[-11.41,-2.85,9.84,Math.PI/2],
];

// The ship's original lighting volume was baked before this hatch existed.
// Add local, diffuse-only light pools to the shared surface shaders. Each pool
// uses the actual lamp position; none of the fixtures becomes a scene light.
function shadeHold(material) {
  if(!material.isMeshStandardMaterial)return;
  const previous=material.onBeforeCompile,key=material.customProgramCacheKey();
  const pools=lamps.map(([x,y,z,yaw])=> {
    const center=[x+.29*Math.sin(yaw),y-.15,z+.29*Math.cos(yaw)];
    return 'holdPool(p-vec3('+center.map(n=>n.toFixed(3)).join(',')+'),outward)';
  }).join('+');
  material.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.vertexShader='varying vec3 vHoldPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'vHoldPosition=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
    shader.fragmentShader=`varying vec3 vHoldPosition;
      float holdPool(vec3 delta,vec3 n) {
        float d2=dot(delta,delta);
        return (1.-smoothstep(5.,13.,d2))*(.32+.68*max(dot(-delta,n)*inversesqrt(.08+d2),0.))
          * (1.-smoothstep(.0,.5,delta.y))/(.59+d2);
      }
    `+shader.fragmentShader.replace('#include <lights_fragment_maps>',`
      #include <lights_fragment_maps>
      if(vHoldPosition.y<-.10 && vHoldPosition.x>-11.60 && vHoldPosition.x<-4.05 &&
         vHoldPosition.z>-.13 && vHoldPosition.z<13.94){
        vec3 p=vHoldPosition;
        vec3 outward=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
        // Sky from the open coaming, excluding the footprint of the stair.
        vec2 edge=abs(p.xz-vec2(-7.95,8.175))-vec2(1.77,3.925);
        float skylight=1.-smoothstep(-.15,1.85,max(edge.x,edge.y));
        float bounce=${pools};
        float opening=smoothstep(-1.2,-.1,p.y);
        float sky=mix(.33,.91,skylight)+.16*opening;
        irradiance*=sky;
        // Soft light from the pale hull reaches both sides of the stair.
        // Preserve the cooler shadow under the landing and a warm lamp core.
        float side=1.-.55*abs(outward.y);
        float returnLight=(.30+.37*side)*(.65+.35*smoothstep(-5.15,-1.,p.y));
        irradiance+=returnLight*vec3(.77,.87,.96)
          +bounce*vec3(4.65,2.92,1.42)+skylight*vec3(.51,.55,.62);
        #ifdef USE_ENVMAP
          radiance*=.17+.62*sky;
          iblIrradiance*=.12+.55*sky;
        #endif
      }`);
  };
  material.customProgramCacheKey=()=>key+'-hold-lamps-v2';
}

function suspension(kit) {
  // Reuse the twin six-diode lenses, heatsinks and rolled frames at the
  // original doors. Only the mounts and their inward-facing axes change.
  const fixtures=createWorklights(lamps.map(()=>({x:0,z:1})));
  fixtures.name='transport-hold-floodlights';
  const mount=new THREE.Matrix4();
  for(const mesh of fixtures.children){
    mesh.name='hold-'+mesh.name;
    lamps.forEach(([x,y,z,yaw],i)=>mesh.setMatrixAt(i,mount.makeRotationY(yaw).setPosition(x,y,z)));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  }
  kit.group.add(fixtures);
}

function shell(kit) {
  const {box,block,pipe}=kit;
  block(port,starboard,low-.19,low,0,end,0xf6fffe,true,'deck');
  // The narrow inboard portal opens to the original tunnel, not a dummy door.
  // Lower watertight doorway to the dive well. Match the coaming and
  // cylinder clearance on both sides of the shared bulkhead.
  const gate=[[0,10.72],[12.91,end]];
  for(const [a,b] of gate)block(port-.09,port,low,-.20,a,b,0xffffff,true,'wall');
  block(port-.09,port,low+2.18,-.2,10.72,12.91,0xffffff,true,'wall');
  for(const z of [10.72,12.91]){
    box(port+.028,low+1.09,z,.14,2.18,.092,flange);
    for(const y of [.54,1.79])box(port+.06,low+y,z,.098,.193,.108,ochre);
  }
  box(port+.025,low+2.17,11.815,.145,.114,2.28,flange);
  box(port+.105,low+2.4,11.815,.055,.078,1.16,0x92e2dd,false,'glow');
  box(port,low+.009,11.815,.32,.018,2.13,ochre);
  for(const [z0,z1] of [[0,5.15],[7.05,end]])
    block(starboard,starboard+.075,low,-.20,z0,z1,0xffffff,true,'wall');
  block(starboard,starboard+.075,low,mid,5.15,7.05,0xffffff,true,'wall');
  block(port,starboard,low,-.20,-.08,0,0xffffff,true,'wall');
  // The former blind end opens between the pipe and the inspection hatch.
  for(const [a,b] of [[port,-11.18],[-8.92,starboard]])
    block(a,b,low,-.20,end,end+.08,0xffffff,true,'wall');
  block(-11.18,-8.92,low+2.26,-.20,end,end+.08,0xffffff,true,'wall');
  for(const x of [-11.18,-8.92]){
    box(x,low+1.13,end,.106,2.26,.16,frame);
    box(x,low+1.13,end-.088,.035,2.26,.027,ochre);
  }
  box(-10.05,low+2.24,end,2.34,.10,.22,flange);
  box(-10.05,low+2.235,end-.112,1.52,.045,.04,0xffda8c,false,'glow');

  // Two-tone paint breaks at each sill; the portal remains clear above it.
  for(const y of [low,mid]) {
    for(const [height,thick,color] of [[.64,.012,0x3b655f],[.11,.02,boot]]) {
      for(const [a,b] of y===low?gate:[[0,end]])box(port+thick/2,y+height/2,(a+b)/2,thick,height,b-a,color);
      for(const [a,b] of (y===mid?[[0,5.15],[7.05,end]]:[[0,end]]))
        box(starboard-thick/2,y+height/2,(a+b)/2,thick,height,b-a,color);
      for(const z of [thick/2,end-thick/2])
        if(z>1&&y===low)box(-6.56,y+height/2,z,4.72,height,thick,color);
        else box(-7.825,y+height/2,z,7.25,height,thick,color);
    }
  }
  for(const side of [port+.024,starboard-.024]) {
    for(const z of [.17,2.27,4.77,7.45,10.56,13.62]) {
      box(side,-2.675,z,.048,4.95,.126,flange);
      for(const y of [-.48,-2.17,-2.83,-4.83])
        box(side+(side<-8?.026:-.026),y,z,.012,.043,.043,zinc);
    }
  }
  for(const z of [.026,end-.026]){
    for(const x of (z>1?[-11.30,-6.83,-4.34]:[-11.30,-9.70,-6.83,-4.34])) box(x,-2.675,z,.105,4.95,.052,flange);
    box(-7.825,-.298,z,7.25,.185,.112,frame);
    box(-7.825,mid-.104,z,7.25,.205,.12,frame);
  }

  // Red fire main follows the bulkhead and turns down at a pair of clamps.
  for(const y of [-.48,mid-.36]){
    pipe([port+.17,y,.17],[port+.17,y,13.60],.061,fire);
    for(const z of [1.64,4.5,7.54,10.62,13.52]) {
      box(port+.09,y,z,.15,.062,.062,flange);
      pipe([port+.17,y,z-.037],[port+.17,y,z+.037],.077,zinc);
    }
    pipe([port+.17,y,.17],[-9.17,y,.17],.06,fire);
  }
  pipe([-9.17,-.48,.17],[-9.17,-4.61,.17],.059,fire);
  for(const y of [-.73,-1.74,-2.77,-4.19]){
    box(-9.17,y,.087,.069,.047,.13,flange);
    pipe([-9.17,y-.036,.17],[-9.17,y+.036,.17],.077,zinc);
  }
  for(const side of [5.15,7.05]){
    box(-4.227,-1.335,side,.06,2.2,.105,frame);
    box(-4.263,-1.335,side,.017,2.2,.05,zinc);
    for(const y of [-2.19,-1.24,-.54]) box(-4.278,y,side,.021,.047,.05,flange);
  }
  box(-4.227,-.28,6.10,.06,.154,2.0,frame);
  box(-4.29,mid+.012,6.10,.21,.024,1.88,ochre);

  // Welded louver banks, shallow inspection doors and handwheels.
  for(const [z,dir,y] of [[0,1,mid],[0,1,low],[end,-1,low]]){
    const x=-8.12;
    box(x,y+.96,z+.033*dir,1.12,1.91,.064,boot);
    box(x,y+.961,z+.075*dir,1.015,1.82,.046,enamel);
    for(const off of [.24,.94,1.70]){
      box(x-.527,y+off,z+.095*dir,.104,.104,.07,zinc);
      box(x+.468,y+off,z+.109*dir,.142,.045,.052,frame);
    }
    const valve=new THREE.TorusGeometry(.129,.014,5,16);
    kit.add(valve.translate(x,y+.97,z+.165*dir),flange);
    pipe([x,y+.97,z+.089*dir],[x,y+.97,z+.179*dir],.036,frame);
    for(let s=0;s<3;s++){
      const a=s*Math.PI*2/3;
      pipe([x,y+.97,z+.16*dir],[x+.126*Math.cos(a),y+.97+.126*Math.sin(a),z+.16*dir],.01,zinc);
    }
    box(-6.23,y+1.44,z+.032*dir,.79,.55,.063,frame);
    for(let i=0;i<8;i++) box(-6.23,y+1.23+i*.06,z+.074*dir,.719,.026,.041,enamel);
    box(-6.23,y+.706,z+.043*dir,.899,.708,.084,boot);
    for(const x of [-6.446,-6.014]) {
      box(x,y+.706,z+.087*dir,.418,.66,.045,flange);
      box(x+(x<-6.23?.148:-.148),y+.71,z+.127*dir,.026,.144,.047,zinc);
    }
  }
  suspension(kit);
}

function access(kit){
  const {box,block,rail}=kit;
  // Steel side plate, folded top flange, painted nose and visible splice
  // bolts. Keep the aft side level with the first step and all four corners
  // below the normal step limit so a player cannot get trapped by the rim.
  for(const x of [-9.65,-4.35]){
    box(x,-.085,8.175,.076,.334,7.85,frame);
    box(x,.083,8.175,.11,.02,7.85,ochre);
    for(let i=0;i<14;i++)box(x,-.028,4.48+i*.57,.09,.035,.035,zinc);
  }
  for(const [z,x0,x1] of [[4.25,-9.65,-4.35],[12.1,-9.65,-6.18]]) {
    box((x0+x1)/2,-.085,z,x1-x0,.334,.076,frame);
    box((x0+x1)/2,.083,z,x1-x0,.02,.11,ochre);
    for(let x=x0+.18;x<x1-.1;x+=.57)box(x,-.028,z,.035,.035,.09,zinc);
  }
  box(-5.275,-.084,12.10,1.81,.216,.052,frame);
  for(const z of [1.8,3.48,12.72]){
    box(-7.825,-.256,z,7.25,.108,.064,frame);
    box(-7.825,-.316,z,7.25,.018,.158,flange);
  }

  block(port,starboard,mid-.134,mid,0,2.12,0xd6ddda,true,'deck');
  block(-6.18,starboard,mid-.134,mid,2.12,7.76,0xd6ddda,true,'deck');
  box(-7.865,mid-.092,2.122,3.37,.195,.051,flange);
  box(-6.179,mid-.092,4.94,.057,.195,5.64,flange);
  rail([-6.18,mid,2.12],[-6.18,mid,7.76],.99,frame);
  rail([-9.55,mid,2.12],[-6.18,mid,2.12],.99,frame);
  for(const z of [2.15,4.48,7.67]){
    box(-5.17,mid-.167,z,1.94,.104,.068,frame);
    const bracket=new THREE.BoxGeometry(.71,.079,.075).rotateZ(Math.PI/4);
    kit.add(bracket.translate(-4.50,mid-.42,z),flange);
  }
  for(const x of [-10.73,-8.22,-6.63]) {
    box(x,mid-.167,1.05,.078,.105,2.1,frame);
    const bracket=new THREE.BoxGeometry(.085,.079,.71).rotateX(-Math.PI/4);
    kit.add(bracket.translate(x,mid-.42,.30),flange);
  }
  function stair(x0,x1,y0,y1,z0,z1,count,closed){
    const dz=(z1-z0)/count,dy=(y1-y0)/count,x=(x0+x1)/2;
    for(let i=0;i<count;i++){
      const y=y0+(i+1)*dy,z=z0+(i+.5)*dz;
      // The lower flight has a closed skirt. Its underside is never a
      // crouch trap. The upper one remains open to the clear floor below it.
      block(x0,x1,closed?low-.03:y-.185,y,z-Math.abs(dz)*.5,z+Math.abs(dz)*.5,frame);
      box(x,y+.001,z,x1-x0-.025,.002,.28,flange);
      for(const offset of [-.072,.072])box(x,y+.003,z+offset,x1-x0-.042,.004,.014,boot);
      box(x,y-.012,z+.14*Math.sign(dz),x1-x0,.03,.032,i===0||i===count-1?ochre:zinc);
    }
    for(const side of [x0+.022,x1-.022]){
      const girder=new THREE.BoxGeometry(.056,.205,Math.hypot(y1-y0,z1-z0));
      girder.rotateX(-Math.atan((y1-y0)/(z1-z0)));
      kit.add(girder.translate(side,(y1+y0)*.5-.124,(z1+z0)*.5),flange);
      rail([side,y0,z0],[side,y1,z1],1.01,closed?frame:ochre);
    }
  }
  stair(-6.18,-4.37,top,mid,12.10,7.76,14,false);
  stair(-11.43,-9.55,mid,low,2.12,7.08,16,true);
  // Guard the deep edge next to the descending stairs. Leave the deck run
  // beside the existing boxes unobstructed.
  rail([-4.35,top,4.25],[-4.35,top,7.76],.95,ochre);
}

function freight(kit){
  const {box,block,pipe,add,collide}=kit;
  const platform=low+.116;
  block(-8.84,-6.20,low,platform,6.33,10.17,0xdce0d7,true,'deck');
  for(const s of [-1,1]){
    box(-7.52+s*1.315,low+.072,8.25,.049,.15,3.85,ochre);
    box(-7.52,low+.072,8.25+s*1.915,2.64,.15,.045,ochre);
    for(let i=0;i<9;i++)box(-7.52+s*1.346,low+.075,6.56+i*.416,.021,.032,.032,boot);
    for(const z of [6.51,9.99]){
      const x=-7.52+s*1.14;
      box(x,platform+.011,z,.165,.025,.14,flange);
      const eye=new THREE.TorusGeometry(.058,.015,5,12);
      add(eye.translate(x,platform+.045,z),ochre);
    }
  }
  // Shrink each bay between the ties to give the canvas real folds and a
  // rolled shoulder. The sling positions stay fixed at their steel clamps.
  function pallet(x,z,w,d,h,tone){
    const foot=platform+.103;
    box(x,platform+.0515,z,w,.103,d,flange);
    collide(x-w*.5,x+w*.5,platform,foot+h,z-d*.5,z+d*.5);
    const fabric=new THREE.BoxGeometry(w,h,d,14,10,14);
    const vertices=fabric.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const u=vertices.getX(i)/w,v=vertices.getZ(i)/d,t=vertices.getY(i)/h+.5;
      const roll=Math.max(0,1-10*(1-t));
      const gather=a=>Math.abs(Math.sin(a*2*Math.PI))*Math.sin(Math.PI*t)*
        (.012+.035*Math.exp(-Math.pow((Math.abs(a)-.46+.23*t)*15,2)));
      vertices.setXYZ(i,x+u*(w-.044*roll-gather(v)),
        foot+t*h-roll*(.027*Math.abs(u*v)*4+.023*Math.abs(Math.sin(v*2*Math.PI)*Math.sin(u*2*Math.PI))),
        z+v*(d-.044*roll-gather(u)));
    }
    fabric.computeVertexNormals();
    add(fabric,tone,'canvas');
    const web=0x393a30,brass=0xb59e77;
    box(x,foot+h*.54,z,w+.012,.034,d+.012,web);
    box(x,foot+h*.5,z,w+.016,h+.012,.041,web);
    box(x,foot+h*.5,z,.041,h+.014,d+.016,web);
    for(const side of [-1,1]){
      box(x+side*(w*.5+.012),foot+h*.54,z,.025,.076,.064,brass);
      box(x+side*(w*.5+.021),foot+h*.54,z,.013,.051,.046,web);
      box(x,foot+h*.54,z+side*(d*.5+.012),.068,.076,.025,brass);
    }
  }
  pallet(-7.57,8.92,1.99,1.74,1.77,0xffefd8);
  pallet(-7.03,7.26,1.05,1.46,1.27,0xe2e6ce);
  const crate=(x,y,z,w,h,d)=>{
    box(x,y+h*.5,z,w,h,d,0xffffff,true,'wood');
    for(const s of [-1,1]) {
      for(const side of [-1,1]){
        box(x+s*(w*.5-.044),y+h*.5,z+side*d*.5,.084,h,.047,0xb29473,false,'wood');
        box(x,y+(s>0?h-.045:.045),z+side*d*.5,w-.16,.08,.042,0xc2a581,false,'wood');
        box(x+s*w*.5,y+(side>0?h-.047:.047),z,.043,.084,d,0xb5936f,false,'wood');
      }
      const brace=new THREE.BoxGeometry(.069,Math.hypot(w-.224,h-.22),.04);
      brace.rotateZ(s*Math.atan2(w-.224,h-.22));
      add(brace.translate(x,y+h*.5,z+s*.5*d),0xe1c298,'wood');
      for(const side of [-1,1])for(const t of [.12,h-.12]){
        pipe([x+s*w*.5,y+t,z+side*(d*.5-.078)],[x+s*(w*.5+.022),y+t,z+side*(d*.5-.078)],.017,frame,'steel',6);
      }
    }
  };
  crate(-8.05,platform,7.49,.90,.79,.87);
  crate(-8.04,platform+.79,7.49,.81,.55,.76);
}

export function buildHold(kit){
  kit.shade=shadeHold;
  shell(kit);
  access(kit);
  freight(kit);
}
