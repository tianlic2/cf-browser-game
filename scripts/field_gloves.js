import * as THREE from 'three';

const v = (x,y,z) => new THREE.Vector3(x,y,z);
const color = hex => new THREE.Color(hex);
const twill = 0x636760, web = 0x363733, leather = 0x78654f, edge = 0xbfaa89, rubber = 0x262829;
// Four physical surfaces share textures between both hands. Fibre, suede,
// rubber and thread are kept separate through all morph target poses.
let materials;
function handMaterials() {
  if(materials)return materials;
  let seed=814797;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const size=256;
  function surface(kind) {
    const albedo=new Uint8Array(size*size*4), rough=new Uint8Array(size*size*4);
    const height=new Float32Array(size*size), normal=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
      const i=y*size+x,k=i*4,noise=random()+random()-1;
      const warp=Math.cos(TWO_PI*(x+.18*Math.sin(y*.13))/8);
      const weft=Math.cos(TWO_PI*(y+.16*Math.sin(x*.13))/8);
      const over=((Math.floor(x/8)+Math.floor(y/8))%2)*2-1;
      const weave=.40*(over>0?warp:weft)+.19*(warp+weft);
      const grain=TWO_PI*(3*x+y)/size+.86*Math.sin(TWO_PI*3*y/size);
      const creases=Math.pow(Math.max(0,Math.sin(grain+.36*Math.sin(grain*2)+.15*noise)),15);
      const nap=Math.cos(2*grain)*Math.sin(TWO_PI*(y-x)/size);
      const cloud=Math.sin(x*.049+y*.021)*Math.sin(y*.031);
      let tone, relief, r;
      if(kind==='fabric') {
        // Fine ripstop yarn, with thicker reinforcing threads every 64 texels.
        const rip=(x%64<2 || y%64<2)?1:0;
        tone=Math.min(255,227+15*weave+11*noise-13*rip+11*cloud);
        relief=.36*weave+.075*noise+.18*rip;r=215+13*noise-14*weave-11*rip;
      }else if(kind==='suede') {
        tone=218+17*noise+13*cloud+12*nap-30*creases;
        relief=.16*noise-.34*creases+.08*nap;r=189+15*noise-14*cloud+18*creases-20*nap;
      }else if(kind==='thread'){
        const twist=Math.sin(TWO_PI*(x+2*y)/8);
        tone=227+12*twist+9*noise;relief=.18*twist+.08*noise;r=184-21*twist;
      }else {
        const dot=Math.max(0,Math.cos(x*TWO_PI/16)*Math.cos(y*TWO_PI/16))**3;
        tone=224+13*noise-42*dot;relief=.10*noise-.63*dot;r=173+14*noise+49*dot;
      }
      if(kind==='suede'){
        // Paired rolled panel edges run from a finger root to the tip.
        const join=Math.min(Math.abs(x-58),Math.abs(x-198));
        const welt=Math.max(0,1-Math.abs(join-5)/4);
        const ditch=Math.max(0,1-join/3);
        const lock=join>7&&join<12&&y%14<9;
        relief+=.37*welt-.35*ditch+(lock?.27:0);
        tone=Math.min(255,tone+12*welt-70*ditch+(lock?26:0));
        r=Math.max(100,r-13*welt+20*ditch);
      }
      height[i]=relief;
      albedo.set([tone,tone,tone,255],k);
      rough.set([r,r,r,255],k);
    }
    const sample=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const at=4*(y*size+x),nx=(sample(x-1,y)-sample(x+1,y))*.8;
      const ny=(sample(x,y-1)-sample(x,y+1))*.8,length=Math.hypot(nx,ny,1);
      normal.set([128+127*nx/length,128+127*ny/length,128+127/length,255],at);
    }
    function texture(data,role,srgb=false) {
      const t=new THREE.DataTexture(data,size,size);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
      t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
      if(srgb)t.colorSpace=THREE.SRGBColorSpace;
      t.anisotropy=8;t.needsUpdate=true;t.name='Field '+kind+' '+role;return t;
    }
    return {map:texture(albedo,'colour',true),normalMap:texture(normal,'fibre normal'),
      roughnessMap:texture(rough,'roughness')};
  }
  const fabric=new THREE.MeshPhysicalMaterial({...surface('fabric'),vertexColors:true,
    roughness:.94,metalness:0,normalScale:new THREE.Vector2(.76,.76),sheen:.16,
    sheenRoughness:.8,sheenColor:new THREE.Color(0x959da0),envMapIntensity:.45});
  const suede=new THREE.MeshPhysicalMaterial({...surface('suede'),vertexColors:true,
    roughness:.91,metalness:0,normalScale:new THREE.Vector2(.69,.69),sheen:.15,
    sheenRoughness:.77,sheenColor:new THREE.Color(0xc4ab87),envMapIntensity:.42});
  const polymer=new THREE.MeshStandardMaterial({...surface('rubber'),vertexColors:true,
    roughness:.86,metalness:0,normalScale:new THREE.Vector2(.71,.71),envMapIntensity:.44});
  const thread=new THREE.MeshStandardMaterial({...surface('thread'),vertexColors:true,roughness:.85,metalness:0});
  fabric.name='Field ripstop and woven nylon';suede.name='Field brushed suede palm';
  polymer.name='Field molded reinforcement';thread.name='Field sewn thread';
  return materials=[fabric,suede,polymer,thread];
}
const TWO_PI=Math.PI*2;
function materialRole(tint){return tint===leather?1:tint===rubber?2:tint===edge?3:0;}
// The sleeve has a separate UV chart. Reserve the first quarter of the
// height for the ribbed gusset, herringbone tape and bar tacks. Both arms
// share a single atlas, independent of skeleton pose and weapon loadout.
let jacket;
function sleeveMaterial(){
  if(jacket)return jacket;
  const cloth=handMaterials()[0], n=512, data=new Uint8Array(n*n*4);
  const height=new Float32Array(n*n),normal=new Uint8Array(data.length),rough=new Uint8Array(data.length);
  let seed=341;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const rand=((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>16)/65535-.5;
    const u=x%256,strap=y>=52&&y<114;
    const binding=Math.min(Math.abs(y-57),Math.abs(y-108));
    const selvedge=Math.min(Math.abs(u-6),Math.abs(u-23));
    const tow=Math.cos(TWO_PI*(x+.32*Math.sin(y*.07))/5);
    const pick=Math.cos(TWO_PI*y/5);
    let l=217+18*rand+7*(tow+pick)+5*Math.sin(.049*x+.065*y);
    if(y<52)l=192+33*Math.cos(TWO_PI*x/8)+14*rand;
    else if(strap){
      l=184+18*rand+17*Math.cos((x+Math.abs(y-82))*.91);
      if(binding<4)l=binding<1.8&&x%11<7?255:117;
      // Turned-over end and boxed cross-stitch on the adjustable strap.
      if(u>67&&u<181){
        const h=Math.abs(y-82);
        const join=Math.min(Math.abs(u-75),Math.abs(u-172),Math.abs(h-18),Math.abs(h-.37*Math.abs(u-123)));
        l=u<72||u>176?97:h<20&&join<1.7&&(x+y)%9<6?248:155+16*tow+16*rand;
      }
    }else{
      if(x%32<2||y%32<2)l-=14;
      if(selvedge<5)l=selvedge<2&&y%14<9?249:141+15*rand;
      else if(u>6&&u<23)l-=22;
    }
    l=THREE.MathUtils.clamp(l,0,255);
    const i=x+n*y;
    data.set([l,l,l,255],4*i);
    // A bar tack stands proud of the tape. The padded seam beside it
    // rolls over, whereas the cuff closer to the wrist is ribbed knit.
    const stitch=l>242,edge=strap?binding:selvedge;
    const thread=strap?Math.cos((x+Math.abs(y-82))*.91):.6*tow+.5*pick;
    height[i]=y<52?.52*Math.cos(TWO_PI*x/8)+.07*pick:
      .14*thread+.11*rand+.19*Math.max(0,1-edge/6)+(stitch?.47:0)+(l<130?-.22:0);
    const r=(stitch?164:strap?193:221)-12*thread+18*rand;
    rough.set([r,r,r,255],4*i);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+n*y;
    const dx=height[(x+n-1)%n+n*y]-height[(x+1)%n+n*y];
    const dy=height[Math.max(0,y-1)*n+x]-height[Math.min(n-1,y+1)*n+x];
    const z=127/Math.sqrt(1+dx*dx+dy*dy);
    normal.set([128+dx*z,128+dy*z,128+z,255],4*i);
  }
  const tex=new THREE.DataTexture(data,n,n);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;
  tex.generateMipmaps=true;tex.anisotropy=4;tex.name='Field stitched gauntlet';tex.needsUpdate=true;
  jacket=cloth.clone();jacket.name='Field cuff and fatigue';jacket.color=cloth.color;
  jacket.map=tex;jacket.normalScale.set(.68,.68);
  for(const [name,bytes] of [['normalMap',normal],['roughnessMap',rough]]){
    const t=new THREE.DataTexture(bytes,n,n);
    t.wrapS=tex.wrapS;t.wrapT=THREE.ClampToEdgeWrapping;
    t.generateMipmaps=true;t.anisotropy=4;t.minFilter=tex.minFilter;t.magFilter=tex.magFilter;
    t.name='Field gauntlet '+name;t.needsUpdate=true;jacket[name]=t;
  }
  return jacket;
}

// The grip is broader at the heel. Keep the finger roots outside its
// scales, and let the middle finger sit under the trigger guard.
const rightGrip=profile([38,-21,50],[39,1,-9],[0,.99,-.10],[1,.09,.08],[
  [[28,26,-9],[25,24,-31],[17,22,-45],[9,21,-43],[6,21,-35]],
  [[27,8,-9],[23,2,-25],[5,-6.5,-30],[-16,-5,-26],[-25,0,-13]],
  [[27,-10,-7],[23,-15,-22],[5,-21,-25],[-16,-20,-22],[-25,-18,-11]],
  [[27,-28,-4],[22,-31,-15],[5,-36,-20],[-16,-35,-18],[-25,-34,-8]]],
  [[32,0,37],[17,15,39],[-4,22,41],[-21,22,33],[-26,20,14]]);
// Profiles in the contact frame, millimetres. The first four curves run
// from the metacarpal heads to the distal pads. The thumb is independent.
function profile(w,k,side,dorsal,digits,thumb){
  const m=p=>p.map(x=>x*.001);
  return {wrist:m(w),knuckle:m(k),side,dorsal,digits:digits.map(d=>d.map(m)),thumb:thumb.map(m)};
}
// The fore-end rests on the hand, with the thumb riding the near wall.
// The heavy box magazine is too long to wrap. Support its base in the same
// fashion, with the opposing thumb braced on a rib rather than stretched.
function cradle(width,depth=0,pistol=false,thumb=width){
  const z=pistol?[-27,-9,9,25]:[-30,-10,10,29];
  return profile([-62,-27-depth,36],[6,-20-depth,1],[0,0,-1],[-.06,-1,0],
    z.map((a,i)=>{
      const y=-depth+(pistol?0:a*.08),x=width-(i===3?2:0);
      return [[6,y-17,a],[x-6,y-12,a],[x+6,y-4,a],[x+10,y+12,a+i],[x+8,y+29-i*3,a-3+i]];
    }),
    [[-42,-14-depth,16],[-thumb-11,1-depth,12],[-thumb-11,17-depth,-2],
     [-thumb-10,27-depth,-18],[-thumb-8,32-depth,-34]]);
}
const leftSupport=cradle(21,0,false,22),heavySupport=cradle(36);
// Stagger the last knuckle at each change of rail or magazine section.
for(const point of leftSupport.digits[3]){point[1]-=.0018;point[0]+=.0008;}
for(const [i,finger] of heavySupport.digits.entries()){
  for(const p of finger.slice(3))p[0]-=[.004,.0025,.0017,.003][i];
}
heavySupport.thumb[0][1]-=.004;
heavySupport.digits[3][1][1]-=.001;
const heavyShoe=cradle(29,16.5),pistolShoe=cradle(20.5,7,true);
for(const finger of heavyShoe.digits){
  finger[2][0]+=.001;finger[3][0]-=.002;finger[4][0]-=.003;
}
for(const finger of pistolShoe.digits){
  // The projecting floor plate is the only exposed part once seated.
  // Keep the fingertips clear of the firing hand on the grip.
  finger[4][1]=.005;finger[4][0]=.032;
}

// Each digit seats against a different part of the curved front seam.
// The little finger falls short of the opposite side, as on a real grip.
function boxMagazine(ak){
  const front=ak?[-37,-49,-62,-77]:[-40,-42,-44,-46];
  const wrist=ak?[-47,-37,23]:[-50,-36,38];
  return profile(wrist,[-33,0,ak?-36:-22],[0,1,ak?.55:.1],[-1,-.1,.15],
    [30,10,-9,-26].map((y,i)=>{
      const f=front[i],u=i>1?i-1:0;
      return [[-33,y,f+21],[-27,y-1,f+3],[-13,y-2,f-9],
        [6-5*u,y-3,f-10],[22-6*u,y-4,f-5*u]];
    }),
    [[-38,-6,14],[-32,10,28],[-22,25,ak?41:39],[-6,28,ak?51:45],[12,23,ak?44:42]]);
}
const curvedMag=boxMagazine(true),leftMag=boxMagazine(false);

// Curl a right index around the front of the side lug. The other fingers
// stack below the handle, leaving the bolt free to travel over the thumb web.
function sideHook(half){
  return profile([46,-33,49],[27,-17,-9],[0,1,-.06],[1,0,.1],[
    [[25,10,-4],[18,12,-half-2],[4,8,-half-9],[-2,-5,-half-9.9],[-1,-14,-half-2.5]],
    [[25,-10,-6],[21,-14,-22],[7,-17,-29],[-2,-24,-21],[-3,-27,-8]],
    [[26,-29,-5],[22,-32,-20],[10,-36,-24],[0,-40,-17],[-2,-42,-5]],
    [[27,-46,-1],[23,-48,-14],[13,-51,-18],[4,-54,-11],[4,-55,-2]]],
    [[25,-9,32],[18,8,31],[8,15,half+12],[-2,14,half+4],[-4,8,half-3]]);
}
const akHook=sideHook(12),heavyHook=sideHook(18);
const chargingHook=profile([-68,-25,48],[-36,-15,-11],[0,1,0],[-1,0,.08],[
  [[-30,11,-8],[-23,10,-21],[-9,8,-27],[-5,-5,-26],[-7,-13,-13]],
  [[-34,-8,-9],[-29,-12,-23],[-17,-17,-26],[-11,-23,-20],[-11,-26,-8]],
  [[-36,-26,-7],[-31,-29,-19],[-20,-34,-22],[-11,-39,-15],[-12,-41,-4]],
  [[-38,-42,-4],[-32,-45,-15],[-23,-49,-17],[-15,-52,-9],[-16,-53,-2]]],
  [[-37,-5,29],[-28,10,28],[-15,16,23],[-5,14,16],[1,9,7]]);
// The support hand rides over the slide. Keep the thumb and fingertips
// below the sightline and against the opposing serrated sides.
const slideGrip=profile([-62,17,35],[3,25,0],[0,0,1],[0,1,0],
  [28,9,-10,-28].map((z,i)=>[[5,23,z],[19,20,z],[27,9,z],[i===1?28.6:28,-3,z],[i===1?26:25.6,-14+i*2,z+2]]),
  [[-40,15,8],[-31,9,3],[-30,0,-7],[-30,-10,-17],[-27,-14,-30]]);
const indexSafe={...rightGrip,digits:[[[.030,.034,-.009],[.033,.041,-.029],
  [.031,.044,-.047],[.032,.045,-.064],[.032,.044,-.080]],...rightGrip.digits.slice(1)]};

// The raised, wider chassis starts over the front of the trigger guard.
const heavySafe={...rightGrip,digits:[[[.035,.026,-.009],[.044,.028,-.027],
  [.043,.032,-.045],[.044,.033,-.062],[.042,.033,-.078]],...rightGrip.digits.slice(1)]};
// The support hand folds over the firing hand, then uncurls to take the magazine.
const cup={
  wrist:[-.061,-.051,.070],knuckle:[-.038,-.012,-.014],
  side:[0,.96,-.14],dorsal:[-.95,-.08,.08],
  digits:[-.004,-.018,-.032,-.046].map((y,i)=>[
    [-.041,y,.004],[-.043,y,-.022],[-.018,y,-.055+i*.004],
    [.007,y,-.055+i*.004],[.026,y+(i===3?.008:0),-.046+i*.005+(i===3?.009:0)]]),
  thumb:[[-.041,-.012,.027],[-.040,.001,.019],[-.035,.013,.005],[-.033,.021,-.018],[-.034,.024,-.038]]
};
// The canisters have different diameters and shoulders. Keep the thumb
// behind the lever and roll the distal pads in on the smaller bodies.
function canister(radius,reach,thumb){
  return profile([50,-26,73],[radius,-2,-8],[0,.99,-.10],[1,.08,.24],
    [26,6,-14,-33].map((y,i)=>{
      const z=reach[i];
      return [[52,y,4],[49,y,-21],[32,y,-41+z*.7],[8,y,-48+z],[-11+i*3,y,-46+z]];
    }),
    [[42,-3,48],[21,16,59+thumb],[-7,23,61+thumb*1.31],[-28,29,39],[-41,23,17]]);
}
const roundGrip=canister(68,[0,0,0,0],3.5);
const fragGrip=canister(59,[6,1.5,2,3.5],0);
const smokeGrip=canister(61,[3,1.8,2.6,4],3.5);
const axeGrip=profile([38,-21,50],[36,5,-9],[0,.99,-.10],[1,.09,.08],
  [33,14,-5,-23].map((y,i)=>[
    [27.5,y,4],[23.5,y,-16],[9,y-2,-27],[-12,y-3,-24.5],[-24.5,y-4,-10+i]]),
  [[30,0,30],[16,15,32],[-4,22,28],[-18,23,21],[-25,22,7]]);
function shellBuilder(){
  const pos=[],colors=[],uv=[],digits=[],indices=[[],[],[],[]],seams=[],contactRings=[];
  let activeDigit=5;
  // Loft cross-sections perpendicular to the path. Sample an extra ring at
  // each end rather than leaving the finger tubes open at their tips.
  function tube(path,widths,thickness,axisHint,tints,sides=10,facet=1,surface=null) {
    const start=pos.length/3;
    for(let j=0;j<path.length;j++){
      seams.push([start+j*(sides+1),start+j*(sides+1)+sides]);
      contactRings.push({start:start+j*(sides+1),count:sides+1,digit:activeDigit});
    }
    const pts=path.map(p=>Array.isArray(p)?v(...p):p);
    const hint=Array.isArray(axisHint)?v(...axisHint):axisHint;
    let length=0, priorSide=null;
    const palette=Array.isArray(tints)?tints:[tints];
    const shades=palette.map(color);
    for(let j=0;j<pts.length;j++){
      const tangent=pts[Math.min(pts.length-1,j+1)].clone().sub(pts[Math.max(j-1,0)]).normalize();
      const n=hint.clone().addScaledVector(tangent,-hint.dot(tangent));
      if(n.lengthSq()<.02 && priorSide)n.copy(priorSide).addScaledVector(tangent,-priorSide.dot(tangent));
      if(n.lengthSq()<.001)n.copy(Math.abs(tangent.y)<.8?v(0,1,0):v(1,0,0)).cross(tangent);
      n.normalize();
      if(priorSide && n.dot(priorSide)<0)n.negate();
      priorSide=n.clone();
      const b=tangent.clone().cross(n).normalize();
      if(j)length+=pts[j].distanceTo(pts[j-1]);
      for(let k=0;k<=sides;k++){
        const a=(k%sides)*Math.PI*2/sides,c=Math.cos(a),s=Math.sin(a);
        const section=q=>Math.sign(q)*Math.abs(q)**facet;
        const p=pts[j].clone().addScaledVector(n,widths[j]*section(c)).addScaledVector(b,thickness[j]*section(s));
        pos.push(p.x,p.y,p.z);digits.push(activeDigit);
        const shade=surface?color(surface(j/(pts.length-1),a)):shades[Math.min(shades.length-1,j)];
        const sectionT=j/(pts.length-1);
        const groove=activeDigit<5?(sectionT>.4&&sectionT<.45||sectionT>.69&&sectionT<.75):false;
        const gain=groove?.67:1;
        colors.push(shade.r*gain,shade.g*gain,shade.b*gain);
        // The fine suede has a smaller repeat than the woven back.
        uv.push(k/sides*(activeDigit<5?1:3),length*(activeDigit<5?18:16));
        if(j && k){
          const it=start+j*(sides+1)+k,low=it-sides-1;
          const role=materialRole(surface?surface(j/(pts.length-1),(k-.5)/sides*TWO_PI):palette[Math.min(palette.length-1,j)]);
          indices[role].push(low-1,low,it-1,it-1,low,it);
        }
      }
    }
    // The last section has a finite radius. Close it with suede so a
    // backlit fingertip cannot show the sky through the end of the loft.
    if(activeDigit<5&&path.length===rows&&sides===16){
      const tip=start+(path.length-1)*(sides+1);
      for(let k=1;k<sides-1;k++)indices[1].push(tip,tip+k,tip+k+1);
    }
  }
  function geometry(){
    const g=new THREE.BufferGeometry();
    g.userData.handContactRings=contactRings;
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setAttribute('handDigit',new THREE.Float32BufferAttribute(digits,1));
    const merged=[];
    for(let role=0;role<indices.length;role++){
      g.addGroup(merged.length,indices[role].length,role);
      merged.push(...indices[role]);
    }
    g.setIndex(merged);g.computeVertexNormals();
    const normals=g.attributes.normal,shared=new THREE.Vector3(),other=new THREE.Vector3();
    for(const [a,b] of seams){
      shared.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,shared.x,shared.y,shared.z);normals.setXYZ(b,shared.x,shared.y,shared.z);
    }
    return g;
  }
  return {tube,geometry,digit(index){activeDigit=index;}};
}

// Palm profiles use an oval section, with a tapered wrist and a metacarpal
// arch. All poses have identical topology, including the relaxed seating hand.
const palmProfile = new THREE.CatmullRomCurve3([
  v(-.12,.012,.008),v(.06,.021,.012),v(.30,.0285,.0145),
  v(.56,.0325,.0155),v(.77,.031,.014),v(.93,.026,.012),
  v(1.025,.013,.008),v(1.065,.0003,.0003)
],false,'centripetal');

function handShape(pose, squeeze=false) {
  const g=shellBuilder(), wrist=v(...pose.wrist), knuckle=v(...pose.knuckle);
  const along=knuckle.clone().sub(wrist),tangent=along.clone().normalize();
  const side=v(...pose.side).addScaledVector(tangent,-v(...pose.side).dot(tangent)).normalize();
  const dorsal=tangent.clone().cross(side);
  if(dorsal.dot(v(...pose.dorsal))<0){dorsal.negate();side.negate();}
  const point=(t,lift=0,across=0)=>wrist.clone().addScaledVector(along,t)
    .addScaledVector(dorsal,lift).addScaledVector(side,across);
  const palmPoints=[],width=[],depth=[];
  for(let j=0;j<=36;j++){
    const profile=palmProfile.getPoint(j/36);
    // Soft thenar and hypothenar volumes replace the former stacked plates.
    palmPoints.push(point(profile.x));
    width.push(profile.y*1.19);depth.push(profile.z*1.27);
  }
  const palmSurface=(t,a)=>{
    if(t<.08)return web;
    return Math.sin(a)<-.12?leather:twill;
  };
  g.tube(palmPoints,width,depth,side,twill,32,1,palmSurface);

  // The thumb ball rolls out of the palm rather than joining at a square pad.
  const thumbRoot=v(...pose.thumb[0]),thumbMiddle=v(...pose.thumb[1]);
  const thumbWeb=new THREE.CatmullRomCurve3([
    point(.24),point(.45).lerp(thumbRoot,.58),thumbRoot,
    thumbRoot.clone().lerp(thumbMiddle,.45)],false,'centripetal');
  const webPoints=[],webRadius=[];
  for(let j=0;j<=18;j++){
    webPoints.push(thumbWeb.getPoint(j/18));
    webRadius.push(.012+.0088*Math.sin(Math.PI*j/18));
  }
  // Let the thumb web abduct with its root. Otherwise releasing the
  // grip leaves a motionless lump on the back of the hand.
  g.digit(4);
  g.tube(webPoints,webRadius,webRadius.map(r=>r*.9),side,twill,18,1,palmSurface);
  g.digit(5);

  // Fit each protective rib to the elliptical back of the glove rather
  // than using a fixed plane that sinks below the dorsal fabric.
  function shell(u,across,lift){
    const q=palmProfile.getPoint(u),w=q.y*1.19;
    const height=q.z*1.27*Math.sqrt(Math.max(0,1-(across/w)**2));
    return point(q.x,height+lift,across);
  }
  for(let n=0;n<4;n++){
    const path=[],widths=[],depths=[];
    for(let j=0;j<=12;j++){
      const f=j/12, offset=(n-1.5)*.015,outer=Math.abs(offset)/.024;
      const u=.38+.40*f+.034*(n%2)-.044*outer;
      // The rubber flexes across two narrow notches above each knuckle.
      const notch=Math.exp(-(((f-.34)*20)**2))+Math.exp(-(((f-.665)*20)**2));
      const crest=Math.sin(Math.PI*f)**.54*(1-.36*notch);
      path.push(shell(u,offset*(.89+.11*f),-.0012+.0033*crest));
      widths.push(.001+.0063*crest);depths.push(.0005+.00285*crest);
    }
    g.tube(path,widths,depths,side,rubber,10,.75,(u,a)=>
      u<.13||u>.88||Math.sin(a)<.24?web:rubber);
  }
  const binding=[],w=[],h=[];
  for(let j=0;j<=8;j++){
    const f=j/8;
    binding.push(point(-.037+.13*f));
    w.push(.018+.009*f);h.push(.012+.005*f);
  }
  g.tube(binding,w,h,side,web,32);
  // Saddle stitching follows the perimeter of the panels, including the
  // tapered outside knuckles. All stitches stay in the same material group.
  for(const sign of [-1,1])for(let stitch=0;stitch<11;stitch++){
    const line=[];
    for(let j=0;j<3;j++){
      const u=.21+stitch*.05+j*.015;
      line.push(shell(u,sign*palmProfile.getPoint(u).y*.98,j===1?.00058:.00015));
    }
    g.tube(line,[.00029,.00054,.00029],[.00026,.00051,.00026],dorsal,edge,6);
  }
  for(let digit=0;digit<5;digit++){
    g.digit(digit);
    const finger=(digit===4?pose.thumb:pose.digits[digit]).map(p=>v(...p));
    if(squeeze&&digit===0){
      finger[2].z+=.002;finger[3].z+=.004;finger[4].z+=.004;
      finger[4].x+=.0009;
    }
    const radius=[.0101,.0108,.0100,.0090,.0115][digit];
    const attachment=finger[0].clone().lerp(point(.86),digit===4?.26:.19);
    const curve=new THREE.CatmullRomCurve3([attachment,...finger],false,'centripetal');
    const rows=[],radii=[],thickness=[];
    for(let j=0;j<=26;j++){
      const t=j/26;
      const p=curve.getPoint(t);
      // Taper toward the distal phalanx. Small knuckle bulges and flexion
      // creases are part of the continuous shell, not separate blocky pads.
      const joint=.069*Math.exp(-Math.pow((t-.35)/.065,2))+.062*Math.exp(-Math.pow((t-.65)/.06,2));
      const crease=.094*Math.exp(-Math.pow((t-.43)/.027,2))+.065*Math.exp(-Math.pow((t-.73)/.025,2));
      const taper=1-.22*t;
      // Ease the last two rings into the sewn cap without moving
      // the grip samples along the finger.
      const tip=t>.897?Math.sqrt(Math.max(.003,1-((t-.897)/.103)**2)):1;
      rows.push(p);radii.push(radius*(taper+joint-crease)*tip);
      thickness.push(radius*(taper+joint*.6-crease*.8)*tip*.88);
    }
    const axis=digit===4?tangent:side;
    g.tube(rows,radii,thickness,axis,twill,16,1,(t,a)=>{
      if(t>.77)return t<.884&&Math.cos(a)>.64?web:leather;
      if(t>.39&&t<.44||t>.65&&t<.71)return web;
      if(t>.26&&t<.59&&Math.cos(a)>.22)return rubber;
      return Math.cos(a)<-.12?leather:Math.cos(a)>.45?twill:web;
    });
  }
  return g.geometry();
}

// A relaxed hand is a shallow cup. MCP flexion increases towards the
// little finger. The thumb abducts to clear the back of the magazine.
function relaxed(left){
  const sign=left?-1:1;
  return profile([0,0,0],[0,0,-73],[0,1,0],[sign,0,0],
    [28,10,-9,-26].map((y,i)=>{
      const length=[70,73,66,53][i],z=i===3?-63:-71;
      return [[0,y,z],[0,y*1.06,z-length*.32],[-sign*(4+i*2),y*1.1,z-length*.63],
        [-sign*(12+i*4),y*1.13,z-length*.82],[-sign*(23+i*5),y*1.15,z-length*.92]];
    }),
    [[-sign*7,14,-28],[-sign*17,27,-32],[-sign*26,39,-40],[-sign*30,49,-53],[-sign*33,53,-69]]);
}

// Express the shell in its own wrist frame before blending. The wrist can
// roll between the underside of a rail and the side of a magazine without
// flattening the hand or turning the knuckle pads through the palm.

// Preserve the cross-section while a finger uncurls. Blending opposite
// vertices directly can flatten a bent knuckle into a paper-thin strip.
// Store a centreline and the signed roll between adjacent rings instead.
const rows=27;
function padFrames(shape){
  const pads=shape.userData.handContactRings.slice(-rows*5);
  const centre=new Float32Array(pads.length*3),twist=new Float32Array(pads.length);
  const axis=new Float32Array(15),width=new Float32Array(pads.length),depth=width.slice();
  const p=shape.attributes.position,priorCentre=v(0,0,0);
  const x=v(0,0,0),y=v(0,0,0),z=v(0,0,0),last=v(0,0,0),prior=v(0,0,0),turn=new THREE.Quaternion();
  for(const [i,{start}] of pads.entries()){
    x.fromBufferAttribute(p,start).add(y.fromBufferAttribute(p,start+8)).multiplyScalar(.5).toArray(centre,i*3);
  }
  for(const [i,{start,digit:f}] of pads.entries()){
    const j=i%rows,k=i*3;
    z.fromArray(centre,j===rows-1?k:k+3).sub(y.fromArray(centre,j?k-3:k)).normalize();
    x.fromBufferAttribute(p,start).sub(y.fromArray(centre,k));
    width[i]=x.length();x.normalize();
    depth[i]=y.fromBufferAttribute(p,start+4).distanceTo(priorCentre.fromArray(centre,k));
    if(!j)x.toArray(axis,f*3);
    else{
      prior.applyQuaternion(turn.setFromUnitVectors(last,z));
      twist[i]=Math.atan2(y.crossVectors(prior,x).dot(z),prior.dot(x));
    }
    last.copy(z);prior.copy(x);
  }
  return {centre,twist,width,depth,axis};
}
const shellFrames=new Map();
function bake(pose){
  let value=shellFrames.get(pose);
  if(value)return value;
  const wrist=v(...pose.wrist),z=v(...pose.knuckle).sub(wrist).normalize();
  const y=z.clone().cross(v(...pose.side)).normalize();
  if(y.dot(v(...pose.dorsal))<0)y.negate();
  const x=y.clone().cross(z);
  const frame=new THREE.Matrix4().makeBasis(x,y,z).setPosition(wrist);
  const rotation=new THREE.Quaternion().setFromRotationMatrix(frame);
  const shape=handShape(pose,pose.squeeze).applyMatrix4(frame.invert());
  value={wrist,rotation,pad:padFrames(shape),p:shape.attributes.position.array,n:shape.attributes.normal.array};
  shellFrames.set(pose,value);
  return value;
}
const leftFree=relaxed(true),rightFree=relaxed(false),squeezed={...rightGrip,squeeze:true};
// Compensate for the swept grip and its larger angle to the slide.
const pistolGrip=profile([38,-21,50],[42,-3,-9],[0,.99,-.10],[1,.09,.08],[
  [[29,22,-9],[28,19,-37],[20,15,-58],[11,13,-63],[6,12,-62]],
  [[30,1,-10],[26,-5,-30],[5,-11,-38],[-18,-8,-35],[-28,-6,-20]],
  [[29,-16,-8],[25,-20,-26],[5,-24,-32],[-17,-24,-30],[-27,-23,-18]],
  [[28,-31,-4],[24,-35,-22],[5,-38,-25],[-16,-38,-24],[-26,-37,-12]]],
  [[31,0,38],[17,15,37],[-4,23,32],[-20,25,25],[-27,23,6]]);
const pistolSqueezed={...pistolGrip,squeeze:true};
// Support hand around the compact vertical grip, in the local grip frame.
const verticalSupport=profile([-56,-31,45],[-29.3,-2,-9],[0,1,0],[-1,-.1,.06],
  [27,9,-9,-26].map((y,i)=>[[-25,y,-5],[-17,y-1,-21],[-1,y-2,-26],
    [16-i,y-3,-19.5],[22.5-i*.5,y-4,-4-i*1.5]]),
  [[-33,-3,21],[-23,13,22],[-7,22,25.4],[9,23,23.1],[20,20,12]]);
// A free wrist beside a swinging tool has no fore-end under its palm.
// Use the open hand's wrist frame so the knuckles never flip during a cut.
const guardGrip=profile([0,0,0],[0,0,-73],[0,1,0],[-1,0,0],
  [28,10,-9,-26].map((y,i)=>[
    [0,y,-71+i*2],[10,y,-92+i*3],[27,y,-102+i*4],
    [44-i*2,y,-92+i*5],[45-i*2,y,-72+i*4]]),
  [[7,14,-28],[18,24,-33],[30,32,-43],[38,35,-54],[41,27,-65]]);
const leftSets={
  knife:[guardGrip,leftMag],
  ak:[leftSupport,curvedMag],cfv_m4a1:[verticalSupport,leftMag,chargingHook],
  barrett:[heavySupport,heavyShoe],cfv_deagle:[cup,pistolShoe,slideGrip],
  free:[leftSupport,leftMag]
};
const rightSets={
  ak:[rightGrip,roundGrip,akHook],barrett:[rightGrip,roundGrip,heavyHook],
  frag:[rightGrip,fragGrip],smoke:[rightGrip,smokeGrip],
  cfv_deagle:[pistolGrip,roundGrip],knife:[axeGrip,roundGrip],free:[rightGrip,roundGrip]
};
export function createGlove(left) {
  const shape=handShape(left?leftSupport:rightGrip);
  const sets=left?leftSets:rightSets;
  // Bake once, including the less frequent pistol and side-handle grips.
  // No new geometry or texture work is allowed on a weapon switch.
  for(const poses of Object.values(sets))for(const spec of poses)bake(spec);
  const open=bake(left?leftFree:rightFree),safe=left?null:bake(indexSafe),wide=left?null:bake(heavySafe),pull=left?null:bake(squeezed),short=left?null:bake(pistolSqueezed);
  const {position,normal,handDigit}=shape.attributes;
  position.setUsage(THREE.DynamicDrawUsage);normal.setUsage(THREE.DynamicDrawUsage);
  const hand=new THREE.Mesh(shape,handMaterials());
  hand.name=left?'Field left glove':'Field right glove';hand.frustumCulled=false;hand.castShadow=hand.receiveShadow=true;
  const digit=handDigit.array,output=position.array,outNormal=normal.array;
  const wrist=hand.position,rotation=hand.quaternion,closure=new Float32Array(5);
  const inverse=new THREE.Quaternion(),guides=Array.from({length:5},()=>v(0,0,0));
  // The proximal web stays planted while the opposed thumb clears the
  // grip tang. Give each successively distal ring a longer arc.
  const pads=shape.userData.handContactRings.slice(-rows*5),padStart=pads[0].start;
  // Stretch the back of the glove over the metacarpals under pressure.
  // Cache weights in wrist space; the contact side of the palm stays fixed.
  const tension=new Float32Array(padStart);
  const localPalm=bake(left?leftSupport:rightGrip).p;
  for(let i=0;i<padStart;i++){
    const h=localPalm[i*3+1],u=localPalm[i*3+2];
    tension[i]=THREE.MathUtils.smoothstep(h,.006,.018)*THREE.MathUtils.smoothstep(u,.015,.049)
      *(1-THREE.MathUtils.smoothstep(u,.058,.075));
  }
  const centres=new Float32Array(pads.length*3),angles=new Float32Array(pads.length);
  const fan=Array.from({length:5},()=>v(0,0,0));
  const x=v(),y=v(),z=v(),prior=v(),temp=v(),turn=new THREE.Quaternion();
  const cos=new Float32Array(17),sin=cos.slice();
  for(let i=0;i<=16;i++){
    cos[i]=Math.cos((i%16)*TWO_PI/16);sin[i]=Math.sin((i%16)*TWO_PI/16);
  }
  function curvePads(grip,other,hook,rest,fire,onGrip,onMag,rack,index,press){
    const g=grip.pad,m=other.pad,h=hook.pad,o=open.pad;
    const s=rest?.pad||g,t=fire?.pad||g;
    for(let f=0;f<5;f++){
      const hold=closure[f],bend=guides[f];
      const e=f?0:hold*index,u=f?0:hold*press;
      const a=onGrip*hold-e-u,b=onMag*hold,c=rack*hold,d=1-hold;
      // Unfurl the proximal joint first. The distal pad trails the
      // knuckle, with progressively more curl toward the little finger.
      // Both endpoint poses and the width of every ring stay fixed.
      const slack=4*hold*(1-hold)*(1-rack);
      for(let j=0;j<rows;j++){
        const r=f*rows+j,w=THREE.MathUtils.smoothstep(j,2,21);
        angles[r]=g.twist[r]*a+m.twist[r]*b+h.twist[r]*c+o.twist[r]*d+s.twist[r]*e+t.twist[r]*u;
        for(let k=r*3;k<r*3+3;k++){
          centres[k]=g.centre[k]*a+m.centre[k]*b+h.centre[k]*c+o.centre[k]*d+s.centre[k]*e+t.centre[k]*u+w*bend.getComponent(k%3);
        }
        // Drive knuckle, middle and tip on different arcs, preserving
        // the cross section of every phalanx through the curl.
        const curl=THREE.MathUtils.smoothstep(j,5,16)*.32+THREE.MathUtils.smoothstep(j,12,26)*.68;
        centres[3*r]+=curl*fan[f].x;
        centres[3*r+1]+=curl*fan[f].y;
        centres[3*r+2]+=curl*fan[f].z;
        const flex=slack*THREE.MathUtils.smoothstep(j,11,26);
        centres[r*3+1]-=(f===4?.002:.0012+f*.0011)*flex;
        centres[r*3+2]-=(f===4?.0015:.0012+f*.0007)*flex;
      }
      for(let j=0;j<rows;j++){
        const r=f*rows+j,k=r*3,before=j?r-1:r,after=j<rows-1?r+1:r;
        z.fromArray(centres,after*3).sub(temp.fromArray(centres,before*3));
        const length=Math.max(.00001,z.length());
        z.normalize();
        if(!j){
          for(let l=0;l<3;l++){
            const n=f*3+l;
            x.setComponent(l,g.axis[n]*a+m.axis[n]*b+h.axis[n]*c+o.axis[n]*d+s.axis[n]*e+t.axis[n]*u);
          }
          x.addScaledVector(z,-x.dot(z));
          if(x.lengthSq()<1e-7)x.crossVectors(z,Math.abs(z.x)<.8?temp.set(1,0,0):temp.set(0,1,0));
          x.normalize();
        }else{
          // Parallel transport follows the bend without the roll reversal
          // of a fixed up vector. Restore the authored axial twist on top.
          x.applyQuaternion(turn.setFromUnitVectors(prior,z));
          x.applyQuaternion(turn.setFromAxisAngle(z,angles[r]));
          x.addScaledVector(z,-x.dot(z)).normalize();
        }
        prior.copy(z);y.crossVectors(z,x);
        const w=g.width[r],q=g.depth[r];
        const dw=(g.width[before]-g.width[after])/length,dq=(g.depth[before]-g.depth[after])/length;
        for(let i=0,l=pads[r].start*3;i<17;i++,l+=3){
          const sx=cos[i],sy=sin[i],vx=w*sx,vy=q*sy;
          output[l]=centres[k]+x.x*vx+y.x*vy;
          output[l+1]=centres[k+1]+x.y*vx+y.y*vy;
          output[l+2]=centres[k+2]+x.z*vx+y.z*vy;
          const nx=sx*q,ny=sy*w,nz=nx*sx*dw+ny*sy*dq;
          const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
          outNormal[l]=(x.x*nx+y.x*ny+z.x*nz)*inv;
          outNormal[l+1]=(x.y*nx+y.y*ny+z.y*nz)*inv;
          outNormal[l+2]=(x.z*nx+y.z*ny+z.z*nz)*inv;
        }
      }
    }
  }
  const result={hand,wrist,closure,
    pose(blend,trigger=0,articulation={}){
      const set=sets[articulation.id]||sets.free;
      const grip=bake(set[0]),alternate=bake(set[1]),hook=set[2]?bake(set[2]):grip;
      const rack=set[2]?articulation.rack||0:0;
      const onGrip=(1-blend)*(1-rack),onMag=blend*(1-rack);
      const rest=articulation.id==='barrett'?wide:safe;
      const fire=articulation.id==='cfv_deagle'?short:pull;
      const index=left?0:(articulation.safe||0)*onGrip;
      const press=left?0:trigger*(1-index)*onGrip;
      for(let i=0;i<5;i++)closure[i]=articulation.grip?.[i]??1;
      wrist.copy(grip.wrist).lerp(alternate.wrist,blend).lerp(hook.wrist,rack);
      rotation.copy(grip.rotation).slerp(alternate.rotation,blend).slerp(hook.rotation,rack);
      const free=Math.max(1-closure[4],articulation.lift||0);
      // The shortest blend between two valid grips can pass through a
      // solid corner. Bend the centreline of each finger out round it.
      // Offsets vanish at contact and act on entire cross-sections.
      inverse.copy(rotation).invert();
      const id=articulation.id,heavy=id==='barrett',ak=id==='ak',pistol=id==='cfv_deagle';
      const guard=4*index*(1-index),swing=4*rack*(1-rack);
      const wrap=ak||id==='cfv_m4a1',seam=4*onMag*(1-onMag);
      // The sharper curves hold the pad above a lip until the last few
      // degrees of closure. Never correct an individual surface vertex.
      for(let f=0;f<5;f++){
        const d=guides[f].set(0,0,0),uncurl=1-closure[f];
        if(left){
          if(f===4){
            d.set(0,-.013,.036).multiplyScalar(free*onMag);
            if(wrap)d.z+=.034*seam*onMag**2+.022*onMag**2*(1-onMag**15);
            if(pistol)d.x-=.03*swing;
            if(id==='cfv_m4a1'||heavy)d.x-=.017*seam;
            if(ak)d.x-=.007*seam;
            if(heavy)d.x-=.0055*free;
          }else{
            d.x+=(pistol?0:.018)*uncurl*(1-rack);
            if(wrap)d.z-=(ak?.033:.011)*seam*onMag**2+(ak?.018:0)*onMag**2*(1-onMag**10);
            if(heavy)d.x+=.009*onMag*(1-onMag**20);
            if(ak&&f===3)d.x-=.003*onMag*(1-onMag**18);
            if(pistol)d.x+=.0015*onMag*(1-onMag**14);
            if(pistol)d.x+=.002*rack*(1-rack**30);
            if(id==='cfv_m4a1'){
              // Peel the index around the charging ear and the middle
              // finger off the corner of the magazine before pivoting.
              if(f===0)d.z-=.0049*rack*(1-rack**66);
              if(f===1)d.z-=.002*onMag**3*(1-onMag**68);
            }
          }
        }else{
          if(f===4){
            d.set(-.007,-.014,.047).multiplyScalar(free*(1-rack)*(1-.64*swing));
            if(heavy)d.z+=.004*rack*(1-rack**40);
          }
          else if(f===0){
            d.x=(heavy?.017:.007)*guard+.012*rack*(1-rack);
            if(ak)d.x+=.0025*press*(1-press);
            if(heavy){
              // The front of the wide guard is taller. Clear the corner
              // early, both when indexing and when taking up the side lug.
              d.x+=.006*guard*(1-index)**4+.006*(articulation.lift||0)*(1-rack);
            }
            if(ak||heavy){
              // Curl the hook while passing the receiver. Let the index
              // straighten only as the web returns to the firing grip.
              d.z+=.013*swing-(heavy?.0078:.0068)*rack*(1-rack**50);
              d.y-=.01*swing;
            }
          }else if(ak||heavy){
            d.z-=.024*uncurl*(1-rack)*(1-.68*swing);
            const peel=articulation.lift||0;
            if(f>1)d.x-=.018*peel*(1-peel**3);
            d.y-=(f===1?.029:.007)*uncurl*(1-rack)*(1-.85*swing);
          }
        }
        // Outside the wrap, oppose the thumb in depth. At a floor plate
        // (sidearm/long rifle) open to either side instead. Complete these
        // offsets before carrying the magazine, including on interruption.
        const amount=(articulation.spread?.[f]||0)*THREE.MathUtils.smoothstep(onMag,.62,.91);
        const palm=fan[f].set(0,0,0);
        if(amount){
          if(wrap){
            if(f===4)palm.set(-.016,.004,.017);
            else palm.set(-.004,(1.45-f)*.004,-.021-.001*f);
          }else{
            if(f===4)palm.set(-.013,-.008,.008);
            else palm.set(.016+.002*f,-.007,(f-1.5)*.004);
          }
          palm.multiplyScalar(amount).applyQuaternion(inverse);
        }
        d.applyQuaternion(inverse);
      }
      for(let i=0,k=0;i<padStart;i++,k+=3){
        const finger=digit[i],contact=finger===5?1:closure[finger];
        const a=onGrip*contact,b=onMag*contact,c=rack*contact,d=1-contact;
        for(let j=k;j<k+3;j++){
          output[j]=grip.p[j]*a+alternate.p[j]*b+hook.p[j]*c+open.p[j]*d;
          outNormal[j]=grip.n[j]*a+alternate.n[j]*b+hook.n[j]*c+open.n[j]*d;
        }
        output[k+1]+=.00165*tension[i]*(articulation.load||0);
        const inv=1/(Math.sqrt(outNormal[k]**2+outNormal[k+1]**2+outNormal[k+2]**2)||1);
        outNormal[k]*=inv;outNormal[k+1]*=inv;outNormal[k+2]*=inv;
      }
      curvePads(grip,alternate,hook,rest,fire,onGrip,onMag,rack,index,press);
      position.needsUpdate=normal.needsUpdate=true;
    }};
  result.pose(0);shape.computeBoundingSphere();
  return result;
}

export function createSleeve(left) {
  const side=left?-1:1, numSides=36;
  // t goes from the wrist toward the shoulder. Narrow ledges build the
  // cuff binding and tension folds into the silhouette.
  const stations=[
    [0,.024,.018,web],[.012,.026,.020,web],[.017,.028,.021,web],
    [.024,.028,.022,web],[.029,.027,.021,rubber],[.032,.030,.024,rubber],
    [.036,.031,.0245,web],[.04,.031,.0245,0x565550],[.061,.032,.025,0x53524e],
    [.065,.032,.025,web],[.068,.032,.025,rubber],[.071,.029,.022,rubber],
    [.075,.030,.024,web],[.081,.033,.025,0x454848],[.092,.036,.028,twill],
    [.11,.038,.029,twill],[.143,.041,.032,twill],[.205,.042,.034,twill],
    [.29,.046,.037,twill],[.36,.049,.039,twill],[.48,.05,.041,twill],
    [.55,.052,.044,twill],[.65,.049,.045,twill],[.77,.055,.05,twill],[1,.06,.053,twill]];
  for(let i=stations.length-2;i>=0;i--){
    const a=stations[i],b=stations[i+1],count=Math.ceil((b[0]-a[0])/(a[0]<.36?.009:.032));
    for(let j=count-1;j>0;j--){
      const f=j/count;
      stations.splice(i+1,0,[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]]);
    }
  }
  // A turned-in rib-knit cuff overlaps the glove opening. The underside
  // rolls around the wrist joint so the palm can twist against the sleeve
  // without exposing a hollow tube. Negative stations have a fixed depth in
  // metres independent of elbow bend; reuse the sleeve batch and shader.
  stations.unshift(
    [-.0230,.0010,.0010,web],[-.0221,.0059,.0056,web],
    [-.0190,.0114,.0109,web],[-.0140,.0163,.0152,web],
    [-.0080,.0192,.0179,web],[-.0052,.0203,.0182,rubber],
    [-.0034,.0213,.0187,web],[-.0017,.0237,.0194,web]);
  const count=stations.length*(numSides+1),xyz=new Float32Array(3*count);
  const normals=new Float32Array(3*count),uv=new Float32Array(2*count),colors=new Float32Array(3*count);
  // Precompute a tailored cross-section, including a raised strap end and
  // bias-cut folds under the cuff. Per-frame work only moves the rings.
  const index=[],section=new Float32Array(count*3),flex=new Float32Array(count);
  for(let j=0;j<stations.length;j++)for(let k=0;k<=numSides;k++){
    const i=j*(numSides+1)+k,[t,rx,ry,tint]=stations[j],shade=color(tint);
    const u=k/numSides,a=TWO_PI*u+t*side*.72,c=Math.cos(a),s=Math.sin(a);
    const fabric=THREE.MathUtils.smoothstep(t,.073,.106);
    const bunched=fabric*(1-THREE.MathUtils.smoothstep(t,.22,.58));
    const seam=Math.cos(2*a-.34)**48*fabric;
    const overlap=t>=.032&&t<=.068&&Math.cos(2*a)<-.12;
    // Skew the two sides of a crease in opposite directions, making a soft
    // ridge on one edge and a narrow shadow valley on the other.
    const phase=65*t+2.7*Math.sin(a*2+8*t)+.9*Math.cos(a*3-17*t);
    const bias=1.8*Math.sin(4*a-18*t)+3*a*side+85*t;
    const fold=bunched*((.42+.24*Math.cos(3*a+4*t))*(Math.sin(phase)+.38*Math.sin(2*phase+.8))
      +.46*Math.sin(bias)-.19*Math.cos(2*bias));
    const bulge=1+fabric*(.041*Math.sin(3*a+13*t)+.018*Math.sin(7*a-23*t))
      +.083*fold+.032*seam+(overlap?.061:0)
      -.024*bunched*Math.max(0,Math.cos(phase+1.46))**6;
    const ao=t<.03?.82:t<.073?1:.76+.24*fabric+.126*fold-.21*seam;
    colors.set([shade.r*ao,shade.g*ao,shade.b*ao],3*i);
    const y=t<.032?Math.max(.001,.1*t/.032):t<.068?.102+.12*(t-.032)/.036:.224+.77*(t-.068)/.932;
    uv.set([u,y],2*i);
    section.set([c*rx*bulge*(1.12-.045*fabric),s*ry*bulge*(1.15-.047*fabric),.005*bunched*Math.sin(2*a+5*t)],3*i);
    flex[i]=.03*fold;
    if(j&&k){const low=i-numSides-1;index.push(low-1,low,i-1,i-1,low,i);}
  }
  // Close the small terminal ring as well. Its outward side faces away
  // from the elbow and its centre remains buried inside the glove.
  for(let k=1;k<numSides-1;k++)index.push(0,k+1,k);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(xyz,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal',new THREE.BufferAttribute(normals,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setIndex(index);
  geo.userData.sleeveStride=numSides+1;
  const mesh=new THREE.Mesh(geo,sleeveMaterial()); mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;
  mesh.name=left?'Field left field sleeve':'Field right field sleeve';
  const shoulder=v(side*.211,-.225,.153),w=v(0,0,0),elbow=v(0,0,0),axis=v(0,0,0);
  const cross=v(0,0,0),dir=v(0,0,0),basis=v(0,0,0),centre=v(0,0,0),p=v(0,0,0);
  const dorsal=v(),fore=v(),local=v(1,0,0),forward=v(0,0,1),orient=new THREE.Quaternion();
  let lastTwist=0,positioned=false;
  return {mesh,update(wrist,pose,stroke){
    // Counter-rotate the free shoulder. On the gripping side, protract
    // the shoulder before the wrist turns and lift the elbow on the load.
    const reachDrive=stroke?(left?-.36:1)*stroke.advance:0;
    const flare=stroke?(left?-.42:1)*stroke.flare:0;
    const raise=stroke?(left?-.2:1)*stroke.raise:0;
    const sx=side*.211+side*(.028*flare-.038*reachDrive);
    const sy=-.225+.07*raise+.024*reachDrive,sz=.153-.104*reachDrive;
    const moved=shoulder.x!==sx||shoulder.y!==sy||shoulder.z!==sz;
    shoulder.set(sx,sy,sz);
    dorsal.set(0,1,0);
    if(pose)dorsal.applyQuaternion(pose);
    // Propagate pronation out of the wrist, fading to zero at the elbow.
    const twist=.60*dorsal.x-.26*side*dorsal.y+.24*dorsal.z;
    if(positioned&&!moved&&w.distanceToSquared(wrist)<1e-12&&Math.abs(lastTwist-twist)<1e-6)return;
    lastTwist=twist;
    positioned=true;
    w.copy(wrist);
    axis.subVectors(shoulder,w);const reach=axis.length();axis.normalize();
    const u=THREE.MathUtils.clamp((reach*reach+.27*.27-.33*.33)/(2*Math.max(.05,reach)),.08,.28);
    const bend=Math.sqrt(Math.max(.002,.27*.27-u*u));
    basis.set(side*(.72+.58*flare+.33*raise),-1+.49*raise,.03).addScaledVector(axis,-basis.dot(axis)).normalize();
    elbow.copy(w).addScaledVector(axis,u).addScaledVector(basis,bend);
    const stride=numSides+1,span=3*stride;
    const compression=THREE.MathUtils.clamp((.49-reach)*4,-.65,1);
    for(let j=0;j<stations.length;j++){
      const t=stations[j][0];
      // Quadratic control pushes the material toward the estimated elbow
      // while leaving the upper arm attached to the shooter during reloads.
      const u=Math.max(0,t),omt=1-u;
      centre.copy(w).multiplyScalar(omt*omt).addScaledVector(elbow,2*u*omt).addScaledVector(shoulder,u*u);
      dir.subVectors(elbow,w).multiplyScalar(omt).addScaledVector(p.subVectors(shoulder,elbow),u).normalize();
      if(t<0)centre.addScaledVector(dir,t);
      // Shortest swing from the camera axis avoids the vertical arm's
      // sudden roll when the wrist passes over the pistol slide.
      orient.setFromUnitVectors(forward,dir);
      cross.copy(local).applyQuaternion(orient);
      basis.crossVectors(dir,cross);
      const roll=twist*(1-THREE.MathUtils.smoothstep(u,.02,.5));
      const co=Math.cos(roll),si=Math.sin(roll);
      fore.copy(cross).multiplyScalar(co).addScaledVector(basis,si);
      basis.multiplyScalar(co).addScaledVector(cross,-si);
      // Stream the cross sections into their existing dynamic buffers.
      // Compute the original finite differences directly, including the
      // duplicate UV seam, without round-tripping each vertex via Vector3.
      const end=(j+1)*stride;
      for(let i=j*stride,h=i*3;i<end;i++,h+=3){
        const f=1+compression*flex[i],x=section[h]*f,y=section[h+1]*f,z=section[h+2];
        xyz[h]=centre.x+fore.x*x+basis.x*y+dir.x*z;
        xyz[h+1]=centre.y+fore.y*x+basis.y*y+dir.y*z;
        xyz[h+2]=centre.z+fore.z*x+basis.z*y+dir.z*z;
      }
    }
    for(let row=0;row<xyz.length;row+=span){
      const prev=row>0?span:0,next=row+span<xyz.length?span:0;
      for(let h=row;h<row+span;h+=3){
        const a=h>=row+span-6?h+3-numSides*3:h+3;
        const b=h===row?row+span-6:h-3;
        const c=h+next,d=h-prev;
        const ux=xyz[a]-xyz[b],uy=xyz[a+1]-xyz[b+1],uz=xyz[a+2]-xyz[b+2];
        const vx=xyz[c]-xyz[d],vy=xyz[c+1]-xyz[d+1],vz=xyz[c+2]-xyz[d+2];
        const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
        const m=1/(Math.sqrt(x*x+y*y+z*z)||1);
        normals[h]=x*m;normals[h+1]=y*m;normals[h+2]=z*m;
      }
    }
    geo.attributes.position.needsUpdate=geo.attributes.normal.needsUpdate=true;
  }};
}

// Colour multipliers preserve the weave, brushed suede and stitched seams.
export function collectionGloves(series){
  const [cloth,suede,,thread]=handMaterials();
  const swatch={ak:[0xde754d,0xdbac85,0xffbe68],cfv_m4a1:[0x62aeee,0x839ad4,0x80efff],
    barrett:[0xefbc63,0xcc975c,0xffce7c],cfv_deagle:[0xb69ce8,0xaa8dc9,0xf4d4ff]}[series];
  for(const [i,m] of [cloth,suede,thread].entries())m.color.setHex(swatch?.[i]??0xffffff);
}
