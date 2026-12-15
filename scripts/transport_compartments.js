import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { createOverheadQueries } from './transport_overhead.js';

import { compartments, luminaires, lightGrid } from './transport_compartment_layout.js';

// The rack shares an atlas with the painted steelwork. The circular panel
// depicts the exposed selvedges of one rolled lay-flat hose.
function stationAtlas() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f7f7f4';ctx.fillRect(0,0,512,512);
  let seed=5321;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<2900;i++) {
    ctx.fillStyle=random()<.82?'rgba(89,78,63,.09)':'rgba(92,64,43,.19)';
    ctx.fillRect(random()*124,random()*124,1+random()*3,1+random()*2);
  }
  ctx.fillStyle='#9b4435';ctx.fillRect(140,8,364,88);
  ctx.strokeStyle='#d1afa0';ctx.lineWidth=2;ctx.strokeRect(144,12,356,80);
  ctx.font='bold 47px sans-serif';ctx.fillStyle='#e8dfc5';ctx.fillText('FIRE HOSE',168,72);
  // Closely packed textile layers with a slightly flattened lower edge.
  ctx.fillStyle='#4c4739';ctx.fillRect(128,128,384,384);
  const cx=320,cy=320;
  const radiusAt=(a,r)=>r*(1+.021*Math.sin(3*a+.8)+.013*Math.cos(6*a))+.9*Math.sin(2*a+r*.08);
  function spiral(offset,width,ink){
    ctx.beginPath();
    const turns=11.8,steps=1900;
    for(let k=0;k<=steps;k++){
      const u=k/steps,a=u*turns*Math.PI*2;
      const r=radiusAt(a,7+u*174+offset);
      const x=cx+r*Math.cos(a),y=cy+Math.min(r*Math.sin(a),r*.943);
      if(k)ctx.lineTo(x,y);else ctx.moveTo(x,y);
    }
    ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke();
  }
  spiral(0,14,'#695d48');spiral(-1.4,10,'#b9aa8b');spiral(-3,4,'#d8c6a4');
  for(let i=0;i<23000;i++){
    const x=cx+(random()-.5)*366,y=cy+(random()-.5)*366;
    ctx.fillStyle=random()<.55?'rgba(61,48,38,.19)':'rgba(232,224,207,.22)';
    ctx.fillRect(x,y,.8+random()*1.8,.7);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  return map;
}

function buildCompartment(room, atlas, overhead) {
  const parts=[], lenses=[];
  const { height:h, facing, wall }=room;
  const roomGroup=new THREE.Group();
  roomGroup.name='transport-tween-deck-'+(facing>0?'aft':'forward');
  const position=new THREE.Vector3(), scale=new THREE.Vector3(), rotation=new THREE.Quaternion();
  const matrix=new THREE.Matrix4(), colour=new THREE.Color();
  const up=new THREE.Vector3(0,1,0);
  const cube=new THREE.BoxGeometry(), round=new THREE.CylinderGeometry(.5,.5,1,8);
  const sleeve=new THREE.CylinderGeometry(.5,.5,1,8,1,true);
  function piece(geometry,tint,emissive=false,region=[2,2,119,119]) {
    const g=geometry.clone().applyMatrix4(matrix.compose(position,rotation,scale));
    const rgb=new Float32Array(g.attributes.position.count*3);
    colour.setHex(tint);
    for(let i=0;i<rgb.length;i+=3)colour.toArray(rgb,i);
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    const uv=g.attributes.uv;
    for(let i=0;i<uv.count;i++)
      uv.setXY(i,(region[0]+region[2]*uv.getX(i))/512,1-(region[1]+region[3]*(1-uv.getY(i)))/512);
    (emissive?lenses:parts).push(g);
  }
  function registerOverhead(x,y,z,w,b,d) {
    if(y-b*.5<h-.4)return;
    overhead.push({x:x*facing,z:wall+z*facing,hx:w*.5,hz:d*.5,bottom:y-b*.5,top:y+b*.5});
  }
  function box(x,y,z,w,b,d,tint,emissive=false) {
    registerOverhead(x,y,z,w,b,d);
    position.set(x,y,z); scale.set(w,b,d); rotation.identity();
    piece(cube,tint,emissive);
  }
  function pipe(start,end,diameter,tint,capped=false) {
    const a=new THREE.Vector3(...start), b=new THREE.Vector3(...end);
    // Exact oriented-cylinder AABB: radial extent vanishes along its axis,
    // so a capped pipe never gains an invisible extension past an endpoint.
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.hypot(dx,dy,dz);
    const radial=d=>diameter*Math.sqrt(Math.max(0,1-(d/Math.max(length,1e-9))**2));
    registerOverhead((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,
      Math.abs(dx)+radial(dx),Math.abs(dy)+radial(dy),Math.abs(dz)+radial(dz));
    position.copy(a).lerp(b,.5); b.sub(a);
    scale.set(diameter,b.length(),diameter); rotation.setFromUnitVectors(up,b.normalize());
    piece(capped?round:sleeve,tint);
  }
  const enamel=0x868b7f, flange=0x59625b, zinc=0x9b9b8c;
  const fire=0xa54d39, rim=0x7a3730, brass=0xb49763;
  // Low-profile web frames land against the deckhead. The red fire main
  // runs above the doors, clear of their guides.
  for(const x of [-11.85,-6.55,.2,6.45,12.15]) {
    box(x,h-.068,4.21,.038,.136,8.12,enamel);
    box(x,h-.14,4.21,.165,.023,8.12,flange);
  }
  pipe([-14.55,h-.26,.64],[14.65,h-.26,.64],.103,fire);
  for(let x=-13.7;x<14;x+=3.12) {
    box(x,h-.105,.64,.061,.21,.035,flange);
    pipe([x-.036,h-.26,.64],[x+.036,h-.26,.64],.128,zinc);
  }
  for(const depth of [1.84,5.57]) {
    // Lighting circuits travel in a shallow lidded cable tray. The rolled
    // edges leave a narrow shadow along both sides at grazing angles.
    box(0,h-.078,depth,29.1,.105,.19,flange);
    for(const side of [-1,1])box(0,h-.129,depth+side*.096,29.1,.018,.025,zinc);
  }
  for(const [x,z] of luminaires) {
    box(x,h-.139,z,1.56,.082,.32,flange);
    box(x,h-.186,z,1.47,.040,.266,0xc6c7ad);
    box(x,h-.215,z,1.34,.048,.195,0xfff0ce,true);
    for(const side of [-1,1]) {
      box(x+side*.72,h-.20,z,.054,.107,.264,enamel);
      box(x,h-.237,z+side*.099,1.37,.019,.023,zinc);
    }
    for(const off of [-.52,-.17,.17,.52])
      box(x+off,h-.245,z,.013,.014,.209,zinc);
  }

  // Fire hose in a shallow open-front steel rack on the fixed bulkhead.
  // The cartridge, hose folds, valve and union sit within the jamb trim depth.
  const cx=-10.45, cy=1.26;
  box(cx,cy,.04,.69,1.12,.07,0x673c35);
  for(const sign of [-1,1]) {
    box(cx+sign*.342,cy,.098,.037,1.16,.14,fire);
    box(cx,cy+sign*.55,.098,.7,.038,.14,fire);
  }
  box(cx,cy+.45,.124,.64,.154,.068,fire);
  const header=new THREE.PlaneGeometry(.61,.143);
  position.set(cx,cy+.45,.160);scale.set(1,1,1);rotation.identity();
  piece(header,0xffffff,false,[140,8,364,88]);
  // Back flange, rolled linen and a shelf below the hose. The coupling and
  // tapered brass jet nozzle hang on two clips to the right of the roll.
  const rollX=cx-.061, rollY=cy-.047;
  pipe([rollX,rollY,.06],[rollX,rollY,.151],.474,0x73614d,true);
  const face=new THREE.CircleGeometry(.232,40);
  position.set(rollX,rollY,.155);rotation.identity();scale.set(1,1,1);
  piece(face,0xffffff,false,[138,138,364,364]);
  box(rollX,cy-.300,.095,.52,.03,.165,flange);
  pipe([cx+.239,cy-.29,.125],[cx+.239,cy+.03,.125],.068,brass,true);
  const nozzle=new THREE.CylinderGeometry(.014,.036,.16,12);
  position.set(cx+.239,cy+.112,.125);rotation.identity();scale.set(1,1,1);
  piece(nozzle,brass);
  for (const y of [cy-.281,cy-.261,cy+.03])
    pipe([cx+.239,y-.01,.125],[cx+.239,y+.01,.125],.086,flange,true);
  header.dispose();face.dispose();nozzle.dispose();
  // A branch clips to the wall beside the rack and terminates at a landing valve.
  const branch=cx-.47;
  pipe([branch,h-.26,.64],[branch,h-.26,.12],.070,fire);
  pipe([branch,h-.26,.12],[branch,.87,.12],.070,fire);
  for(const y of [2.69,2.11,1.48]) {
    box(branch,y,.055,.12,.042,.11,flange);
    pipe([branch,y-.024,.12],[branch,y+.024,.12],.09,zinc);
  }
  pipe([branch,.94,.12],[cx-.32,.94,.12],.10,brass);
  pipe([branch,1.015,.115],[branch,1.015,.201],.069,brass);
  const wheel=new THREE.TorusGeometry(.085,.012,5,16);
  position.set(branch,1.015,.20); scale.set(1,1,1); rotation.identity(); piece(wheel,rim);
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    pipe([branch,1.015,.20],[branch+.08*Math.cos(a),1.015+.08*Math.sin(a),.20],.015,rim);
  }
  const shell=new THREE.MeshStandardMaterial({map:atlas,vertexColors:true,roughness:.72,metalness:.17});
  const diffusers=new THREE.MeshBasicMaterial({vertexColors:true,color:new THREE.Color().setScalar(3.2)});
  for(const [pieces,material,name] of [[parts,shell,'services'],[lenses,diffusers,'diffusers']]) {
    const mesh=new THREE.Mesh(mergeGeometries(pieces),material);
    mesh.name=roomGroup.name+'-'+name;
    mesh.receiveShadow=true;
    roomGroup.add(mesh);
    pieces.forEach(g=>g.dispose());
  }
  cube.dispose();round.dispose();sleeve.dispose();wheel.dispose();
  // A local origin at the centre gives distance culling the same threshold
  // at either doorway. Fixtures farther down the run are hidden by the hull.
  roomGroup.position.z=-4.2;
  const lod=new THREE.LOD();
  lod.position.set(0,0,wall+4.2*facing); lod.rotation.y=facing>0?0:Math.PI;
  lod.addLevel(roomGroup,0);
  lod.addLevel(new THREE.Group(),24, .12);
  return lod;
}

export function createTransportCompartments() {
  const root=new THREE.Group();
  root.name='transport-tween-decks';
  const atlas=stationAtlas(), overhead=[];
  for(const room of compartments)root.add(buildCompartment(room,atlas,overhead));
  Object.assign(root.userData,createOverheadQueries(overhead),{overheadBounds:overhead});
  return root;
}

// Two RGB samples reconstruct one ambient cube, one for each normal sign.
// The two source colours stay independent through the bake and interpolation.
export function addCompartmentIrradiance(shader, atlas, character = false) {
  const { width, depth, layers, cell, left, front }=lightGrid;
  const numbers=v=>Number(v).toFixed(3);
  shader.uniforms.uTweenDeckLight={value:atlas};
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',`
    uniform sampler2D uTweenDeckLight;
    void tweenSamples(vec2 uv, float tile, out vec3 lo, out vec3 hi) {
      vec2 stepUV=vec2(0.,${numbers(depth)} / ${numbers(2*depth*layers)});
      vec2 origin=uv+vec2(tile/6.,0.);
      lo=texture2D(uTweenDeckLight,origin).rgb;
      hi=texture2D(uTweenDeckLight,origin+stepUV).rgb;
    }
    vec3 tweenFlux(vec2 uv, float tile, float heightBlend) {
      vec3 lo,hi;
      tweenSamples(uv,tile,lo,hi);
      return 8.*mix(lo*lo,hi*hi,heightBlend);
    }
    // Approximate a finite area emitter with its nearest point to the local
    // reflection ray. Broadening the GGX lobe by its angular size keeps the
    // integrated highlight bounded when a smooth surface faces the diffuser.
    vec3 tweenAreaGloss(vec3 toCentre, vec3 spanV, vec2 halfSize, vec3 axis,
                        vec3 N, vec3 V, vec3 R, vec3 f0, float rough, float visible) {
      float d2=max(dot(toCentre,toCentre),.0225);
      float facing=dot(-toCentre,axis);
      if(visible<.004 || facing<=0.) return vec3(0.);
      float invD=inversesqrt(d2);
      vec3 offset=R*max(dot(R,toCentre),0.)-toCentre;
      vec2 rect=clamp(vec2(offset.x,dot(offset,spanV)),-halfSize,halfSize);
      vec3 L=normalize(toCentre+vec3(rect.x,0.,0.)+spanV*rect.y);
      float nl=dot(N,L);
      if(nl<=0.) return vec3(0.);
      vec3 halfDirection=L+V;
      vec3 H=halfDirection*inversesqrt(max(1e-8,dot(halfDirection,halfDirection)));
      float nv=max(dot(N,V),.001), nh=max(0.,dot(N,H));
      float alpha=min(1.,rough*rough+.27*(halfSize.x+halfSize.y)*invD);
      float a2=max(.0004,alpha*alpha);
      float nh2=nh*nh;
      float denom=(1.-nh2)+a2*nh2;
      float distribution=RECIPROCAL_PI*a2/(denom*denom);
      float masking=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
      float solidAngle=min(2.*PI,4.*halfSize.x*halfSize.y*facing*invD/d2);
      float schlick=pow(1.-clamp(dot(V,H),0.,1.),5.);
      return mix(f0,vec3(1.),schlick)*visible*min(1.,solidAngle*nl*distribution*masking);
    }
    void applyTweenDeckLight(vec3 world, vec3 normal, vec3 glossNormal, vec3 viewDir,
                             PhysicalMaterial surface, float skyAccess, float daylightVisibility,
                             inout ReflectedLight light) {
      vec3 albedo=surface.diffuseColor;
      float side=world.z>0.?1.:-1.;
      float wall=side>0.?${numbers(compartments[0].wall)}:${numbers(compartments[1].wall)};
      float top=side>0.?${numbers(compartments[0].height)}:${numbers(compartments[1].height)};
      vec3 point=vec3(world.x*side,world.y,(world.z-wall)*side);
      if(point.z< -9.) return;
      if(point.z<-.24) {
        // Overcast daylight in the open approach, fading into the existing
        // deck lighting beyond the door. The sky probe respects overhead cover.
        float approach=smoothstep(-9.,-1.4,point.z)*(1.-smoothstep(-.58,-.24,point.z));
        float floorFacing=smoothstep(.70,.98,normal.y);
        float deckLevel=1.-smoothstep(.16,.45,abs(point.y));
        float floorLight=floorFacing*deckLevel*mix(.43,1.,skyAccess);
        float wallLight=.12*(1.-floorFacing)*skyAccess*(1.-smoothstep(3.5,5.5,point.y));
        light.indirectDiffuse+=albedo*vec3(1.57,1.82,2.18)*approach*(floorLight*daylightVisibility+wallLight);
        return;
      }
      if(point.z>8.65 || abs(point.x)>15.35 || point.y<-.12 || point.y>top+.03) return;
      vec3 n=normal*vec3(side,1.,side);
      vec3 cell=clamp((point+.095*n-vec3(${numbers(left)},0.,${numbers(front)}))/${numbers(cell)},
        vec3(0.),vec3(${numbers(width-1)},${numbers(layers-1)}-.001,${numbers(depth-1)}));
      float base=side>0.?0.:${numbers(layers*depth)};
      vec2 uv=(vec2(cell.x,base+floor(cell.y)*${numbers(depth)}+cell.z)+.5) /
        vec2(${numbers(width*6)},${numbers(2*depth*layers)});
      vec3 pos=max(n,0.), neg=max(-n,0.);
      // Squared normal weights sum to one and turn continuously around edges.
      vec3 wPos=pos*pos, wNeg=neg*neg;
      ${character ? `// A moving character has no baked secondary bounce. Use the
      // local cube's mean for a small fraction of the diffuse response.
      wPos=mix(wPos,vec3(1./6.),.20);
      wNeg=mix(wNeg,vec3(1./6.),.20);` : ''}
      float fy=fract(cell.y);
      float lamp=dot(tweenFlux(uv,0.,fy),wPos)+dot(tweenFlux(uv,1.,fy),wNeg);
      float sky=dot(tweenFlux(uv,2.,fy),wPos)+dot(tweenFlux(uv,3.,fy),wNeg);
      float edge=smoothstep(-.24,.14,point.z)*(1.-smoothstep(8.44,8.65,point.z));
      // Reuse the directional bake for the warm pools and the cool
      // doorway spill. Lower the broad ambient floor under the deckhead.
      light.indirectDiffuse*=mix(1.,.07,edge);
      light.indirectSpecular*=mix(1.,.20,edge);
      light.directDiffuse*=mix(1.,.50,edge);
      light.directSpecular*=mix(1.,.65,edge);
      float practical=lamp*mix(.24,1.,smoothstep(.055,.29,lamp));
      practical*=mix(1.,.87,max(normal.y,0.))*(1.+.07*smoothstep(.24,.64,lamp));
      float doorway=sky*mix(1.46,.37,max(-normal.y,0.));
      // Strengthen the blue-grey spill on the floor where the baked doorway
      // is visible. Fade it out before the light reaches the back of the cabin.
      float threshold=smoothstep(.02,.30,point.z)*(1.-smoothstep(1.7,3.3,point.z))
        *smoothstep(.75,.98,normal.y)*(1.-smoothstep(.15,.40,abs(point.y)))
        *smoothstep(.12,.37,sky);
      vec3 doorwayColor=mix(vec3(.52,.67,.86),vec3(1.20,1.02,.91),threshold);
      // The aft-facing exits open through what used to be the end of the
      // baked volume. Let the cooler sky spill in only through the new bays.
      float offset=abs(abs(point.x)-9.);
      float entry=smoothstep(4.35,8.5,point.z)*(1.-smoothstep(1.12,2.42,offset));
      vec3 fromGate=normalize(vec3(sign(point.x)*9.-point.x,1.62-point.y,8.96-point.z));
      float gateFacing=.21+.79*max(dot(n,fromGate),0.);
      float lip=1.-smoothstep(.13,1.92,length(vec2(point.y-2.59,point.z-8.25)));
      light.indirectDiffuse+=albedo*edge*entry*RECIPROCAL_PI*
        (vec3(2.94,3.65,4.32)*gateFacing+vec3(1.65,1.36,.85)*lip);
      light.indirectDiffuse+=edge*albedo*
        (practical*vec3(3.64,2.98,2.01)+doorway*doorwayColor*daylightVisibility)*RECIPROCAL_PI;
      if(edge>.001) {
        vec3 lo,hi;
        tweenSamples(uv,4.,lo,hi);
        vec3 first=mix(lo,hi,fy);
        tweenSamples(uv,5.,lo,hi);
        vec3 last=mix(lo,hi,fy);
        vec3 axes=vec3(side,1.,side);
        vec3 N=inverseTransformDirection(glossNormal,viewMatrix)*axes;
        vec3 V=inverseTransformDirection(viewDir,viewMatrix)*axes, R=reflect(-V,N);
        vec3 tubes=vec3(0.), portals=vec3(0.);
        ${luminaires.map(([x,z],i)=>`tubes+=tweenAreaGloss(vec3(${numbers(x)},top-.239,${numbers(z)})-point,
          vec3(0.,0.,1.),vec2(.67,.0975),vec3(0.,-1.,0.),N,V,R,surface.specularColor,surface.roughness,${['first.r','first.g','first.b','last.r'][i]});`).join('\n')}
        ${compartments[0].doors.map(([x,w],i)=>`portals+=tweenAreaGloss(vec3(side>0.?${numbers(x)}:${numbers(compartments[1].doors[i][0])},1.435,-.12)-point,
          vec3(0.,1.,0.),vec2(${numbers(w)},1.41),vec3(0.,0.,1.),N,V,R,surface.specularColor,surface.roughness,${['last.g','last.b'][i]});`).join('\n')}
        light.directSpecular+=edge*(vec3(17.,14.3,10.7)*tubes+vec3(1.35,1.67,2.05)*portals);
      }
    }
    void main() {
  `).replace('vec3 totalDiffuse =',
    `float daylightVisibility=1.;
    #ifdef SHIP_LIVE_DOOR_IRRADIANCE
      daylightVisibility-=doorIrradiance.a*doorBlend;
    #endif
    applyTweenDeckLight(vShipLightPosition,outward,normal,geometryViewDir,material,sky,daylightVisibility,reflectedLight);
    vec3 totalDiffuse =`);
}

export function paintCompartmentWalls(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    float facingRoom=sign(vTransportWorld.z);
    float distanceIn=(vTransportWorld.z-(facingRoom>0.?36.60:-37.91))*facingRoom;
    if(distanceIn>-.055 && distanceIn<8.61 && abs(vTransportWorld.x)<15.4
        && vTransportWorld.y>0. && vTransportWorld.y<3.46 && abs(vTransportNormal.y)<.4) {
      float level=vTransportWorld.y;
      float band=1.-smoothstep(1.09,1.10,level);
      float coachline=smoothstep(1.09,1.105,level)*(1.-smoothstep(1.13,1.145,level));
      // The worn steel and weld seams remain visible beneath the two topcoats.
      diffuseColor.rgb*=mix(vec3(1.29,1.24,1.03),vec3(.40,.75,.66),band);
      diffuseColor.rgb*=1.-.34*coachline;
    }`);
}

// The hands use a separate scene. Read the same baked practical-light volume
// at the eye on movement, so a sleeve brightens while walking beneath a tube.
export function createCompartmentLightProbe(atlas) {
  const { width, depth, layers, cell, left, front }=lightGrid;
  const canvas=document.createElement('canvas');
  canvas.width=width*2;canvas.height=atlas.image.height;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(atlas.image,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  const values=new Uint8Array(2*layers*depth*width);
  for(let i=0;i<values.length;i++) {
    const x=i%width,row=Math.floor(i/width);
    const a=4*(row*canvas.width+x),b=a+4*width;
    const sq=k=>(pixels[k]/255)**2;
    const level=8*(.46*sq(a+1)+.14*(sq(a)+sq(a+2)+sq(b)+sq(b+2)));
    values[i]=Math.round(255*Math.min(1,level));
  }
  return (x,y,z)=>{
    const side=z>0?1:-1,room=compartments[side>0?0:1];
    const distance=(z-room.wall)*side;
    if(distance<0 || distance>8.5 || y<0 || y>room.height || Math.abs(x)>15.35)return 0;
    const gx=(x*side-left)/cell, gy=Math.min(y/cell,layers-1.001), gz=(distance-front)/cell;
    const ix=Math.floor(gx),iy=Math.floor(gy),iz=Math.floor(gz);
    const roomOffset=side>0?0:layers;
    const lerp=THREE.MathUtils.lerp;
    const row=(layer,d)=>{
      const i=((layer+roomOffset)*depth+d)*width+ix;
      return lerp(values[i],values[i+1],gx-ix)/255;
    };
    const plane=layer=>lerp(row(layer,iz),row(layer,iz+1),gz-iz);
    return lerp(plane(iy),plane(iy+1),gy-iy)*THREE.MathUtils.smoothstep(distance,0,.25);
  };
}
