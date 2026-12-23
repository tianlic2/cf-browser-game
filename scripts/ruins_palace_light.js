import {samplePackedDetail} from './ruins_finish.js?v=palace-3';
// The surface sun and its cubemap don't penetrate the rock. Bake the
// lamps into a low-frequency field once, in metres, and keep the normal
// maps, view-dependent glints and shallow paving relief at pixel scale.
import * as T from 'three';
import {rasterField} from './ruins_hall_occlusion.js?v=palace-3';

// The lamp field stores irradiance and its dominant direction in XZY
// order at 50 cm. Take the first hit along each of six axes in the finer
// structural field. Transfer energy from the lit side only, stopping at
// each partition. This is one diffuse return, not a recursive GI solve.
export function firstBounce(field,data,ao,nx,nz,ny){
  const {data:cells,width:w,height:h,depth:d}=field.image;
  const count=ao.length,layer=nx*nz;
  const solid=new Uint8Array(count),light=new Float32Array(count*3);
  const dyes=[[.55,.48,.4],[.52,.325,.129],[.07,.28,.269],[.38,.176,.072],[.49,.079,.041]];
  for(let y=0;y<h;y+=2)for(let z=0;z<d;z+=2)for(let x=0;x<w;x+=2){
    const i=x+w*(y+h*z),j=i+w*h;
    const hit=Math.max(cells[i],cells[i+1],cells[i+w],cells[i+w+1],
                       cells[j],cells[j+1],cells[j+w],cells[j+w+1]);
    if(hit)solid[(x+z*nx+y*layer)/2]=256-hit;
  }
  function scan(start,step,n,channel,sign){
    let r=0,g=0,b=0;
    for(let q=0,i=start;q<n;q++,i+=step){
      if(solid[i]){
        r=g=b=0;
        if(q===n-1||solid[i+step])continue;
        const j=(i+step)*4,tint=dyes[solid[i]-1];
        const energy=Math.min(3,Math.max(0,data[j+3]*.29+sign*data[j+channel]*.71));
        r=tint[0]*energy;g=tint[1]*energy;b=tint[2]*energy;
      }else{
        light[i*3]+=r;light[i*3+1]+=g;light[i*3+2]+=b;
        r*=.786;g*=.786;b*=.786;
      }
    }
  }
  function line(start,stride,n,channel){
    scan(start,stride,n,channel,1);
    scan(start+stride*(n-1),-stride,n,channel,-1);
  }
  for(let y=0;y<ny;y++){
    for(let x=0;x<nx;x++)line(x+y*layer,nx,nz,2);
    for(let z=0;z<nz;z++)line(z*nx+y*layer,1,nx,0);
  }
  for(let i=0;i<layer;i++)line(i,layer,ny,1);
  // Average the footprint on the receiving side. A solid cell is filled
  // only for interpolation at the boundary; no new energy propagates.
  const packed=new Uint8Array(count*4);
  for(let i=0;i<count;i++){
    const x=i%nx,z=(i/nx|0)%nz;
    for(let c=0;c<3;c++){
      const j=i*3+c;
      const total=light[j]*2+(x>0?light[j-3]:0)+(x<nx-1?light[j+3]:0)
        +(z>0?light[j-nx*3]:0)+(z<nz-1?light[j+nx*3]:0)
        +(i>=layer?light[j-layer*3]:0)+(i<count-layer?light[j+layer*3]:0);
      packed[i*4+c]=Math.min(255,Math.round(95*Math.sqrt(total*.125)));
    }
    packed[i*4+3]=ao[i];
  }
  return packed;
}

function irradiance(points,brushes,structure){
  const nx=110,nz=132,ny=36,count=nx*nz*ny;
  const data=new Float32Array(count*4),ao=new Uint8Array(count).fill(255);
  function region(x0,x1,z0,z1,y0,y1,fn){
    const start=(a,k)=>Math.max(0,Math.floor((a+k)*2));
    const end=(a,k,n)=>Math.min(n,Math.ceil((a+k)*2));
    const X=end(x1,31,nx),Y=end(y1,18,ny),Z=end(z1,25,nz);
    for(let j=start(y0,18);j<Y;j++)for(let k=start(z0,25);k<Z;k++)
      for(let i=start(x0,31);i<X;i++)fn((j*nz+k)*nx+i,i*.5-30.75,j*.5-17.75,k*.5-24.75);
  }
  // Cast from each fixture to the volume, once, against the circular
  // pier footprints. A finite emitter softens the shadow across cells.
  const piers=brushes.filter(b=>b.h-b.y0>3&&b.hx>.29&&b.hx<.75&&Math.abs(b.hx-b.hz)<.001);
  for(const [x,y,z,power,r] of points){
    const casters=piers.filter(b=>Math.hypot(x-b.x,z-b.z)<r+b.hx);
    region(x-r,x+r,z-r,z+r,y-r,y+r,(i,u,v,w)=>{
      const a=x-u,b=y-v,c=z-w,d=a*a+b*b+c*c;
      if(d>=r*r)return;
      const fall=1-d/(r*r),horizontal=a*a+c*c;
      let light=power*fall*fall/(1+d);
      if(horizontal>.09)for(const post of casters){
        const dx=post.x-u,dz=post.z-w,t=(a*dx+c*dz)/horizontal;
        if(t<=0||t>=1)continue;
        const h=v+b*t;
        if(h<post.y0||h>post.h)continue;
        const dist=Math.hypot(dx-a*t,dz-c*t);
        const spread=.21+.34*t;
        light*=1-.83*T.MathUtils.smoothstep(post.hx-dist,-spread,spread);
      }
      const e=light,s=e/Math.sqrt(.4+d);
      data[i*4]+=a*s;data[i*4+1]+=b*s;data[i*4+2]+=c*s;data[i*4+3]+=e;
    });
  }
  for(const b of brushes){
    if(b.walkable||b.h-b.y0<.32)continue;
    const left=b.x-b.hx,right=b.x+b.hx,front=b.z-b.hz,back=b.z+b.hz;
    region(left-1,right+1,front-1,back+1,b.y0-.75,b.h+.6,(i,x,y,z)=>{
      const dx=Math.max(0,left-x,x-right),dz=Math.max(0,front-z,z-back);
      const d=dx*dx+dz*dz+Math.max(0,b.y0-y,y-b.h)**2;
      if(d>.83)return;
      // Leave faces exposed, darken only at the feet of piers, under
      // projecting lintels and in the shadow of the raised floor.
      const foot=Math.max(0,1-1.25*Math.abs(y-b.y0));
      const edges=dx+dz>.01?.17:0;
      const occ=1-(edges+.68*foot)*Math.exp(-3.75*d);
      ao[i]=Math.min(ao[i],255*occ);
    });
  }
  const packed=new Uint8Array(count*4);
  for(let i=0;i<packed.length;i+=4){
    const len=1/(.16+data[i+3]);
    for(let j=0;j<3;j++)packed[i+j]=Math.round(127.5+127.5*data[i+j]*len);
    packed[i+3]=Math.min(255,Math.round(100*Math.sqrt(data[i+3])));
  }
  function volume(bytes,format){
    const t=new T.Data3DTexture(bytes,nx,nz,ny);
    t.format=format;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;
    return {value:t};
  }
  return {litVault:volume(packed,T.RGBAFormat),occluded:volume(firstBounce(structure,data,ao,nx,nz,ny),T.RGBAFormat)};
}

// Bake the actual silhouettes once. One row each for west, north,
// east and the front of the star instrument. Project onto the local
// receiving plane along the high fill, then soften the penumbra.
function instrumentShade(room){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=768;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';
  for(const mesh of room.children){
    const g=mesh.geometry,p=g.attributes.position,id=g.index?.array;
    const count=id?id.length:p.count;
    function project(i,row,plane,slope){
      ctx.beginPath();
      for(let j=i;j<i+3;j++){
        const n=id?id[j]:j,x=p.getX(n),z=p.getZ(n);
        const u=row===1?x+26:z-4;
        const depth=row===1?z-4:row===2?-16.34-x:x+29;
        const dist=depth-plane;
        const v=p.getY(n)+16.2-.51*dist;
        ctx.lineTo((u-slope*dist)*512/12,(row+(5-v)/4.5)*192);
      }
      ctx.closePath();ctx.fill();
    }
    for(let i=0;i<count;i+=3){
      const a=id?id[i]:i,x=p.getX(a),z=p.getZ(a),h=p.getY(a)+16.2;
      if(h<1.1||h>4.43)continue;
      if(x>-29.66&&x< -28.66&&Math.abs(Math.abs(z-10)-2.762)<2.21){
        project(i,0,-.84,z<10?-.42:.42);
        if(z<10&&x> -29.14)project(i,3,0,-.42);
      }else if(z>4.079&&z<4.39&&x> -22.88&&x< -17.21){
        project(i,1,.052,-.57);
      }else if(x< -16.419&&x> -16.73&&(Math.abs(z-5.984)<1.019||Math.abs(z-14.016)<1.019)){
        project(i,2,.052,z<10?-.58:.58);
      }
    }
  }
  const out=document.createElement('canvas');
  out.width=canvas.width;out.height=canvas.height;
  const soft=out.getContext('2d');
  soft.fillRect(0,0,out.width,out.height);
  for(let i=0;i<4;i++){
    soft.filter=i===0?'blur(3px)':'blur(1.2px)';
    soft.drawImage(canvas,0,i*192,512,192,0,i*192,512,192);
  }
  return new T.CanvasTexture(out);
}


const stoneLight=`
  vec3 p=palacePosition;
  vec3 coord=(p.xzy+vec3(31.,25.,18.))/vec3(55.,66.,18.);
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 R=reflect(-V,N);
  vec4 lamp=texture(litVault,coord);
  vec3 toLamp=lamp.xyz*2.-1.;
  float e=lamp.w*lamp.w*6.5;
  float cold=(1.-smoothstep(-15.,-11.6,p.x))*(1.-smoothstep(16.,21.,p.z));
  cold*=max(1.-smoothstep(-19.7,-18.,p.z),1.-smoothstep(-18.,-15.,p.x));
  cold*=smoothstep(3.4,5.5,-p.y);
  float deep=smoothstep(3.,8.,-p.y);
  vec3 faceN=inverseTransformDirection(nonPerturbedNormal,viewMatrix);
  vec4 returnLight=texture(occluded,coord+faceN.xzy*vec3(.007,.006,.021));
  float occ=returnLight.a;
  vec3 reflectedLamp=returnLight.rgb*returnLight.rgb*6.7;
  // Keep the contact footprint tied to world metres as the camera moves.
  // Mips integrate successively larger parts of the open hemisphere.
  if(estateQuality>.5){
    vec3 unitCell=1./vec3(textureSize(structure,0));
    vec3 cell=(p+vec3(31.,18.,25.))*4.;
    float nearCover=textureLod(structure,(cell+faceN*1.77)*unitCell,1.24).r;
    float shelter=textureLod(structure,(cell+faceN*3.84)*unitCell,2.62).r;
    float covered=nearCover*1.98+shelter*2.14;
    if(estateQuality>1.5){
      float seam=textureLod(structure,(cell+faceN*1.28)*unitCell,.72).r;
      covered+=.73*max(0.,seam-nearCover);
    }
    occ*=.34+.66*exp(-covered);
  }
  vec3 direction=normalize(toLamp+vec3(.014,.031,-.018));
  float a=dot(N,toLamp);
  float key=.38+.12*N.y+.93*max(0.,a)+.29*min(0.,a);
  float t=palaceTime;
  float flicker=.987+(1.-cold)*(.004*sin(6.34*t+p.x*1.27)+.003*sin(9.2*t-p.z)+.002*sin(11.73*t));
  vec3 warmth=mix(vec3(1.09,.656,.357),vec3(.169,1.,1.15),cold);
  vec3 direct=warmth*e*flicker*(1.12+.26*smoothstep(.5,2.4,e));
  float vault=smoothstep(-7.,-4.,p.y)*smoothstep(-2.,1.,p.z);
  vec3 ambient=vec3(.135,.17,.238)*(.84+.36*N.y)+vec3(.091,.248,.281)*vault;
  ambient+=reflectedLamp*warmth*.61;
  // Cool light down the air shaft. Preserve the warm pools on the steps.
  float descent=smoothstep(11.,15.,-p.z)*smoothstep(2.4,4.1,-p.y);
  ambient+=vec3(.105,.161,.21)*descent*(.82+.38*N.y);
  // Indirect light off the paving reaches the underside of both
  // balconies. Fade across the bay, leaving the bench wall in shade.
  vec2 plan=vec2(abs(p.x-2.),p.z);
  float apron=max(smoothstep(10.8,13.8,plan.x),max(smoothstep(27.3,30.2,p.z),1.-smoothstep(-5.,-2.,p.z)));
  float gallery=apron*smoothstep(-15.9,-13.1,p.y)*(1.-smoothstep(-11.96,-11.48,p.y))
    *(1.-smoothstep(17.73,18.16,plan.x))*smoothstep(-9.,-6.,p.z)*(1.-smoothstep(32.8,33.4,p.z));
  ambient+=gallery*vec3(.55,.418,.334)*(.93-.38*N.y);
  // The outer walls sit in deep reveals, away from the hanging lamps.
  float bays=smoothstep(13.9,17.35,abs(p.x-2.))*smoothstep(-12.,-8.,p.z)*(1.-cold);
  direct*=1.-bays*.24;
  // Raking light on the campaign frieze above the gallery rail.
  float panel=bays*smoothstep(-11.9,-10.3,p.y)*(1.-smoothstep(-6.,-4.7,p.y));
  ambient+=panel*vec3(.49,.36,.217);
  direct+=panel*vec3(.83,.532,.294);

  vec3 diffuse=diffuseColor.rgb;
  #if defined(MARBLE)
    // The rough block map is also used for dressed stone. Keep the pores
    // but compress their contrast, then introduce a continuous geologic
    // bed in world space across the turns of the carved profile.
    vec2 strata=vec2(.59*p.x+.47*p.z,.32*p.z-.22*p.x+p.y);
    float warp=texture2D(pierGrain,strata*.29).g;
    float bed=texture2D(pierGrain,strata*vec2(.32,1.32)+.23*warp).r;
    float vein=1.-smoothstep(.0,.026+fwidth(bed),abs(bed-.201));
    float value=.242+.46*warp+.24*bed-.067*vein;
    diffuse=mix(diffuse,diffuseColor.rgb/max(.06,texture2D(map,vMapUv).g)*value,.45);
  #endif
  float height=abs(p.y+16.2);
  vec2 grid=abs(vec2(p.x-2.,p.z-10.));
  // Cast shadows of the two ranks of columns, in the same floor frame.
  vec2 drum=vec2(grid.x-8.,mod(p.z+8.,8.)-4.);
  float radial=length(drum);
  float shoe=smoothstep(.65,1.78,radial);
  occ*=mix(.26+.74*shoe,1.,smoothstep(.012,.36,height));
  vec3 coolBounce=vec3(.063,.109,.133)*max(0.,dot(N,vec3(.29,.68,-.54)));
  // Overhanging walks shade the flags below. The soft shadow on the
  // outboard side of each column widens away from its stone foot.
  float outboard=max(.0,drum.x);
  float shadow=1.-smoothstep(.48,.86+.19*outboard,abs(drum.y));
  shadow*=smoothstep(.0,.62,outboard)*(1.-smoothstep(1.03,4.41,outboard));
  float under=smoothstep(11.1,13.6,grid.x)*smoothstep(-7.,-3.5,p.z)*(1.-cold);
  float dais=abs(p.z-17.78)+max(0.,grid.x-6.95)+max(0.,3.74-grid.x);
  float baseShade=.39*shadow+.34*under+.61*exp(-dais*3.);
  occ*=1.-min(.73,baseShade)*(1.-smoothstep(.02,.37,height));
  // Sub-cell contacts at the stepped throne foot, under the coping
  // and along both edges of the seat. The baked volume has 50 cm voxels.
  if(p.z>19.8&&p.z<26.6&&grid.x<5.4){
    vec2 q=vec2(grid.x,abs(p.z-23.59));
    float gap=max(q.x-3.76,q.y-2.23);
    float foot=(1.-smoothstep(.0,.51,gap))*(1.-smoothstep(.01,.24,abs(p.y+15.12)));
    float rail=(1.-smoothstep(.216,.54,abs(q.x-2.917)))*(1.-smoothstep(1.79,2.02,q.y));
    float well=max(rail,smoothstep(24.49,25.16,p.z))*(1.-smoothstep(.0,.42,abs(p.y+13.59)));
    float lip=(1.-smoothstep(.0,.18,abs(p.y+13.932)))*(1.-smoothstep(3.48,3.62,q.x));
    occ*=1.-max(.61*foot,max(.58*well,.44*lip));
    ambient+=vec3(.137,.089,.059)*smoothstep(21.,24.,p.z);
  }
  // The elevated balustrade casts a contact shadow on its bed.
  // Leave the openings over the three stair flights free of shading.
  if(abs(p.y+11.52)<.25&&plan.x<15.5){
    float lip=abs(plan.x-12.);
    if(p.x<2.&&p.z>19.14&&p.z<28.5)lip=abs(plan.x-15.1);
    if(p.x>2.&&p.z>7.&&p.z<16.36)lip=abs(plan.x-15.1);
    float sideGap=lip+max(0.,abs(p.z-12.75)-16.25);
    float rearGap=abs(p.z-29.)+max(0.,plan.x-12.);
    float frontGap=abs(p.z+3.5)+max(0.,max(3.3-plan.x,plan.x-12.));
    float dist=min(sideGap,min(frontGap,rearGap));
    occ*=1.-.63*(1.-smoothstep(.095,.465,dist))*(1.-smoothstep(.02,.233,abs(p.y+11.52)));
  }
  // The file drawers and open bays share the same shelf spacing.
  // Dim the backs and the underside of each shelf, leaving the pulls lit.
  if(p.z>37.46&&p.z<38.13&&grid.x>1.66&&grid.x<8.93){
    float recess=smoothstep(37.51,38.03,p.z);
    float bay=fract((p.y+15.774)/.703);
    float overhang=smoothstep(.58,.96,bay)*(1.-smoothstep(.961,.995,bay));
    occ*=1.-recess*(.44+.42*overhang);
  }
  float lampGloss=clamp(dot(R,direction),0.,1.);
  float spec=pow(lampGloss,mix(88.,6.,roughnessFactor));
  float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
  // The western wall has a matte inset behind the instruments.
  float slate=(1.-smoothstep(-29.52,-29.12,p.x))*smoothstep(4.,4.7,p.z)
    *(1.-smoothstep(15.5,16.,p.z))*smoothstep(.5,.97,height);
  vec3 glint=direct*spec*(.16+.8*max(a,0.))*(1.-.94*slate);
  vec3 sheen=material.specularColor;
  #ifdef FOIL
    // Oxidation gathers in the coarser areas. Keep the facing light
    // subdued, with short brighter highlights on rounded mouldings.
    float oxidation=smoothstep(.303,.49,roughnessFactor);
    sheen*=mix(.78,.41,oxidation);
    diffuse=mix(diffuse,diffuse*vec3(.31,.77,.74),oxidation*.66);
    glint*=1.13;
  #endif
  // Cool return from the upper grilles, warm at the
  // foot of each suspended lantern. Keep the central sightline open.
  float nave=(1.-smoothstep(9.2,15.,grid.x))*smoothstep(-8.,2.,p.z)*(1.-smoothstep(24.,32.,p.z));
  vec2 pool=vec2(grid.x-5.95,min(abs(p.z+4.),abs(abs(p.z-16.)-4.)));
  float lanternPool=exp(-.123*dot(pool,pool));
  ambient+=nave*vec3(.059,.105,.167)*(.43+.57*max(0.,N.y));
  direct+=vec3(.56,.255,.081)*nave*lanternPool;
  #if defined(FOIL) || defined(LACQUER)
    // Use the actual three bays. Smoothly add the two lamps flanking
    // the axis so crossing the centre never flips a highlight.
    for(int side=-1;side<=1;side+=2){
      for(int i=0;i<3;i++){
        vec3 lampPos=vec3(2.+5.95*float(side),i==1?-8.42:-7.88,i==0?-4.:i==1?12.:20.);
        vec3 delta=lampPos-p;
        float beam=dot(delta,delta);
        float lobe=max(.0,dot(R,delta)*inversesqrt(.01+beam));
        lobe*=lobe;lobe*=lobe;lobe*=lobe;lobe*=lobe;
        glint+=vec3(1.,.56,.23)*lobe*lobe*78./(2.8+beam)*nave;
      }
    }
  #endif
  vec3 lit=(diffuse*(ambient+coolBounce+direct*key)+sheen*glint)*occ;
  // Four suspended lamps mark the bays. Keep their amber contribution
  // separate from the turquoise irradiance of the stone at the centre.
  float crypt=smoothstep(16.08,16.39,-p.x)*smoothstep(3.91,4.058,p.z)*(1.-smoothstep(16.,16.34,p.z));
  if(crypt>0.){
    vec3 arm=vec3(-22.67+5.03*sign(p.x+22.67),-12.38,10.14+4.6*sign(p.z-10.14))-p;
    float blue=1.-smoothstep(7.32,11.27,p.z);
    vec3 lampHue=mix(vec3(1.32,.617,.204),vec3(.258,1.015,.995),blue);
    float r2=dot(arm,arm);
    vec3 flame=arm*inversesqrt(.035+r2);
    float illum=(.27+.73*max(0.,dot(N,flame)))*7.3/(.85+r2);
    // Muted return from the instrument dial and its slate backing.
    float gleam=pow(max(0.,dot(flame,R)),18.)*(1.-.86*slate);
    float falloff=1.-smoothstep(9.,20.,r2);
    float rise=smoothstep(.05,.96,height);
    lit*=mix(1.,.76+.16*rise,crypt);
    // The glass pair lights the scrolls. The timber backing is recessed
    // from the ledge, so the face of each object receives more bounce.
    float shelf=(1.-smoothstep(4.38,5.47,p.z))*smoothstep(-23.5,-22.87,p.x);
    float jamb=smoothstep(-17.63,-16.72,p.x)*(1.-smoothstep(-16.51,-16.33,p.x));
    float strip=max(shelf,jamb)*smoothstep(.84,1.74,height)*(1.-smoothstep(4.,4.72,height));
    float bounce=.19+.58*max(0.,dot(N,vec3(-.46,.38,.78)));
    lit+=crypt*strip*occ*(diffuse*vec3(1.61,1.33,1.01)+sheen*vec3(.48,.335,.192))*bounce;
    lit+=crypt*occ*((diffuse*.78+sheen*.32)*vec3(.18,.36,.372)
      +falloff*(diffuse*illum+sheen*gleam*2.24/(.43+r2*.36))*lampHue);
    #if defined(FOIL)
      vec3 bronzeSky=mix(vec3(.116,.067,.033),vec3(1.34,.895,.437),smoothstep(.28,.8,R.y));
      lit+=crypt*sheen*occ*(bronzeSky*.43);
    #endif
  }
  #if defined(MARBLE)
    float highWalk=1.-smoothstep(.66,1.57,abs(p.y+10.94));
    float rim=1.-smoothstep(.0,.41,abs(grid.x-12.));
    float rail=max(rim,1.-smoothstep(.0,.39,abs(grid.y-13.5)))*highWalk;
    float foot=exp(-.75*pow(abs(height-1.08),2.))*(1.-smoothstep(.4,1.5,radial));
    float stepLight=exp(-.17*abs(p.z-15.84))*exp(-.23*grid.x);
    // Soft wrap around the carved lobes. Light the neck indirectly
    // beneath the bronze seat, leaving a thin shadow at the join.
    if(radial<.8&&height>.322&&height<.58){
      float flute=cos(12.*atan(drum.y,drum.x));
      float envelope=smoothstep(.322,.39,height)*(1.-smoothstep(.49,.58,height));
      lit*=1.-(.125-.105*flute)*envelope;
    }
    float stand=length(vec2(grid.x-3.61,p.z-20.565))-.32;
    float footShade=1.-.71*(1.-smoothstep(.0,.48,stand))*(1.-smoothstep(.02,.16,abs(height-1.08)));
    // A soft reflection of the lanterns on honed edges.
    float polish=pow(max(0.,dot(direction,R)),14.)*(1.-.94*slate);
    lit+=occ*footShade*vec3(.123,.091,.062)*polish*min(2.,e);
    // The cloud carving is cut into the ashlar below the dais.
    // Use height only, preserving the limestone colour and its shadow.
    vec2 terrace=vec2(grid.x,abs(p.z-23.4));
    bool endFace=abs(terrace.y-5.624)<.003 && terrace.x<7.;
    bool sideFace=abs(terrace.x-7.024)<.003 && terrace.y<5.6;
    if((endFace||sideFace)&&abs(height-.535)<.151){
      float along=sideFace?(p.z-17.8)/1.6:p.z>23.4?(p.x+5.)/1.75:(7.-grid.x)/1.705;
      vec2 uv=vec2(fract(along),.2465+.76*(height-.535));
      float carving=texture2D(bronzeCast,uv).g;
      lit*=.71+2.58*carving;
    }
    lit*=footShade;
    lit+=diffuse*(.116*deep+.54*rail+.502*foot+vec3(1.,.716,.427)*1.14*stepLight)*occ*footShade;
  #endif
  // Dark roof above the goldwork, cool side openings, low amber lamps.
  #if defined(FOIL)
    // Keep the copper throne in shadow under the drapery. Only raised
    // lips and the polished face of the rib pick up the sharp returns.
    float seat=(1.-smoothstep(4.55,4.83,grid.x))*(1.-smoothstep(2.27,2.63,abs(p.z-23.52)));
    seat*=smoothstep(-15.02,-14.78,p.y)*(1.-smoothstep(-13.6,-12.4,p.y));
    lit*=1.-.47*seat;
    float lobe=pow(max(0.,dot(R,normalize(vec3(.47,.63,-.64)))),9.);
    float band=exp(-abs(R.y+.18)*8.);
    lit+=sheen*(vec3(.165,.112,.068)+vec3(1.19,.903,.45)*(band*.7+lobe+spec*.47)
      +vec3(.18,.23,.32)*smoothstep(.15,.68,R.y))*occ*(.51+e*.55);
    lit+=sheen*vec3(1.27,1.11,.91)*seat*(1.18*band+2.74*pow(lobe,3.))*occ;
    // Wrap the original cast around the ferrule. Continuous gradients
    // across the angular seam keep mip selection stable while strafing.
    vec3 dx=dFdx(p),dy=dFdy(p);
    if(abs(p.y+15.243)<.093 && abs(radial-.575)<.012 && abs(N.y)<.48){
      vec2 shaftVec=vec2(p.x-2.-8.*sign(p.x-2.),drum.y);
      float u=atan(shaftVec.y,shaftVec.x)*.63661977;
      float v=clamp((p.y+15.335)/.184,0.,1.);
      vec2 uv=vec2(.002+.996*fract(u),.113+.267*v);
      vec2 tangent=vec2(-shaftVec.y,shaftVec.x)*1.932;
      vec3 tooling=textureGrad(bronzeCast,uv,vec2(dot(tangent,dx.xz),1.45*dx.y),
        vec2(dot(tangent,dy.xz),1.45*dy.y)).rgb;
      float bevel=smoothstep(0.,.08,min(v,1.-v));
      lit=lit*.38+occ*bevel*tooling*vec3(1.29,.88,.47)*(.62+.22*e+.94*lobe);
    }
    // Shoulder the reflected lanterns without clipping the metal to yellow.
    lit/=1.+.38*max(0.,lit.r-.68);
  #endif
  #if defined(LACQUER)
    // Project wear along the post. Vertical splitting in the finish
    // reveals pale ground over dark timber, especially at hand height.
    vec2 grainUV=vec2(.846*p.x+.65*p.z,p.y);
    float loss=texture2D(pierGrain,grainUV*vec2(.61,.125)).g;
    float chips=texture2D(pierGrain,p.xy*.827-.37*p.zy).g;
    float scratches=texture2D(pierGrain,grainUV*vec2(1.94,.572)).r;
    float patina=.49*loss+.28*chips+.23*scratches+.053*exp(-abs(p.y+14.7));
    float bare=smoothstep(.332,.479,patina);
    vec3 gesso=mix(vec3(.061,.029,.018),vec3(.344,.246,.153),smoothstep(.346,.446,patina));
    lit=mix(lit,gesso*(.31+direct*key)*occ,bare*.68);
    // A broad, vertically stretched reflection has a sharper core on
    // intact lacquer. Exposed fibres stay diffuse.
    vec2 flank=vec2(.845,-.531*sign(p.x-2.));
    float streak=pow(max(0.,dot(R.xz,flank)),24.);
    lit+=nave*occ*(1.-bare)*streak*vec3(.216,.113,.057);
    float sheenBand=pow(max(.0,1.-abs(R.y+.12)),8.);
    vec3 lacquerLight=vec3(.114,.093,.079)*(.25+.85*fresnel)*(.36+e*.4+sheenBand);
    vec3 source=normalize(vec3(-.5,.33,.78));
    float strip=pow(max(0.,dot(R,source)),13.)+.5*pow(max(0.,dot(R,vec3(.87,.29,-.395))),18.);
    lit+=occ*vec3(.109,.062,.032)*strip*(1.-bare)*(.34+.44*e);
    lit+=lacquerLight*(1.-bare)*(.29+1.3*chips)*occ;
  #endif
  #if defined(POLISHED)
    // The inlaid pavement (separate stone, gilt and bronze inlays) shares the same
    // reflected plane as the flags. Treads and upper walks remain honed.
    bool sideRoom=p.x< -15.98&&p.z>3.99&&p.z<16.01;
    if(height<.024&&abs(N.y)>.56&&(grid.x<18.01||sideRoom)&&p.z<33.&&p.z> -9.){
      vec2 grainUV=vec2(p.x,-p.z);
      vec2 pores=texture2D(wornNormal,grainUV*.702).xy*2.-1.;
      float stone=texture2D(pierGrain,grainUV*.379).g;
      float polish=smoothstep(.07,.53,stone+.38*texture2D(pierGrain,grainUV*.091).r);
      float intact=1.;
      #if defined(FLAGS)
        // The dark joints in the actual paving map interrupt the clear coat.
        intact=smoothstep(.032,.163,texture2D(map,vMapUv).g);
        lit*=vec3(.66,.723,.875);
      #elif defined(FOIL)
        lit+=diffuse*(.39+direct*.51);
      #endif
      // The flag joints break the varnish, so a lamp streak cannot
      // run across a recessed seam. Polish broadens at grazing angles.
      vec2 slope=N.xz*.063+pores*.023;
      float edge=pow(1.-clamp(V.y,0.,1.),3.);
      float weight=(.084+.164*edge)*(.07+.93*intact)*(.42+.69*polish);
      vec3 wash=vec3(.115,.124,.135);
      if(floorGain>.0){
        vec4 proj=floorProjection*vec4(p.x,-16.2,p.z,1.);
        vec2 uv=proj.xy/max(.001,proj.w);
        vec2 border=min(uv,1.-uv);
        float mask=smoothstep(.0,.055,min(border.x,border.y));
        vec2 perturb=mat2(viewMatrix[0].xy,viewMatrix[2].xy)*slope;
        uv+=vec2(.51,.95)*perturb+vec2(.0,.003)*pores.y;
        float level=max(1.7,1.69+1.52*(1.-polish)+roughnessFactor*.87+log2(float(textureSize(floorMap,0).x)/720.));
        vec2 blur=vec2(0.,.012+.022*(1.-polish)+.018*edge);
        vec3 mirror=textureLod(floorMap,uv,level).rgb*.572;
        mirror+=.214*(textureLod(floorMap,uv+blur,level+.64).rgb+textureLod(floorMap,uv-blur,level+.64).rgb);
        if(estateQuality>1.5)mirror=.818*mirror+.091*(textureLod(floorMap,uv+2.33*blur,level+1.).rgb+textureLod(floorMap,uv-2.33*blur,level+1.).rgb);
        wash=mix(wash,mirror*1.21/(1.+mirror*.23),mask*floorGain);
      }
      // Broader skirts under point-like flames survive the coarse levels
      // of the reflection. Their half-vector follows the player's eye.
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      float fire=0.;
      for(int i=0;i<2;i++){
        float side=float(i)*2.-1.;
        vec3 standard=normalize(vec3(2.+side*3.61,-13.32,20.565)-p);
        vec3 lantern=normalize(vec3(2.+side*5.95,-7.94,12.)-p);
        fire+=1.21*pow(max(0.,dot(n,normalize(V+standard))),319.);
        fire+=.45*pow(max(0.,dot(n,normalize(V+lantern))),230.);
      }
      vec3 topLight=normalize(vec3(2.,-4.,10.)-p);
      fire+=.64*pow(max(0.,dot(n,normalize(V+topLight))),172.);
      wash+=vec3(1.,.568,.223)*fire*(.53+polish);
      if(sideRoom){
        vec2 q=abs(p.xz-vec2(-21.8,13.19));
        float contact=smoothstep(1.56,1.93,max(q.x,q.y));
        lit*=mix(.25,1.,contact);
        weight*=mix(.71,1.25,polish)*contact;
      }
      lit=lit*(1.-.73*weight)+wash*weight*occ;
    }
  #endif
  // Return depth and self-shade in the instrument bays. As for the
  // cast, the texture origin is bottom left and the distances are metres.
  if(p.x< -28.65 && height>.86 && height<4.58 && p.z>4.9 && p.z<15.1){
    float side=sign(p.z-10.);
    vec2 bay=vec2(abs(p.z-10.)-2.762,height-2.744);
    float edge=min(2.24-abs(bay.x),1.69-abs(bay.y));
    float depth=-29.-p.x;
    vec3 fill=normalize(vec3(1.,.51,side*.42));
    float wrap=max(0.,dot(N,fill));
    float shade=smoothstep(.04,.83,depth);
    #ifdef MARBLE
      vec2 st=vec2(p.z-4.,height-.5);
      if(depth>.838){
        float shadow=texture2D(instrumentShade,st/vec2(12.,18.)+vec2(0.,.75)).r;
        lit*=1.-.71*shadow;
      }else if(side<0. && depth>.213 && length(bay)<1.31){
        vec2 projected=st+depth*fill.zy/fill.x;
        lit*=1.-.67*texture2D(instrumentShade,projected/vec2(12.,18.)).r;
      }
    #endif
    lit*=1.-shade*(.19+.52*(1.-smoothstep(.0,.281,edge)));
    #ifdef FOIL
      vec3 glintHue=mix(vec3(1.36,1.18,.81),vec3(1.43,.881,.403),step(0.,side));
      float catchLight=pow(max(0.,dot(R,fill)),29.);
      float edgeLight=pow(max(0.,dot(R,normalize(vec3(.32,.57,-side*.76)))),17.);
      lit+=(sheen*(glintHue*catchLight*1.78+vec3(.46,.61,.63)*edgeLight)
        +diffuse*glintHue*(.17+.78*wrap))*(1.-.66*shade);
      // In these bays ordinary planar UVs have negative components.
      // Only the turned sound bows are unwrapped into the bronze atlas.
      if(side>0. && vMapUv.x>=0. && vMapUv.y>0.){
        vec3 chased=texture2D(bronzeCast,vMapUv).rgb;
        float wear=smoothstep(.05,.31,chased.g);
        lit=lit*(.36+1.49*chased.g)+chased*glintHue*(.31+.39*wrap);
        lit+=sheen*wear*(.27+1.6*catchLight);
      }
    #endif
  }
  // Projections behind the suspended jade, scrolls and guard racks.
  if(height>1. && height<4.41){
    if(abs(p.z-4.052)<.002 && p.x> -22.98 && p.x< -17.1)
      lit*=1.-.74*texture2D(instrumentShade,vec2((p.x+26.)/12.,.5+(height-.5)/18.)).r;
    if(abs(p.x+16.392)<.002 && p.z>4.8 && p.z<15.2)
      lit*=1.-.74*texture2D(instrumentShade,vec2((p.z-4.)/12.,.25+(height-.5)/18.)).r;
  }

  // Cool fill from the treasury and the reflected floor
  // keep the lower edge of the columns distinct from the floor.
  float lowBounce=(1.-smoothstep(.62,2.58,height))*smoothstep(.01,.31,height);
  lit+=occ*diffuse*vec3(.18,.184,.21)*lowBounce;
  lit+=.014*fresnel*vec3(1.,.83,.56);
  float path=length(vViewPosition);
  float haze=1.-exp(-.00031*path*path);
  // Cool air separates the gallery railing from the warmer lamps below.
  float blueAir=nave*smoothstep(8.,26.,path);
  lit+=vec3(.009,.019,.032)*blueAir;
  lit=mix(lit,mix(vec3(.095,.083,.077),vec3(.024,.079,.101),cold),haze);
  reflectedLight.directDiffuse=vec3(0.);reflectedLight.directSpecular=vec3(0.);
  reflectedLight.indirectDiffuse=lit;reflectedLight.indirectSpecular=vec3(0.);
`;

export function palaceLight(materials,metalwork,quality={value:1}){
  const clock={value:0},palette={},uniforms={estateQuality:quality,bronzeCast:{value:metalwork},palaceTime:clock,pierGrain:{value:materials.stone.map},
    wornNormal:{value:materials.stone.normalMap}};
  for(const key of ['stone','rock','paving','brick','dark','wood','teal','red','gold','bronze']){
    const m=materials[key].clone();
    const foil=key==='gold'||key==='bronze';
    m.fog=false;
    if(key==='dark'||key==='teal')m.color.multiplyScalar(1.54);
    if(foil){
      m.normalScale.setScalar(.32);m.defines.FOIL=1;
      m.color.multiplyScalar(key==='gold'?.92:.83);
    }
    if(['paving','stone','gold','bronze'].includes(key))m.defines.POLISHED=1;
    if(key==='paving'){m.defines.FLAGS=1;m.normalScale.setScalar(.129);m.roughness=.51;}
    if(key==='stone'){m.defines.MARBLE=1;m.normalScale.setScalar(.29);}
    if(key==='red'){m.defines.LACQUER=1;m.color.setRGB(1.09,1.34,1.19);}
    m.customProgramCacheKey=()=> 'ruins-lamplit-8'+(m.userData.packedGrain?'-packed':'');
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms);
      s.vertexShader='varying vec3 palacePosition;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npalacePosition=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader='varying vec3 palacePosition; uniform highp sampler3D litVault,occluded; uniform float palaceTime,estateQuality; uniform highp sampler3D structure; uniform sampler2D instrumentShade,pierGrain,wornNormal,floorMap,bronzeCast; uniform mat4 floorProjection; uniform float floorGain;\n'+
        s.fragmentShader.replace('#include <aomap_fragment>',stoneLight);
      if(m.userData.packedGrain)samplePackedDetail(s);
    };
    palette[key]=m;
  }
  for(const key of ['lamp','jade']){
    const m=new T.MeshBasicMaterial({name:key,side:T.DoubleSide,vertexColors:true,fog:false});
    if(key==='lamp')m.color.setRGB(3.97,1.61,.369);
    else{m.color.setRGB(.44,3.2,3.06);}
    palette[key]=m;
  }
  return {palette,uniforms,finish(group,fixtures,brushes){
    const points=fixtures.map(([x,y,z,r])=>[x,y,z,r*8,r*14]);
    points.push([-10.42,-1.3,-11.42,1.68,2.47],[-11.48,-4.09,-21.84,3.41,3.75]);
    for(const x of [-3.95,7.95])for(const z of [-4,12,20])points.push([x,z===12?-8.33:-7.79,z,18,11]);
    for(const x of [-1.61,5.61])points.push([x,-13.32,20.565,5.4,8]);
    for(const x of [-14.42,18.42])for(let i=0;i<7;i++){
      const z=-5.65+i*5.88;
      points.push([x,-8.69,z,8.13,7],[x,-14.42,z,3.85,5.5]);
    }
    points.push([-21.57,-13.01,5.49,6.33,4.5],[-18.32,-13.48,5.14,4.4,3.68],
      [-17.79,-13.74,14.14,4.2,3.52],[-21.8,-8.49,13.19,6.42,3.19]);
    points.push([2,-6.35,22.29,14,12],[2,-9.1,20.9,11,13],[2,-13.12,18.03,7.05,8],
      [2,-5.02,10,22,13],[2,-13.3,10,4.79,7],[2,-10.2,30.34,15,11],
      [-21.8,-8.04,13.19,22,10],[-22.62,-12.38,10.17,6,5],[-28,-13.54,7,5,5],
      [-28,-13.54,13,5,5],[-25.4,-13.55,15.48,5,5],[2,-14.54,35.75,5,6]);
    for(let j=0;j<4;j++)for(const sign of [-1,1]){
      points.push([2+sign*(2.54+1.844*j),-14.23,37.43,4.22,5]);
    }
    // Spill from the lamp brackets across the side gallery and approach.
    for(const s of [-1,1]){
      for(const z of [-4,4,12,20,28])points.push([2+s*10.38,-10.42,z,5.13,7],[2+s*8.85,-14.56,z,2.34,5]);
      points.push([2+s*2.96,-11.16,-1.14,4.92,6],[2+s*3.3,-14.1,5.16,3.15,5]);
    }
    uniforms.instrumentShade={value:instrumentShade(group.getObjectByName("ruins-treasury"))};
    const mist=atmosphere(group,fixtures,clock);
    // Only identity-space, immovable room batches contribute. Exclude
    // archive machinery, door mechanisms, dust and luminous glass.
    const staticParts=group.children.filter(part=>['ruins-west-stair','ruins-palace-shell',
      'ruins-processional-hall','ruins-campaign-walls','ruins-palace-coffer',
      'ruins-throne','ruins-treasury'].includes(part.name)).flatMap(part=>part.children)
      .filter(o=>o.isMesh && !o.material.transparent && !o.material.isMeshBasicMaterial);
    const structure=rasterField(staticParts,[216,72,256],4,[124,72,100],'ruins-palace-coverage');
    uniforms.structure={value:structure};
    Object.assign(uniforms,irradiance(points,brushes,structure));
    return (t,active)=>{clock.value=t;mist.visible=active;};
  }};
}

// One depth-tested additive batch. The GPU clips a point as soon as its
// centre leaves the frame, even when most of the halo is still on screen.
// Project the four corners instead, keeping the centre's occlusion depth.
function atmosphere(root,fixtures,clock){
  const vertices=[],props=[],corners=[],indices=[];
  function add(x,y,z,r,power,mode=0){
    const start=vertices.length/3,phase=(start/4+1)*2.15628;
    for(let i=0;i<4;i++){
      vertices.push(x,y,z);
      props.push(r,power,mode,phase);
    }
    corners.push(-1,-1,1,-1,1,1,-1,1);
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  for(const [x,y,z,r,blue] of fixtures)if(y< -5.5)add(x,y,z,r*4,.32,blue?1:0);
  for(const x of [-3.95,7.95])for(const z of [-4,12,20])add(x,z===12?-8.33:-7.79,z,4.8,.214);
  for(const x of [-27.7,-17.64])for(const z of [5.54,14.74])add(x,-12.38,z,z<10?2.48:2.78,z<10?.143:.207,z<10?1:0);
  add(2,-2.989,10,6.6,.23);
  for(let i=0;i<238;i++)add(2+Math.sin(83.371*i)*10.3,-14+(i*.671)%9,-4+(i*1.411)%28,.022,.32,3);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('par',new T.Float32BufferAttribute(props,4));
  geo.setAttribute('corner',new T.Float32BufferAttribute(corners,2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=10; // largest half-width plus drift
  const mat=new T.ShaderMaterial({
    name:'ruins-lamplight',uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 par; attribute vec2 corner; uniform float clock;
      varying vec3 tint; varying vec2 disc;
      void main(){
        vec3 p=position;
        float d=par.x;
        tint=par.y*vec3(1.,.57,.222);
        if(par.z==1.)tint=vec3(.29,1.,.95)*par.y;
        if(par.z==3.){
          p+=vec3(.24*sin(par.w+clock*.39),.51*cos(clock*.42+par.w),.35*sin(clock*.44-par.w));
          tint*=1.+.64*sin(clock*1.43+par.w);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float distanceToEye=-view.z;
        // Pull the halo just in front of its wick, then fade it before
        // the near plane crosses it. Cap coverage in screen-height units.
        view.z+=min(.48,d*.145);
        float limit=par.z==3. ? .009 : mix(.49,.72,smoothstep(5.,13.,d));
        float radius=clamp(.56*projectionMatrix[1][1]*d/max(.28,-view.z),.0019,limit);
        tint*=smoothstep(.29+.173*d,.94+.548*d,distanceToEye);
        disc=corner;
        gl_Position=projectionMatrix*view;
        vec2 aspect=vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);
        gl_Position.xy+=corner*aspect*radius*gl_Position.w;
      }`,
    fragmentShader:`
      varying vec3 tint; varying vec2 disc;
      void main(){
        float d=dot(disc,disc);
        float alpha=(exp(-4.43*d)+.52*exp(-27.*d))*max(0.,1.-d);
        gl_FragColor=vec4(tint,alpha);
      }`
  });
  const mist=new T.Mesh(geo,mat);
  mist.name='ruins-lamplight';mist.renderOrder=3;root.add(mist);return mist;
}
