import * as THREE from 'three';
import {visibilityCharts} from './transport_palace_bake.js';

// Tileable, filtered pigment/grain source. No external HDR map or downloads.
function grain(){
  const a=new Uint8Array(256*256);
  let seed=31;
  for(let i=0;i<a.length;i++){seed=(Math.imul(1664525,seed)+1013904223)>>>0;a[i]=seed>>>24;}
  const t=new THREE.DataTexture(a,256,256,THREE.RedFormat);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.generateMipmaps=true;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;
  return t;
}

// The top three patches store short-range visibility, daylight through the
// aperture, and visibility of the sun. Keep these in linear data space.
const floorLight=`
  uniform sampler2D lightAtlas;
  uniform bool baked;
  vec3 patchLight(vec2 uv,vec2 corner,vec2 dim){
    vec2 px=corner+clamp(uv*dim,vec2(.5),dim-.5);
    return texture2D(lightAtlas,px/vec2(textureSize(lightAtlas,0))).rgb;
  }
  vec3 cabinLight(vec3 p){
    if(!baked)return vec3(.86,.5,.22);
    return patchLight((p.xz-vec2(12.,-8.))/vec2(10.4,16.),vec2(1024.,0.),vec2(512.,800.));
  }
  vec3 cabinFloor(vec3 p,vec3 mask){
    float pool=exp(-.32*dot(p.xz-vec2(16.82,-2.65),p.xz-vec2(16.82,-2.65)))
              +exp(-.32*dot(p.xz-vec2(16.82,4.4),p.xz-vec2(16.82,4.4)));
    vec3 irradiance=vec3(.158,.124,.102)+vec3(.259,.333,.447)*mask.g
                    +vec3(1.76,1.04,.454)*mask.b+vec3(.38,.192,.069)*pool;
    return irradiance*mix(.06,1.,mask.r*mask.r);
  }
`;

const vertex=`
  attribute float kind;
  attribute vec3 tint;
  uniform sampler2D lightAtlas;
  uniform int rowStart;
  varying vec3 P,N,V,C,visibility;
  varying float F;
  #ifdef MARBLE
    uniform mat4 project;
    varying vec4 vp;
  #endif
  void main(){
    P=position;N=normal;C=tint;F=kind;
    vec4 world=modelMatrix*vec4(position,1.);
    V=cameraPosition-world.xyz;
    visibility=vec3(.86,.46,.09);
    if(rowStart>=0){
      int id=rowStart+gl_VertexID;
      visibility=texelFetch(lightAtlas,ivec2(id%1536,2496+id/1536),0).rgb;
    }
    #ifdef MARBLE
      vp=project*world;
    #endif
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`;

const fragment=`
  varying vec3 P,N,V,C,visibility;
  varying float F;
  uniform sampler2D noise;
  uniform samplerCube probe;
  uniform float presence;
  uniform vec4 lightsAt[10];
  uniform int zone;
  uniform vec3 radiance[10];
  #ifdef MARBLE
    uniform sampler2D mirror;
    uniform float amount;
    varying vec4 vp;
  #endif
  ${floorLight}
  float tap(vec2 p){return texture2D(noise,p/256.).r;}
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  // Depth from the glazing, projected back along the same ray as the bake.
  // This lets a single thin shadow cross the folds in a bedspread or sofa.
  float cabinSun(vec3 p,vec3 n){
    float dx=22.272-p.x;
    vec2 plane=p.zy+vec2(.412,.368)*dx;
    if(abs(plane.x)>7.76||plane.y>3.92||dx<0.)return 0.;
    vec2 coord=(plane+vec2(8.,0.))*vec2(64.,80.)-.5;
    vec2 blend=fract(coord);
    float light=0.;
    float bias=.024+.032*(1.-abs(dot(n,normalize(vec3(1.,.368,.412)))));
    for(int i=0;i<2;i++)for(int j=0;j<2;j++){
      ivec2 loc=ivec2(floor(coord))+ivec2(i,1024+j);
      vec2 digits=texelFetch(lightAtlas,loc,0).rg;
      float depth=dot(digits,vec2(256.,1.))*(12./257.);
      vec2 w=mix(1.-blend,blend,vec2(float(i),float(j)));
      light+=w.x*w.y*smoothstep(dx-bias,dx-.005,depth);
    }
    return light;
  }
  // Correct the lookup for the distance to each room wall. During the first
  // six views use the sky and coves as a neutral source for the probe itself.
  vec3 environment(vec3 r,float blur){
    float strip=1.-smoothstep(.006,.055,abs(r.y-.32));
    vec3 base=vec3(.057,.043,.039)+vec3(.56,.68,.87)*smoothstep(.1,.8,r.y)
             +vec3(.72,.48,.22)*strip;
    if(presence<=0.)return base;
    // Enclosed wings cannot see the atrium dome in their metal trim.
    if(zone>0){
      vec3 sky=zone==4?vec3(.43,.61,.83):vec3(.39,.262,.149);
      float wall=abs(r.x)+.2*abs(r.z);
      return base*.29+sky*(.12+.54*smoothstep(.47,1.,wall))
            +vec3(.47,.28,.12)*smoothstep(.77,.96,r.y);
    }
    #ifdef CABIN
      vec3 lo=vec3(12.,0.,-8.),hi=vec3(22.32,4.3,8.),eye=vec3(17.2,1.7,.65);
    #else
      vec3 lo=vec3(-12.,0.,-12.),hi=vec3(12.,10.6,12.),eye=vec3(0.,2.45,0.);
    #endif
    vec3 d=(mix(lo,hi,step(0.,r))-clamp(P,lo+.001,hi-.001))/(r+mix(vec3(-.00001),vec3(.00001),step(0.,r)));
    vec3 hit=P+r*min(min(d.x,d.z),d.y);
    vec3 local=textureLod(probe,hit-eye,blur).rgb;
    // Keep small bright emitters from printing a second, sharp light source
    // across the entire face of the cabinetry and metalwork.
    vec3 incident=mix(base,local,presence);
    return incident/(1.+.31*max(incident.r,max(incident.g,incident.b)));
  }
  // Cloudy mineral body interrupted by two scales of branching hairlines.
  vec3 limestone(vec3 dye,vec2 st,float fine){
    vec2 q=st*mat2(1.03,-.36,.56,1.34);
    q+=.48*vec2(tap(q*1.3),tap(q*1.36+14.))+.105*vec2(tap(q*6.7),tap(q*8.7+23.));
    float vein=.59*tap(q*1.63)+.24*tap(3.9*q)+.11*tap(q*10.)+.06*tap(q*37.);
    float hair=exp(-116.*abs(vein-.49))+.48*exp(-83.*abs(vein-.37));
    float dark=1.-smoothstep(.09,.48,dye.g);
    vec3 stone=dye*(.65+.49*vein+.108*fine-.3*hair);
    return stone+vec3(.19,.16,.115)*dark*(.46*hair+sq(vein)*.25);
  }
  vec3 walnut(vec3 dye,vec2 st,float fine){
    // Figure at the scale of a veneer leaf, finer longitudinal pores and
    // a low-frequency shift in pigment. Keep both layers mip-filtered.
    vec2 a=st*vec2(20.,1.85);
    float knot=tap(a*vec2(.125,.58));
    a.x+=3.8*knot+.52*tap(a*vec2(.49,1.45));
    float rings=abs(tap(a*.55)-.49);
    float grain=.24+.19*tap(a*vec2(5.8,3.))+.39*tap(a)+.58*rings+.15*fine;
    return mix(vec3(.51,.64,.74),vec3(.89,1.09,1.21),knot)*dye*grain;
  }
  // Woven scallop repeat and narrow, bound edges. Filter thin threads
  // in screen space so the distant stair treads do not sparkle in motion.
  vec3 jacquard(vec3 warp,vec2 uv,float edge){
    vec2 p=uv*vec2(2.6,3.2);
    float aa=clamp(length(fwidth(p)),.006,.55);
    float row=floor(p.y);
    vec2 cell=vec2(fract(p.x+.5*row)-.5,fract(p.y));
    float rib=abs(fract(3.*length(cell*vec2(1.34,.91)))-.5);
    float arc=(1.-smoothstep(.022,.067+aa,rib))*(1.-smoothstep(.55,.98,cell.y));
    float motif=arc*(1.-smoothstep(.06,.30,aa));
    float e=abs(edge-.10);
    float width=clamp(fwidth(edge)*.68,.0008,.035);
    float thread=abs(e-.036);
    float trim=(1.-smoothstep(.006-width,.006+width,thread))*min(1.,.009/width);
    float bead=abs(fract(uv.y*6.25)-.5)*.12+e;
    float braid=1.-smoothstep(.018-width,.023+width,abs(bead-.034));
    vec3 cloth=warp*(.94+.22*motif)+vec3(.015,.016,.012)*motif;
    return mix(cloth,vec3(.58,.338,.13),min(1.,trim+.49*braid*(1.-smoothstep(.10,.38,aa))));
  }
  // Backlit opaline panels, confined to the porcelain infills in the
  // conservatory. The fan and the inner border share the arch spring line.
  vec3 opalFan(vec2 st,bool east,float fine){
    float u=st.x;
    bool middle=east&&abs(u)<4.3;
    float span=east?(middle?8.6/3.:2.48):2.965;
    float start=east?(middle?-4.3:sign(u)*6.9):-11.86;
    float x=abs(fract((u-start)/span)*2.-1.);
    float y=st.y-7.95;
    float frame=length(vec2(x,max(0.,y-1.77)/.714));
    vec2 p=vec2(x*1.4,y-.29);
    float angle=atan(p.x,max(.001,p.y));
    float petal=length(p)*(.66-.15*cos(angle*8.));
    float fold=abs(sin(angle*8.))*length(p)*.125;
    float d=min(abs(frame-.86),abs(frame-.93));
    d=min(d,min(abs(petal-.78),abs(petal-.69)));
    d=min(d,max(fold,frame-.86));
    float aa=clamp(.65*fwidth(d),.001,.034);
    float mottling=.83+.17*tap(st*4.)+.09*tap(st*44.)+.04*fine;
    vec3 jade=vec3(.116,.389,.366),honey=vec3(1.28,.705,.251);
    vec3 colour=mix(vec3(1.35,1.03,.62),vec3(.51,.86,.81),smoothstep(.3,2.4,y));
    if(petal<.78)colour=petal>.69?honey:mix(jade,colour,.59+.25*cos(angle*16.));
    if(frame>.86)colour=frame>.93?jade*.64:honey*.76;
    vec3 lead=mix(vec3(.065,.033,.015),honey*.55,1.-smoothstep(.001,.004+aa,d));
    return mix(lead,colour*mottling,smoothstep(.009-aa,.009+aa,d));
  }
  void main(){
    vec3 n=normalize(N),v=normalize(V);
    if(dot(n,v)<0.)n=-n;
    vec3 r=reflect(-v,n);
    bool horizontal=abs(n.y)>.72;
    vec2 st=horizontal?P.xz:vec2(abs(n.x)>.72?P.z:P.x,P.y);
    float fine=tap(st*198.);
    vec3 dye=C;
    float fres=pow(1.-sat(dot(v,n)),4.);
    bool gilt=abs(F-1.)<.3,wood=abs(F-2.)<.3,stone=abs(F-3.)<.3;
    bool velvet=abs(F-4.)<.3||abs(F-6.)<.3,crystal=abs(F-8.)<.3,leaf=abs(F-7.)<.3;
    if(wood)dye=walnut(C,horizontal?st.yx:st,fine);
    if(stone)dye=limestone(C,st,fine);
    if(velvet){
      float threads=tap(st*vec2(114.,514.))+.68*tap(st*vec2(572.,126.));
      if(abs(F-6.)<.3){
        bool threshold=zone==0&&P.x>10.91&&abs(P.z)<1.31&&abs(P.y-4.51)<.02;
        if(zone==3||threshold){
          bool stairs=P.x<19.10&&abs(P.z)<1.31;
          float run=P.x-12.88+clamp(P.y-4.50,0.,3.45);
          dye=jacquard(C,stairs?vec2(P.z,run):P.xz,stairs?1.305-abs(P.z):1.);
        }else if(zone==0&&abs(P.y-4.515)<.02&&P.z>-11.){
          dye=jacquard(C,P.xz,.675-abs(abs(P.x)-10.046));
        }else if(zone==0&&P.z< -12.){
          bool starboard=P.x>7.;
          bool across=P.z>(starboard?-16.53:-15.16);
          float centre=across?(starboard?-15.13:-13.58):(starboard?20.75:-10.05);
          float halfWidth=across?(starboard?.784:.885):.728;
          vec2 ab=across?P.zx:P.xz;
          dye=jacquard(C,vec2(ab.x,ab.y-P.y),halfWidth-abs(ab.x-centre));
        }
      }
      dye*=.55+.40*fine+.26*threads;
      dye+=fres*(.019+sqrt(C)*.21);
    }
    if(leaf)dye*=.76+.27*tap(st*73.);
    vec3 mask=visibility;
    bool ground=horizontal&&P.y<.05;
    bool upper=horizontal&&abs(P.y-4.5)<.022;
    bool cabin=P.x>12.02&&abs(P.z)<8.2&&P.y<4.4&&zone==0;
    bool service=P.z< -12.;
    bool soffitSky=horizontal&&abs(P.y-10.6)<.01;
    bool roofLevel=zone==4||(zone==0&&P.y>7.90&&P.z<12.16&&(soffitSky||length(P.xz)>8.56));
    bool gardenFloor=roofLevel&&horizontal&&abs(P.y-7.95)<.024;
    if((ground||upper)&&!service&&baked){
      if(zone==1){
        mask=patchLight((P.xz+vec2(22.,12.))/vec2(10.,24.),vec2(upper?1280.:1024.,1344.),vec2(256.,614.));
      }else if(zone==2){
        mask=patchLight((P.xz+vec2(22.,-12.))/vec2(44.,19.),vec2(0.,upper?1788.:1344.),
                        upper?vec2(768.,332.):vec2(1024.,444.));
      }else if(zone==0){
        mask=cabin?cabinLight(P):upper?patchLight(P.xz/24.+.5,vec2(1024.,800.),vec2(512.)):
             patchLight(P.xz/24.+.5,vec2(0.),vec2(1024.));
      }
    }else if(gardenFloor&&baked){
      mask=patchLight(P.xz/24.+.5,vec2(768.,1960.),vec2(512.));
    }
    float ao=ground||upper||gardenFloor?mix(.055,1.,sq(mask.r)):mix(.19,1.,mask.r);
    vec3 ldir=normalize(cabin||zone==2?vec3(1.,.368,.412):vec3(-.345,1.,.197));
    float sun=mask.b;
    vec3 light;
    if(zone==1){
      float skylight=exp(-.122*dot(P.xz-vec2(-17.08,0.),P.xz-vec2(-17.08,0.)));
      light=vec3(.313,.254,.204)+.087*n.y+vec3(.47,.345,.177)*skylight;
      light+=vec3(.53,.297,.104)*exp(-abs(P.y-7.24)*3.1);
    }else if(zone==2){
      float wall=smoothstep(8.,22.,abs(P.x));
      float front=exp(-sq(P.x/8.3)-sq((P.z-27.2)/4.1));
      float cone=exp(-sq((abs(P.x)-6.08)/3.24)-sq((P.z-20.78)/3.19));
      light=vec3(.239,.187,.154)+.054*n.y;
      light+=vec3(.47,.62,.81)*mask.g*(.39+.5*wall);
      light+=vec3(1.68,1.01,.44)*sun*max(dot(n,ldir),0.);
      light+=vec3(1.14,.64,.30)*(front*(.63+.54*max(0.,n.y))+.29*cone);
      light+=vec3(.58,.31,.12)*exp(-abs(P.y-10.2)*1.7);
      if(abs(P.y-10.4)<.005&&n.y<-.9){
        // Two oval plaster wells. The raised rims shade the outer field.
        vec2 local=vec2((abs(P.x)-6.08)/1.29,P.z-20.78);
        float dist=length(local);
        float rim=exp(-9.*abs(dist-4.475));
        float edge=min(P.z-12.17,22.-abs(P.x));
        float plaster=.91+.080*tap(st*1.78)+.048*fine;
        light*=plaster*(.47+.45*smoothstep(0.,2.3,edge))*(1.-.39*rim);
        light+=vec3(.46,.248,.12)*exp(-1.98*abs(dist-3.96));
        vec2 field=abs(mod(P.xz-vec2(0.,12.17),vec2(2.75,1.88))-vec2(1.375,.94));
        float bevel=max(field.x-1.24,field.y-.804);
        float aa=max(fwidth(bevel)*.6,.003);
        float profile=1.-smoothstep(.019-aa,.019+aa,abs(bevel));
        dye*=1.-.31*profile*smoothstep(4.5,4.9,dist);
      }
    }else if(zone==3){
      float run=exp(-sq(P.z/2.2));
      light=vec3(.276,.238,.185)+.083*n.y+vec3(.37,.25,.137)*run;
      float lamp=abs(mod(P.x-13.84+1.555,3.11)-1.555);
      light+=vec3(.64,.38,.158)*exp(-sq(lamp/.98)-sq(P.z/1.24)-sq((P.y-10.56)/.62));
      light+=vec3(.38,.218,.091)*exp(-sq((abs(P.z)-1.86)/.55)-sq((P.y-5.18-(P.x-12.88)*.556)/.76));
    }else if(roofLevel){
      // Raking daylight enters above the library. The auditorium side
      // receives a softer amber return from the house lights.
      float edge=max(abs(P.x),abs(P.z));
      float bay=abs(mod(P.z-.37*(11.86+P.x),2.965)-1.4825);
      float ray=smoothstep(8.9,10.3,-P.x)*(1.-smoothstep(1.31,1.48,bay));
      light=vec3(.344,.363,.384)+vec3(.163,.228,.327)*(.45+.55*n.y);
      light+=vec3(.383,.306,.20)*smoothstep(8.6,11.92,edge);
      light=mix(light,vec3(.59,.347,.21)+.085*n.y,smoothstep(9.35,12.,P.z));
      light+=vec3(.93,.557,.26)*ray*max(n.y,0.);
      // One continuous ceiling runs from the warm dome to the colonnade.
      if(soffitSky)light=mix(vec3(.299,.194,.116),light,smoothstep(7.1,11.75,edge));
      if(gardenFloor&&stone){
        // Flush serpentine and brass inlays follow the rounded gallery edge.
        vec2 q=abs(P.xz)-vec2(5.13,6.07);
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-3.65;
        float aa=max(.001,fwidth(d)*.62);
        float band=abs(d-.391);
        dye=mix(dye,vec3(.026,.112,.104)*(.85+.30*fine),1.-smoothstep(.073-aa,.073+aa,band));
        float stripe=1.-smoothstep(.011-aa,.011+aa,abs(band-.087));
        dye=mix(dye,vec3(.86,.51,.19),stripe*min(1.,.012/aa));
        light*=.83+.14*smoothstep(9.9,11.85,edge);
      }
    }else if(zone==0&&abs(P.z-12.17)<.002&&n.z>.95&&abs(P.x)<12.){
      // The back of the atrium bulkhead opens onto the theatre. Match
      // its walnut casing, with paired brass beads and a wash from above.
      bool attic=P.y>7.95;
      float height=attic?(P.y-7.95)*1.55:P.y<4.5?P.y:P.y-4.5;
      float u=abs(mod(P.x+.755,1.51)-.755);
      float panel=max(u-.64,abs(height-1.97)-1.67);
      float aa=max(.002,fwidth(panel)*.62);
      float bead=1.-smoothstep(.012-aa,.012+aa,abs(abs(panel)-.038));
      dye=walnut(vec3(.225,.066,.031),P.xy,fine)*(.76+.24*smoothstep(-.035,.02,panel));
      if(attic){
        float lozenge=abs(u+.36*abs(height-1.97)-.50);
        bead=max(bead,1.-smoothstep(.021-aa,.021+aa,lozenge));
      }
      dye=mix(dye,vec3(.88,.521,.206),bead*min(.98,.013/aa));
      float pool=exp(-sq((u-.06)/.51)-sq((height-3.32)/1.62));
      light=vec3(.422,.294,.205)+vec3(1.04,.62,.286)*pool;
    }else if(cabin){
      if(!ground&&baked)sun=cabinSun(P,n);
      float window=smoothstep(11.,22.,P.x);
      float exposure=mask.g*(.25+.75*max(0.,dot(n,normalize(vec3(22.27,2.,0.)-P))));
      light=vec3(.169,.137,.117)+.057*n.y
           +vec3(.37,.46,.61)*(.16+exposure)*(.52+.55*window)
           +vec3(3.04,1.77,.79)*max(0.,dot(n,ldir))*sun;
      light+=vec3(.23,.112,.054)*exp(-abs(P.y-4.12)*2.7);
      float head=exp(-sq((abs(P.x-17.15)-2.576)/.64)-sq((P.z-7.04)/.88));
      light+=vec3(2.13,1.06,.36)*head*exp(-sq((P.y-1.84)/1.23));
    }else{
      float roof=1.-smoothstep(2.5,11.5,length(P.xz));
      float edge=max(abs(P.x),abs(P.z));
      float fill=.15+.85*max(0.,dot(n,normalize(vec3(0.,10.8,0.)-P)));
      float sky=fill*(.125+.875*mask.g)*(.25+.75*roof);
      vec3 warm=vec3(1.,.557,.253);
      light=vec3(.176,.139,.117)+.049*n.y+vec3(.36,.48,.71)*sky;
      light+=vec3(1.74,1.067,.497)*sun*max(0.,dot(n,ldir));
      float cove=exp(-abs(P.y-3.99)*3.66)+exp(-abs(P.y-7.46)*3.66)+exp(-abs(P.y-10.48)*4.);
      float soffit=step(n.y,-.92)*smoothstep(7.,9.,edge);
      light+=warm*cove*smoothstep(6.8,9.,edge)*(.68-.46*soffit);
      float glow=exp(-sq((abs(P.x)-9.59)/.69)-sq((mod(P.z+1.435,2.87)-1.435)/.69))
                +exp(-sq((abs(P.z)-10.14)/.69)-sq((mod(P.x+1.49,2.98)-1.49)/.69));
      light+=warm*glow*soffit*cove*.98;
      // Brass sconces illuminate both the fluting and the ceiling above.
      float bay=abs(mod(P.z,5.39)-2.695);
      float h=min(abs(P.y-1.94),min(abs(P.y-6.44),abs(P.y-9.89)));
      light+=warm*2.45*exp(-sq((abs(P.x)-11.51)/1.05)-sq(bay/1.09)-sq(h/1.39));
      light+=warm*.48*exp(-sq((abs(P.x)-7.01)/1.6)-sq((P.z-7.89)/1.63));
      light+=vec3(.30,.125,.037)*smoothstep(8.6,12.,P.z)*(1.-smoothstep(7.55,8.,abs(P.x)))*(1.-smoothstep(2.7,4.2,P.y));
      // Soft return from each individual riser rather than a uniform
      // wash over the stairs. The opposite handrail catches the warm rim.
      float flight=smoothstep(1.15,1.35,P.z)*(1.-smoothstep(9.15,9.44,P.z));
      float tread=(P.z-1.36)*(26./7.9);
      float profile=1.-smoothstep(.24,.61,abs(P.y-(tread+.5)*(4.5/26.)));
      float band=1.-smoothstep(1.06,1.44,abs(abs(P.x)-(3.59+.48*sq(1.-tread/26.))));
      float fall=exp(-7.*(1.-fract(tread)));
      light+=vec3(.61,.416,.242)*band*flight*profile*(.54+.68*fall);
      if(service)light=vec3(.319,.282,.237)+.09*n.y+vec3(.101,.072,.041)*tap(st*1.4);
    }
    vec3 spec=vec3(0.);
    for(int i=0;i<10;i++){
      vec3 l=lightsAt[i].xyz-P;
      float d=dot(l,l);
      float fade=sq(sat(1.-d*lightsAt[i].w))/(1.+.31*d);
      l*=inversesqrt(d+.001);
      float lamber=max(dot(n,l),0.);
      light+=fade*(.15+1.42*lamber)*radiance[i];
      spec+=pow(max(dot(r,l),0.),gilt?61.:25.)*radiance[i]*fade*lamber;
    }
    if(cabin&&ground)light=cabinFloor(P,mask)/ao;
    if(leaf){
      float edge=sq(1.-abs(dot(n,v)));
      light+=vec3(.63,.57,.41)*(.38+edge+abs(n.y)*.51);
    }
    vec3 result=dye*light*ao;
    float opacity=1.;
    #ifdef MARBLE
      // Honed stone and flush brass share the planar pass. Do not also
      // reflect the room probe here. Broaden the response at grazing views.
      vec2 uv=vp.xy/max(.0001,vp.w)*.5+.5;
      vec2 edge=min(uv,1.-uv);
      float valid=smoothstep(.0,.065,min(edge.x,edge.y))*amount*step(.001,vp.w);
      float width=float(textureSize(mirror,0).x);
      float lod=(gilt?1.84:2.65)+.43*fres+log2(max(width,1.)/512.);
      vec3 bounce=textureLod(mirror,uv,lod).rgb;
      bounce/=1.+.42*max(bounce.r,max(bounce.g,bounce.b));
      float weight=gilt?.135:(.038+.096*fres);
      // The inlay retains its warm body colour even under a dark balustrade.
      if(gilt)result=C*(.20+.57*light+.29*spec)*ao;
      else result+=spec*.05*ao;
      result=mix(result,bounce*(gilt?C:vec3(1.))*ao,valid*weight);
    #elif defined(GLAZING)
      // The view through a pane should dominate its reflected surroundings.
      result=.19*C+.55*environment(r,2.18)+spec*.44;
      opacity=.115+.245*fres;
    #else
      vec3 highlight=vec3(1.,.735,.427)*pow(sat(dot(r,ldir)),gilt?146.:84.)*sun;
      if(zone==4&&abs(F-5.)<.3){
        result=opalFan(st,abs(n.x)>.72,fine)*(.64+.36*ao);
      }else if(gilt){
        // A satin brass finish with broad highlights along the rolled edges.
        vec3 metal=mix(C*vec3(1.,.94,.83),vec3(1.,.84,.66),fres*.45);
        vec3 sheen=environment(r,1.82+.38*fine);
        float brushing=.913+.12*fine+.064*tap(st*vec2(164.,12.));
        result=metal*(.074+.128*light+.72*sheen+spec*1.24+highlight*2.25)*sqrt(ao)*brushing;
      }else if(crystal){
        result=C*(.23*light+.48*environment(r,1.13)+spec*.8)
              +.39*environment(refract(-v,n,.69),1.16)+.12*fres+highlight*1.5;
      }else if(abs(F-9.)<.3){
        float graze=abs(dot(n,v));
        result=C*(.98+graze*graze*1.15+.08*fine+.16*tap(st*5.4));
      }else if(velvet){
        result+=ao*light*(.006+.019*fres)*(.49+fine);
      }else if(!leaf){
        // Wood pores scatter the window into a low sheen. The grain and
        // the baked window shadow remain independent of the eye direction.
        vec3 env=environment(r,wood?4.15:(stone?3.56:2.52));
        float sheen=wood?(.009+.029*fres):(stone?(.015+.052*fres):(.037+.099*fres));
        result+=(env*sheen+(spec+.92*highlight)*(wood?.047:(stone?.071:.137)))*ao;
      }
    #endif
    gl_FragColor=vec4(result,opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function palaceMaterials(atlas,originY,originZ){
  if(atlas){
    atlas.name='xuanhai-visibility';
    atlas.flipY=false;
    atlas.generateMipmaps=false;
    atlas.minFilter=atlas.magFilter=THREE.LinearFilter;
  }
  const common={noise:{value:grain()},lightAtlas:{value:atlas||null},baked:{value:!!atlas}};
  const mirror={value:null},project={value:new THREE.Matrix4()},amount={value:0};
  const probes=[0,1].map(()=>({probe:{value:null},presence:{value:0}}));
  function surface(sources,glass,floor,name,count){
    const cabin=name==='palace-suite';
    const chart=visibilityCharts[name];
    const zone=['palace-library','palace-theatre','palace-ascent','palace-skydeck'].indexOf(name)+1;
    const lamps=Array.from({length:10},(_,i)=>sources[i]||[new THREE.Vector4(0,0,0,0),new THREE.Color(0)]);
    return new THREE.ShaderMaterial({
      side:THREE.DoubleSide,depthWrite:!glass,transparent:glass,forceSinglePass:true,
      defines:{...(floor?{MARBLE:1}:{}),...(glass?{GLAZING:1}:{}),...(cabin?{CABIN:1}:{})},
      uniforms:{...common,...probes[+cabin],mirror,project,amount,zone:{value:zone},
        rowStart:{value:atlas&&!glass&&chart?.[1]===count?chart[0]:-1},
        lightsAt:{value:lamps.map(l=>l[0])},radiance:{value:lamps.map(l=>l[1])}},
      vertexShader:vertex,fragmentShader:fragment
    });
  }
  function shadeFloor(pattern){
    return new THREE.ShaderMaterial({
      uniforms:{...common,pattern:{value:pattern},origin:{value:new THREE.Vector3(0,originY,originZ)}},
      vertexShader:`
        varying vec2 st;
        varying vec3 local;
        uniform vec3 origin;
        void main(){
          st=uv;
          vec4 p=modelMatrix*vec4(position,1.);
          local=p.xyz-origin;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 st;
        varying vec3 local;
        uniform sampler2D pattern;
        uniform sampler2D noise;
        ${floorLight}
        void main(){
          vec3 pile=texture2D(pattern,st).rgb;
          vec3 light=cabinFloor(local,cabinLight(local));
          float silk=texture2D(noise,st*vec2(5.6,1.9)).r;
          gl_FragColor=vec4((pile*(.78+.42*silk)+vec3(.025,.018,.016))*light,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
  }
  return {surface,shadeFloor,project,mirror,amount,probes};
}
