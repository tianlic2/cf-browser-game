// Ground receivers on the inside and outside of the four tween-deck doors.
// Rays and animation are evaluated in ship space, independent of the view.
import * as THREE from 'three';
import { compartments } from './transport_compartment_layout.js';
import { createDoorRaySolver } from './transport_door_ray_solver.js';

const WIDTH=13, HEIGHT=17, COUNT=WIDTH*HEIGHT, STEP=.43;
const TRACE_BUDGET_MS=4.5, SLOW_TRACES=12, RECOVERY_TRACES=40;
const HALF_WIDTH=(WIDTH-1)*STEP/2, HALF_DEPTH=(HEIGHT-1)*STEP/2;
const doors=compartments.flatMap(room=>room.doors.map(([localX,halfWidth])=>({
  x:localX*room.facing,z:room.wall,side:room.facing,halfWidth,
})));
const ATLAS_HEIGHT=HEIGHT*doors.length;
const glNumber=value=>Number(value).toFixed(4);
const f=glNumber;

const receiverGLSL=`
#define SHIP_LIVE_DOOR_IRRADIANCE
uniform sampler2D uShipDoorBounce;
uniform vec4 uShipDoorGates;
uniform float uShipDoorWeight;
vec4 shipDoorIrradiance(vec3 p,vec3 n,out float blend){
  blend=0.;
  if(uShipDoorWeight<=0. || n.y<.74 || abs(p.y)>.16) return vec4(0.);
  bool aft=p.z>0.;
  float side=aft?1.:-1., depth=(p.z-(aft?${f(doors[0].z)}:${f(doors[2].z)}))*side;
  if(abs(depth)>=${f(HALF_DEPTH)})return vec4(0.);
  float localX=p.x*side;
  bool left=localX<(aft?${f((doors[0].x+doors[1].x)/2)}:${f(-(doors[2].x+doors[3].x)/2)});
  float centre=aft?(left?${f(doors[0].x)}:${f(doors[1].x)}):(left?${f(-doors[2].x)}:${f(-doors[3].x)});
  float across=localX-centre;
  float halfOpening=left?${f(doors[0].halfWidth)}:${f(doors[1].halfWidth)};
  float gate=aft?(left?uShipDoorGates.x:uShipDoorGates.y):(left?uShipDoorGates.z:uShipDoorGates.w);
  if(gate<=0. || abs(across)>=${f(HALF_WIDTH)})return vec4(0.);
  float edge=1.-smoothstep(${f(HALF_WIDTH-.65)},${f(HALF_WIDTH)},abs(across));
  edge*=1.-smoothstep(${f(HALF_DEPTH-.8)},${f(HALF_DEPTH)},abs(depth));
  edge*=smoothstep(.74,.96,n.y)*(1.-smoothstep(.07,.16,abs(p.y)));
  // At either side of a jamb, bilinear filtering must not bring samples
  // from the opposite side of a solid bulkhead into this room.
  float jamb=smoothstep(halfOpening-.10,halfOpening+.08,abs(across));
  float section=depth<0.?-1.:1.;
  float lookupDepth=mix(depth,section*max(abs(depth),${f(STEP)}),jamb);
  edge*=1.-jamb*(1.-smoothstep(.045,.24,abs(depth)));
  float tile=aft?(left?0.:1.):(left?2.:3.);
  vec2 texel=vec2((across+${f(HALF_WIDTH)})/${f(STEP)}+.5,
     (lookupDepth+${f(HALF_DEPTH)})/${f(STEP)}+.5+tile*${f(HEIGHT)});
  blend=edge*gate*uShipDoorWeight;
  return texture2D(uShipDoorBounce,texel/vec2(${f(WIDTH)},${f(ATLAS_HEIGHT)}));
}`;

export function createTransportDynamicBounce(proxies,sunPosition) {
  const data=new Uint16Array(COUNT*doors.length*4);
  const texture=new THREE.DataTexture(data,WIDTH,ATLAS_HEIGHT,THREE.RGBAFormat,THREE.HalfFloatType);
  texture.name='transport-door-diffuse-rays';
  texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const atlas={value:texture}, gates={value:new THREE.Vector4()}, weight={value:1};
  const tiles=doors.map(door=>({
    ...door,probes:new Array(COUNT),staticFlux:new Float32Array(COUNT*3),
    target:new Float32Array(COUNT*4), shown:new Float32Array(COUNT*4),
    built:0,range:0,fade:0,nextCheck:-Infinity,lastShown:0,
    signature:null,settling:false,actors:0,
  }));
  const diag={requested:false,active:false,updates:0,actors:0,activeDoors:0,readyDoors:0,
    probes:0,lastCpuMs:0,lastTraceCpuMs:0,measuredUpdates:0,reduced:false,reason:'',samplesPerDoor:COUNT};
  const flux=new Float32Array(4),rgb=flux.subarray(0,3);
  let solver,lastUpdate=0,warmIndex=0,slowCount=0,fastCount=0,lastMeasured=-Infinity;
  function attach(material) {
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.onBeforeCompile=function(shader,renderer) {
      compile.call(this,shader,renderer);
      if(renderer?.capabilities && renderer.capabilities.maxTextures<16) {
        diag.reason='samplers';return;
      }
      shader.uniforms.uShipDoorBounce=atlas;
      shader.uniforms.uShipDoorGates=gates;
      shader.uniforms.uShipDoorWeight=weight;
      shader.fragmentShader=receiverGLSL+'\n'+shader.fragmentShader
        .replace('irradiance+=cargoBounce(vShipLightPosition,outward);',`
          float doorBlend;
          vec4 doorIrradiance=shipDoorIrradiance(vShipLightPosition,outward,doorBlend);
          irradiance+=(1.-doorBlend)*cargoBounce(vShipLightPosition,outward);`)
        .replace('vec3 totalDiffuse =',`
          // Traced surface radiance replaces the cargo bake. The separate
          // blocked-sky fraction already modulated the daylight-only spill.
          reflectedLight.indirectDiffuse=max(vec3(0.),reflectedLight.indirectDiffuse+
              material.diffuseColor*RECIPROCAL_PI*doorIrradiance.rgb*doorBlend);
          vec3 totalDiffuse =`);
    };
    material.customProgramCacheKey=()=>key+'-door-diffuse-rays-2';
  }

  function deactivate(tile) {
    if(!tile.range && !tile.fade)return;
    tile.range=tile.fade=tile.actors=0;
    tile.signature=null; tile.nextCheck=-Infinity; tile.lastShown=0;tile.settling=false;
  }
  function suspend() {
    if(!diag.active && !lastUpdate)return;
    for(const tile of tiles)deactivate(tile);
    gates.value.set(0,0,0,0);
    lastUpdate=0;diag.active=false;diag.actors=diag.activeDoors=0;diag.lastCpuMs=0;
    slowCount=fastCount=0;lastMeasured=-Infinity;
  }
  function setEnabled(enabled) {
    if(diag.requested===!!enabled)return;
    diag.requested=!!enabled;
    if(!enabled) {
      suspend();
      diag.reduced=false;slowCount=fastCount=0;lastMeasured=-Infinity;
    }else if(diag.reason==='performance') {
      diag.reason='';diag.lastTraceCpuMs=0;
    }else if(diag.reason==='unavailable') {
      // Re-enter cleanly after the user retries (e.g. a restored context).
      solver=null;diag.probes=diag.readyDoors=0;diag.reason='';
      for(const tile of tiles){tile.built=0;tile.probes.fill(null);}
    }
  }
  function buildProbe(tile) {
    const i=tile.built, across=(i%WIDTH)*STEP-HALF_WIDTH, depth=Math.floor(i/WIDTH)*STEP-HALF_DEPTH;
    // Use shared deterministic directions at adjacent cells. This keeps a
    // stationary wall's form factor coherent as a foot crosses the lattice.
    const probe=solver.createProbe(tile.x+across*tile.side,.073,tile.z+depth*tile.side,0);
    tile.probes[i]=probe;
    solver.staticIrradiance(probe,flux);
    tile.staticFlux.set(rgb,3*i);
    tile.built++;diag.probes++;
    if(tile.built===COUNT)diag.readyDoors++;
  }
  function retarget(tile,actors) {
    for(let i=0;i<COUNT;i++) {
      if(actors.length)solver.evaluate(tile.probes[i],actors,flux,true);
      else flux.fill(0);
      for(let c=0;c<3;c++){
        tile.target[4*i+c]=tile.staticFlux[3*i+c]+flux[c];
      }
      tile.target[4*i+3]=flux[3];
    }
    tile.settling=true;
    diag.updates++;
  }
  function filter(tile,slot,now) {
    // The first update after an activation is fully fresh. In flight a short
    // time response suppresses sample popping at silhouettes.
    const mix=tile.lastShown ? 1-Math.exp(-Math.max(0,now-tile.lastShown)/43) : 1;
    let moving=false;
    for(let k=0;k<COUNT*4;k++) {
      const diff=tile.target[k]-tile.shown[k];
      let value=tile.target[k];
      if(Math.abs(diff)*(1-mix)>.0015){value=tile.shown[k]+diff*mix;moving=true;}
      tile.shown[k]=value;
      data[slot*COUNT*4+k]=THREE.DataUtils.toHalfFloat(value);
    }
    tile.lastShown=now;tile.settling=moving;
  }

  function recordTraceCost(cost,now) {
    if(now-lastMeasured>750)slowCount=fastCount=0;
    lastMeasured=now;diag.lastTraceCpuMs=cost;diag.measuredUpdates++;
    slowCount=cost>TRACE_BUDGET_MS?slowCount+1:Math.max(0,slowCount-2);
    fastCount=cost<TRACE_BUDGET_MS*.5?fastCount+1:0;
    if(slowCount>=SLOW_TRACES) {
      if(diag.reduced) {
        diag.reason='performance';
        suspend();
        return;
      }
      diag.reduced=true;
      for(const tile of tiles)if(tile.range)tile.nextCheck=Math.max(tile.nextCheck,now+100);
      slowCount=fastCount=0;
    }else if(diag.reduced && fastCount>=RECOVERY_TRACES) {
      diag.reduced=false;slowCount=fastCount=0;
    }
  }

  function updateNearDoors(camera,enemies,playerBody,now) {
    const started=performance.now(), eye=camera.position;
    let nearest=-1,minSq=Infinity,eligible=0;
    for(let i=0;i<tiles.length;i++) {
      const t=tiles[i],dx=eye.x-t.x,dz=eye.z-t.z;
      const sq=dx*dx+dz*dz+eye.y*eye.y;
      if(sq>=20*20){deactivate(t);gates.value.setComponent(i,0);continue;}
      eligible++;t.range=1-THREE.MathUtils.smoothstep(Math.sqrt(sq),13,20);
      if(t.built<COUNT && sq<minSq){minSq=sq;nearest=i;}
    }
    if(!eligible){suspend();return;}
    if(!solver)solver=createDoorRaySolver(proxies,sunPosition);
    const budget=diag.reduced?1:1.7, end=started+budget;
    if(!solver.warmScene(end)) {
      diag.lastCpuMs=performance.now()-started;
      lastUpdate=now;
      return;
    }
    if(nearest>=0) {
      // Prioritize the doorway nearest the viewer, while the second door's
      // cache can progress over subsequent frames even in a fixed camera.
      let built=0;
      do {
        let i=nearest;
        if((warmIndex++%4)===3 || tiles[i].built===COUNT) {
          i=tiles.findIndex(t=>t.range>0 && t.built<COUNT && t!==tiles[nearest]);
          if(i<0 && tiles[nearest].built<COUNT)i=nearest;
        }
        if(i<0 || tiles[i].built===COUNT)break;
        buildProbe(tiles[i]);built++;
      }while(built<28 && performance.now()<end);
    }
    let dirty=false,measured=false,traceCost=0;
    const elapsed=lastUpdate?Math.min(100,Math.max(0,now-lastUpdate)):17;
    lastUpdate=now;diag.activeDoors=0;diag.actors=0;
    for(let i=0;i<tiles.length;i++) {
      const tile=tiles[i];
      if(!tile.range || tile.built<COUNT)continue;
      if(now>=tile.nextCheck) {
        const traceStart=performance.now();
        const actors=solver.prepareActors(enemies,playerBody,tile.x,tile.z);
        tile.actors=actors.length;
        if(tile.signature!==actors.signature) {
          retarget(tile,actors);
          // Only charge an actual retrace on a warm field. Static builds,
          // the first upload, empty restores and idle polling cannot degrade GI.
          if(actors.length && tile.signature!==null && nearest<0) {
            traceCost+=performance.now()-traceStart;
            measured=true;
          }
          tile.signature=actors.signature;
        }
        tile.nextCheck=now+(diag.reduced?100:55);
      }
      if(tile.settling){filter(tile,i,now);dirty=true;}
      else tile.lastShown=now;
      tile.fade=Math.min(1,tile.fade+elapsed/165);
      gates.value.setComponent(i,tile.fade*tile.range);
      diag.activeDoors++;diag.actors+=tile.actors;
    }
    if(dirty)texture.needsUpdate=true;
    diag.active=diag.activeDoors>0;
    diag.lastCpuMs=performance.now()-started;
    if(measured)recordTraceCost(traceCost,now);
  }

  function update(camera,enemies,playerBody,frameMs,now=performance.now()) {
    if(!diag.requested || diag.reason || !camera){suspend();return;}
    try { updateNearDoors(camera,enemies,playerBody,now); }
    catch(error) {
      diag.reason='unavailable';
      suspend();
      console.warn('Transport doorway rays unavailable; using baked indirect light.',error);
    }
  }

  // Meter a single receiver in world space for the fixed-camera regression.
  // Sampling this diagnostic never advances the light or animates the pose.
  function sample(x,z) {
    const slot=tiles.findIndex(t=>Math.abs(t.x-x)<=HALF_WIDTH && Math.abs(t.z-z)<=HALF_DEPTH);
    if(slot<0)return null;
    const tile=tiles[slot],ix=Math.round(((x-tile.x)*tile.side+HALF_WIDTH)/STEP);
    const iz=Math.round(((z-tile.z)*tile.side+HALF_DEPTH)/STEP),cell=iz*WIDTH+ix;
    const base=Array.from(tile.staticFlux.subarray(3*cell,3*cell+3));
    const value=Array.from(tile.shown.subarray(4*cell,4*cell+3));
    return {door:slot,ready:tile.built===COUNT,weight:gates.value.getComponent(slot)*weight.value,
      actors:tile.actors,static:base,radiance:value,delta:value.map((v,i)=>v-base[i]),
      daylightBlocked:tile.shown[4*cell+3]};
  }
  return {attach,update,setEnabled,suspend,weight,sample,
    status:()=>({...diag,rays:solver?.stats ? {...solver.stats} : null})};
}
